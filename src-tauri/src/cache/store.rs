use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use specta::Type;

use crate::error::AppError;
use crate::timeline::{SchemaV1, TimelineMode, ValidationIssue};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Deserialize, Serialize, Type)]
pub enum AudioPreset {
    #[default]
    #[serde(rename = "enriched_64k_mono", alias = "enriched64k_mono")]
    Enriched64kMono,
    #[serde(rename = "compact_48k_mono", alias = "compact48k_mono")]
    Compact48kMono,
    #[serde(rename = "hifi_96k_stereo", alias = "hifi96k_stereo")]
    Hifi96kStereo,
}

#[derive(Debug, Clone, PartialEq, Eq, Default, Deserialize, Serialize, Type)]
pub struct AppConfig {
    pub custom_engine_dir: Option<String>,
    pub last_output_dir: Option<String>,
    #[serde(default)]
    pub custom_cache_dir: Option<String>,
    #[serde(default)]
    pub default_preset: AudioPreset,
}

#[derive(Debug, Clone, Copy, PartialEq, Deserialize, Serialize, Type)]
pub struct CropRect {
    pub x: f64,
    pub y: f64,
    pub size: f64,
}

#[derive(Debug, Clone, PartialEq, Deserialize, Serialize, Type)]
pub struct ProjectDocument {
    pub project_id: String,
    pub schema: SchemaV1,
    #[serde(default)]
    pub skip_enabled: HashMap<String, bool>,
    pub media_cached: bool,
    pub raw_audio_rel_path: Option<String>,
    pub raw_thumbnail_rel_path: Option<String>,
    pub processed_cover_rel_path: Option<String>,
    pub cover_crop: Option<CropRect>,
    pub updated_at_iso: String,
    #[serde(default)]
    pub validation_issues: Vec<ValidationIssue>,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct RecentProjectSummary {
    pub project_id: String,
    pub title: String,
    pub author: String,
    pub duration_ms: u64,
    pub effective_duration_ms: u64,
    pub timeline_mode: TimelineMode,
    pub media_cached: bool,
    pub updated_at_iso: String,
}

/// Manages atomic persistence of `config.json` and `proyecto.json` under the app data root.
#[derive(Debug, Clone)]
pub struct CacheStore {
    root_dir: PathBuf,
}

impl CacheStore {
    /// Creates a store rooted at the standard OS local application data folder.
    pub fn default_system() -> Result<Self, AppError> {
        let base = resolve_default_root_dir()?;
        Ok(Self::with_root_dir(base))
    }

    /// Creates a store rooted at a specific directory (used in tests and custom configurations).
    pub fn with_root_dir(root_dir: PathBuf) -> Self {
        Self { root_dir }
    }

    /// Root application data directory (`%LOCALAPPDATA%\VozzBookStudio` on Windows).
    pub fn root_dir(&self) -> &Path {
        &self.root_dir
    }

    /// Directory containing per-project cached folders (honors `custom_cache_dir` in `config.json`).
    pub fn cache_dir(&self) -> PathBuf {
        if let Ok(cfg) = self.load_config() {
            if let Some(custom) = cfg
                .custom_cache_dir
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                return PathBuf::from(custom);
            }
        }
        self.root_dir.join("cache")
    }

    /// Directory for a specific `project_id` after validating it against path traversal.
    pub fn project_dir(&self, project_id: &str) -> Result<PathBuf, AppError> {
        validate_project_id(project_id)?;
        Ok(self.cache_dir().join(project_id))
    }

    fn config_path(&self) -> PathBuf {
        self.root_dir.join("config.json")
    }

    fn project_file_path(&self, project_id: &str) -> Result<PathBuf, AppError> {
        Ok(self.project_dir(project_id)?.join("proyecto.json"))
    }

    pub fn load_config(&self) -> Result<AppConfig, AppError> {
        let path = self.config_path();
        if !path.exists() {
            return Ok(AppConfig::default());
        }
        let raw = fs::read_to_string(&path).map_err(|err| AppError::IoError {
            message: "No se pudo leer la configuración local.".into(),
            detail: Some(err.to_string()),
        })?;
        serde_json::from_str::<AppConfig>(&raw).map_err(|err| AppError::IoError {
            message: "La configuración local está dañada.".into(),
            detail: Some(err.to_string()),
        })
    }

    pub fn save_config(&self, config: &AppConfig) -> Result<(), AppError> {
        let payload = serde_json::to_vec_pretty(config).map_err(|err| AppError::IoError {
            message: "No se pudo serializar la configuración.".into(),
            detail: Some(err.to_string()),
        })?;
        write_atomic(&self.config_path(), &payload)
    }

