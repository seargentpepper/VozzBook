use std::collections::HashMap;
use std::fs;
use std::io::{self, BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::ExitCode;

use clap::{Args, Parser, Subcommand, ValueEnum};

use vozzbook_studio_lib::cache::{current_iso8601_utc, AudioPreset, CacheStore, ProjectDocument};
use vozzbook_studio_lib::cover::process_cover_image;
use vozzbook_studio_lib::engines::{EngineBinaryStatus, EngineResolver, EngineSource};
use vozzbook_studio_lib::ingest::{analyze_youtube_url, download_youtube_media};
use vozzbook_studio_lib::muxer::{export_mka_baked, ExportRequest};
use vozzbook_studio_lib::timeline::{
    compile_order_to_raw, compute_effective_duration_ms, extract_youtube_video_id,
    merge_active_intervals, parse_order_json, parse_timestamp_to_ms, validate_schema, MediaSource,
    SchemaChapter, SchemaMedia, SchemaSkipSegment, SchemaSubchapter, SchemaV1, SkipAction,
    SkipCategory, TimelineMode,
};
use vozzbook_studio_lib::AppError;

#[derive(Debug, Parser)]
#[command(
    name = "vozzbook-cli",
    version,
    about = "Interfaz de línea de comandos para VozzBook Studio (.mka / Opus)"
)]
struct Cli {
    #[command(subcommand)]
    command: TopCommand,
}

#[derive(Debug, Subcommand)]
enum TopCommand {
    /// Diagnostica o configura la carpeta de motores externos (yt-dlp, ffmpeg, ffprobe).
    Engines {
        #[command(subcommand)]
        action: EnginesCommand,
    },
    /// Valida y previsualiza una Orden JSON (order_version: "1.0") desde archivo.
    Parse {
        /// Ruta del archivo .json, .txt o .md con la orden LLM.
        file: PathBuf,
    },
    /// Ejecuta ingesta, caché raw, portada 1:1, recorte físico y exportación .mka baked.
    Build(BuildArgs),
    /// Modo demo interactivo paso a paso (A -> B -> C) sin necesidad de escribir JSON.
    Wizard,
    /// Lista o limpia proyectos en la caché local semicruda.
    Cache {
        #[command(subcommand)]
        action: CacheCommand,
    },
}

#[derive(Debug, Subcommand)]
enum EnginesCommand {
    /// Verifica disponibilidad, origen y versión de yt-dlp, ffmpeg y ffprobe.
    Check,
    /// Configura o limpia la carpeta personalizada de motores en config.json.
    SetDir {
        /// Ruta a la carpeta con los binarios externos.
        path: Option<String>,
        /// Limpia la ruta personalizada para volver a engines/ -> PATH.
        #[arg(long)]
        clear: bool,
    },
}

#[derive(Debug, Subcommand)]
enum CacheCommand {
    /// Lista los proyectos recientes en caché.
    List,
    /// Elimina un proyecto específico de la caché por su project_id.
    Delete { project_id: String },
    /// Vacía por completo la carpeta cache/ (no afecta archivos .mka exportados).
    Clear,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, ValueEnum)]
enum CliPreset {
    #[value(name = "enriched_64k_mono")]
    Enriched64kMono,
    #[value(name = "compact_48k_mono")]
    Compact48kMono,
    #[value(name = "hifi_96k_stereo")]
    Hifi96kStereo,
}

impl From<CliPreset> for AudioPreset {
    fn from(value: CliPreset) -> Self {
        match value {
            CliPreset::Enriched64kMono => Self::Enriched64kMono,
            CliPreset::Compact48kMono => Self::Compact48kMono,
            CliPreset::Hifi96kStereo => Self::Hifi96kStereo,
        }
    }
}

#[derive(Debug, Args)]
struct BuildArgs {
    /// Archivo con Orden JSON (order_version: "1.0").
    #[arg(long, conflicts_with_all = ["url", "from_cache"])]
    order: Option<PathBuf>,
    /// URL individual de YouTube (sin capítulos predefinidos).
    #[arg(long, conflicts_with_all = ["order", "from_cache"])]
    url: Option<String>,
    /// Re-exporta un proyecto ya guardado en caché sin volver a descargar.
    #[arg(long, value_name = "PROJECT_ID", conflicts_with_all = ["order", "url"])]
    from_cache: Option<String>,
    /// Carpeta de destino para el archivo .mka exportado.
    #[arg(long, default_value = ".")]
    out: PathBuf,
    /// Nombre del archivo .mka de salida.
    #[arg(long)]
    name: Option<String>,
    /// Perfil Opus enriquecido para la exportación baked.
    #[arg(long, value_enum, default_value_t = CliPreset::Enriched64kMono)]
    preset: CliPreset,
    /// Imagen alternativa (.jpg/.png/.webp) para portada 1:1 (1000x1000 px).
    #[arg(long)]
    cover: Option<PathBuf>,
    /// IDs de skip_segments a conservar (no cortar físicamente). Repetible.
    #[arg(long = "keep-skip", value_name = "SKIP_ID")]
    keep_skip: Vec<String>,
    /// Sobrescribe el archivo .mka destino si ya existe.
    #[arg(long)]
    overwrite: bool,
}

