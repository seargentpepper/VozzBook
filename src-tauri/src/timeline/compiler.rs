use crate::error::AppError;
use crate::timeline::baker::{compute_effective_duration_ms, merge_active_intervals};
use crate::timeline::models::{
    MediaSource, OrderV1, SchemaChapter, SchemaMedia, SchemaSkipSegment, SchemaSubchapter,
    SchemaV1, SkipAction, TimelineMode,
};

/// Parses `HH:MM:SS`, `H:MM:SS` or `MM:SS` into integer milliseconds.
pub fn parse_timestamp_to_ms(ts: &str) -> Result<u64, AppError> {
    let trimmed = ts.trim();
    let parts: Vec<&str> = trimmed.split(':').collect();

    let (hours, minutes, seconds) = match parts.as_slice() {
        [mm, ss] => (0u64, parse_part(mm, trimmed)?, parse_part(ss, trimmed)?),
        [hh, mm, ss] => (
            parse_part(hh, trimmed)?,
            parse_part(mm, trimmed)?,
            parse_part(ss, trimmed)?,
        ),
        _ => {
            return Err(AppError::TimelineValidation {
                message: format!("Formato de tiempo inválido: '{trimmed}'"),
                detail: Some("Usa HH:MM:SS o MM:SS".into()),
            });
        }
    };

    if seconds >= 60 || minutes >= 60 {
        return Err(AppError::TimelineValidation {
            message: format!("Marca de tiempo fuera de rango sexagesimal: '{trimmed}'"),
            detail: None,
        });
    }

    let total_seconds = hours
        .saturating_mul(3600)
        .saturating_add(minutes.saturating_mul(60))
        .saturating_add(seconds);
    Ok(total_seconds.saturating_mul(1000))
}

fn parse_part(segment: &str, full: &str) -> Result<u64, AppError> {
    if segment.is_empty() || !segment.chars().all(|c| c.is_ascii_digit()) {
        return Err(AppError::TimelineValidation {
            message: format!("Componente numérico inválido en tiempo: '{full}'"),
            detail: None,
        });
    }
    segment
        .parse::<u64>()
        .map_err(|err| AppError::TimelineValidation {
            message: format!("No se pudo interpretar el tiempo '{full}'"),
            detail: Some(err.to_string()),
        })
}

/// Extracts an 11-character YouTube video ID from standard watch, youtu.be, shorts or live URLs.
pub fn extract_youtube_video_id(url: &str) -> Option<String> {
    let trimmed = url.trim();
    let without_scheme = trimmed
        .strip_prefix("https://")
        .or_else(|| trimmed.strip_prefix("http://"))?;

    let (host_port, rest) = without_scheme.split_once('/')?;
    let host = host_port.split(':').next()?.to_ascii_lowercase();

    let candidate = if host == "youtu.be" {
        rest.split(['?', '&', '#', '/']).next()?
    } else if matches!(
        host.as_str(),
        "youtube.com" | "www.youtube.com" | "m.youtube.com" | "music.youtube.com"
    ) {
        if let Some(after_watch) = rest.strip_prefix("watch") {
            let query = after_watch.split('#').next()?.strip_prefix('?')?;
            query
                .split('&')
                .find_map(|pair| pair.strip_prefix("v="))
                .map(|val| val.split(['#', '/']).next().unwrap_or(val))?
        } else {
            let path_id = rest
                .strip_prefix("shorts/")
                .or_else(|| rest.strip_prefix("live/"))
                .or_else(|| rest.strip_prefix("embed/"))?;
            path_id.split(['?', '&', '#', '/']).next()?
        }
    } else {
        return None;
    };

    if is_valid_youtube_id(candidate) {
        Some(candidate.to_string())
    } else {
        None
    }
}

