use std::fs;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use specta::Type;
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;
use tokio::time::timeout;

use crate::cache::CacheStore;
use crate::engines::{EngineKind, EngineResolver};
use crate::error::AppError;
use crate::timeline::extract_youtube_video_id;

/// Builds `yt-dlp` arguments to download ONLY the video's thumbnail (`--skip-download --write-thumbnail`).
pub fn build_thumbnail_args(video_url: &str, project_dir: &Path) -> Vec<String> {
    let output_template = project_dir.join("raw_media.%(ext)s");
    vec![
        "--no-playlist".into(),
        "--skip-download".into(),
        "--write-thumbnail".into(),
        "--no-warnings".into(),
        "-o".into(),
        output_template.to_string_lossy().into_owned(),
        video_url.to_string(),
    ]
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct YoutubeMetadata {
    pub video_id: String,
    pub source_url: String,
    pub title: String,
    pub author: String,
    pub duration_ms: u64,
    pub thumbnail_url: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Deserialize, Serialize, Type)]
pub struct DownloadProgressEvent {
    pub project_id: String,
    pub stage: String,
    pub percent: f64,
    pub downloaded_bytes: Option<u64>,
    pub total_bytes: Option<u64>,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct DownloadedMediaPaths {
    pub raw_audio_rel_path: String,
    pub raw_thumbnail_rel_path: Option<String>,
}

/// Builds `yt-dlp` arguments for metadata-only inspection without playlist expansion.
pub fn build_analyze_args(video_url: &str) -> Vec<String> {
    vec![
        "--dump-json".into(),
        "--no-playlist".into(),
        "--skip-download".into(),
        "--no-warnings".into(),
        video_url.to_string(),
    ]
}

/// Parses `yt-dlp --dump-json` stdout into normalized `YoutubeMetadata`.
pub fn parse_ytdlp_dump_json(raw_json: &str) -> Result<YoutubeMetadata, AppError> {
    let val: Value =
        serde_json::from_str(raw_json).map_err(|err| AppError::EngineExecutionFailed {
            message: "No se pudo interpretar la respuesta JSON de yt-dlp.".into(),
            detail: Some(err.to_string()),
        })?;

    let video_id = val
        .get("id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| AppError::EngineExecutionFailed {
            message: "La respuesta de yt-dlp no incluyó el ID del video.".into(),
            detail: None,
        })?
        .to_string();

    let title = val
        .get("title")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("Sin título")
        .to_string();

    let author = val
        .get("channel")
        .or_else(|| val.get("uploader"))
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("Desconocido")
        .to_string();

    let duration_secs = val
        .get("duration")
        .and_then(Value::as_f64)
        .filter(|d| d.is_finite() && *d > 0.0)
        .ok_or_else(|| AppError::EngineExecutionFailed {
            message: "No se pudo obtener una duración válida del video.".into(),
            detail: None,
        })?;
    let duration_ms = (duration_secs * 1000.0).round() as u64;

    let source_url = val
        .get("webpage_url")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToString::to_string)
        .unwrap_or_else(|| format!("https://www.youtube.com/watch?v={video_id}"));

    let thumbnail_url = val
        .get("thumbnail")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToString::to_string);

    Ok(YoutubeMetadata {
        video_id,
        source_url,
        title,
        author,
        duration_ms,
        thumbnail_url,
    })
}

/// Builds `yt-dlp` arguments to fetch best Opus audio stream and thumbnail into `output_dir`.
pub fn build_download_args(video_url: &str, output_dir: &Path) -> Vec<String> {
    let out_template = output_dir.join("raw_media.%(ext)s");
    vec![
        "-f".into(),
        "bestaudio[acodec=opus]/bestaudio".into(),
        "--no-playlist".into(),
        "--write-thumbnail".into(),
        "--newline".into(),
        "--no-warnings".into(),
        "--progress-template".into(),
        "download:VB_DL|%(progress._percent_str)s|%(progress.downloaded_bytes)s|%(progress.total_bytes)s".into(),
        "-o".into(),
        out_template.display().to_string(),
        video_url.to_string(),
    ]
}