#[tokio::main]
async fn main() -> ExitCode {
    let cli = Cli::parse();
    match run_cli(cli).await {
        Ok(()) => ExitCode::SUCCESS,
        Err(err) => {
            eprintln!("Error {err}");
            ExitCode::from(1)
        }
    }
}

async fn run_cli(cli: Cli) -> Result<(), AppError> {
    let cache = CacheStore::default_system()?;
    let resolver = EngineResolver::default_for_app(&cache);

    match cli.command {
        TopCommand::Engines { action } => handle_engines(action, &resolver, &cache).await,
        TopCommand::Parse { file } => handle_parse(&file),
        TopCommand::Build(args) => handle_build(args, &resolver, &cache).await,
        TopCommand::Wizard => handle_wizard(&resolver, &cache).await,
        TopCommand::Cache { action } => handle_cache(action, &cache),
    }
}

async fn handle_engines(
    action: EnginesCommand,
    resolver: &EngineResolver,
    cache: &CacheStore,
) -> Result<(), AppError> {
    match action {
        EnginesCommand::Check => {
            let report = resolver.check_engines(cache).await?;
            println!("engines_dir: {}", report.resolved_engines_dir);
            print_engine_status("yt-dlp", &report.yt_dlp);
            print_engine_status("ffmpeg", &report.ffmpeg);
            print_engine_status("ffprobe", &report.ffprobe);
            Ok(())
        }
        EnginesCommand::SetDir { path, clear } => {
            let next_dir = if clear {
                None
            } else {
                Some(path.ok_or_else(|| AppError::IoError {
                    message: "Debes indicar una ruta o pasar --clear.".into(),
                    detail: None,
                })?)
            };
            let report = resolver.set_custom_engine_dir(cache, next_dir).await?;
            println!("Configuración actualizada.");
            print_engine_status("yt-dlp", &report.yt_dlp);
            print_engine_status("ffmpeg", &report.ffmpeg);
            print_engine_status("ffprobe", &report.ffprobe);
            Ok(())
        }
    }
}

fn print_engine_status(name: &str, status: &EngineBinaryStatus) {
    let source = match status.source {
        EngineSource::Custom => "custom",
        EngineSource::EnginesDir => "engines/",
        EngineSource::Path => "PATH",
        EngineSource::Missing => "missing",
    };
    let version = status.version.as_deref().unwrap_or("-");
    let state = if status.available { "OK" } else { "FALTA" };
    println!(
        "  {name:<8} [{state}]  version={version}  origen={source}  ruta={}",
        status.path.as_deref().unwrap_or("-")
    );
}

fn handle_parse(file: &PathBuf) -> Result<(), AppError> {
    let raw = fs::read_to_string(file).map_err(|err| AppError::IoError {
        message: "No se pudo leer el archivo de orden.".into(),
        detail: Some(err.to_string()),
    })?;
    let order = parse_order_json(&raw)?;
    let video_id =
        extract_youtube_video_id(&order.source_url).ok_or_else(|| AppError::InvalidYoutubeUrl {
            message: "La URL dentro de la Orden JSON no corresponde a un video válido de YouTube."
                .into(),
            detail: Some(order.source_url.clone()),
        })?;

    println!("Orden v{} válida", order.order_version);
    println!("  video_id      : {video_id}");
    println!("  title         : {}", order.media.title);
    println!("  author        : {}", order.media.author);
    println!("  chapters      : {}", order.chapters.len());
    println!("  skip_segments : {}", order.skip_segments.len());
    Ok(())
}

