use std::fs;
use std::path::Path;

use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::GenericImageView;
use serde::{Deserialize, Serialize};
use specta::Type;

use crate::cache::CropRect;
use crate::error::AppError;

pub const COVER_TARGET_SIZE: u32 = 1000;

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct CoverPreviewResult {
    pub output_path: String,
    pub width: u32,
    pub height: u32,
    pub bytes_len: u64,
}

/// Crops a source image to 1:1 and resizes it to `1000x1000 px` JPEG atomically.
pub fn process_cover_blocking(
    source_path: &Path,
    output_path: &Path,
    crop: Option<CropRect>,
) -> Result<CoverPreviewResult, AppError> {
    if !source_path.is_file() {
        return Err(AppError::ImageProcessing {
            message: "No se encontró el archivo de imagen de portada.".into(),
            detail: Some(source_path.display().to_string()),
        });
    }

    let img = image::open(source_path).map_err(|err| AppError::ImageProcessing {
        message: "No se pudo decodificar la imagen de portada.".into(),
        detail: Some(err.to_string()),
    })?;

    let (w, h) = img.dimensions();
    if w == 0 || h == 0 {
        return Err(AppError::ImageProcessing {
            message: "La imagen de portada tiene dimensiones inválidas.".into(),
            detail: None,
        });
    }

    let (cx, cy, side) = compute_square_crop(w, h, crop)?;
    let cropped = img.crop_imm(cx, cy, side, side);
    let resized = cropped.resize_exact(COVER_TARGET_SIZE, COVER_TARGET_SIZE, FilterType::Lanczos3);
    let rgb = resized.to_rgb8();

    let mut encoded = Vec::new();
    let encoder = JpegEncoder::new_with_quality(&mut encoded, 90);
    rgb.write_with_encoder(encoder)
        .map_err(|err| AppError::ImageProcessing {
            message: "No se pudo codificar la portada final a JPEG.".into(),
            detail: Some(err.to_string()),
        })?;

    write_atomic_bytes(output_path, &encoded)?;

    Ok(CoverPreviewResult {
        output_path: output_path.display().to_string(),
        width: COVER_TARGET_SIZE,
        height: COVER_TARGET_SIZE,
        bytes_len: encoded.len() as u64,
    })
}

/// Runs `process_cover_blocking` inside `tokio::task::spawn_blocking`.
pub async fn process_cover_image(
    source_path: &Path,
    output_path: &Path,
    crop: Option<CropRect>,
) -> Result<CoverPreviewResult, AppError> {
    let src = source_path.to_path_buf();
    let dst = output_path.to_path_buf();
    tokio::task::spawn_blocking(move || process_cover_blocking(&src, &dst, crop))
        .await
        .map_err(|err| AppError::ImageProcessing {
            message: "Falló la tarea de procesamiento de portada.".into(),
            detail: Some(err.to_string()),
        })?
}

fn compute_square_crop(
    width: u32,
    height: u32,
    crop: Option<CropRect>,
) -> Result<(u32, u32, u32), AppError> {
    let min_dim = width.min(height);
    let Some(rect) = crop else {
        let side = min_dim;
        return Ok(((width - side) / 2, (height - side) / 2, side));
    };

    if !rect.x.is_finite()
        || !rect.y.is_finite()
        || !rect.size.is_finite()
        || rect.x < 0.0
        || rect.x >= 1.0
        || rect.y < 0.0
        || rect.y >= 1.0
        || rect.size <= 0.0
        || rect.size > 1.0
    {
        return Err(AppError::ImageProcessing {
            message: "Las coordenadas de recorte 1:1 son inválidas.".into(),
            detail: Some(format!("x={}, y={}, size={}", rect.x, rect.y, rect.size)),
        });
    }

    let side = ((rect.size * (min_dim as f64)).round() as u32)
        .max(1)
        .min(min_dim);
    let cx = ((rect.x * (width as f64)).round() as u32).min(width - side);
    let cy = ((rect.y * (height as f64)).round() as u32).min(height - side);
    Ok((cx, cy, side))
}

