use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

use base64::engine::general_purpose::STANDARD as BASE64_STANDARD;
use base64::Engine;
use serde::{Deserialize, Serialize};
use specta::Type;
use tauri::{AppHandle, State};
use tauri_specta::Event;

use crate::cache::{
    current_iso8601_utc, default_export_dir, AppConfig, CropRect, ProjectDocument,
    RecentProjectSummary,
};
use crate::cover::CoverPreviewResult;
use crate::engines::{open_directory_in_explorer, EngineHealthReport};
use crate::error::AppError;
use crate::ingest::{analyze_youtube_url, download_youtube_thumbnail};
use crate::ipc::events::{DownloadProgress, ExportProgress};
use crate::ipc::AppState;
use crate::muxer::{ExportRequest, ExportResult};
use crate::timeline::{
    compile_order_to_raw, compute_effective_duration_ms, extract_youtube_video_id,
    merge_active_intervals, validate_schema, MediaSource, OrderV1, SchemaChapter, SchemaMedia,
    SchemaSkipSegment, SchemaV1, TimelineMode, ValidationIssue,
};

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct ParsedOrderPreview {
    pub order: OrderV1,
    pub video_id: String,
    pub chapters_count: u32,
    pub skip_segments_count: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct AnalyzeInput {
    pub raw_input: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct ProjectDraft {
    pub title: String,
    pub author: String,
    pub language: String,
    pub chapters: Vec<SchemaChapter>,
    pub skip_segments: Vec<SchemaSkipSegment>,
    pub skip_enabled: HashMap<String, bool>,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct ValidatedProjectResult {
    pub schema: SchemaV1,
    pub validation_issues: Vec<ValidationIssue>,
    pub saved_ms: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum CoverInput {
    CachedThumbnail,
    CustomFile { path: String },
    CustomBase64 { data_url: String },
}

#[tauri::command]
pub async fn check_engines(state: State<'_, AppState>) -> Result<EngineHealthReport, AppError> {
    state.resolver.check_engines(&state.cache).await
}

#[tauri::command]
pub async fn set_custom_engine_dir(
    state: State<'_, AppState>,
    dir: Option<String>,
) -> Result<EngineHealthReport, AppError> {
    let _guard = state.write_lock.lock().await;
    state
        .resolver
        .set_custom_engine_dir(&state.cache, dir)
        .await
}

#[tauri::command]
pub async fn download_engines(
    state: State<'_, AppState>,
    force: bool,
) -> Result<EngineHealthReport, AppError> {
    let _guard = state.write_lock.lock().await;
    state.resolver.download_engines(&state.cache, force).await
}

#[tauri::command]
pub async fn open_engines_folder(state: State<'_, AppState>) -> Result<(), AppError> {
    let target = state
        .resolver
        .primary_engines_dir()
        .map(Path::to_path_buf)
        .unwrap_or_else(|| state.cache.root_dir().join("engines"));
    tokio::task::spawn_blocking(move || open_directory_in_explorer(&target))
        .await
        .map_err(|err| AppError::IoError {
            message: "No se pudo ejecutar la apertura de carpeta de motores.".into(),
            detail: Some(err.to_string()),
        })?
}

#[tauri::command]
pub fn parse_order_json(raw_text: String) -> Result<ParsedOrderPreview, AppError> {
    let order = crate::timeline::parse_order_json(&raw_text)?;
    let video_id =
        extract_youtube_video_id(&order.source_url).ok_or_else(|| AppError::InvalidYoutubeUrl {
            message: "La URL dentro de la Orden JSON no corresponde a un video válido de YouTube."
                .into(),
            detail: Some(order.source_url.clone()),
        })?;
    Ok(ParsedOrderPreview {
        chapters_count: order.chapters.len() as u32,
        skip_segments_count: order.skip_segments.len() as u32,
        order,
        video_id,
    })
}

#[tauri::command]
pub async fn analyze_youtube_source(
    state: State<'_, AppState>,
    input: AnalyzeInput,
) -> Result<ProjectDocument, AppError> {
    let trimmed = input.raw_input.trim();
    if trimmed.is_empty() {
        return Err(AppError::InvalidYoutubeUrl {
            message: "Ingresa una URL de YouTube o pega una Orden JSON para analizar.".into(),
            detail: None,
        });
    }

    let maybe_order = if extract_youtube_video_id(trimmed).is_some() {
        None
    } else {
        Some(crate::timeline::parse_order_json(trimmed)?)
    };

    let target_url = match &maybe_order {
        Some(order) => order.source_url.clone(),
        None => trimmed.to_string(),
    };

    let meta = analyze_youtube_url(&state.resolver, &state.cache, &target_url).await?;

    let (schema, skip_enabled) = match maybe_order {
        Some(mut order) => {
            if order.media.title.trim().is_empty() {
                order.media.title = meta.title.clone();
            }
            if order.media.author.trim().is_empty() {
                order.media.author = meta.author.clone();
            }
            let compiled = compile_order_to_raw(&order, meta.duration_ms)?;
            let mut toggles = HashMap::with_capacity(compiled.skip_segments.len());
            for seg in &compiled.skip_segments {
                toggles.insert(seg.id.clone(), true);
            }
            (compiled, toggles)
        }
        None => {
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
            (schema, HashMap::new())
        }
    };

    let validation_issues = validate_schema(&schema);
    let project_id = format!("yt_{}", meta.video_id);
    let source_url_for_thumb = schema.media.source_url.clone();

    let existing = {
        let _guard = state.write_lock.lock().await;
        state.cache.load_project(&project_id).ok()
    };

    let existing_thumb = existing
        .as_ref()
        .and_then(|p| p.raw_thumbnail_rel_path.clone())
        .filter(|rel| {
            state
                .cache
                .project_dir(&project_id)
                .map(|dir| dir.join(rel).is_file())
                .unwrap_or(false)
        });

    let fetched_thumb = if existing_thumb.is_some() {
        existing_thumb
    } else {
        download_youtube_thumbnail(
            &state.resolver,
            &state.cache,
            &project_id,
            &source_url_for_thumb,
        )
        .await
        .ok()
        .flatten()
    };

    let _guard = state.write_lock.lock().await;

    let doc = ProjectDocument {
        project_id,
        schema,
        skip_enabled,
        media_cached: existing.as_ref().map(|p| p.media_cached).unwrap_or(false),
        raw_audio_rel_path: existing.as_ref().and_then(|p| p.raw_audio_rel_path.clone()),
        raw_thumbnail_rel_path: fetched_thumb,
        processed_cover_rel_path: existing
            .as_ref()
            .and_then(|p| p.processed_cover_rel_path.clone()),
        cover_crop: existing.and_then(|p| p.cover_crop),
        updated_at_iso: current_iso8601_utc(),
        validation_issues,
    };

    state.cache.save_project(&doc)?;
    Ok(doc)
}

fn apply_draft_to_schema(base: &SchemaV1, draft: &ProjectDraft) -> SchemaV1 {
    let merged_cuts = merge_active_intervals(
        &draft.skip_segments,
        Some(&draft.skip_enabled),
        base.media.duration_ms,
    );
    let effective_duration_ms = compute_effective_duration_ms(base.media.duration_ms, &merged_cuts);

    SchemaV1 {
        schema_version: base.schema_version.clone(),
        timeline_mode: base.timeline_mode,
        media: SchemaMedia {
            source: base.media.source,
            source_id: base.media.source_id.clone(),
            source_url: base.media.source_url.clone(),
            title: draft.title.trim().to_string(),
            author: draft.author.trim().to_string(),
            language: draft.language.trim().to_string(),
            duration_ms: base.media.duration_ms,
            effective_duration_ms,
        },
        chapters: draft.chapters.clone(),
        skip_segments: draft.skip_segments.clone(),
    }
}

#[tauri::command]
pub async fn validate_project(
    state: State<'_, AppState>,
    project_id: String,
    draft: ProjectDraft,
) -> Result<ValidatedProjectResult, AppError> {
    let project = state.cache.load_project(&project_id)?;
    let schema = apply_draft_to_schema(&project.schema, &draft);
    let validation_issues = validate_schema(&schema);
    let saved_ms = schema
        .media
        .duration_ms
        .saturating_sub(schema.media.effective_duration_ms);
    Ok(ValidatedProjectResult {
        schema,
        validation_issues,
        saved_ms,
    })
}

#[tauri::command]
pub async fn save_project_draft(
    state: State<'_, AppState>,
    project_id: String,
    draft: ProjectDraft,
) -> Result<ProjectDocument, AppError> {
    let _guard = state.write_lock.lock().await;
    let mut project = state.cache.load_project(&project_id)?;
    let schema = apply_draft_to_schema(&project.schema, &draft);
    project.validation_issues = validate_schema(&schema);
    project.schema = schema;
    project.skip_enabled = draft.skip_enabled;
    project.updated_at_iso = current_iso8601_utc();
    state.cache.save_project(&project)?;
    Ok(project)
}

#[tauri::command]
pub async fn download_project_media(
    app: AppHandle,
    state: State<'_, AppState>,
    project_id: String,
) -> Result<ProjectDocument, AppError> {
    let existing = state.cache.load_project(&project_id)?;
    let source_url = existing.schema.media.source_url.clone();

    let paths = crate::ingest::download_youtube_media(
        &state.resolver,
        &state.cache,
        &project_id,
        &source_url,
        |evt| {
            let _ = DownloadProgress(evt).emit(&app);
        },
    )
    .await?;

    let project_dir = state.cache.project_dir(&project_id)?;
    let mut processed_cover = existing.processed_cover_rel_path.clone();
    if let Some(thumb_rel) = &paths.raw_thumbnail_rel_path {
        let thumb_path = project_dir.join(thumb_rel);
        let cover_path = project_dir.join("cover.jpg");
        if thumb_path.is_file()
            && crate::cover::process_cover_image(&thumb_path, &cover_path, existing.cover_crop)
                .await
                .is_ok()
        {
            processed_cover = Some("cover.jpg".into());
        }
    }

    let _guard = state.write_lock.lock().await;
    let mut updated = state.cache.load_project(&project_id)?;
    updated.media_cached = true;
    updated.raw_audio_rel_path = Some(paths.raw_audio_rel_path);
    updated.raw_thumbnail_rel_path = paths.raw_thumbnail_rel_path;
    updated.processed_cover_rel_path = processed_cover;
    updated.updated_at_iso = current_iso8601_utc();
    state.cache.save_project(&updated)?;
    Ok(updated)
}

#[tauri::command]
pub async fn process_cover_image(
    state: State<'_, AppState>,
    project_id: String,
    source: CoverInput,
    crop: CropRect,
) -> Result<CoverPreviewResult, AppError> {
    let project = state.cache.load_project(&project_id)?;
    let project_dir = state.cache.project_dir(&project_id)?;

    let mut temp_src_to_cleanup: Option<PathBuf> = None;
    let src_path = match source {
        CoverInput::CachedThumbnail => {
            let rel = project.raw_thumbnail_rel_path.as_deref().ok_or_else(|| {
                AppError::ImageProcessing {
                    message: "El proyecto no tiene una miniatura descargada en caché.".into(),
                    detail: None,
                }
            })?;
            project_dir.join(rel)
        }
        CoverInput::CustomFile { path } => PathBuf::from(path),
        CoverInput::CustomBase64 { data_url } => {
            let temp_path = write_decoded_data_url_to_temp(&project_dir, &data_url).await?;
            temp_src_to_cleanup = Some(temp_path.clone());
            temp_path
        }
    };

    let dst_path = project_dir.join("cover.jpg");
    let preview_res = crate::cover::process_cover_image(&src_path, &dst_path, Some(crop)).await;
    if let Some(temp_path) = temp_src_to_cleanup {
        let _ = tokio::task::spawn_blocking(move || fs::remove_file(temp_path)).await;
    }
    let preview = preview_res?;

    let _guard = state.write_lock.lock().await;
    let mut updated = state.cache.load_project(&project_id)?;
    updated.processed_cover_rel_path = Some("cover.jpg".into());
    updated.cover_crop = Some(crop);
    updated.updated_at_iso = current_iso8601_utc();
    state.cache.save_project(&updated)?;

    Ok(preview)
}

#[tauri::command]
pub async fn export_mka_baked(
    app: AppHandle,
    state: State<'_, AppState>,
    request: ExportRequest,
) -> Result<ExportResult, AppError> {
    crate::muxer::export_mka_baked(&state.resolver, &state.cache, request, |evt| {
        let _ = ExportProgress(evt).emit(&app);
    })
    .await
}

#[tauri::command]
pub async fn list_recent_projects(
    state: State<'_, AppState>,
) -> Result<Vec<RecentProjectSummary>, AppError> {
    let cache = state.cache.clone();
    tokio::task::spawn_blocking(move || cache.list_recent_projects())
        .await
        .map_err(|err| AppError::IoError {
            message: "No se pudo listar los proyectos recientes.".into(),
            detail: Some(err.to_string()),
        })?
}

#[tauri::command]
pub async fn load_cached_project(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<ProjectDocument, AppError> {
    let cache = state.cache.clone();
    tokio::task::spawn_blocking(move || cache.load_project(&project_id))
        .await
        .map_err(|err| AppError::IoError {
            message: "No se pudo cargar el proyecto desde caché.".into(),
            detail: Some(err.to_string()),
        })?
}

#[tauri::command]
pub async fn delete_cached_project(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<(), AppError> {
    let _guard = state.write_lock.lock().await;
    let cache = state.cache.clone();
    tokio::task::spawn_blocking(move || cache.delete_project(&project_id))
        .await
        .map_err(|err| AppError::IoError {
            message: "No se pudo eliminar el proyecto de caché.".into(),
            detail: Some(err.to_string()),
        })?
}

#[tauri::command]
pub async fn clear_all_cache(state: State<'_, AppState>) -> Result<(), AppError> {
    let _guard = state.write_lock.lock().await;
    let cache = state.cache.clone();
    tokio::task::spawn_blocking(move || cache.clear_all_projects())
        .await
        .map_err(|err| AppError::IoError {
            message: "No se pudo vaciar la carpeta de caché.".into(),
            detail: Some(err.to_string()),
        })?
}

#[tauri::command]
pub async fn get_app_config(state: State<'_, AppState>) -> Result<AppConfig, AppError> {
    let cache = state.cache.clone();
    tokio::task::spawn_blocking(move || cache.load_config())
        .await
        .map_err(|err| AppError::IoError {
            message: "No se pudo leer la configuración de la aplicación.".into(),
            detail: Some(err.to_string()),
        })?
}

#[tauri::command]
pub async fn save_app_config(
    state: State<'_, AppState>,
    config: AppConfig,
) -> Result<AppConfig, AppError> {
    let _guard = state.write_lock.lock().await;
    let cache = state.cache.clone();
    let to_save = config.clone();
    tokio::task::spawn_blocking(move || cache.save_config(&to_save))
        .await
        .map_err(|err| AppError::IoError {
            message: "No se pudo guardar la configuración de la aplicación.".into(),
            detail: Some(err.to_string()),
        })??;
    Ok(config)
}

#[tauri::command]
pub async fn get_project_cover_data_url(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<Option<String>, AppError> {
    let cache = state.cache.clone();
    tokio::task::spawn_blocking(move || read_cover_data_url(&cache, &project_id))
        .await
        .map_err(|err| AppError::IoError {
            message: "No se pudo leer la portada desde caché.".into(),
            detail: Some(err.to_string()),
        })?
}

fn read_cover_data_url(
    cache: &crate::cache::CacheStore,
    project_id: &str,
) -> Result<Option<String>, AppError> {
    let project = cache.load_project(project_id)?;
    let project_dir = cache.project_dir(project_id)?;

    let candidate_rel = project
        .processed_cover_rel_path
        .as_deref()
        .filter(|rel| project_dir.join(rel).is_file())
        .or_else(|| {
            project
                .raw_thumbnail_rel_path
                .as_deref()
                .filter(|rel| project_dir.join(rel).is_file())
        });

    let Some(rel) = candidate_rel else {
        return Ok(None);
    };

    let full_path = project_dir.join(rel);
    let bytes = fs::read(&full_path).map_err(|err| AppError::ImageProcessing {
        message: "No se pudo leer el archivo de portada en caché.".into(),
        detail: Some(err.to_string()),
    })?;

    let ext = full_path
        .extension()
        .and_then(|e| e.to_str())
        .map(str::to_ascii_lowercase)
        .unwrap_or_default();

    let mime = match ext.as_str() {
        "png" => "image/png",
        "webp" => "image/webp",
        _ => "image/jpeg",
    };

    let encoded = BASE64_STANDARD.encode(bytes);
    Ok(Some(format!("data:{mime};base64,{encoded}")))
}

async fn write_decoded_data_url_to_temp(
    project_dir: &Path,
    data_url: &str,
) -> Result<PathBuf, AppError> {
    let (header, b64_payload) =
        data_url
            .split_once(";base64,")
            .ok_or_else(|| AppError::ImageProcessing {
                message: "Formato de imagen codificada inválido.".into(),
                detail: None,
            })?;

    let ext = match header.trim().to_ascii_lowercase().as_str() {
        "data:image/png" => "png",
        "data:image/webp" => "webp",
        "data:image/jpeg" | "data:image/jpg" => "jpg",
        _ => {
            return Err(AppError::ImageProcessing {
                message: "Formato de imagen no soportado. Usa PNG, JPG o WebP.".into(),
                detail: Some(header.to_string()),
            });
        }
    };

    let decoded =
        BASE64_STANDARD
            .decode(b64_payload.trim())
            .map_err(|err| AppError::ImageProcessing {
                message: "No se pudo decodificar la imagen seleccionada.".into(),
                detail: Some(err.to_string()),
            })?;

    let dir = project_dir.to_path_buf();
    let temp_path = dir.join(format!(".tmp_upload_{}.{ext}", std::process::id()));
    let path_for_write = temp_path.clone();

    tokio::task::spawn_blocking(move || {
        fs::create_dir_all(&dir).map_err(|err| AppError::IoError {
            message: "No se pudo crear el directorio del proyecto en caché.".into(),
            detail: Some(err.to_string()),
        })?;
        fs::write(&path_for_write, decoded).map_err(|err| AppError::IoError {
            message: "No se pudo escribir la imagen temporal en caché.".into(),
            detail: Some(err.to_string()),
        })
    })
    .await
    .map_err(|err| AppError::IoError {
        message: "Error procesando archivo temporal de portada.".into(),
        detail: Some(err.to_string()),
    })??;

    Ok(temp_path)
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct StorageInfo {
    pub default_output_dir: String,
    pub resolved_cache_dir: String,
}

#[tauri::command]
pub async fn get_storage_info(state: State<'_, AppState>) -> Result<StorageInfo, AppError> {
    let cache = state.cache.clone();
    tokio::task::spawn_blocking(move || {
        let cfg = cache.load_config()?;
        let default_output_dir = cfg
            .last_output_dir
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty() && *s != ".")
            .map(PathBuf::from)
            .unwrap_or_else(default_export_dir)
            .to_string_lossy()
            .into_owned();
        let resolved_cache_dir = cache.cache_dir().to_string_lossy().into_owned();
        Ok(StorageInfo {
            default_output_dir,
            resolved_cache_dir,
        })
    })
    .await
    .map_err(|err| AppError::IoError {
        message: "No se pudo consultar la configuración de almacenamiento.".into(),
        detail: Some(err.to_string()),
    })?
}

#[tauri::command]
pub async fn pick_folder(
    title: Option<String>,
    initial_dir: Option<String>,
) -> Result<Option<String>, AppError> {
    let mut dialog = rfd::AsyncFileDialog::new();
    if let Some(t) = title.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        dialog = dialog.set_title(t);
    }
    if let Some(dir) = initial_dir
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(PathBuf::from)
        .filter(|p| p.is_dir())
    {
        dialog = dialog.set_directory(dir);
    }

    Ok(dialog
        .pick_folder()
        .await
        .map(|handle| handle.path().to_string_lossy().into_owned()))
}

#[tauri::command]
pub async fn open_external_url(url: String) -> Result<(), AppError> {
    let trimmed = url.trim().to_string();
    if !trimmed.starts_with("https://") {
        return Err(AppError::IoError {
            message: "Solo se permiten enlaces externos HTTPS seguros.".into(),
            detail: Some(trimmed),
        });
    }

    tokio::task::spawn_blocking(move || {
        #[cfg(target_os = "windows")]
        let status = std::process::Command::new("cmd")
            .args(["/C", "start", "", &trimmed])
            .status();

        #[cfg(target_os = "macos")]
        let status = std::process::Command::new("open").arg(&trimmed).status();

        #[cfg(all(unix, not(target_os = "macos")))]
        let status = std::process::Command::new("xdg-open")
            .arg(&trimmed)
            .status();

        status.map_err(|err| AppError::IoError {
            message: "No se pudo abrir el enlace en el navegador del sistema.".into(),
            detail: Some(err.to_string()),
        })?;
        Ok(())
    })
    .await
    .map_err(|err| AppError::IoError {
        message: "Error abriendo enlace externo.".into(),
        detail: Some(err.to_string()),
    })?
}

#[tauri::command]
pub async fn open_cache_folder(state: State<'_, AppState>) -> Result<(), AppError> {
    let target = state.cache.cache_dir();
    tokio::task::spawn_blocking(move || open_directory_in_explorer(&target))
        .await
        .map_err(|err| AppError::IoError {
            message: "No se pudo abrir la carpeta de caché.".into(),
            detail: Some(err.to_string()),
        })?
}

#[tauri::command]
pub async fn open_folder_in_explorer(path: String) -> Result<(), AppError> {
    let target = PathBuf::from(path);
    if !target.is_dir() {
        return Err(AppError::IoError {
            message: "La carpeta especificada no existe.".into(),
            detail: Some(target.display().to_string()),
        });
    }
    tokio::task::spawn_blocking(move || open_directory_in_explorer(&target))
        .await
        .map_err(|err| AppError::IoError {
            message: "No se pudo abrir la carpeta solicitada.".into(),
            detail: Some(err.to_string()),
        })?
}