async fn handle_build(
    args: BuildArgs,
    resolver: &EngineResolver,
    cache: &CacheStore,
) -> Result<(), AppError> {
    let mut doc = if let Some(ref project_id) = args.from_cache {
        println!("[1/5] Cargando proyecto desde caché ({project_id})...");
        cache.load_project(project_id)?
    } else if let Some(ref order_path) = args.order {
        let raw = fs::read_to_string(order_path).map_err(|err| AppError::IoError {
            message: "No se pudo leer el archivo de orden.".into(),
            detail: Some(err.to_string()),
        })?;
        let mut order = parse_order_json(&raw)?;
        println!("[1/5] Analizando metadatos de YouTube...");
        let meta = analyze_youtube_url(resolver, cache, &order.source_url).await?;
        println!(
            "      Video {} — duración real: {} ({} ms)",
            meta.video_id,
            format_ms(meta.duration_ms),
            meta.duration_ms
        );
        if order.media.title.trim().is_empty() {
            order.media.title = meta.title.clone();
        }
        if order.media.author.trim().is_empty() {
            order.media.author = meta.author.clone();
        }

        let compiled = compile_order_to_raw(&order, meta.duration_ms)?;
        let mut skip_enabled = HashMap::with_capacity(compiled.skip_segments.len());
        for seg in &compiled.skip_segments {
            skip_enabled.insert(seg.id.clone(), true);
        }

        let project_id = format!("yt_{}", meta.video_id);
        let existing = cache.load_project(&project_id).ok();
        let validation_issues = validate_schema(&compiled);

        let next_doc = ProjectDocument {
            project_id,
            schema: compiled,
            skip_enabled,
            media_cached: existing.as_ref().map(|p| p.media_cached).unwrap_or(false),
            raw_audio_rel_path: existing.as_ref().and_then(|p| p.raw_audio_rel_path.clone()),
            raw_thumbnail_rel_path: existing
                .as_ref()
                .and_then(|p| p.raw_thumbnail_rel_path.clone()),
            processed_cover_rel_path: existing
                .as_ref()
                .and_then(|p| p.processed_cover_rel_path.clone()),
            cover_crop: existing.and_then(|p| p.cover_crop),
            updated_at_iso: current_iso8601_utc(),
            validation_issues,
        };
        cache.save_project(&next_doc)?;
        next_doc
    } else if let Some(ref url) = args.url {
        println!("[1/5] Analizando URL de YouTube...");
        let meta = analyze_youtube_url(resolver, cache, url).await?;
        let schema = SchemaV1 {
            schema_version: "1.0".into(),
            timeline_mode: TimelineMode::Raw,
            media: SchemaMedia {
                source: MediaSource::Youtube,
                source_id: meta.video_id.clone(),
                source_url: meta.source_url,
                title: meta.title,
                author: meta.author,
                language: "es".into(),
                duration_ms: meta.duration_ms,
                effective_duration_ms: meta.duration_ms,
            },
            chapters: Vec::new(),
            skip_segments: Vec::new(),
        };
        let project_id = format!("yt_{}", meta.video_id);
        let existing = cache.load_project(&project_id).ok();
        let next_doc = ProjectDocument {
            project_id,
            schema,
            skip_enabled: HashMap::new(),
            media_cached: existing.as_ref().map(|p| p.media_cached).unwrap_or(false),
            raw_audio_rel_path: existing.as_ref().and_then(|p| p.raw_audio_rel_path.clone()),
            raw_thumbnail_rel_path: existing
                .as_ref()
                .and_then(|p| p.raw_thumbnail_rel_path.clone()),
            processed_cover_rel_path: existing
                .as_ref()
                .and_then(|p| p.processed_cover_rel_path.clone()),
            cover_crop: existing.and_then(|p| p.cover_crop),
            updated_at_iso: current_iso8601_utc(),
            validation_issues: Vec::new(),
        };
        cache.save_project(&next_doc)?;
        next_doc
    } else {
        return Err(AppError::IoError {
            message: "Debes indicar --order <archivo>, --url <url> o --from-cache <project_id>."
                .into(),
            detail: None,
        });
    };

    if !doc.validation_issues.is_empty() {
        for issue in &doc.validation_issues {
            eprintln!("  [{}] {}: {}", issue.code, issue.target_id, issue.message);
        }
        return Err(AppError::TimelineValidation {
            message: "Existen conflictos temporales sin resolver en la orden.".into(),
            detail: Some(format!("{} conflictos", doc.validation_issues.len())),
        });
    }

    if !args.keep_skip.is_empty() {
        for skip_id in &args.keep_skip {
            doc.skip_enabled.insert(skip_id.clone(), false);
        }
        doc.updated_at_iso = current_iso8601_utc();
        cache.save_project(&doc)?;
    }

    let file_name = args
        .name
        .unwrap_or_else(|| sanitize_filename(&doc.schema.media.title));

    download_and_export(
        &mut doc,
        resolver,
        cache,
        args.cover.as_deref(),
        &args.out,
        file_name,
        args.preset.into(),
        args.overwrite,
    )
    .await
}