/// Parses either structured `VB_DL|...` or standard `[download]  42.5%` lines from `yt-dlp`.
pub fn parse_download_progress_line(project_id: &str, line: &str) -> Option<DownloadProgressEvent> {
    let trimmed = line.trim();
    if let Some(rest) = trimmed.strip_prefix("VB_DL|") {
        let parts: Vec<&str> = rest.split('|').collect();
        if parts.len() >= 3 {
            let pct = parts[0]
                .trim()
                .trim_end_matches('%')
                .trim()
                .parse::<f64>()
                .ok()?;
            let downloaded_bytes = parts[1].trim().parse::<u64>().ok();
            let total_bytes = parts[2].trim().parse::<u64>().ok();
            return Some(DownloadProgressEvent {
                project_id: project_id.to_string(),
                stage: "downloading".into(),
                percent: pct.clamp(0.0, 100.0),
                downloaded_bytes,
                total_bytes,
            });
        }
    }

    if let Some(after_tag) = trimmed.strip_prefix("[download]") {
        let pct_token = after_tag
            .split_whitespace()
            .find(|tok| tok.ends_with('%'))?;
        let pct = pct_token.trim_end_matches('%').parse::<f64>().ok()?;
        return Some(DownloadProgressEvent {
            project_id: project_id.to_string(),
            stage: "downloading".into(),
            percent: pct.clamp(0.0, 100.0),
            downloaded_bytes: None,
            total_bytes: None,
        });
    }

    None
}

fn resolve_yt_dlp(resolver: &EngineResolver, cache: &CacheStore) -> Result<PathBuf, AppError> {
    let config = cache.load_config()?;
    let custom = config
        .custom_engine_dir
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(PathBuf::from);
    resolver
        .resolve_binary_location(EngineKind::YtDlp, custom.as_deref())
        .map(|(path, _)| path)
        .ok_or_else(|| AppError::EngineNotFound {
            message:
                "No se encontró el motor yt-dlp. Configura engines/ antes de analizar o descargar."
                    .into(),
            detail: None,
        })
}

fn canonical_youtube_url(url: &str) -> Result<(String, String), AppError> {
    let video_id = extract_youtube_video_id(url).ok_or_else(|| AppError::InvalidYoutubeUrl {
        message: "La URL ingresada no corresponde a un video válido de YouTube.".into(),
        detail: Some(url.to_string()),
    })?;
    let canonical = format!("https://www.youtube.com/watch?v={video_id}");
    Ok((video_id, canonical))
}