    pub fn save_project(&self, project: &ProjectDocument) -> Result<(), AppError> {
        let file_path = self.project_file_path(&project.project_id)?;
        let payload = serde_json::to_vec_pretty(project).map_err(|err| AppError::IoError {
            message: "No se pudo serializar el proyecto en caché.".into(),
            detail: Some(err.to_string()),
        })?;
        write_atomic(&file_path, &payload)
    }

    pub fn load_project(&self, project_id: &str) -> Result<ProjectDocument, AppError> {
        let file_path = self.project_file_path(project_id)?;
        if !file_path.exists() {
            return Err(AppError::ProjectNotFound {
                message: format!("No se encontró el proyecto '{project_id}' en caché."),
                detail: Some(file_path.display().to_string()),
            });
        }
        let raw = fs::read_to_string(&file_path).map_err(|err| AppError::IoError {
            message: "No se pudo leer el proyecto desde caché.".into(),
            detail: Some(err.to_string()),
        })?;
        serde_json::from_str::<ProjectDocument>(&raw).map_err(|err| AppError::IoError {
            message: "El archivo proyecto.json en caché es inválido.".into(),
            detail: Some(err.to_string()),
        })
    }

    pub fn list_recent_projects(&self) -> Result<Vec<RecentProjectSummary>, AppError> {
        let cache_root = self.cache_dir();
        if !cache_root.exists() {
            return Ok(Vec::new());
        }
        let entries = fs::read_dir(&cache_root).map_err(|err| AppError::IoError {
            message: "No se pudo listar la carpeta de caché.".into(),
            detail: Some(err.to_string()),
        })?;

        let mut summaries = Vec::new();
        for entry in entries {
            let entry = entry.map_err(|err| AppError::IoError {
                message: "Error al leer entrada en carpeta de caché.".into(),
                detail: Some(err.to_string()),
            })?;
            let path = entry.path();
            if !path.is_dir() {
                continue;
            }
            let json_path = path.join("proyecto.json");
            if !json_path.exists() {
                continue;
            }
            let Ok(raw) = fs::read_to_string(&json_path) else {
                continue;
            };
            let Ok(doc) = serde_json::from_str::<ProjectDocument>(&raw) else {
                continue;
            };
            summaries.push(RecentProjectSummary {
                project_id: doc.project_id,
                title: doc.schema.media.title,
                author: doc.schema.media.author,
                duration_ms: doc.schema.media.duration_ms,
                effective_duration_ms: doc.schema.media.effective_duration_ms,
                timeline_mode: doc.schema.timeline_mode,
                media_cached: doc.media_cached,
                updated_at_iso: doc.updated_at_iso,
            });
        }

        summaries.sort_by(|a, b| b.updated_at_iso.cmp(&a.updated_at_iso));
        Ok(summaries)
    }

    pub fn delete_project(&self, project_id: &str) -> Result<(), AppError> {
        let dir = self.project_dir(project_id)?;
        if !dir.exists() {
            return Err(AppError::ProjectNotFound {
                message: format!("No existe el proyecto '{project_id}' en caché."),
                detail: None,
            });
        }
        fs::remove_dir_all(&dir).map_err(|err| AppError::IoError {
            message: "No se pudo eliminar la carpeta del proyecto en caché.".into(),
            detail: Some(err.to_string()),
        })
    }

    pub fn clear_all_projects(&self) -> Result<(), AppError> {
        let cache_root = self.cache_dir();
        if !cache_root.exists() {
            return Ok(());
        }
        fs::remove_dir_all(&cache_root).map_err(|err| AppError::IoError {
            message: "No se pudo limpiar la carpeta de caché.".into(),
            detail: Some(err.to_string()),
        })?;
        fs::create_dir_all(&cache_root).map_err(|err| AppError::IoError {
            message: "No se pudo recrear la carpeta de caché.".into(),
            detail: Some(err.to_string()),
        })
    }
}

/// Returns the current UTC timestamp formatted as ISO-8601 (`YYYY-MM-DDTHH:MM:SSZ`).
pub fn current_iso8601_utc() -> String {
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let days = (secs / 86_400) as i64;
    let rem = secs % 86_400;
    let hour = rem / 3600;
    let min = (rem % 3600) / 60;
    let sec = rem % 60;
    let (year, month, day) = civil_from_days(days);
    format!("{year:04}-{month:02}-{day:02}T{hour:02}:{min:02}:{sec:02}Z")
}