#[allow(clippy::too_many_arguments)]
async fn download_and_export(
    doc: &mut ProjectDocument,
    resolver: &EngineResolver,
    cache: &CacheStore,
    custom_cover: Option<&Path>,
    out_dir: &Path,
    file_name: String,
    preset: AudioPreset,
    overwrite: bool,
) -> Result<(), AppError> {
    let project_dir = cache.project_dir(&doc.project_id)?;
    let has_cached_audio = doc
        .raw_audio_rel_path
        .as_deref()
        .map(|rel| project_dir.join(rel).is_file())
        .unwrap_or(false);

    if !has_cached_audio {
        println!(
            "[2/5] Descargando stream Opus original y miniatura en caché ({})...",
            doc.project_id
        );
        let mut last_pct: i32 = -1;
        let paths = download_youtube_media(
            resolver,
            cache,
            &doc.project_id,
            &doc.schema.media.source_url,
            |evt| {
                let pct = evt.percent.round() as i32;
                if pct >= last_pct + 10 || pct == 100 {
                    last_pct = pct;
                    println!("      descargando: {pct}%");
                }
            },
        )
        .await?;
        doc.media_cached = true;
        doc.raw_audio_rel_path = Some(paths.raw_audio_rel_path);
        doc.raw_thumbnail_rel_path = paths.raw_thumbnail_rel_path;
        doc.updated_at_iso = current_iso8601_utc();
        cache.save_project(doc)?;
    } else {
        println!(
            "[2/5] Audio semicrudo ya presente en caché ({}).",
            doc.project_id
        );
    }

    if let Some(cover_path) = custom_cover {
        println!("[3/5] Procesando portada personalizada 1:1 (1000x1000 px)...");
        let dst = project_dir.join("cover.jpg");
        process_cover_image(cover_path, &dst, None).await?;
        doc.processed_cover_rel_path = Some("cover.jpg".into());
        doc.updated_at_iso = current_iso8601_utc();
        cache.save_project(doc)?;
    }

    println!("[4/5] Exportando .mka baked...");
    let result = export_mka_baked(
        resolver,
        cache,
        ExportRequest {
            project_id: doc.project_id.clone(),
            output_dir: out_dir.display().to_string(),
            file_name,
            preset,
            overwrite_confirmed: overwrite,
        },
        |evt| {
            println!("      [{} {}%] {}", evt.stage, evt.percent, evt.message);
        },
    )
    .await?;

    println!(
        "[5/5] Listo: {} (duración final: {}, tamaño: {} bytes)",
        result.output_path,
        format_ms(result.final_duration_ms),
        result.file_size_bytes
    );
    Ok(())
}

