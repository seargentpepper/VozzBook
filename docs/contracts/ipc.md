# Contrato IPC — VozzBook Studio (`docs/contracts/ipc.md`)

> **Estado:** Activo — Fase 4 SDD (`plan.md` §3). Todo comando Tauri (`#[tauri::command]`) y evento (`app.emit`) debe mantenerse sincronizado aquí y tipado con `tauri-specta`.

## 1. Comandos IPC (`invoke`)

| Comando | Argumentos | Retorno (`Result<T, AppError>`) | Capability | Versión |
| :--- | :--- | :--- | :--- | :--- |
| `check_engines` | — | `EngineHealthReport` | `default` | `1.0` |
| `set_custom_engine_dir` | `dir: Option<String>` | `EngineHealthReport` | `default` | `1.0` |
| `download_engines` | `force: bool` | `EngineHealthReport` | `default` | `1.0` |
| `open_engines_folder` | — | `()` | `default` | `1.0` |
| `parse_order_json` | `raw_text: String` | `ParsedOrderPreview` | `default` | `1.0` |
| `analyze_youtube_source` | `input: AnalyzeInput` | `ProjectDocument` | `default` | `1.0` |
| `validate_project` | `project_id: String, draft: ProjectDraft` | `ValidatedProjectResult` | `default` | `1.0` |
| `save_project_draft` | `project_id: String, draft: ProjectDraft` | `ProjectDocument` | `default` | `1.0` |
| `download_project_media` | `project_id: String` | `ProjectDocument` | `default` | `1.0` |
| `process_cover_image` | `project_id: String, source: CoverInput (CachedThumbnail \| CustomFile \| CustomBase64), crop: CropRect` | `CoverPreviewResult` | `default` | `1.0` |
| `export_mka_baked` | `request: ExportRequest` | `ExportResult` | `default` | `1.0` |
| `list_recent_projects` | — | `Vec<RecentProjectSummary>` | `default` | `1.0` |
| `load_cached_project` | `project_id: String` | `ProjectDocument` | `default` | `1.0` |
| `delete_cached_project` | `project_id: String` | `()` | `default` | `1.0` |
| `clear_all_cache` | — | `()` | `default` | `1.0` |
| `get_app_config` | — | `AppConfig` | `default` | `1.0` |
| `save_app_config` | `config: AppConfig` | `AppConfig` | `default` | `1.0` |
| `get_storage_info` | — | `StorageInfo` | `default` | `1.0` |
| `pick_folder` | `title: Option<String>, initial_dir: Option<String>` | `Option<String>` | `default` | `1.0` |
| `open_external_url` | `url: String` | `()` | `default` | `1.0` |
| `get_project_cover_data_url` | `project_id: String` | `Option<String>` | `default` | `1.0` |
| `open_cache_folder` | — | `()` | `default` | `1.0` |
| `open_folder_in_explorer` | `path: String` | `()` | `default` | `1.0` |

## 2. Eventos Backend → Frontend (`emit`)

| Evento | Payload (Tipo TS/Rust) | Cuándo se emite | Versión |
| :--- | :--- | :--- | :--- |
| `download-progress` (`events.downloadProgress`) | `DownloadProgressEvent` (`project_id`, `stage`, `percent`, `downloaded_bytes`, `total_bytes`) | Durante `download_project_media` al leer avance streaming de `yt-dlp`. | `1.0` |
| `export-progress` (`events.exportProgress`) | `ExportProgressEvent` (`project_id`, `stage`, `percent`, `message`) | Durante `export_mka_baked` en hitos `cover` → `recalculating` → `encoding` → `muxing` → `verifying`. | `1.0` |

## 3. Reglas de Compatibilidad

1. Todo comando listado aquí debe estar tipado con `tauri-specta` generando `src/ipc/bindings.ts` en la misma tarea que lo introduce o modifica.
2. Todo comando debe estar autorizado explícitamente en `src-tauri/capabilities/default.json`.
3. Prohibido usar `unwrap()`, `expect()` o `panic!()` dentro de cualquier comando IPC.
