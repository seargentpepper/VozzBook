use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use serde::{Deserialize, Serialize};
use specta::Type;

use crate::cache::CacheStore;
use crate::error::AppError;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum EngineKind {
    YtDlp,
    Ffmpeg,
    Ffprobe,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum EngineSource {
    Custom,
    EnginesDir,
    Path,
    Missing,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct EngineBinaryStatus {
    pub available: bool,
    pub version: Option<String>,
    pub source: EngineSource,
    pub path: Option<String>,
}

impl EngineBinaryStatus {
    fn missing() -> Self {
        Self {
            available: false,
            version: None,
            source: EngineSource::Missing,
            path: None,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct EngineHealthReport {
    pub resolved_engines_dir: String,
    pub yt_dlp: EngineBinaryStatus,
    pub ffmpeg: EngineBinaryStatus,
    pub ffprobe: EngineBinaryStatus,
}

#[derive(Debug, Clone)]
pub struct EngineResolver {
    primary_engines_dir: Option<PathBuf>,
    search_dirs: Vec<PathBuf>,
}

impl EngineResolver {
    pub fn default_for_app(cache: &CacheStore) -> Self {
        Self {
            primary_engines_dir: Some(cache.root_dir().join("engines")),
            search_dirs: Vec::new(),
        }
    }

    pub fn with_search_dirs(search_dirs: Vec<PathBuf>, _legacy_dirs: Vec<PathBuf>) -> Self {
        Self {
            primary_engines_dir: None,
            search_dirs,
        }
    }

    pub fn primary_engines_dir(&self) -> Option<&Path> {
        self.primary_engines_dir.as_deref()
    }

    pub fn resolve_binary_location(
        &self,
        kind: EngineKind,
        custom_dir: Option<&Path>,
    ) -> Option<(PathBuf, EngineSource)> {
        let names = engine_names(kind);

        if let Some(dir) = custom_dir {
            if let Some(path) = find_in_directory(dir, names) {
                return Some((path, EngineSource::Custom));
            }
        }

        if let Some(dir) = &self.primary_engines_dir {
            if let Some(path) = find_in_directory(dir, names) {
                return Some((path, EngineSource::EnginesDir));
            }
        }

        for dir in &self.search_dirs {
            if let Some(path) = find_in_directory(dir, names) {
                return Some((path, EngineSource::EnginesDir));
            }
        }

        find_on_path(names).map(|path| (path, EngineSource::Path))
    }

    pub async fn check_engines(&self, cache: &CacheStore) -> Result<EngineHealthReport, AppError> {
        let config = cache.load_config()?;
        let custom_dir = normalized_custom_dir(config.custom_engine_dir.as_deref());
        let resolved_dir = custom_dir
            .clone()
            .or_else(|| self.primary_engines_dir.clone())
            .unwrap_or_else(|| cache.root_dir().join("engines"));

        Ok(EngineHealthReport {
            resolved_engines_dir: resolved_dir.display().to_string(),
            yt_dlp: inspect_engine(
                self.resolve_binary_location(EngineKind::YtDlp, custom_dir.as_deref()),
                EngineKind::YtDlp,
            ),
            ffmpeg: inspect_engine(
                self.resolve_binary_location(EngineKind::Ffmpeg, custom_dir.as_deref()),
                EngineKind::Ffmpeg,
            ),
            ffprobe: inspect_engine(
                self.resolve_binary_location(EngineKind::Ffprobe, custom_dir.as_deref()),
                EngineKind::Ffprobe,
            ),
        })
    }

    pub async fn set_custom_engine_dir(
        &self,
        cache: &CacheStore,
        dir: Option<String>,
    ) -> Result<EngineHealthReport, AppError> {
        let mut config = cache.load_config()?;
        config.custom_engine_dir = dir
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty());
        cache.save_config(&config)?;
        self.check_engines(cache).await
    }

    pub async fn download_engines(
        &self,
        cache: &CacheStore,
        force: bool,
    ) -> Result<EngineHealthReport, AppError> {
        let config = cache.load_config()?;
        let custom_dir = normalized_custom_dir(config.custom_engine_dir.as_deref());
        let target_dir = custom_dir
            .clone()
            .or_else(|| self.primary_engines_dir.clone())
            .unwrap_or_else(|| cache.root_dir().join("engines"));
        fs::create_dir_all(&target_dir).map_err(|err| AppError::IoError {
            message: "No se pudo crear la carpeta de motores.".into(),
            detail: Some(err.to_string()),
        })?;

        let target_dir_clone = target_dir.clone();
        tokio::task::spawn_blocking(move || download_engines_to_dir(&target_dir_clone, force))
            .await
            .map_err(|err| AppError::IoError {
                message: "No se pudo ejecutar la descarga de motores.".into(),
                detail: Some(err.to_string()),
            })??;

        self.check_engines(cache).await
    }
}

fn normalized_custom_dir(value: Option<&str>) -> Option<PathBuf> {
    value
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(PathBuf::from)
}

fn engine_names(kind: EngineKind) -> &'static [&'static str] {
    match kind {
        EngineKind::YtDlp => {
            if cfg!(windows) {
                &["yt-dlp.exe", "yt_dlp.exe"]
            } else {
                &["yt-dlp", "yt-dlp_linux", "yt-dlp-macos"]
            }
        }
        EngineKind::Ffmpeg => {
            if cfg!(windows) {
                &["ffmpeg.exe"]
            } else {
                &["ffmpeg"]
            }
        }
        EngineKind::Ffprobe => {
            if cfg!(windows) {
                &["ffprobe.exe"]
            } else {
                &["ffprobe"]
            }
        }
    }
}

fn find_in_directory(dir: &Path, names: &[&str]) -> Option<PathBuf> {
    for name in names {
        let path = dir.join(name);
        if path.is_file() {
            return Some(path);
        }
    }
    None
}

fn find_on_path(names: &[&str]) -> Option<PathBuf> {
    let path_var = env::var_os("PATH")?;
    for dir in env::split_paths(&path_var) {
        if let Some(path) = find_in_directory(&dir, names) {
            return Some(path);
        }
    }
    None
}

fn inspect_engine(
    resolved: Option<(PathBuf, EngineSource)>,
    kind: EngineKind,
) -> EngineBinaryStatus {
    let Some((path, source)) = resolved else {
        return EngineBinaryStatus::missing();
    };

    let version = match kind {
        EngineKind::YtDlp => run_version(&path, &["--version"]),
        EngineKind::Ffmpeg => run_version(&path, &["-version"]),
        EngineKind::Ffprobe => run_version(&path, &["-version"]),
    };

    EngineBinaryStatus {
        available: true,
        version,
        source,
        path: Some(path.display().to_string()),
    }
}

fn run_version(path: &Path, args: &[&str]) -> Option<String> {
    let output = Command::new(path).args(args).output().ok()?;
    if !output.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&output.stdout);
    text.lines()
        .next()
        .map(str::trim)
        .filter(|line| !line.is_empty())
        .map(ToOwned::to_owned)
}

fn download_engines_to_dir(target_dir: &Path, force: bool) -> Result<(), AppError> {
    let target_dir = target_dir.to_path_buf();
    fs::create_dir_all(&target_dir).map_err(|err| AppError::IoError {
        message: "No se pudo crear la carpeta de motores.".into(),
        detail: Some(err.to_string()),
    })?;

    if cfg!(windows) {
        let yt_target = target_dir.join("yt-dlp.exe");
        if force || !yt_target.is_file() {
            download_file(
                "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe",
                &yt_target,
            )?;
        }

        let ffmpeg_target = target_dir.join("ffmpeg.exe");
        let ffprobe_target = target_dir.join("ffprobe.exe");
        if force || !ffmpeg_target.is_file() || !ffprobe_target.is_file() {
            let archive = target_dir.join("ffmpeg-release.zip");
            download_file(
                "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip",
                &archive,
            )?;

            let extract_dir = target_dir.join(".ffmpeg-extract");
            let _ = fs::remove_dir_all(&extract_dir);
            fs::create_dir_all(&extract_dir).map_err(|err| AppError::IoError {
                message: "No se pudo preparar la extracción de FFmpeg.".into(),
                detail: Some(err.to_string()),
            })?;

            let status = Command::new("tar")
                .args(["-xf"])
                .arg(&archive)
                .arg("-C")
                .arg(&extract_dir)
                .status()
                .map_err(|err| AppError::EngineExecutionFailed {
                    message: "No se pudo iniciar la extracción de FFmpeg.".into(),
                    detail: Some(err.to_string()),
                })?;
            if !status.success() {
                return Err(AppError::EngineExecutionFailed {
                    message: "No se pudo extraer FFmpeg.".into(),
                    detail: None,
                });
            }

            let ffmpeg_source =
                find_file_recursively(&extract_dir, "ffmpeg.exe").ok_or_else(|| {
                    AppError::EngineNotFound {
                        message: "La descarga no contenía ffmpeg.exe.".into(),
                        detail: None,
                    }
                })?;
            let ffprobe_source =
                find_file_recursively(&extract_dir, "ffprobe.exe").ok_or_else(|| {
                    AppError::EngineNotFound {
                        message: "La descarga no contenía ffprobe.exe.".into(),
                        detail: None,
                    }
                })?;
            fs::copy(&ffmpeg_source, &ffmpeg_target).map_err(|err| AppError::IoError {
                message: "No se pudo instalar ffmpeg.exe.".into(),
                detail: Some(err.to_string()),
            })?;
            fs::copy(&ffprobe_source, &ffprobe_target).map_err(|err| AppError::IoError {
                message: "No se pudo instalar ffprobe.exe.".into(),
                detail: Some(err.to_string()),
            })?;

            let _ = fs::remove_file(&archive);
            let _ = fs::remove_dir_all(&extract_dir);
        }
    } else {
        let yt_target = target_dir.join("yt-dlp");
        if force || !yt_target.is_file() {
            download_file(
                "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp",
                &yt_target,
            )?;
            #[cfg(unix)]
            {
                use std::os::unix::fs::PermissionsExt;
                let mut permissions = fs::metadata(&yt_target)
                    .map_err(|err| AppError::IoError {
                        message: "No se pudieron leer los permisos de yt-dlp.".into(),
                        detail: Some(err.to_string()),
                    })?
                    .permissions();
                permissions.set_mode(0o755);
                fs::set_permissions(&yt_target, permissions).map_err(|err| AppError::IoError {
                    message: "No se pudieron configurar los permisos de yt-dlp.".into(),
                    detail: Some(err.to_string()),
                })?;
            }
        }
    }

    Ok(())
}

fn download_file(url: &str, target: &Path) -> Result<(), AppError> {
    let result = if cfg!(windows) {
        Command::new("curl.exe")
            .args(["-L", "--fail", "--output"])
            .arg(target)
            .arg(url)
            .status()
    } else {
        Command::new("curl")
            .args(["-L", "--fail", "--output"])
            .arg(target)
            .arg(url)
            .status()
    };

    match result {
        Ok(status) if status.success() => Ok(()),
        Ok(_) => Err(AppError::EngineExecutionFailed {
            message: "La descarga del motor falló.".into(),
            detail: Some(format!("URL: {url}")),
        }),
        Err(err) => Err(AppError::EngineExecutionFailed {
            message: "No se pudo iniciar la descarga del motor.".into(),
            detail: Some(err.to_string()),
        }),
    }
}

fn find_file_recursively(dir: &Path, file_name: &str) -> Option<PathBuf> {
    let entries = fs::read_dir(dir).ok()?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_file() && path.file_name().and_then(|name| name.to_str()) == Some(file_name) {
            return Some(path);
        }
        if path.is_dir() {
            if let Some(found) = find_file_recursively(&path, file_name) {
                return Some(found);
            }
        }
    }
    None
}

pub fn open_directory_in_explorer(path: &Path) -> Result<(), AppError> {
    fs::create_dir_all(path).map_err(|err| AppError::IoError {
        message: "No se pudo crear la carpeta de motores.".into(),
        detail: Some(err.to_string()),
    })?;

    let result = if cfg!(windows) {
        Command::new("explorer.exe").arg(path).status()
    } else if cfg!(target_os = "macos") {
        Command::new("open").arg(path).status()
    } else {
        Command::new("xdg-open").arg(path).status()
    };

    match result {
        Ok(status) if status.success() => Ok(()),
        Ok(_) => Err(AppError::IoError {
            message: "No se pudo abrir la carpeta de motores.".into(),
            detail: Some(path.display().to_string()),
        }),
        Err(err) => Err(AppError::IoError {
            message: "No se pudo iniciar el explorador de archivos.".into(),
            detail: Some(err.to_string()),
        }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = env::temp_dir().join(format!(
            "vozzbook_engines_test_{name}_{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).expect("create test directory");
        dir
    }

    #[test]
    fn custom_directory_takes_priority_over_engines_directory() {
        let primary = temp_dir("primary");
        let custom = temp_dir("custom");
        let primary_name = if cfg!(windows) {
            "ffmpeg.exe"
        } else {
            "ffmpeg"
        };
        let custom_name = if cfg!(windows) {
            "ffmpeg.exe"
        } else {
            "ffmpeg"
        };
        fs::write(primary.join(primary_name), "primary").expect("write primary engine");
        fs::write(custom.join(custom_name), "custom").expect("write custom engine");

        let resolver = EngineResolver {
            primary_engines_dir: Some(primary.clone()),
            search_dirs: Vec::new(),
        };

        let (path, source) = resolver
            .resolve_binary_location(EngineKind::Ffmpeg, Some(&custom))
            .expect("resolve custom engine");

        assert_eq!(path, custom.join(custom_name));
        assert_eq!(source, EngineSource::Custom);

        let _ = fs::remove_dir_all(primary);
        let _ = fs::remove_dir_all(custom);
    }

    #[test]
    fn missing_engine_reports_missing_resolution() {
        let resolver = EngineResolver::with_search_dirs(vec![], vec![]);
        let status = inspect_engine(None, EngineKind::Ffprobe);

        assert!(!status.available);
        assert_eq!(status.source, EngineSource::Missing);
        assert_eq!(status.path, None);
        assert_eq!(resolver.primary_engines_dir, None);
    }
}