async fn handle_wizard(resolver: &EngineResolver, cache: &CacheStore) -> Result<(), AppError> {
    let stdin = io::stdin();
    let mut reader = BufReader::new(stdin.lock());
    let mut writer = io::stdout();

    writeln!(
        writer,
        "=== VozzBook Studio — Asistente Demo Interactivo (sin JSON) ==="
    )
    .map_err(io_err)?;
    writeln!(writer, "Paso A: Fuente de YouTube").map_err(io_err)?;

    let url = loop {
        let raw = prompt_line(&mut reader, &mut writer, "Pega la URL de YouTube: ")?;
        if extract_youtube_video_id(&raw).is_some() {
            break raw;
        }
        writeln!(
            writer,
            "  URL no válida. Ejemplo: https://www.youtube.com/watch?v=8kiCDZc3rRQ"
        )
        .map_err(io_err)?;
    };

    writeln!(writer, "Analizando metadatos remotos con yt-dlp...").map_err(io_err)?;
    let meta = analyze_youtube_url(resolver, cache, &url).await?;
    writeln!(
        writer,
        "Detectado: '{}' ({}) — Duración: {}",
        meta.title,
        meta.author,
        format_ms(meta.duration_ms)
    )
    .map_err(io_err)?;

    writeln!(
        writer,
        "\nPaso B: Construcción guiada (Enter conserva el valor sugerido)"
    )
    .map_err(io_err)?;
    let title = prompt_with_default(&mut reader, &mut writer, "Título", &meta.title)?;
    let author = prompt_with_default(&mut reader, &mut writer, "Autor / Canal", &meta.author)?;
    let language = prompt_with_default(&mut reader, &mut writer, "Idioma (ISO 639-1)", "es")?;

    let mut chapters = prompt_chapters_wizard(&mut reader, &mut writer, meta.duration_ms)?;
    let skip_segments = prompt_skips_wizard(&mut reader, &mut writer, &mut chapters)?;

    let mut skip_enabled = HashMap::with_capacity(skip_segments.len());
    for seg in &skip_segments {
        skip_enabled.insert(seg.id.clone(), true);
    }

    let merged_cuts = merge_active_intervals(&skip_segments, Some(&skip_enabled), meta.duration_ms);
    let effective_duration_ms = compute_effective_duration_ms(meta.duration_ms, &merged_cuts);

    let schema = SchemaV1 {
        schema_version: "1.0".into(),
        timeline_mode: TimelineMode::Raw,
        media: SchemaMedia {
            source: MediaSource::Youtube,
            source_id: meta.video_id.clone(),
            source_url: meta.source_url,
            title,
            author,
            language,
            duration_ms: meta.duration_ms,
            effective_duration_ms,
        },
        chapters,
        skip_segments,
    };

    let validation_issues = validate_schema(&schema);
    let project_id = format!("yt_{}", meta.video_id);
    let existing = cache.load_project(&project_id).ok();
    let mut doc = ProjectDocument {
        project_id: project_id.clone(),
        schema,
        skip_enabled,
        media_cached: existing.as_ref().map(|p| p.media_cached).unwrap_or(false),
        raw_audio_rel_path: existing.as_ref().and_then(|p| p.raw_audio_rel_path.clone()),
        raw_thumbnail_rel_path: existing
            .as_ref()
            .and_then(|p| p.raw_thumbnail_rel_path.clone()),
        processed_cover_rel_path: existing
            .as_ref()
            .and_then(|p| p.processed_cover_rel_path.clone()),
        cover_crop: existing.and_then(|p| p.cover_crop),
        updated_at_iso: current_iso8601_utc(),
        validation_issues,
    };
    cache.save_project(&doc)?;

    let saved_ms = doc
        .schema
        .media
        .duration_ms
        .saturating_sub(doc.schema.media.effective_duration_ms);
    writeln!(
        writer,
        "\nBorrador guardado en caché ({project_id}): {} capítulos, {} omisiones (-{}), duración final estimada: {}",
        doc.schema.chapters.len(),
        doc.schema.skip_segments.len(),
        format_ms(saved_ms),
        format_ms(doc.schema.media.effective_duration_ms)
    )
    .map_err(io_err)?;

    if !doc.validation_issues.is_empty() {
        writeln!(writer, "Conflictos detectados (corrige antes de exportar):").map_err(io_err)?;
        for issue in &doc.validation_issues {
            writeln!(
                writer,
                "  - [{}] {}: {}",
                issue.code, issue.target_id, issue.message
            )
            .map_err(io_err)?;
        }
        return Err(AppError::TimelineValidation {
            message: "El borrador tiene conflictos temporales.".into(),
            detail: Some(format!("{} conflictos", doc.validation_issues.len())),
        });
    }

    writeln!(writer, "\nPaso C: Exportación .mka baked").map_err(io_err)?;
    let export_now = prompt_with_default(
        &mut reader,
        &mut writer,
        "¿Descargar y exportar ahora a .mka? (S/n)",
        "S",
    )?;
    if export_now.eq_ignore_ascii_case("n") {
        writeln!(
            writer,
            "Proyecto conservado en caché. Puedes exportarlo luego con: vozzbook-cli build --from-cache {project_id}"
        )
        .map_err(io_err)?;
        return Ok(());
    }

    let out_str = prompt_with_default(&mut reader, &mut writer, "Carpeta de salida", "./salida")?;
    let default_name = sanitize_filename(&doc.schema.media.title);
    let file_name = prompt_with_default(&mut reader, &mut writer, "Nombre .mka", &default_name)?;
    let preset_choice = prompt_with_default(
        &mut reader,
        &mut writer,
        "Calidad Opus [1=64k mono, 2=48k mono, 3=96k estéreo]",
        "1",
    )?;
    let preset = parse_preset_choice(&preset_choice);
    let cover_input = prompt_line(
        &mut reader,
        &mut writer,
        "Portada personalizada (.jpg/.png/.webp, Enter para usar miniatura YouTube): ",
    )?;
    let custom_cover = (!cover_input.is_empty()).then(|| PathBuf::from(cover_input));

    download_and_export(
        &mut doc,
        resolver,
        cache,
        custom_cover.as_deref(),
        Path::new(&out_str),
        file_name,
        preset,
        false,
    )
    .await
}