fn civil_from_days(days_since_epoch: i64) -> (i64, u32, u32) {
    let z = days_since_epoch + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = (yoe as i64) + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = y + if m <= 2 { 1 } else { 0 };
    (year, m as u32, d as u32)
}

fn validate_project_id(project_id: &str) -> Result<(), AppError> {
    let valid = !project_id.is_empty()
        && project_id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-');
    if !valid {
        return Err(AppError::ProjectNotFound {
            message: "Identificador de proyecto inválido.".into(),
            detail: Some(project_id.to_string()),
        });
    }
    Ok(())
}

fn write_atomic(target: &Path, bytes: &[u8]) -> Result<(), AppError> {
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|err| AppError::IoError {
            message: "No se pudo crear el directorio de caché.".into(),
            detail: Some(err.to_string()),
        })?;
    }
    let tmp_name = format!(
        "{}.tmp.{}",
        target
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("data"),
        std::process::id()
    );
    let tmp_path = target.with_file_name(tmp_name);
    fs::write(&tmp_path, bytes).map_err(|err| AppError::IoError {
        message: "No se pudo escribir el archivo temporal en caché.".into(),
        detail: Some(err.to_string()),
    })?;
    fs::rename(&tmp_path, target).map_err(|err| AppError::IoError {
        message: "No se pudo reemplazar atómicamente el archivo en caché.".into(),
        detail: Some(err.to_string()),
    })
}

fn resolve_default_root_dir() -> Result<PathBuf, AppError> {
    #[cfg(target_os = "windows")]
    if let Some(local_app_data) = std::env::var_os("LOCALAPPDATA") {
        return Ok(PathBuf::from(local_app_data).join("VozzBookStudio"));
    }

    #[cfg(not(target_os = "windows"))]
    if let Some(xdg) = std::env::var_os("XDG_DATA_HOME") {
        return Ok(PathBuf::from(xdg).join("VozzBookStudio"));
    }

    if let Some(home) = std::env::var_os("HOME").or_else(|| std::env::var_os("USERPROFILE")) {
        return Ok(PathBuf::from(home).join(".vozzbook-studio"));
    }

    Err(AppError::IoError {
        message: "No se pudo resolver el directorio estándar de datos del usuario.".into(),
        detail: None,
    })
}

/// Resolves a sensible default export directory (`<HOME>/Music/VozzBook` or fallback `<HOME>/VozzBook`)
/// so the UI never defaults to `"."`.
pub fn default_export_dir() -> PathBuf {
    if let Some(home) = std::env::var_os("USERPROFILE").or_else(|| std::env::var_os("HOME")) {
        let home_path = PathBuf::from(home);
        let music_dir = home_path.join("Music");
        if music_dir.is_dir() {
            return music_dir.join("VozzBook");
        }
        return home_path.join("VozzBook");
    }

    #[cfg(target_os = "windows")]
    if let Some(local_app_data) = std::env::var_os("LOCALAPPDATA") {
        return PathBuf::from(local_app_data)
            .join("VozzBookStudio")
            .join("output");
    }

    PathBuf::from("VozzBook")
}

#[cfg(test)]
mod tests {
    use std::collections::HashMap;
    use std::fs;
    use std::path::PathBuf;
    use std::sync::atomic::{AtomicU64, Ordering};

    use super::{AppConfig, AudioPreset, CacheStore, CropRect, ProjectDocument};
    use crate::timeline::SchemaV1;

    static TEST_COUNTER: AtomicU64 = AtomicU64::new(0);

    struct TempDir {
        path: PathBuf,
    }