fn write_atomic_bytes(target: &Path, bytes: &[u8]) -> Result<(), AppError> {
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|err| AppError::IoError {
            message: "No se pudo crear el directorio de portada.".into(),
            detail: Some(err.to_string()),
        })?;
    }
    let tmp_name = format!(
        "{}.tmp.{}",
        target
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("cover"),
        std::process::id()
    );
    let tmp_path = target.with_file_name(tmp_name);
    fs::write(&tmp_path, bytes).map_err(|err| AppError::IoError {
        message: "No se pudo escribir portada temporal.".into(),
        detail: Some(err.to_string()),
    })?;
    fs::rename(&tmp_path, target).map_err(|err| AppError::IoError {
        message: "No se pudo guardar portada final.".into(),
        detail: Some(err.to_string()),
    })
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::PathBuf;
    use std::sync::atomic::{AtomicU64, Ordering};

    use image::{ImageBuffer, Rgb};

    use super::{process_cover_blocking, process_cover_image, COVER_TARGET_SIZE};
    use crate::cache::CropRect;

    static TEST_COUNTER: AtomicU64 = AtomicU64::new(0);

    struct TempDir {
        path: PathBuf,
    }

    impl TempDir {
        fn new(prefix: &str) -> Self {
            let id = TEST_COUNTER.fetch_add(1, Ordering::Relaxed);
            let path = std::env::temp_dir().join(format!(
                "vozzbook_cov_{prefix}_{}_{}",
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

    #[tokio::test]
    async fn crops_16_9_image_to_exact_1000x1000_jpeg() {
        let tmp = TempDir::new("ok");
        let src = tmp.path.join("thumb.png");
        let dst = tmp.path.join("cover.jpg");

        let img: ImageBuffer<Rgb<u8>, Vec<u8>> = ImageBuffer::from_fn(1280, 720, |x, y| {
            Rgb([(x % 255) as u8, (y % 255) as u8, 120])
        });
        img.save(&src).expect("Save synthetic 16:9 image");

        let res = process_cover_image(
            &src,
            &dst,
            Some(CropRect {
                x: 0.2,
                y: 0.0,
                size: 0.9,
            }),
        )
        .await
        .expect("Should crop and resize");

        assert_eq!(res.width, COVER_TARGET_SIZE);
        assert_eq!(res.height, COVER_TARGET_SIZE);
        assert!(res.bytes_len > 0);

        let decoded = image::open(&dst).expect("Open generated JPEG");
        assert_eq!(decoded.width(), COVER_TARGET_SIZE);
        assert_eq!(decoded.height(), COVER_TARGET_SIZE);
    }

    #[test]
    fn rejects_corrupt_image_bytes_and_invalid_crop_rect() {
        let tmp = TempDir::new("err");
        let corrupt = tmp.path.join("bad.webp");
        let dst = tmp.path.join("cover.jpg");
        fs::write(&corrupt, b"NOT_AN_IMAGE").unwrap();

        let err = process_cover_blocking(&corrupt, &dst, None).expect_err("Corrupt bytes fail");
        assert_eq!(err.code(), "IMAGE_PROCESSING");

        let valid_src = tmp.path.join("ok.png");
        let img: ImageBuffer<Rgb<u8>, Vec<u8>> =
            ImageBuffer::from_fn(400, 400, |_, _| Rgb([10, 20, 30]));
        img.save(&valid_src).unwrap();

        let bad_crop = process_cover_blocking(
            &valid_src,
            &dst,
            Some(CropRect {
                x: -0.1,
                y: 0.0,
                size: 0.5,
            }),
        )
        .expect_err("Negative crop coordinate fails");
        assert_eq!(bad_crop.code(), "IMAGE_PROCESSING");
    }
}