/// Inspects YouTube video metadata using `yt-dlp --dump-json --no-playlist`.
pub async fn analyze_youtube_url(
    resolver: &EngineResolver,
    cache: &CacheStore,
    url: &str,
) -> Result<YoutubeMetadata, AppError> {
    let (_id, canonical_url) = canonical_youtube_url(url)?;
    let yt_dlp_path = resolve_yt_dlp(resolver, cache)?;

    let mut cmd = Command::new(yt_dlp_path);
    cmd.args(build_analyze_args(&canonical_url));
    #[cfg(windows)]
    {
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let output = timeout(Duration::from_secs(45), cmd.output())
        .await
        .map_err(|_| AppError::EngineExecutionFailed {
            message: "Tiempo de espera agotado al analizar el video con yt-dlp.".into(),
            detail: Some(canonical_url.clone()),
        })?
        .map_err(|err| AppError::EngineExecutionFailed {
            message: "No se pudo ejecutar yt-dlp para analizar el video.".into(),
            detail: Some(err.to_string()),
        })?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(AppError::EngineExecutionFailed {
            message: "yt-dlp no pudo obtener los metadatos del video.".into(),
            detail: (!stderr.is_empty()).then_some(stderr),
        });
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    parse_ytdlp_dump_json(&stdout)
}

/// Downloads only the original YouTube thumbnail into `cache/<project_id>/` without downloading audio.
pub async fn download_youtube_thumbnail(
    resolver: &EngineResolver,
    cache: &CacheStore,
    project_id: &str,
    url: &str,
) -> Result<Option<String>, AppError> {
    let (_id, canonical_url) = canonical_youtube_url(url)?;
    let yt_dlp_path = resolve_yt_dlp(resolver, cache)?;
    let project_dir = cache.project_dir(project_id)?;
    fs::create_dir_all(&project_dir).map_err(|err| AppError::IoError {
        message: "No se pudo preparar la carpeta del proyecto en caché.".into(),
        detail: Some(err.to_string()),
    })?;

    let mut cmd = Command::new(yt_dlp_path);
    cmd.args(build_thumbnail_args(&canonical_url, &project_dir));
    #[cfg(windows)]
    {
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let output = timeout(Duration::from_secs(30), cmd.output())
        .await
        .map_err(|_| AppError::EngineExecutionFailed {
            message: "Tiempo de espera agotado al descargar la miniatura con yt-dlp.".into(),
            detail: None,
        })?
        .map_err(|err| AppError::EngineExecutionFailed {
            message: "No se pudo ejecutar yt-dlp para descargar la miniatura.".into(),
            detail: Some(err.to_string()),
        })?;

    if !output.status.success() {
        return Ok(None);
    }

    Ok(find_thumbnail_file(&project_dir))
}

fn find_thumbnail_file(project_dir: &Path) -> Option<String> {
    let entries = fs::read_dir(project_dir).ok()?;
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        if !name.starts_with("raw_media.") {
            continue;
        }
        let ext = path
            .extension()
            .and_then(|e| e.to_str())
            .map(str::to_ascii_lowercase)
            .unwrap_or_default();
        if matches!(ext.as_str(), "webp" | "jpg" | "jpeg" | "png") {
            return Some(name.to_string());
        }
    }
    None
}

/// Downloads raw Opus audio and thumbnail into `cache/<project_id>/` streaming progress events.
pub async fn download_youtube_media<F>(
    resolver: &EngineResolver,
    cache: &CacheStore,
    project_id: &str,
    url: &str,
    mut on_progress: F,
) -> Result<DownloadedMediaPaths, AppError>
where
    F: FnMut(DownloadProgressEvent) + Send,
{
    let (_id, canonical_url) = canonical_youtube_url(url)?;
    let yt_dlp_path = resolve_yt_dlp(resolver, cache)?;
    let project_dir = cache.project_dir(project_id)?;
    fs::create_dir_all(&project_dir).map_err(|err| AppError::IoError {
        message: "No se pudo preparar la carpeta del proyecto en caché.".into(),
        detail: Some(err.to_string()),
    })?;

    let mut cmd = Command::new(yt_dlp_path);
    cmd.args(build_download_args(&canonical_url, &project_dir));
    cmd.stdout(Stdio::piped());
    cmd.stderr(Stdio::piped());
    #[cfg(windows)]
    {
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let mut child = cmd.spawn().map_err(|err| AppError::EngineExecutionFailed {
        message: "No se pudo iniciar la descarga con yt-dlp.".into(),
        detail: Some(err.to_string()),
    })?;

    let stderr_handle = child.stderr.take().map(|stderr| {
        tokio::spawn(async move {
            let mut reader = BufReader::new(stderr).lines();
            let mut collected = Vec::new();
            while let Ok(Some(line)) = reader.next_line().await {
                collected.push(line);
            }
            collected.join("\n")
        })
    });

    if let Some(stdout) = child.stdout.take() {
        let mut reader = BufReader::new(stdout).lines();
        while let Ok(Some(line)) = reader.next_line().await {
            if let Some(evt) = parse_download_progress_line(project_id, &line) {
                on_progress(evt);
            }
        }
    }

    let status = child
        .wait()
        .await
        .map_err(|err| AppError::EngineExecutionFailed {
            message: "Error esperando la finalización de yt-dlp.".into(),
            detail: Some(err.to_string()),
        })?;

    let stderr_text = match stderr_handle {
        Some(handle) => handle.await.unwrap_or_default(),
        None => String::new(),
    };

    if !status.success() {
        return Err(AppError::EngineExecutionFailed {
            message: "Falló la descarga del audio con yt-dlp.".into(),
            detail: (!stderr_text.trim().is_empty()).then_some(stderr_text),
        });
    }

    discover_downloaded_files(&project_dir)
}

fn discover_downloaded_files(project_dir: &Path) -> Result<DownloadedMediaPaths, AppError> {
    let entries = fs::read_dir(project_dir).map_err(|err| AppError::IoError {
        message: "No se pudo inspeccionar la carpeta de descarga en caché.".into(),
        detail: Some(err.to_string()),
    })?;

    let mut audio_rel: Option<String> = None;
    let mut thumb_rel: Option<String> = None;

    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        if !name.starts_with("raw_media.") {
            continue;
        }
        let ext = path
            .extension()
            .and_then(|e| e.to_str())
            .map(str::to_ascii_lowercase)
            .unwrap_or_default();

        if matches!(ext.as_str(), "webp" | "jpg" | "jpeg" | "png") {
            thumb_rel = Some(name.to_string());
        } else if matches!(
            ext.as_str(),
            "webm" | "opus" | "ogg" | "m4a" | "mp4" | "aac"
        ) {
            audio_rel = Some(name.to_string());
        }
    }

    let raw_audio_rel_path = audio_rel.ok_or_else(|| AppError::EngineExecutionFailed {
        message: "yt-dlp finalizó sin producir un archivo de audio en caché.".into(),
        detail: None,
    })?;

    Ok(DownloadedMediaPaths {
        raw_audio_rel_path,
        raw_thumbnail_rel_path: thumb_rel,
    })
}

#[cfg(test)]
mod tests {
    use std::path::Path;

    use super::{
        analyze_youtube_url, build_analyze_args, build_download_args, build_thumbnail_args,
        parse_download_progress_line, parse_ytdlp_dump_json,
    };
    use crate::cache::CacheStore;
    use crate::engines::EngineResolver;

    #[test]
    fn test_analyze_args_and_dump_json_parser() {
        let args = build_analyze_args("https://www.youtube.com/watch?v=8kiCDZc3rRQ&list=PL999");
        assert!(args.contains(&"--dump-json".to_string()));
        assert!(args.contains(&"--no-playlist".to_string()));
        assert!(args.contains(&"--skip-download".to_string()));

        let dump = r#"{
            "id": "8kiCDZc3rRQ",
            "webpage_url": "https://www.youtube.com/watch?v=8kiCDZc3rRQ",
            "title": "¿Evidencias Arqueológicas? - Hermes Trismegisto",
            "channel": "Laura Egiptología",
            "duration": 1144.2,
            "thumbnail": "https://i.ytimg.com/vi/8kiCDZc3rRQ/maxresdefault.jpg"
        }"#;

        let meta = parse_ytdlp_dump_json(dump).expect("Should parse yt-dlp metadata");
        assert_eq!(meta.video_id, "8kiCDZc3rRQ");
        assert_eq!(meta.author, "Laura Egiptología");
        assert_eq!(meta.duration_ms, 1_144_200);
        assert!(meta.thumbnail_url.is_some());
    }

    #[tokio::test]
    async fn test_analyze_rejects_non_youtube_urls_early() {
        let cache = CacheStore::with_root_dir(std::env::temp_dir().join("vozzbook_unused"));
        let resolver = EngineResolver::with_search_dirs(vec![], vec![]);
        let err = analyze_youtube_url(&resolver, &cache, "https://vimeo.com/12345")
            .await
            .expect_err("Non-youtube URL must be rejected");
        assert_eq!(err.code(), "INVALID_YOUTUBE_URL");
    }

    #[test]
    fn test_download_args_and_progress_line_parser() {
        let args = build_download_args(
            "https://www.youtube.com/watch?v=8kiCDZc3rRQ",
            Path::new("C:\\cache\\proj_1"),
        );
        assert!(args.contains(&"--no-playlist".to_string()));
        assert!(args.contains(&"--write-thumbnail".to_string()));
        assert!(args.contains(&"--newline".to_string()));
        assert!(args
            .iter()
            .any(|a| a.contains("bestaudio[acodec=opus]/bestaudio")));

        let structured = parse_download_progress_line("proj_1", "VB_DL|42.5|1048576|2467237")
            .expect("Parse structured progress");
        assert_eq!(structured.project_id, "proj_1");
        assert!((structured.percent - 42.5).abs() < 0.01);
        assert_eq!(structured.downloaded_bytes, Some(1_048_576));
        assert_eq!(structured.total_bytes, Some(2_467_237));

        let fallback = parse_download_progress_line(
            "proj_1",
            "[download]  75.0% of   10.00MiB at  2.00MiB/s ETA 00:02",
        )
        .expect("Parse standard yt-dlp line");
        assert!((fallback.percent - 75.0).abs() < 0.01);
    }

    #[test]
    fn test_thumbnail_args_only_fetches_thumbnail_without_playlist() {
        let args = build_thumbnail_args(
            "https://www.youtube.com/watch?v=8kiCDZc3rRQ",
            Path::new("C:\\cache\\yt_8kiCDZc3rRQ"),
        );
        assert!(args.contains(&"--no-playlist".to_string()));
        assert!(args.contains(&"--skip-download".to_string()));
        assert!(args.contains(&"--write-thumbnail".to_string()));
    }
}
