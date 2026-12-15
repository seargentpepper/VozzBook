pub mod baker;
pub mod compiler;
pub mod models;
pub mod parser;
pub mod validator;

pub use baker::{
    bake_timeline, compute_effective_duration_ms, map_raw_to_baked, merge_active_intervals,
};
pub use compiler::{compile_order_to_raw, extract_youtube_video_id, parse_timestamp_to_ms};
pub use models::*;
pub use parser::parse_order_json;
pub use validator::validate_schema;
