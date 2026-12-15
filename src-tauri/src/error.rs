use serde::Serialize;
use std::fmt;

/// Serializable application error returned across IPC commands.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum AppError {
    EngineNotFound {
        message: String,
        detail: Option<String>,
    },
    EngineExecutionFailed {
        message: String,
        detail: Option<String>,
    },
    InvalidOrderJson {
        message: String,
        detail: Option<String>,
    },
    InvalidYoutubeUrl {
        message: String,
        detail: Option<String>,
    },
    TimelineValidation {
        message: String,
        detail: Option<String>,
    },
    ImageProcessing {
        message: String,
        detail: Option<String>,
    },
    ProjectNotFound {
        message: String,
        detail: Option<String>,
    },
    DestinationExists {
        message: String,
        detail: Option<String>,
    },
    IoError {
        message: String,
        detail: Option<String>,
    },
}

#[derive(Debug, Serialize)]
struct SerializedError<'a> {
    code: &'a str,
    message: &'a str,
    detail: Option<&'a str>,
}

impl AppError {
    /// Returns the stable error code registered in `docs/error-taxonomy.md`.
    pub fn code(&self) -> &'static str {
        match self {
            Self::EngineNotFound { .. } => "ENGINE_NOT_FOUND",
            Self::EngineExecutionFailed { .. } => "ENGINE_EXECUTION_FAILED",
            Self::InvalidOrderJson { .. } => "INVALID_ORDER_JSON",
            Self::InvalidYoutubeUrl { .. } => "INVALID_YOUTUBE_URL",
            Self::TimelineValidation { .. } => "TIMELINE_VALIDATION",
            Self::ImageProcessing { .. } => "IMAGE_PROCESSING",
            Self::ProjectNotFound { .. } => "PROJECT_NOT_FOUND",
            Self::DestinationExists { .. } => "DESTINATION_EXISTS",
            Self::IoError { .. } => "IO_ERROR",
        }
    }

    /// Returns the user-facing message for this error.
    pub fn message(&self) -> &str {
        match self {
            Self::EngineNotFound { message, .. }
            | Self::EngineExecutionFailed { message, .. }
            | Self::InvalidOrderJson { message, .. }
            | Self::InvalidYoutubeUrl { message, .. }
            | Self::TimelineValidation { message, .. }
            | Self::ImageProcessing { message, .. }
            | Self::ProjectNotFound { message, .. }
            | Self::DestinationExists { message, .. }
            | Self::IoError { message, .. } => message,
        }
    }

    /// Returns optional diagnostic detail for logging or troubleshooting.
    pub fn detail(&self) -> Option<&str> {
        match self {
            Self::EngineNotFound { detail, .. }
            | Self::EngineExecutionFailed { detail, .. }
            | Self::InvalidOrderJson { detail, .. }
            | Self::InvalidYoutubeUrl { detail, .. }
            | Self::TimelineValidation { detail, .. }
            | Self::ImageProcessing { detail, .. }
            | Self::ProjectNotFound { detail, .. }
            | Self::DestinationExists { detail, .. }
            | Self::IoError { detail, .. } => detail.as_deref(),
        }
    }
}

impl fmt::Display for AppError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self.detail() {
            Some(detail) => write!(f, "[{}] {} ({})", self.code(), self.message(), detail),
            None => write!(f, "[{}] {}", self.code(), self.message()),
        }
    }
}

impl std::error::Error for AppError {}

impl specta::Type for AppError {
    fn definition(types: &mut specta::Types) -> specta::datatype::DataType {
        #[derive(specta::Type, Serialize)]
        #[serde(rename = "AppError")]
        #[allow(dead_code)]
        struct AppErrorShape {
            code: String,
            message: String,
            detail: Option<String>,
        }
        AppErrorShape::definition(types)
    }
}

impl Serialize for AppError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        SerializedError {
            code: self.code(),
            message: self.message(),
            detail: self.detail(),
        }
        .serialize(serializer)
    }
}

#[cfg(test)]
mod tests {
    use super::AppError;
    use serde_json::Value;

    #[test]
    fn all_error_variants_serialize_with_expected_taxonomy_codes() {
        let cases = vec![
            (
                AppError::EngineNotFound {
                    message: "No se encontro yt-dlp".into(),
                    detail: Some("engines/".into()),
                },
                "ENGINE_NOT_FOUND",
                "No se encontro yt-dlp",
                Some("engines/"),
            ),
            (
                AppError::EngineExecutionFailed {
                    message: "ffmpeg fallo".into(),
                    detail: Some("exit 1".into()),
                },
                "ENGINE_EXECUTION_FAILED",
                "ffmpeg fallo",
                Some("exit 1"),
            ),
            (
                AppError::InvalidOrderJson {
                    message: "JSON invalido".into(),
                    detail: None,
                },
                "INVALID_ORDER_JSON",
                "JSON invalido",
                None,
            ),
            (
                AppError::InvalidYoutubeUrl {
                    message: "URL no valida".into(),
                    detail: None,
                },
                "INVALID_YOUTUBE_URL",
                "URL no valida",
                None,
            ),
            (
                AppError::TimelineValidation {
                    message: "Capitulo fuera de rango".into(),
                    detail: Some("ch_07".into()),
                },
                "TIMELINE_VALIDATION",
                "Capitulo fuera de rango",
                Some("ch_07"),
            ),
            (
                AppError::ImageProcessing {
                    message: "Imagen corrupta".into(),
                    detail: None,
                },
                "IMAGE_PROCESSING",
                "Imagen corrupta",
                None,
            ),
            (
                AppError::ProjectNotFound {
                    message: "Proyecto no encontrado".into(),
                    detail: Some("proj_1".into()),
                },
                "PROJECT_NOT_FOUND",
                "Proyecto no encontrado",
                Some("proj_1"),
            ),
            (
                AppError::DestinationExists {
                    message: "El archivo ya existe".into(),
                    detail: Some("book.mka".into()),
                },
                "DESTINATION_EXISTS",
                "El archivo ya existe",
                Some("book.mka"),
            ),
            (
                AppError::IoError {
                    message: "Permiso denegado".into(),
                    detail: Some("write".into()),
                },
                "IO_ERROR",
                "Permiso denegado",
                Some("write"),
            ),
        ];

        for (err, expected_code, expected_msg, expected_detail) in cases {
            let value: Value = serde_json::to_value(&err).expect("AppError should serialize");
            assert_eq!(value["code"], expected_code);
            assert_eq!(value["message"], expected_msg);
            match expected_detail {
                Some(d) => assert_eq!(value["detail"], d),
                None => assert!(value["detail"].is_null()),
            }
        }
    }
}