fn is_valid_youtube_id(id: &str) -> bool {
    id.len() == 11
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

/// Compiles a human/LLM `OrderV1` into the canonical `SchemaV1` (`timeline_mode: "raw"`).
pub fn compile_order_to_raw(order: &OrderV1, duration_ms: u64) -> Result<SchemaV1, AppError> {
    let source_id =
        extract_youtube_video_id(&order.source_url).ok_or_else(|| AppError::InvalidYoutubeUrl {
            message: "La URL de origen no corresponde a un video válido de YouTube.".into(),
            detail: Some(order.source_url.clone()),
        })?;

    let mut skip_segments = Vec::with_capacity(order.skip_segments.len());
    for (idx, skip) in order.skip_segments.iter().enumerate() {
        let start_ms = parse_timestamp_to_ms(&skip.start)?;
        let end_ms = parse_timestamp_to_ms(&skip.end)?;
        skip_segments.push(SchemaSkipSegment {
            id: format!("skip_{:02}", idx + 1),
            start_ms,
            end_ms,
            category: skip.category,
            default_action: skip.default_action,
            reason: skip.reason.trim().to_string(),
        });
    }

    let mut parsed_chapters = Vec::with_capacity(order.chapters.len());
    for (ch_idx, chapter) in order.chapters.iter().enumerate() {
        let ch_num = ch_idx + 1;
        let start_ms = parse_timestamp_to_ms(&chapter.start)?;
        let mut subchapters = Vec::with_capacity(chapter.subchapters.len());
        for (sub_idx, sub) in chapter.subchapters.iter().enumerate() {
            subchapters.push(SchemaSubchapter {
                id: format!("ch_{:02}_{:02}", ch_num, sub_idx + 1),
                start_ms: parse_timestamp_to_ms(&sub.start)?,
                title: sub.title.trim().to_string(),
            });
        }
        parsed_chapters.push((
            format!("ch_{:02}", ch_num),
            start_ms,
            chapter.title.trim().to_string(),
            subchapters,
        ));
    }

    let chapter_count = parsed_chapters.len();
    let mut chapters = Vec::with_capacity(chapter_count);
    for (idx, (id, start_ms, title, subchapters)) in parsed_chapters.iter().enumerate() {
        let end_ms = if idx + 1 < chapter_count {
            parsed_chapters[idx + 1].1
        } else {
            skip_segments
                .iter()
                .find(|s| s.default_action == SkipAction::EndPlayback && s.start_ms > *start_ms)
                .map(|s| s.start_ms)
                .unwrap_or(duration_ms)
        };
        chapters.push(SchemaChapter {
            id: id.clone(),
            start_ms: *start_ms,
            end_ms,
            title: title.clone(),
            subchapters: subchapters.clone(),
        });
    }

    let merged_cuts = merge_active_intervals(&skip_segments, None, duration_ms);
    let effective_duration_ms = compute_effective_duration_ms(duration_ms, &merged_cuts);

    Ok(SchemaV1 {
        schema_version: "1.0".into(),
        timeline_mode: TimelineMode::Raw,
        media: SchemaMedia {
            source: MediaSource::Youtube,
            source_id,
            source_url: order.source_url.trim().to_string(),
            title: order.media.title.trim().to_string(),
            author: order.media.author.trim().to_string(),
            language: order.media.language.trim().to_string(),
            duration_ms,
            effective_duration_ms,
        },
        chapters,
        skip_segments,
    })
}

#[cfg(test)]
mod tests {
    use super::{compile_order_to_raw, extract_youtube_video_id, parse_timestamp_to_ms};
    use crate::timeline::models::{OrderV1, SchemaV1};

    #[test]
    fn parses_valid_timestamps_and_rejects_invalid_ones() {
        assert_eq!(parse_timestamp_to_ms("00:00:00").unwrap(), 0);
        assert_eq!(parse_timestamp_to_ms("00:19:04").unwrap(), 1_144_000);
        assert_eq!(parse_timestamp_to_ms("1:02:03").unwrap(), 3_723_000);
        assert_eq!(parse_timestamp_to_ms("13:14").unwrap(), 794_000);
        assert!(parse_timestamp_to_ms("00:65:00").is_err());
        assert!(parse_timestamp_to_ms("invalid").is_err());
    }

    #[test]
    fn extracts_youtube_id_and_ignores_playlist_params() {
        assert_eq!(
            extract_youtube_video_id("https://www.youtube.com/watch?v=8kiCDZc3rRQ&list=PL123"),
            Some("8kiCDZc3rRQ".into())
        );
        assert_eq!(
            extract_youtube_video_id("https://youtu.be/8kiCDZc3rRQ?t=42"),
            Some("8kiCDZc3rRQ".into())
        );
        assert_eq!(extract_youtube_video_id("https://example.com/video"), None);
    }

    #[test]
    fn golden_compiles_hermes_order_to_exact_raw_schema() {
        let order: OrderV1 = serde_json::from_str(include_str!(
            "../../../docs/contracts/examples/hermes-order-v1.json"
        ))
        .expect("Valid order fixture");
        let expected: SchemaV1 = serde_json::from_str(include_str!(
            "../../../docs/contracts/examples/hermes-schema-raw-v1.json"
        ))
        .expect("Valid raw schema fixture");

        let compiled = compile_order_to_raw(&order, 1_144_000).expect("Compile should succeed");
        assert_eq!(compiled, expected);
    }
}