fn prompt_chapters_wizard<R: BufRead, W: Write>(
    reader: &mut R,
    writer: &mut W,
    duration_ms: u64,
) -> Result<Vec<SchemaChapter>, AppError> {
    writeln!(writer, "\n[Capítulos] Deja el inicio vacío para finalizar.").map_err(io_err)?;
    let mut raw_chapters: Vec<(String, u64, String, Vec<SchemaSubchapter>)> = Vec::new();

    loop {
        let ch_num = raw_chapters.len() + 1;
        let prompt = format!("  Capítulo {ch_num} — Inicio (HH:MM:SS o MM:SS, Enter=fin): ");
        let start_str = prompt_line(reader, writer, &prompt)?;
        if start_str.is_empty() {
            break;
        }

        let start_ms = match parse_timestamp_to_ms(&start_str) {
            Ok(ms) => ms,
            Err(err) => {
                writeln!(writer, "    ! {}", err.message()).map_err(io_err)?;
                continue;
            }
        };

        let title = loop {
            let t = prompt_line(reader, writer, &format!("  Capítulo {ch_num} — Título: "))?;
            if !t.is_empty() {
                break t;
            }
            writeln!(writer, "    ! El título no puede estar vacío.").map_err(io_err)?;
        };

        let add_subs =
            prompt_with_default(reader, writer, "    ¿Agregar subcapítulos? (s/N)", "N")?;
        let mut subchapters = Vec::new();
        if add_subs.eq_ignore_ascii_case("s") || add_subs.eq_ignore_ascii_case("si") {
            loop {
                let sub_num = subchapters.len() + 1;
                let sub_start_str = prompt_line(
                    reader,
                    writer,
                    &format!("      Subcapítulo {ch_num}.{sub_num} — Inicio (Enter=fin): "),
                )?;
                if sub_start_str.is_empty() {
                    break;
                }
                let sub_ms = match parse_timestamp_to_ms(&sub_start_str) {
                    Ok(ms) => ms,
                    Err(err) => {
                        writeln!(writer, "        ! {}", err.message()).map_err(io_err)?;
                        continue;
                    }
                };
                let sub_title = prompt_line(
                    reader,
                    writer,
                    &format!("      Subcapítulo {ch_num}.{sub_num} — Título: "),
                )?;
                if sub_title.is_empty() {
                    writeln!(writer, "        ! Subcapítulo omitido por título vacío.")
                        .map_err(io_err)?;
                    continue;
                }
                subchapters.push(SchemaSubchapter {
                    id: format!("ch_{:02}_{:02}", ch_num, sub_num),
                    start_ms: sub_ms,
                    title: sub_title,
                });
            }
        }

        raw_chapters.push((format!("ch_{:02}", ch_num), start_ms, title, subchapters));
    }

    let total = raw_chapters.len();
    let mut chapters = Vec::with_capacity(total);
    for (idx, (id, start_ms, title, subchapters)) in raw_chapters.iter().enumerate() {
        let end_ms = if idx + 1 < total {
            raw_chapters[idx + 1].1
        } else {
            duration_ms
        };
        chapters.push(SchemaChapter {
            id: id.clone(),
            start_ms: *start_ms,
            end_ms,
            title: title.clone(),
            subchapters: subchapters.clone(),
        });
    }

    Ok(chapters)
}

