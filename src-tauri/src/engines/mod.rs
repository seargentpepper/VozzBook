use std::env;
use std::fs;
#[cfg(any(target_os = "windows", test))]
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::Command;
#[cfg(any(target_os = "windows", test))]
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
#[cfg(any(target_os = "windows", test))]
use sha2::{Digest, Sha256};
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
        #[cfg(not(target_os = "windows"))]
        {
            let _ = (cache, force);
            return Err(AppError::EngineExecutionFailed {
                message: "La descarga automática de motores solo está disponible en Windows. En macOS/Linux, selecciona una carpeta local que contenga yt-dlp, ffmpeg y ffprobe.".into(),
                detail: None,
            });
        }

        #[cfg(target_os = "windows")]
        {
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

#[cfg(target_os = "windows")]
fn download_engines_to_dir(target_dir: &Path, force: bool) -> Result<(), AppError> {
    let target_dir = target_dir.to_path_buf();
    fs::create_dir_all(&target_dir).map_err(|err| AppError::IoError {
        message: "No se pudo crear la carpeta de motores.".into(),
        detail: Some(err.to_string()),
    })?;

    let yt_target = target_dir.join("yt-dlp.exe");
    let ffmpeg_target = target_dir.join("ffmpeg.exe");
    let ffprobe_target = target_dir.join("ffprobe.exe");
    let need_yt_dlp = force || !yt_target.is_file();
    let need_ffmpeg = force || !ffmpeg_target.is_file() || !ffprobe_target.is_file();

    if !need_yt_dlp && !need_ffmpeg {
        return Ok(());
    }

    let mut temp_dir = TemporaryDownloadDir::create(&target_dir)?;
    let download_result = (|| -> Result<(), AppError> {
        let yt_asset = "yt-dlp.exe";
        let ffmpeg_archive = "ffmpeg-master-latest-win64-lgpl.zip";
        let yt_download = temp_dir.path().join(yt_asset);
        let yt_sums = temp_dir.path().join("yt-dlp-SHA2-256SUMS");
        let ffmpeg_download = temp_dir.path().join(ffmpeg_archive);
        let ffmpeg_sums = temp_dir.path().join("ffmpeg-checksums.sha256");

        let mut checksum_assets = Vec::new();
        if need_yt_dlp {
            download_file(
                "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe",
                &yt_download,
            )?;
            download_file(
                "https://github.com/yt-dlp/yt-dlp/releases/latest/download/SHA2-256SUMS",
                &yt_sums,
            )?;
            checksum_assets.push(ChecksumAsset {
                file: &yt_download,
                checksum_file: &yt_sums,
                asset_name: yt_asset,
            });
        }

        if need_ffmpeg {
            download_file(
                &format!(
                "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/{ffmpeg_archive}"
            ),
                &ffmpeg_download,
            )?;
            download_file(
                "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/checksums.sha256",
                &ffmpeg_sums,
            )?;
            checksum_assets.push(ChecksumAsset {
                file: &ffmpeg_download,
                checksum_file: &ffmpeg_sums,
                asset_name: ffmpeg_archive,
            });
        }

        verify_checksum_assets_then(&checksum_assets, || {
            let extracted_engines =
                if need_ffmpeg {
                    let extract_dir = temp_dir.path().join("ffmpeg-extract");
                    fs::create_dir(&extract_dir).map_err(|err| AppError::IoError {
                        message: "No se pudo preparar la extracción de FFmpeg.".into(),
                        detail: Some(err.to_string()),
                    })?;

                    let status = Command::new("tar")
                        .args(["-xf"])
                        .arg(&ffmpeg_download)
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

                    let ffmpeg_source = find_file_recursively(&extract_dir, "ffmpeg.exe")
                        .ok_or_else(|| AppError::EngineNotFound {
                            message: "La descarga no contenía ffmpeg.exe.".into(),
                            detail: None,
                        })?;
                    let ffprobe_source = find_file_recursively(&extract_dir, "ffprobe.exe")
                        .ok_or_else(|| AppError::EngineNotFound {
                            message: "La descarga no contenía ffprobe.exe.".into(),
                            detail: None,
                        })?;
                    Some((ffmpeg_source, ffprobe_source))
                } else {
                    None
                };

            if need_yt_dlp {
                fs::copy(&yt_download, &yt_target).map_err(|err| AppError::IoError {
                    message: "No se pudo instalar yt-dlp.exe.".into(),
                    detail: Some(err.to_string()),
                })?;
            }
            if let Some((ffmpeg_source, ffprobe_source)) = extracted_engines {
                fs::copy(ffmpeg_source, &ffmpeg_target).map_err(|err| AppError::IoError {
                    message: "No se pudo instalar ffmpeg.exe.".into(),
                    detail: Some(err.to_string()),
                })?;
                fs::copy(ffprobe_source, &ffprobe_target).map_err(|err| AppError::IoError {
                    message: "No se pudo instalar ffprobe.exe.".into(),
                    detail: Some(err.to_string()),
                })?;
            }
            Ok(())
        })?;

        Ok(())
    })();

    match download_result {
        Ok(()) => {
            temp_dir.cleanup()?;
            Ok(())
        }
        Err(download_error) => match temp_dir.cleanup() {
            Ok(()) => Err(download_error),
            Err(cleanup_error) => Err(AppError::IoError {
                message: "Falló la descarga y no se pudieron limpiar los archivos temporales."
                    .into(),
                detail: Some(format!("{download_error}; {cleanup_error}")),
            }),
        },
    }
}

#[cfg(any(target_os = "windows", test))]
struct ChecksumAsset<'a> {
    file: &'a Path,
    checksum_file: &'a Path,
    asset_name: &'a str,
}

