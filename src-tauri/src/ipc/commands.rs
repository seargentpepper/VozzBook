use std::collections::HashMap;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use specta::Type;
use tauri::{AppHandle, State};
use tauri_specta::Event;

use crate::cache::{current_iso8601_utc, CropRect, ProjectDocument, RecentProjectSummary};
use crate::cover::CoverPreviewResult;
use crate::engines::{open_directory_in_explorer, EngineHealthReport};
use crate::error::AppError;
use crate::ingest::analyze_youtube_url;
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

    let _guard = state.write_lock.lock().await;
    let existing = state.cache.load_project(&project_id).ok();

    let doc = ProjectDocument {
        project_id,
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
    };

    let dst_path = project_dir.join("cover.jpg");
    let preview = crate::cover::process_cover_image(&src_path, &dst_path, Some(crop)).await?;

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