fn prompt_skips_wizard<R: BufRead, W: Write>(
    reader: &mut R,
    writer: &mut W,
    chapters: &mut [SchemaChapter],
) -> Result<Vec<SchemaSkipSegment>, AppError> {
    writeln!(
        writer,
        "\n[Segmentos a omitir] Deja el inicio vacío para finalizar."
    )
    .map_err(io_err)?;
    let mut skips = Vec::new();

    loop {
        let idx = skips.len() + 1;
        let start_str = prompt_line(
            reader,
            writer,
            &format!("  Omisión {idx} — Inicio (HH:MM:SS o MM:SS, Enter=fin): "),
        )?;
        if start_str.is_empty() {
            break;
        }
        let start_ms = match parse_timestamp_to_ms(&start_str) {
            Ok(ms) => ms,
            Err(err) => {
                writeln!(writer, "    ! {}", err.message()).map_err(io_err)?;
                continue;
            }
        };

        let end_str = prompt_line(reader, writer, &format!("  Omisión {idx} — Fin: "))?;
        let end_ms = match parse_timestamp_to_ms(&end_str) {
            Ok(ms) => ms,
            Err(err) => {
                writeln!(writer, "    ! {}", err.message()).map_err(io_err)?;
                continue;
            }
        };

        let cat_choice = prompt_with_default(
            reader,
            writer,
            "    Categoría [1=intro, 2=sponsor, 3=self_promo, 4=outro]",
            "2",
        )?;
        let category = parse_category_choice(&cat_choice);

        let default_action_str = if category == SkipCategory::Outro {
            "2"
        } else {
            "1"
        };
        let act_choice = prompt_with_default(
            reader,
            writer,
            "    Acción [1=SKIP, 2=END_PLAYBACK]",
            default_action_str,
        )?;
        let default_action = parse_action_choice(&act_choice);

        let reason =
            prompt_with_default(reader, writer, "    Motivo", "Segmento comercial o relleno")?;

        skips.push(SchemaSkipSegment {
            id: format!("skip_{:02}", idx),
            start_ms,
            end_ms,
            category,
            default_action,
            reason,
        });
    }

    if let Some(last_ch) = chapters.last_mut() {
        if let Some(end_seg) = skips
            .iter()
            .find(|s| s.default_action == SkipAction::EndPlayback && s.start_ms > last_ch.start_ms)
        {
            last_ch.end_ms = end_seg.start_ms;
        }
    }

    Ok(skips)
}

fn prompt_line<R: BufRead, W: Write>(
    reader: &mut R,
    writer: &mut W,
    label: &str,
) -> Result<String, AppError> {
    write!(writer, "{label}").map_err(io_err)?;
    writer.flush().map_err(io_err)?;
    let mut line = String::new();
    reader.read_line(&mut line).map_err(io_err)?;
    Ok(line.trim().to_string())
}

fn prompt_with_default<R: BufRead, W: Write>(
    reader: &mut R,
    writer: &mut W,
    label: &str,
    default_val: &str,
) -> Result<String, AppError> {
    let prompt = format!("{label} [{default_val}]: ");
    let val = prompt_line(reader, writer, &prompt)?;
    if val.is_empty() {
        Ok(default_val.to_string())
    } else {
        Ok(val)
    }
}

fn parse_category_choice(choice: &str) -> SkipCategory {
    match choice.trim().to_ascii_lowercase().as_str() {
        "1" | "intro" => SkipCategory::Intro,
        "3" | "self_promo" => SkipCategory::SelfPromo,
        "4" | "outro" => SkipCategory::Outro,
        _ => SkipCategory::Sponsor,
    }
}

fn parse_action_choice(choice: &str) -> SkipAction {
    match choice.trim().to_ascii_lowercase().as_str() {
        "2" | "end_playback" => SkipAction::EndPlayback,
        _ => SkipAction::Skip,
    }
}

fn parse_preset_choice(choice: &str) -> AudioPreset {
    match choice.trim() {
        "2" => AudioPreset::Compact48kMono,
        "3" => AudioPreset::Hifi96kStereo,
        _ => AudioPreset::Enriched64kMono,
    }
}

fn io_err(err: io::Error) -> AppError {
    AppError::IoError {
        message: "Error de lectura/escritura en consola.".into(),
        detail: Some(err.to_string()),
    }
}

fn handle_cache(action: CacheCommand, cache: &CacheStore) -> Result<(), AppError> {
    match action {
        CacheCommand::List => {
            let items = cache.list_recent_projects()?;
            if items.is_empty() {
                println!(
                    "No hay proyectos en caché ({}).",
                    cache.cache_dir().display()
                );
                return Ok(());
            }
            println!("Caché ({}):", cache.cache_dir().display());
            for item in items {
                println!(
                    "  {} | {} | {} -> {} | cached={} | {}",
                    item.project_id,
                    item.title,
                    format_ms(item.duration_ms),
                    format_ms(item.effective_duration_ms),
                    item.media_cached,
                    item.updated_at_iso
                );
            }
            Ok(())
        }
        CacheCommand::Delete { project_id } => {
            cache.delete_project(&project_id)?;
            println!("Proyecto '{project_id}' eliminado de caché.");
            Ok(())
        }
        CacheCommand::Clear => {
            cache.clear_all_projects()?;
            println!("Caché vaciada.");
            Ok(())
        }
    }
}

