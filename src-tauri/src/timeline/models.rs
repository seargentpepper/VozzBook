use serde::{Deserialize, Serialize};
use specta::Type;

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct OrderV1 {
    pub order_version: String,
    pub source_url: String,
    pub media: OrderMedia,
    #[serde(default)]
    pub chapters: Vec<OrderChapter>,
    #[serde(default)]
    pub skip_segments: Vec<OrderSkipSegment>,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct OrderMedia {
    pub title: String,
    pub author: String,
    pub language: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct OrderChapter {
    pub start: String,
    pub title: String,
    #[serde(default)]
    pub subchapters: Vec<OrderSubchapter>,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct OrderSubchapter {
    pub start: String,
    pub title: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct OrderSkipSegment {
    pub start: String,
    pub end: String,
    pub category: SkipCategory,
    pub default_action: SkipAction,
    pub reason: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum TimelineMode {
    Raw,
    Baked,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum MediaSource {
    Youtube,
    Local,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum SkipCategory {
    Intro,
    Sponsor,
    SelfPromo,
    Outro,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize, Type)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum SkipAction {
    Skip,
    EndPlayback,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct SchemaV1 {
    pub schema_version: String,
    pub timeline_mode: TimelineMode,
    pub media: SchemaMedia,
    pub chapters: Vec<SchemaChapter>,
    pub skip_segments: Vec<SchemaSkipSegment>,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct SchemaMedia {
    pub source: MediaSource,
    pub source_id: String,
    pub source_url: String,
    pub title: String,
    pub author: String,
    pub language: String,
    pub duration_ms: u64,
    pub effective_duration_ms: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct SchemaChapter {
    pub id: String,
    pub start_ms: u64,
    pub end_ms: u64,
    pub title: String,
    pub subchapters: Vec<SchemaSubchapter>,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct SchemaSubchapter {
    pub id: String,
    pub start_ms: u64,
    pub title: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct SchemaSkipSegment {
    pub id: String,
    pub start_ms: u64,
    pub end_ms: u64,
    pub category: SkipCategory,
    pub default_action: SkipAction,
    pub reason: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum ValidationTargetKind {
    Media,
    Chapter,
    Subchapter,
    SkipSegment,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize, Type)]
pub struct ValidationIssue {
    pub target_kind: ValidationTargetKind,
    pub target_id: String,
    pub field: String,
    pub code: String,
    pub message: String,
}
