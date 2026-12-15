use serde::{Deserialize, Serialize};
use specta::Type;
use tauri_specta::Event;

use crate::ingest::DownloadProgressEvent;
use crate::muxer::ExportProgressEvent;

#[derive(Debug, Clone, PartialEq, Deserialize, Serialize, Type, Event)]
pub struct DownloadProgress(pub DownloadProgressEvent);

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type, Event)]
pub struct ExportProgress(pub ExportProgressEvent);
