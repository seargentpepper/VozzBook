use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use specta::Type;
use tokio::process::Command;
use tokio::time::timeout;

use crate::cache::{AudioPreset, CacheStore};
use crate::cover::process_cover_image;
use crate::engines::{EngineKind, EngineResolver};
use crate::error::AppError;
use crate::muxer::ffmetadata::build_ffmetadata;
use crate::timeline::{
    bake_timeline, merge_active_intervals, validate_schema, SchemaV1, TimelineMode,
};

pub const DEFAULT_CROSSFADE_MS: u64 = 35;

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct ExportRequest {
    pub project_id: String,
    pub output_dir: String,
    pub file_name: String,
    pub preset: AudioPreset,
    pub overwrite_confirmed: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct ExportProgressEvent {
    pub project_id: String,
    pub stage: String,
    pub percent: u8,
    pub message: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct ExportResult {
    pub output_path: String,
    pub final_duration_ms: u64,
    pub file_size_bytes: u64,
    pub verified_schema: SchemaV1,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FfprobeInspection {
    pub duration_ms: u64,
    pub has_opus_audio: bool,
    pub has_cover_attachment: bool,
    pub embedded_schema: SchemaV1,
}

/// Computes kept audio intervals `[start, end)` on `[0, duration_ms]` complementary to `merged_cuts`.
pub fn compute_keep_segments(duration_ms: u64, merged_cuts: &[(u64, u64)]) -> Vec<(u64, u64)> {
    let mut keep = Vec::new();
    let mut cursor = 0u64;

    for &(cut_start, cut_end) in merged_cuts {
        let clamped_start = cut_start.min(duration_ms);
        let clamped_end = cut_end.min(duration_ms);
        if clamped_start > cursor {
            keep.push((cursor, clamped_start));
        }
        cursor = cursor.max(clamped_end);
    }

    if cursor < duration_ms {
        keep.push((cursor, duration_ms));
    }

    keep
}

/// Builds an `ffmpeg` `-filter_complex` string using `atrim` + `acrossfade` (`c1=tri:c2=tri`).
/// Returns `None` when no trimming is required (`[(0, duration_ms)]`).
pub fn build_cut_filtergraph(
    duration_ms: u64,
    keep_segments: &[(u64, u64)],
    crossfade_ms: u64,
) -> Option<String> {
    if keep_segments.is_empty()
        || (keep_segments.len() == 1 && keep_segments[0] == (0, duration_ms))
    {
        return None;
    }

    if keep_segments.len() == 1 {
        let (start, end) = keep_segments[0];
        return Some(format!(
            "[0:a]atrim=start={}:end={},asetpts=PTS-STARTPTS[aout]",
            format_ms_seconds(start),
            format_ms_seconds(end)
        ));
    }

    let min_slice_ms = keep_segments
        .iter()
        .map(|&(s, e)| e.saturating_sub(s))
        .min()
        .unwrap_or(crossfade_ms);
    let effective_cf_ms = crossfade_ms.min((min_slice_ms / 2).max(1)).max(1);
    let cf_secs = format_ms_seconds(effective_cf_ms);

    let mut parts = Vec::with_capacity(keep_segments.len() * 2);
    for (idx, &(start, end)) in keep_segments.iter().enumerate() {
        parts.push(format!(
            "[0:a]atrim=start={}:end={},asetpts=PTS-STARTPTS[s{idx}]",
            format_ms_seconds(start),
            format_ms_seconds(end)
        ));
    }

    let total = keep_segments.len();
    let mut prev_label = "s0".to_string();
    for idx in 1..total {
        let out_label = if idx + 1 == total {
            "aout".to_string()
        } else {
            format!("cf{idx}")
        };
        parts.push(format!(
            "[{prev_label}][s{idx}]acrossfade=d={cf_secs}:c1=tri:c2=tri[{out_label}]"
        ));
        prev_label = out_label;
    }

    Some(parts.join(";"))
}

fn format_ms_seconds(ms: u64) -> String {
    format!("{}.{:03}", ms / 1000, ms % 1000)
}

/// Returns `libopus` arguments tuned for rich, distortion-free audiobook audio.
pub fn opus_codec_args(preset: AudioPreset) -> Vec<String> {
    let (channels, bitrate) = match preset {
        AudioPreset::Enriched64kMono => ("1", "64k"),
        AudioPreset::Compact48kMono => ("1", "48k"),
        AudioPreset::Hifi96kStereo => ("2", "96k"),
    };
    vec![
        "-c:a".into(),
        "libopus".into(),
        "-application".into(),
        "audio".into(),
        "-vbr".into(),
        "on".into(),
        "-ac".into(),
        channels.into(),
        "-b:a".into(),
        bitrate.into(),
    ]
}

/// Builds Paso A `ffmpeg` arguments (cut + Opus encoding to temporary `.mka`).
pub fn build_encode_args(
    input_audio: &Path,
    filter_graph: Option<&str>,
    preset: AudioPreset,
    temp_out: &Path,
) -> Vec<String> {
    let mut args = vec!["-y".into(), "-i".into(), input_audio.display().to_string()];
    if let Some(fg) = filter_graph {
        args.push("-filter_complex".into());
        args.push(fg.to_string());
        args.push("-map".into());
        args.push("[aout]".into());
    }
    args.push("-vn".into());
    args.extend(opus_codec_args(preset));
    args.push("-f".into());
    args.push("matroska".into());
    args.push(temp_out.display().to_string());
    args
}

/// Builds Paso B `ffmpeg` arguments (lossless stream copy + FFMETADATA1 + binary cover attachment).
pub fn build_remux_args(
    encoded_mka: &Path,
    ffmetadata_path: &Path,
    cover_path: Option<&Path>,
    part_output: &Path,
) -> Vec<String> {
    let mut args = vec![
        "-y".into(),
        "-i".into(),
        encoded_mka.display().to_string(),
        "-f".into(),
        "ffmetadata".into(),
        "-i".into(),
        ffmetadata_path.display().to_string(),
        "-map".into(),
        "0:a".into(),
        "-map_metadata".into(),
        "1".into(),
        "-map_chapters".into(),
        "1".into(),
        "-c:a".into(),
        "copy".into(),
    ];

    if let Some(cover) = cover_path {
        args.push("-attach".into());
        args.push(cover.display().to_string());
        args.push("-metadata:s:t".into());
        args.push("mimetype=image/jpeg".into());
        args.push("-metadata:s:t".into());
        args.push("filename=cover.jpg".into());
    }

    args.push("-f".into());
    args.push("matroska".into());
    args.push(part_output.display().to_string());
    args
}

/// Verifies `ffprobe -v quiet -print_format json -show_format -show_streams` output
/// against the `.mka` v1.0 open contract (`REQ-013`).
pub fn parse_ffprobe_inspection(raw_json: &str) -> Result<FfprobeInspection, AppError> {
    let root: Value =
        serde_json::from_str(raw_json).map_err(|err| AppError::EngineExecutionFailed {
            message: "No se pudo interpretar la verificación JSON de ffprobe.".into(),
            detail: Some(err.to_string()),
        })?;

    let streams = root
        .get("streams")
        .and_then(Value::as_array)
        .ok_or_else(|| AppError::EngineExecutionFailed {
            message: "ffprobe no reportó streams en el archivo .mka exportado.".into(),
            detail: None,
        })?;

    let has_opus_audio = streams.iter().any(|s| {
        s.get("codec_type").and_then(Value::as_str) == Some("audio")
            && s.get("codec_name").and_then(Value::as_str) == Some("opus")
    });
    if !has_opus_audio {
        return Err(AppError::EngineExecutionFailed {
            message: "El archivo .mka exportado no contiene pista de audio Opus válida.".into(),
            detail: None,
        });
    }

    let has_cover_attachment = streams.iter().any(|s| {
        let is_attachment = s.get("codec_type").and_then(Value::as_str) == Some("attachment");
        let is_attached_pic = s
            .get("disposition")
            .and_then(|d| d.get("attached_pic"))
            .and_then(Value::as_i64)
            == Some(1);
        is_attachment || is_attached_pic
    });
    if !has_cover_attachment {
        return Err(AppError::EngineExecutionFailed {
            message: "El archivo .mka exportado no contiene la portada binaria adjunta.".into(),
            detail: None,
        });
    }

    let format_obj = root
        .get("format")
        .ok_or_else(|| AppError::EngineExecutionFailed {
            message: "ffprobe no reportó información de formato del .mka.".into(),
            detail: None,
        })?;

    let duration_ms = parse_duration_ms_from_format(format_obj)?;

    let metadata_raw = format_obj
        .get("tags")
        .and_then(Value::as_object)
        .and_then(|tags| {
            tags.iter()
                .find(|(k, _)| k.eq_ignore_ascii_case("VOZZBOOK_METADATA_JSON"))
                .and_then(|(_, v)| v.as_str())
        })
        .ok_or_else(|| AppError::EngineExecutionFailed {
            message: "El archivo .mka no contiene la etiqueta VOZZBOOK_METADATA_JSON.".into(),
            detail: None,
        })?;

    let embedded_schema: SchemaV1 =
        serde_json::from_str(metadata_raw).map_err(|err| AppError::EngineExecutionFailed {
            message: "La etiqueta VOZZBOOK_METADATA_JSON incrustada no es JSON v1.0 válido.".into(),
            detail: Some(err.to_string()),
        })?;

    if embedded_schema.timeline_mode != TimelineMode::Baked
        || !embedded_schema.skip_segments.is_empty()
    {
        return Err(AppError::EngineExecutionFailed {
            message: "El esquema incrustado en .mka no corresponde a una exportación baked limpia."
                .into(),
            detail: None,
        });
    }

    Ok(FfprobeInspection {
        duration_ms,
        has_opus_audio,
        has_cover_attachment,
        embedded_schema,
    })
}

fn parse_duration_ms_from_format(format_obj: &Value) -> Result<u64, AppError> {
    let dur_str = format_obj
        .get("duration")
        .and_then(Value::as_str)
        .ok_or_else(|| AppError::EngineExecutionFailed {
            message: "ffprobe no reportó la duración del archivo.".into(),
            detail: None,
        })?;
    let secs = dur_str
        .trim()
        .parse::<f64>()
        .ok()
        .filter(|d| d.is_finite() && *d > 0.0)
        .ok_or_else(|| AppError::EngineExecutionFailed {
            message: "La duración reportada por ffprobe es inválida.".into(),
            detail: Some(dur_str.to_string()),
        })?;
    Ok((secs * 1000.0).round() as u64)
}

/// Validates destination folder/file name and checks for unconfirmed overwrites (`DestinationExists`).
pub fn resolve_output_file_path(request: &ExportRequest) -> Result<PathBuf, AppError> {
    let out_dir = Path::new(request.output_dir.trim());
    if request.output_dir.trim().is_empty() {
        return Err(AppError::IoError {
            message: "Debes seleccionar una carpeta de destino válida.".into(),
            detail: None,
        });
    }

    let raw_name = request.file_name.trim();
    if raw_name.is_empty() {
        return Err(AppError::IoError {
            message: "El nombre del archivo de salida no puede estar vacío.".into(),
            detail: None,
        });
    }

    let safe_name = if raw_name.to_ascii_lowercase().ends_with(".mka") {
        raw_name.to_string()
    } else {
        format!("{raw_name}.mka")
    };

    let target = out_dir.join(safe_name);
    if target.exists() && !request.overwrite_confirmed {
        return Err(AppError::DestinationExists {
            message: "Ya existe un archivo .mka con ese nombre en la carpeta destino.".into(),
            detail: Some(target.display().to_string()),
        });
    }

    Ok(target)
}

fn resolve_required_engine(
    resolver: &EngineResolver,
    kind: EngineKind,
    custom_dir: Option<&Path>,
    name: &str,
) -> Result<PathBuf, AppError> {
    resolver
        .resolve_binary_location(kind, custom_dir)
        .map(|(p, _)| p)
        .ok_or_else(|| AppError::EngineNotFound {
            message: format!(
                "No se encontró el motor {name}. Configura engines/ antes de exportar."
            ),
            detail: None,
        })
}

async fn run_command_checked(
    binary: &Path,
    args: &[String],
    fail_msg: &str,
) -> Result<String, AppError> {
    let mut cmd = Command::new(binary);
    cmd.args(args);
    #[cfg(windows)]
    {
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let output = timeout(Duration::from_secs(3600), cmd.output())
        .await
        .map_err(|_| AppError::EngineExecutionFailed {
            message: "Tiempo de espera agotado ejecutando proceso multimedia.".into(),
            detail: Some(binary.display().to_string()),
        })?
        .map_err(|err| AppError::EngineExecutionFailed {
            message: fail_msg.to_string(),
            detail: Some(err.to_string()),
        })?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(AppError::EngineExecutionFailed {
            message: fail_msg.to_string(),
            detail: (!stderr.is_empty()).then_some(stderr),
        });
    }

    Ok(String::from_utf8_lossy(&output.stdout).to_string())
}

async fn probe_duration_ms(ffprobe_path: &Path, media_path: &Path) -> Result<u64, AppError> {
    let args = vec![
        "-v".into(),
        "quiet".into(),
        "-print_format".into(),
        "json".into(),
        "-show_format".into(),
        media_path.display().to_string(),
    ];
    let stdout = run_command_checked(
        ffprobe_path,
        &args,
        "No se pudo medir la duración real del audio procesado con ffprobe.",
    )
    .await?;
    let root: Value =
        serde_json::from_str(&stdout).map_err(|err| AppError::EngineExecutionFailed {
            message: "Salida JSON inválida al medir duración con ffprobe.".into(),
            detail: Some(err.to_string()),
        })?;
    let format_obj = root
        .get("format")
        .ok_or_else(|| AppError::EngineExecutionFailed {
            message: "ffprobe no reportó bloque format.".into(),
            detail: None,
        })?;
    parse_duration_ms_from_format(format_obj)
}

/// Runs the 2-step atomic `.mka` baked export pipeline without modifying raw cache files.
pub async fn export_mka_baked<F>(
    resolver: &EngineResolver,
    cache: &CacheStore,
    request: ExportRequest,
    mut on_progress: F,
) -> Result<ExportResult, AppError>
where
    F: FnMut(ExportProgressEvent) + Send,
{
    let config = cache.load_config()?;
    let custom_dir = config
        .custom_engine_dir
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(PathBuf::from);

    let ffmpeg_path = resolve_required_engine(
        resolver,
        EngineKind::Ffmpeg,
        custom_dir.as_deref(),
        "ffmpeg",
    )?;
    let ffprobe_path = resolve_required_engine(
        resolver,
        EngineKind::Ffprobe,
        custom_dir.as_deref(),
        "ffprobe",
    )?;

    let mut project = cache.load_project(&request.project_id)?;
    let issues = validate_schema(&project.schema);
    if !issues.is_empty() {
        return Err(AppError::TimelineValidation {
            message: "Existen conflictos temporales sin resolver en capítulos o segmentos.".into(),
            detail: Some(format!("{} conflictos detectados", issues.len())),
        });
    }

    let output_path = resolve_output_file_path(&request)?;
    if let Some(parent) = output_path.parent() {
        fs::create_dir_all(parent).map_err(|err| AppError::IoError {
            message: "No se pudo preparar la carpeta de destino.".into(),
            detail: Some(err.to_string()),
        })?;
    }

    let project_dir = cache.project_dir(&request.project_id)?;
    let raw_audio_rel = project
        .raw_audio_rel_path
        .as_deref()
        .ok_or_else(|| AppError::IoError {
            message: "El proyecto aún no tiene audio descargado en caché.".into(),
            detail: None,
        })?;
    let raw_audio_path = project_dir.join(raw_audio_rel);
    if !raw_audio_path.is_file() {
        return Err(AppError::IoError {
            message: "No se encontró el archivo de audio original en caché.".into(),
            detail: Some(raw_audio_path.display().to_string()),
        });
    }

    on_progress(ExportProgressEvent {
        project_id: request.project_id.clone(),
        stage: "cover".into(),
        percent: 15,
        message: "Preparando portada 1:1...".into(),
    });

    let cover_path = match &project.processed_cover_rel_path {
        Some(rel) if project_dir.join(rel).is_file() => Some(project_dir.join(rel)),
        _ => match &project.raw_thumbnail_rel_path {
            Some(thumb_rel) if project_dir.join(thumb_rel).is_file() => {
                let target_cover = project_dir.join("cover.jpg");
                process_cover_image(
                    &project_dir.join(thumb_rel),
                    &target_cover,
                    project.cover_crop,
                )
                .await?;
                project.processed_cover_rel_path = Some("cover.jpg".into());
                cache.save_project(&project)?;
                Some(target_cover)
            }
            _ => None,
        },
    };

    on_progress(ExportProgressEvent {
        project_id: request.project_id.clone(),
        stage: "recalculating".into(),
        percent: 30,
        message: "Calculando cortes y línea de tiempo...".into(),
    });

    let merged_cuts = merge_active_intervals(
        &project.schema.skip_segments,
        Some(&project.skip_enabled),
        project.schema.media.duration_ms,
    );
    let keep_segments = compute_keep_segments(project.schema.media.duration_ms, &merged_cuts);
    if keep_segments.is_empty() {
        return Err(AppError::TimelineValidation {
            message: "Los cortes activos eliminan la totalidad del audio.".into(),
            detail: None,
        });
    }

    let filter_graph = build_cut_filtergraph(
        project.schema.media.duration_ms,
        &keep_segments,
        DEFAULT_CROSSFADE_MS,
    );

    let temp_encoded = project_dir.join(".tmp_encoded.mka");
    let temp_ffmeta = project_dir.join(".tmp_ffmetadata.txt");
    let part_output = output_path.with_extension("mka.part");

    on_progress(ExportProgressEvent {
        project_id: request.project_id.clone(),
        stage: "encoding".into(),
        percent: 55,
        message: "Recortando y codificando audio Opus...".into(),
    });

    let encode_args = build_encode_args(
        &raw_audio_path,
        filter_graph.as_deref(),
        request.preset,
        &temp_encoded,
    );
    if let Err(err) = run_command_checked(
        &ffmpeg_path,
        &encode_args,
        "Falló la codificación Opus con ffmpeg.",
    )
    .await
    {
        let _ = fs::remove_file(&temp_encoded);
        return Err(err);
    }

    let actual_duration_ms = match probe_duration_ms(&ffprobe_path, &temp_encoded).await {
        Ok(ms) => ms,
        Err(err) => {
            let _ = fs::remove_file(&temp_encoded);
            return Err(err);
        }
    };

    let baked_schema = match bake_timeline(
        &project.schema,
        Some(&project.skip_enabled),
        Some(actual_duration_ms),
    ) {
        Ok(s) => s,
        Err(err) => {
            let _ = fs::remove_file(&temp_encoded);
            return Err(err);
        }
    };

    let ffmeta_content = match build_ffmetadata(&baked_schema) {
        Ok(content) => content,
        Err(err) => {
            let _ = fs::remove_file(&temp_encoded);
            return Err(err);
        }
    };
    if let Err(err) = fs::write(&temp_ffmeta, ffmeta_content.as_bytes()) {
        let _ = fs::remove_file(&temp_encoded);
        return Err(AppError::IoError {
            message: "No se pudo escribir archivo temporal FFMETADATA1.".into(),
            detail: Some(err.to_string()),
        });
    }

    on_progress(ExportProgressEvent {
        project_id: request.project_id.clone(),
        stage: "muxing".into(),
        percent: 80,
        message: "Empaquetando .mka con capítulos y portada...".into(),
    });

    let remux_args = build_remux_args(
        &temp_encoded,
        &temp_ffmeta,
        cover_path.as_deref(),
        &part_output,
    );
    if let Err(err) = run_command_checked(
        &ffmpeg_path,
        &remux_args,
        "Falló el empaquetado Matroska (.mka) con ffmpeg.",
    )
    .await
    {
        let _ = fs::remove_file(&temp_encoded);
        let _ = fs::remove_file(&temp_ffmeta);
        let _ = fs::remove_file(&part_output);
        return Err(err);
    }

    on_progress(ExportProgressEvent {
        project_id: request.project_id.clone(),
        stage: "verifying".into(),
        percent: 95,
        message: "Verificando integridad con ffprobe...".into(),
    });

    let verify_args = vec![
        "-v".into(),
        "quiet".into(),
        "-print_format".into(),
        "json".into(),
        "-show_format".into(),
        "-show_streams".into(),
        part_output.display().to_string(),
    ];
    let probe_stdout = match run_command_checked(
        &ffprobe_path,
        &verify_args,
        "No se pudo verificar el archivo .mka exportado con ffprobe.",
    )
    .await
    {
        Ok(out) => out,
        Err(err) => {
            let _ = fs::remove_file(&temp_encoded);
            let _ = fs::remove_file(&temp_ffmeta);
            let _ = fs::remove_file(&part_output);
            return Err(err);
        }
    };

    let inspection = match parse_ffprobe_inspection(&probe_stdout) {
        Ok(res) => res,
        Err(err) => {
            let _ = fs::remove_file(&temp_encoded);
            let _ = fs::remove_file(&temp_ffmeta);
            let _ = fs::remove_file(&part_output);
            return Err(err);
        }
    };

    if let Err(err) = fs::rename(&part_output, &output_path) {
        let _ = fs::remove_file(&temp_encoded);
        let _ = fs::remove_file(&temp_ffmeta);
        let _ = fs::remove_file(&part_output);
        return Err(AppError::IoError {
            message: "No se pudo mover el archivo .mka verificado a su ruta final.".into(),
            detail: Some(err.to_string()),
        });
    }

    let _ = fs::remove_file(&temp_encoded);
    let _ = fs::remove_file(&temp_ffmeta);

    let file_size_bytes = fs::metadata(&output_path).map(|m| m.len()).unwrap_or(0);
    let mut updated_cfg = config;
    updated_cfg.last_output_dir = output_path.parent().map(|p| p.display().to_string());
    let _ = cache.save_config(&updated_cfg);

    on_progress(ExportProgressEvent {
        project_id: request.project_id,
        stage: "verifying".into(),
        percent: 100,
        message: "Exportación completada.".into(),
    });

    Ok(ExportResult {
        output_path: output_path.display().to_string(),
        final_duration_ms: inspection.duration_ms,
        file_size_bytes,
        verified_schema: inspection.embedded_schema,
    })
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::{Path, PathBuf};
    use std::sync::atomic::{AtomicU64, Ordering};

    use super::{
        build_cut_filtergraph, build_remux_args, compute_keep_segments, export_mka_baked,
        opus_codec_args, parse_ffprobe_inspection, resolve_output_file_path, ExportRequest,
        DEFAULT_CROSSFADE_MS,
    };
    use crate::cache::{AudioPreset, CacheStore};
    use crate::engines::EngineResolver;
    use crate::timeline::TimelineMode;

    static TEST_COUNTER: AtomicU64 = AtomicU64::new(0);

    struct TempDir {
        path: PathBuf,
    }

    impl TempDir {
        fn new(prefix: &str) -> Self {
            let id = TEST_COUNTER.fetch_add(1, Ordering::Relaxed);
            let path = std::env::temp_dir().join(format!(
                "vozzbook_mux_{prefix}_{}_{}",
                std::process::id(),
                id
            ));
            fs::create_dir_all(&path).expect("Create temp test dir");
            Self { path }
        }
    }

    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.path);
        }
    }

    #[test]
    fn test_filters_and_ffmetadata_args_for_zero_one_and_multi_segments() {
        // Hermes cuts: [794000, 805000] and [1051000, 1144000] on 1144000ms
        let keep = compute_keep_segments(1_144_000, &[(794_000, 805_000), (1_051_000, 1_144_000)]);
        assert_eq!(keep, vec![(0, 794_000), (805_000, 1_051_000)]);

        let fg_none = build_cut_filtergraph(1_144_000, &[(0, 1_144_000)], DEFAULT_CROSSFADE_MS);
        assert!(fg_none.is_none());

        let fg_one = build_cut_filtergraph(1_144_000, &[(10_000, 1_144_000)], DEFAULT_CROSSFADE_MS)
            .expect("Single trimmed slice produces atrim filter");
        assert!(fg_one.contains("atrim=start=10.000:end=1144.000"));
        assert!(!fg_one.contains("acrossfade"));

        let fg_three = build_cut_filtergraph(
            100_000,
            &[(0, 20_000), (30_000, 60_000), (70_000, 95_000)],
            DEFAULT_CROSSFADE_MS,
        )
        .expect("Multi-slice produces acrossfade chain");
        assert!(fg_three.contains("acrossfade=d=0.035:c1=tri:c2=tri"));
        assert!(fg_three.ends_with("[aout]"));

        let args_default = opus_codec_args(AudioPreset::Enriched64kMono);
        assert!(args_default.windows(2).any(|w| w == ["-b:a", "64k"]));
        assert!(args_default.windows(2).any(|w| w == ["-ac", "1"]));
        assert!(args_default
            .windows(2)
            .any(|w| w == ["-application", "audio"]));

        let args_hifi = opus_codec_args(AudioPreset::Hifi96kStereo);
        assert!(args_hifi.windows(2).any(|w| w == ["-b:a", "96k"]));
        assert!(args_hifi.windows(2).any(|w| w == ["-ac", "2"]));

        let remux = build_remux_args(
            Path::new("enc.mka"),
            Path::new("meta.txt"),
            Some(Path::new("cover.jpg")),
            Path::new("out.mka.part"),
        );
        assert!(remux.windows(2).any(|w| w == ["-c:a", "copy"]));
        assert!(remux.windows(2).any(|w| w == ["-attach", "cover.jpg"]));
        assert!(remux.windows(2).any(|w| w == ["-f", "matroska"]));
    }

    #[test]
    fn test_pipeline_and_verify_ffprobe_inspection_and_destination_collision() {
        let baked_json =
            include_str!("../../../docs/contracts/examples/hermes-schema-baked-v1.json");
        let escaped_json = serde_json::to_string(&baked_json).expect("JSON string literal");

        let probe_json = format!(
            r#"{{
                "streams": [
                    {{ "index": 0, "codec_name": "opus", "codec_type": "audio" }},
                    {{ "index": 1, "codec_name": "mjpeg", "codec_type": "attachment", "tags": {{ "filename": "cover.jpg" }} }}
                ],
                "format": {{
                    "duration": "1040.000000",
                    "tags": {{
                        "VOZZBOOK_METADATA_JSON": {}
                    }}
                }}
            }}"#,
            escaped_json
        );

        let parsed = parse_ffprobe_inspection(&probe_json).expect("Valid ffprobe report");
        assert!(parsed.has_opus_audio);
        assert!(parsed.has_cover_attachment);
        assert_eq!(parsed.duration_ms, 1_040_000);
        assert_eq!(parsed.embedded_schema.timeline_mode, TimelineMode::Baked);
        assert!(parsed.embedded_schema.skip_segments.is_empty());

        let missing_attach = r#"{"streams":[{"codec_name":"opus","codec_type":"audio"}],"format":{"duration":"10.0","tags":{}}}"#;
        assert!(parse_ffprobe_inspection(missing_attach).is_err());

        let tmp = TempDir::new("collision");
        let existing = tmp.path.join("hermes.mka");
        fs::write(&existing, b"OLD").unwrap();
        let req = ExportRequest {
            project_id: "proj_1".into(),
            output_dir: tmp.path.display().to_string(),
            file_name: "hermes".into(),
            preset: AudioPreset::Enriched64kMono,
            overwrite_confirmed: false,
        };
        let err = resolve_output_file_path(&req).expect_err("Should reject unconfirmed overwrite");
        assert_eq!(err.code(), "DESTINATION_EXISTS");
    }

    #[tokio::test]
    async fn export_fails_cleanly_when_ffmpeg_or_ffprobe_is_missing() {
        let tmp = TempDir::new("missing_eng");
        let cache = CacheStore::with_root_dir(tmp.path.clone());
        let resolver = EngineResolver::with_search_dirs(vec![], vec![]);
        let req = ExportRequest {
            project_id: "proj_1".into(),
            output_dir: tmp.path.display().to_string(),
            file_name: "book.mka".into(),
            preset: AudioPreset::Enriched64kMono,
            overwrite_confirmed: true,
        };
        let err = export_mka_baked(&resolver, &cache, req, |_| {})
            .await
            .expect_err("Missing ffmpeg must return EngineNotFound");
        assert_eq!(err.code(), "ENGINE_NOT_FOUND");
    }
}
