pub mod commands;
pub mod events;

use tokio::sync::Mutex;

use crate::cache::CacheStore;
use crate::engines::EngineResolver;
use crate::error::AppError;
use events::{DownloadProgress, ExportProgress};
use tauri_specta::{collect_commands, collect_events, Builder, ErrorHandlingMode};

/// Shared backend state managed by Tauri.
pub struct AppState {
    pub cache: CacheStore,
    pub resolver: EngineResolver,
    pub write_lock: Mutex<()>,
}

impl AppState {
    pub fn initialize() -> Result<Self, AppError> {
        let cache = CacheStore::default_system()?;
        let resolver = EngineResolver::default_for_app(&cache);
        Ok(Self {
            cache,
            resolver,
            write_lock: Mutex::new(()),
        })
    }
}

/// Builds the typed `tauri-specta` IPC router with all 15 commands and 2 streaming events.
pub fn specta_builder() -> Builder<tauri::Wry> {
    Builder::<tauri::Wry>::new()
        .error_handling(ErrorHandlingMode::Result)
        .dangerously_cast_bigints_to_number()
        .commands(collect_commands![
            commands::check_engines,
            commands::set_custom_engine_dir,
            commands::download_engines,
            commands::open_engines_folder,
            commands::parse_order_json,
            commands::analyze_youtube_source,
            commands::validate_project,
            commands::save_project_draft,
            commands::download_project_media,
            commands::process_cover_image,
            commands::export_mka_baked,
            commands::list_recent_projects,
            commands::load_cached_project,
            commands::delete_cached_project,
            commands::clear_all_cache,
            commands::get_app_config,
            commands::save_app_config,
            commands::get_storage_info,
            commands::pick_folder,
            commands::open_external_url,
            commands::get_project_cover_data_url,
            commands::open_cache_folder,
            commands::open_folder_in_explorer,
        ])
        .events(collect_events![DownloadProgress, ExportProgress])
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::Path;

    use serde_json::Value;
    use specta_typescript::Typescript;

    use super::specta_builder;

    #[test]
    fn exports_typescript_bindings_and_validates_capabilities() {
        let manifest_dir = Path::new(env!("CARGO_MANIFEST_DIR"));
        let bindings_path = manifest_dir
            .parent()
            .expect("Workspace root")
            .join("src")
            .join("ipc")
            .join("bindings.ts");

        if let Some(parent) = bindings_path.parent() {
            fs::create_dir_all(parent).expect("Create src/ipc directory");
        }

        specta_builder()
            .export(Typescript::default(), &bindings_path)
            .expect("Export tauri-specta TypeScript bindings");

        let generated = fs::read_to_string(&bindings_path).expect("Read generated bindings.ts");
        for expected_fn in [
            "checkEngines",
            "setCustomEngineDir",
            "openEnginesFolder",
            "parseOrderJson",
            "analyzeYoutubeSource",
            "validateProject",
            "saveProjectDraft",
            "downloadProjectMedia",
            "processCoverImage",
            "exportMkaBaked",
            "listRecentProjects",
            "loadCachedProject",
            "deleteCachedProject",
            "clearAllCache",
            "getAppConfig",
            "saveAppConfig",
            "getProjectCoverDataUrl",
            "openCacheFolder",
            "openFolderInExplorer",
        ] {
            assert!(
                generated.contains(expected_fn),
                "Missing command {expected_fn} in generated bindings.ts"
            );
        }
        assert!(generated.contains("downloadProgress"));
        assert!(generated.contains("exportProgress"));

        let cap_path = manifest_dir.join("capabilities").join("default.json");
        let cap_raw = fs::read_to_string(&cap_path).expect("Read capabilities/default.json");
        let cap_json: Value = serde_json::from_str(&cap_raw).expect("Valid capability JSON");
        assert_eq!(cap_json["identifier"], "default");
    }
}