fn format_ms(ms: u64) -> String {
    let total_secs = ms / 1000;
    let h = total_secs / 3600;
    let m = (total_secs % 3600) / 60;
    let s = total_secs % 60;
    format!("{h:02}:{m:02}:{s:02}")
}

fn sanitize_filename(title: &str) -> String {
    let cleaned: String = title
        .chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            other => other,
        })
        .collect();
    let trimmed = cleaned.trim();
    if trimmed.is_empty() {
        "audiobook.mka".into()
    } else {
        format!("{trimmed}.mka")
    }
}

#[cfg(test)]
mod tests {
    use std::io::Cursor;

    use clap::Parser;
    use vozzbook_studio_lib::timeline::{SkipAction, SkipCategory};

    use super::{
        prompt_chapters_wizard, prompt_skips_wizard, sanitize_filename, CacheCommand, Cli,
        CliPreset, EnginesCommand, TopCommand,
    };

    #[test]
    fn parses_all_documented_cli_subcommands() {
        let cli_engines = Cli::parse_from(["vozzbook-cli", "engines", "check"]);
        assert!(matches!(
            cli_engines.command,
            TopCommand::Engines {
                action: EnginesCommand::Check
            }
        ));

        let cli_set = Cli::parse_from(["vozzbook-cli", "engines", "set-dir", "--clear"]);
        assert!(matches!(
            cli_set.command,
            TopCommand::Engines {
                action: EnginesCommand::SetDir { clear: true, .. }
            }
        ));

        let cli_parse = Cli::parse_from(["vozzbook-cli", "parse", "orden.json"]);
        assert!(matches!(cli_parse.command, TopCommand::Parse { .. }));

        let cli_wizard = Cli::parse_from(["vozzbook-cli", "wizard"]);
        assert!(matches!(cli_wizard.command, TopCommand::Wizard));

        let cli_build = Cli::parse_from([
            "vozzbook-cli",
            "build",
            "--order",
            "hermes.json",
            "--out",
            "./out",
            "--name",
            "hermes.mka",
            "--preset",
            "hifi_96k_stereo",
            "--keep-skip",
            "skip_01",
            "--overwrite",
        ]);
        match cli_build.command {
            TopCommand::Build(args) => {
                assert_eq!(args.preset, CliPreset::Hifi96kStereo);
                assert_eq!(args.keep_skip, vec!["skip_01".to_string()]);
                assert!(args.overwrite);
            }
            other => panic!("Expected Build command, got {other:?}"),
        }

        let cli_cache = Cli::parse_from(["vozzbook-cli", "cache", "list"]);
        assert!(matches!(
            cli_cache.command,
            TopCommand::Cache {
                action: CacheCommand::List
            }
        ));
    }

    #[test]
    fn wizard_builds_chapters_subchapters_and_skips_without_json() {
        let chapter_input = concat!(
            "00:00\n",
            "Introduccion\n",
            "N\n",
            "01:00\n",
            "Desarrollo\n",
            "s\n",
            "01:00\n",
            "Subtema A\n",
            "02:30\n",
            "Subtema B\n",
            "\n",
            "\n"
        );
        let mut ch_reader = Cursor::new(chapter_input.as_bytes());
        let mut out = Vec::new();
        let mut chapters =
            prompt_chapters_wizard(&mut ch_reader, &mut out, 300_000).expect("Chapters wizard");

        assert_eq!(chapters.len(), 2);
        assert_eq!(chapters[0].id, "ch_01");
        assert_eq!(chapters[0].end_ms, 60_000);
        assert_eq!(chapters[1].subchapters.len(), 2);
        assert_eq!(chapters[1].subchapters[0].id, "ch_02_01");

        let skip_input = concat!(
            "04:10\n",
            "05:00\n",
            "4\n",
            "\n",
            "Cierre comercial\n",
            "\n"
        );
        let mut sk_reader = Cursor::new(skip_input.as_bytes());
        let skips =
            prompt_skips_wizard(&mut sk_reader, &mut out, &mut chapters).expect("Skips wizard");

        assert_eq!(skips.len(), 1);
        assert_eq!(skips[0].category, SkipCategory::Outro);
        assert_eq!(skips[0].default_action, SkipAction::EndPlayback);
        assert_eq!(chapters[1].end_ms, 250_000);
    }

    #[test]
    fn sanitizes_windows_forbidden_characters_in_output_name() {
        assert_eq!(
            sanitize_filename("¿Evidencias?: Parte 1/2"),
            "¿Evidencias__ Parte 1_2.mka"
        );
    }
}