    impl TempDir {
        fn new(prefix: &str) -> Self {
            let id = TEST_COUNTER.fetch_add(1, Ordering::Relaxed);
            let path = std::env::temp_dir().join(format!(
                "vozzbook_{prefix}_{}_{}",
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

    fn sample_project(id: &str, updated_at: &str) -> ProjectDocument {
        let schema: SchemaV1 = serde_json::from_str(include_str!(
            "../../../docs/contracts/examples/hermes-schema-raw-v1.json"
        ))
        .expect("Valid fixture");
        let mut skip_enabled = HashMap::new();
        skip_enabled.insert("skip_01".into(), true);
        skip_enabled.insert("skip_02".into(), true);

        ProjectDocument {
            project_id: id.into(),
            schema,
            skip_enabled,
            media_cached: true,
            raw_audio_rel_path: Some("audio.webm".into()),
            raw_thumbnail_rel_path: Some("thumb.webp".into()),
            processed_cover_rel_path: Some("cover.jpg".into()),
            cover_crop: Some(CropRect {
                x: 0.2,
                y: 0.0,
                size: 0.5625,
            }),
            updated_at_iso: updated_at.into(),
            validation_issues: Vec::new(),
        }
    }

    #[test]
    fn config_round_trip_and_default_when_missing() {
        let tmp = TempDir::new("cache_cfg");
        let store = CacheStore::with_root_dir(tmp.path.clone());

        let initial = store.load_config().expect("Missing config returns default");
        assert_eq!(initial.default_preset, AudioPreset::Enriched64kMono);
        assert!(initial.custom_engine_dir.is_none());

        let updated = AppConfig {
            custom_engine_dir: Some("C:\\Engines".into()),
            last_output_dir: Some("C:\\Audiobooks".into()),
            custom_cache_dir: None,
            default_preset: AudioPreset::Hifi96kStereo,
        };
        store.save_config(&updated).expect("Save config");
        let reloaded = store.load_config().expect("Load saved config");
        assert_eq!(reloaded, updated);
    }

    #[test]
    fn custom_cache_dir_overrides_default_cache_location() {
        let tmp = TempDir::new("cache_override");
        let custom = TempDir::new("custom_library");
        let store = CacheStore::with_root_dir(tmp.path.clone());
        assert_eq!(store.cache_dir(), tmp.path.join("cache"));

        store
            .save_config(&AppConfig {
                custom_engine_dir: None,
                last_output_dir: None,
                custom_cache_dir: Some(custom.path.display().to_string()),
                default_preset: AudioPreset::Enriched64kMono,
            })
            .expect("Save config with custom cache");

        assert_eq!(store.cache_dir(), custom.path);
        assert!(!super::default_export_dir().as_os_str().is_empty());
    }

    #[test]
    fn project_lifecycle_saves_lists_loads_and_deletes_without_touching_external_files() {
        let tmp = TempDir::new("cache_proj");
        let external_dir = TempDir::new("external_out");
        let external_mka = external_dir.path.join("exported.mka");
        fs::write(&external_mka, b"MKA_DATA").expect("Write external mka");

        let store = CacheStore::with_root_dir(tmp.path.clone());
        let p1 = sample_project("proj_old", "2026-12-15T10:00:00Z");
        let p2 = sample_project("proj_new", "2026-12-15T12:00:00Z");

        store.save_project(&p1).expect("Save p1");
        store.save_project(&p2).expect("Save p2");

        let recents = store.list_recent_projects().expect("List recents");
        assert_eq!(recents.len(), 2);
        assert_eq!(recents[0].project_id, "proj_new");
        assert_eq!(recents[1].project_id, "proj_old");

        let loaded = store.load_project("proj_old").expect("Load p1");
        assert_eq!(loaded, p1);

        store.delete_project("proj_old").expect("Delete p1");
        let err = store
            .load_project("proj_old")
            .expect_err("Deleted project should not exist");
        assert_eq!(err.code(), "PROJECT_NOT_FOUND");
        assert!(
            external_mka.exists(),
            "External exported .mka must remain untouched"
        );

        store.clear_all_projects().expect("Clear remaining cache");
        assert!(store.list_recent_projects().expect("List empty").is_empty());
    }

    #[test]
    fn rejects_path_traversal_in_project_id() {
        let tmp = TempDir::new("cache_traversal");
        let store = CacheStore::with_root_dir(tmp.path.clone());
        let err = store
            .load_project("../outside")
            .expect_err("Should reject traversal");
        assert_eq!(err.code(), "PROJECT_NOT_FOUND");
    }

    #[test]
    fn audio_preset_serializes_canonical_snake_case_and_accepts_legacy_aliases() {
        assert_eq!(
            serde_json::to_string(&AudioPreset::Enriched64kMono).unwrap(),
            "\"enriched_64k_mono\""
        );
        assert_eq!(
            serde_json::to_string(&AudioPreset::Compact48kMono).unwrap(),
            "\"compact_48k_mono\""
        );
        assert_eq!(
            serde_json::to_string(&AudioPreset::Hifi96kStereo).unwrap(),
            "\"hifi_96k_stereo\""
        );
        assert_eq!(
            serde_json::from_str::<AudioPreset>("\"enriched64k_mono\"").unwrap(),
            AudioPreset::Enriched64kMono
        );
        assert_eq!(
            serde_json::from_str::<AudioPreset>("\"compact48k_mono\"").unwrap(),
            AudioPreset::Compact48kMono
        );
        assert_eq!(
            serde_json::from_str::<AudioPreset>("\"hifi96k_stereo\"").unwrap(),
            AudioPreset::Hifi96kStereo
        );
    }
}