#[cfg(any(target_os = "windows", test))]
fn verify_checksum_assets_then<T>(
    assets: &[ChecksumAsset<'_>],
    continue_after_verification: impl FnOnce() -> Result<T, AppError>,
) -> Result<T, AppError> {
    for asset in assets {
        verify_sha256_from_sum_file(asset.file, asset.checksum_file, asset.asset_name)?;
    }
    continue_after_verification()
}

#[cfg(any(target_os = "windows", test))]
fn verify_sha256_from_sum_file(
    file: &Path,
    checksum_file: &Path,
    asset_name: &str,
) -> Result<(), AppError> {
    let sums =
        fs::read_to_string(checksum_file).map_err(|err| AppError::EngineExecutionFailed {
            message: "No se pudo leer el archivo oficial de checksums SHA-256.".into(),
            detail: Some(err.to_string()),
        })?;

    let mut expected = None;
    for line in sums.lines() {
        let mut fields = line.split_whitespace();
        let Some(hash) = fields.next() else {
            continue;
        };
        let Some(name) = fields.next() else {
            continue;
        };
        if name.trim_start_matches('*') != asset_name {
            continue;
        }
        if hash.len() != 64 || !hash.bytes().all(|byte| byte.is_ascii_hexdigit()) {
            return Err(checksum_error(
                asset_name,
                "el checksum publicado no es un SHA-256 válido",
            ));
        }
        if expected.replace(hash.to_ascii_lowercase()).is_some() {
            return Err(checksum_error(
                asset_name,
                "el archivo oficial contiene checksums ambiguos",
            ));
        }
    }

    let expected = expected.ok_or_else(|| {
        checksum_error(
            asset_name,
            "no se encontró el asset en el archivo oficial de checksums",
        )
    })?;

    let mut file = fs::File::open(file).map_err(|err| {
        checksum_error(
            asset_name,
            &format!("no se pudo abrir el archivo descargado: {err}"),
        )
    })?;
    let mut hasher = Sha256::new();
    let mut buffer = [0u8; 64 * 1024];
    loop {
        let bytes_read = file.read(&mut buffer).map_err(|err| {
            checksum_error(
                asset_name,
                &format!("no se pudo leer el archivo descargado: {err}"),
            )
        })?;
        if bytes_read == 0 {
            break;
        }
        hasher.update(&buffer[..bytes_read]);
    }
    let actual = hasher
        .finalize()
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect::<String>();

    if actual != expected {
        return Err(checksum_error(
            asset_name,
            &format!("el SHA-256 calculado ({actual}) no coincide con el publicado"),
        ));
    }

    Ok(())
}

#[cfg(any(target_os = "windows", test))]
fn checksum_error(asset_name: &str, detail: &str) -> AppError {
    AppError::EngineExecutionFailed {
        message: format!("No se pudo verificar el checksum SHA-256 de {asset_name}."),
        detail: Some(detail.to_string()),
    }
}

#[cfg(any(target_os = "windows", test))]
struct TemporaryDownloadDir {
    path: PathBuf,
}

#[cfg(any(target_os = "windows", test))]
impl TemporaryDownloadDir {
    fn create(parent: &Path) -> Result<Self, AppError> {
        let timestamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_err(|err| AppError::IoError {
                message: "No se pudo determinar el nombre de la carpeta temporal.".into(),
                detail: Some(err.to_string()),
            })?
            .as_nanos();
        let path = parent.join(format!(
            ".vozzbook-engine-download-{}-{timestamp}",
            std::process::id()
        ));
        fs::create_dir(&path).map_err(|err| AppError::IoError {
            message: "No se pudo crear la carpeta temporal para descargar motores.".into(),
            detail: Some(err.to_string()),
        })?;
        Ok(Self { path })
    }

    fn path(&self) -> &Path {
        &self.path
    }

    #[cfg(target_os = "windows")]
    fn cleanup(&mut self) -> Result<(), AppError> {
        fs::remove_dir_all(&self.path).map_err(|err| AppError::IoError {
            message: "No se pudieron limpiar los archivos temporales de descarga.".into(),
            detail: Some(err.to_string()),
        })?;
        self.path.clear();
        Ok(())
    }
}

#[cfg(any(target_os = "windows", test))]
impl Drop for TemporaryDownloadDir {
    fn drop(&mut self) {
        if !self.path.as_os_str().is_empty() {
            let _ = fs::remove_dir_all(&self.path);
        }
    }
}

#[cfg(target_os = "windows")]
fn download_file(url: &str, target: &Path) -> Result<(), AppError> {
    let result = Command::new("curl.exe")
        .args(["-L", "--fail", "--silent", "--show-error", "--output"])
        .arg(target)
        .arg(url)
        .status();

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

#[cfg(target_os = "windows")]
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

    #[test]
    fn invalid_sha256_prevents_extraction_or_install_and_cleans_temporary_files() {
        let root = temp_dir("bad_checksum");
        let temp_dir = TemporaryDownloadDir::create(&root).expect("create download temp dir");
        let temp_path = temp_dir.path().to_path_buf();
        let downloaded_asset = temp_dir.path().join("ffmpeg.zip");
        let checksum_file = temp_dir.path().join("checksums.sha256");
        let install_target = root.join("ffmpeg.exe");
        fs::write(&downloaded_asset, b"untrusted archive").expect("write archive");
        fs::write(&checksum_file, format!("{}  ffmpeg.zip\n", "0".repeat(64)))
            .expect("write invalid checksum");
        let mut extraction_or_install_ran = false;

        let result = verify_checksum_assets_then(
            &[ChecksumAsset {
                file: &downloaded_asset,
                checksum_file: &checksum_file,
                asset_name: "ffmpeg.zip",
            }],
            || {
                extraction_or_install_ran = true;
                fs::write(&install_target, b"installed").map_err(|err| AppError::IoError {
                    message: "test install failed".into(),
                    detail: Some(err.to_string()),
                })?;
                Ok(())
            },
        );

        assert!(result.is_err());
        assert!(!extraction_or_install_ran);
        assert!(!install_target.exists());
        drop(temp_dir);
        assert!(!temp_path.exists());
        fs::remove_dir_all(root).expect("remove test directory");
    }

    #[test]
    fn matching_upstream_sha256_allows_the_next_installation_step() {
        let root = temp_dir("valid_checksum");
        let downloaded_asset = root.join("yt-dlp.exe");
        let checksum_file = root.join("SHA2-256SUMS");
        let content = b"verified executable";
        fs::write(&downloaded_asset, content).expect("write executable");
        let expected = Sha256::digest(content)
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect::<String>();
        fs::write(
            &checksum_file,
            format!("{expected}  yt-dlp.exe\n{}  another-file\n", "a".repeat(64)),
        )
        .expect("write checksum list");
        let mut installation_step_ran = false;

        verify_checksum_assets_then(
            &[ChecksumAsset {
                file: &downloaded_asset,
                checksum_file: &checksum_file,
                asset_name: "yt-dlp.exe",
            }],
            || {
                installation_step_ran = true;
                Ok(())
            },
        )
        .expect("matching checksum should pass");

        assert!(installation_step_ran);
        fs::remove_dir_all(root).expect("remove test directory");
    }

    #[cfg(not(target_os = "windows"))]
    #[tokio::test]
    async fn automatic_engine_download_is_rejected_on_non_windows() {
        let root = temp_dir("non_windows_download");
        let cache = CacheStore::with_root_dir(root.clone());
        let resolver = EngineResolver::default_for_app(&cache);

        let error = resolver
            .download_engines(&cache, false)
            .await
            .expect_err("non-Windows engine auto-download must be disabled");

        assert!(error.message().contains("solo está disponible en Windows"));
        assert!(!root.join("engines").exists());
        fs::remove_dir_all(root).expect("remove test directory");
    }
}
