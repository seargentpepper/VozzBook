use std::collections::HashMap;

use crate::error::AppError;
use crate::timeline::models::{
    SchemaChapter, SchemaMedia, SchemaSkipSegment, SchemaSubchapter, SchemaV1, TimelineMode,
};

/// Filters active skip segments (defaulting to enabled) and merges contiguous or overlapping intervals.
pub fn merge_active_intervals(
    skip_segments: &[SchemaSkipSegment],
    enabled_map: Option<&HashMap<String, bool>>,
    duration_ms: u64,
) -> Vec<(u64, u64)> {
    let mut active: Vec<(u64, u64)> = skip_segments
        .iter()
        .filter(|seg| {
            enabled_map
                .and_then(|map| map.get(&seg.id).copied())
                .unwrap_or(true)
        })
        .filter_map(|seg| {
            let start = seg.start_ms.min(duration_ms);
            let end = seg.end_ms.min(duration_ms);
            (start < end).then_some((start, end))
        })
        .collect();

    active.sort_unstable_by_key(|&(start, end)| (start, end));

    let mut merged: Vec<(u64, u64)> = Vec::with_capacity(active.len());
    for (start, end) in active {
        if let Some(last) = merged.last_mut() {
            if start <= last.1 {
                last.1 = last.1.max(end);
                continue;
            }
        }
        merged.push((start, end));
    }

    merged
}

/// Computes net duration after subtracting merged cut intervals.
pub fn compute_effective_duration_ms(duration_ms: u64, merged_cuts: &[(u64, u64)]) -> u64 {
    let removed: u64 = merged_cuts
        .iter()
        .map(|&(start, end)| end.saturating_sub(start))
        .sum();
    duration_ms.saturating_sub(removed)
}

/// Maps a raw timeline timestamp `t_raw` onto the baked timeline by subtracting cumulative cuts before `t_raw`.
pub fn map_raw_to_baked(t_raw: u64, merged_cuts: &[(u64, u64)]) -> u64 {
    let removed_before: u64 = merged_cuts
        .iter()
        .filter(|&&(start, _)| start < t_raw)
        .map(|&(start, end)| t_raw.min(end).saturating_sub(start))
        .sum();
    t_raw.saturating_sub(removed_before)
}

/// Recalculates chapters, subchapters and header metrics from `raw` to `baked`.
pub fn bake_timeline(
    schema: &SchemaV1,
    enabled_map: Option<&HashMap<String, bool>>,
    actual_duration_ms: Option<u64>,
) -> Result<SchemaV1, AppError> {
    let merged_cuts =
        merge_active_intervals(&schema.skip_segments, enabled_map, schema.media.duration_ms);
    let computed_duration = compute_effective_duration_ms(schema.media.duration_ms, &merged_cuts);
    let final_duration_ms = actual_duration_ms.unwrap_or(computed_duration);

    if final_duration_ms == 0 {
        return Err(AppError::TimelineValidation {
            message: "Los cortes activos eliminan la totalidad del audio.".into(),
            detail: None,
        });
    }

    let mut baked_chapters = Vec::with_capacity(schema.chapters.len());
    for chapter in &schema.chapters {
        let new_start = map_raw_to_baked(chapter.start_ms, &merged_cuts).min(final_duration_ms);
        let new_end = map_raw_to_baked(chapter.end_ms, &merged_cuts).min(final_duration_ms);
        if new_end <= new_start {
            continue;
        }

        let mut baked_subs = Vec::with_capacity(chapter.subchapters.len());
        let mut last_sub_start: Option<u64> = None;
        for sub in &chapter.subchapters {
            let mapped_start = map_raw_to_baked(sub.start_ms, &merged_cuts)
                .max(new_start)
                .min(new_end);
            if mapped_start >= new_end {
                continue;
            }
            if last_sub_start == Some(mapped_start) {
                continue;
            }
            last_sub_start = Some(mapped_start);
            baked_subs.push(SchemaSubchapter {
                id: sub.id.clone(),
                start_ms: mapped_start,
                title: sub.title.clone(),
            });
        }

        baked_chapters.push(SchemaChapter {
            id: chapter.id.clone(),
            start_ms: new_start,
            end_ms: new_end,
            title: chapter.title.clone(),
            subchapters: baked_subs,
        });
    }

    if baked_chapters.is_empty() && !schema.chapters.is_empty() {
        return Err(AppError::TimelineValidation {
            message: "Todos los capítulos quedaron absorbidos por los cortes activos.".into(),
            detail: None,
        });
    }

    if let Some(last_chapter) = baked_chapters.last_mut() {
        if actual_duration_ms.is_some() && last_chapter.end_ms > final_duration_ms {
            last_chapter.end_ms = final_duration_ms;
        }
    }

    Ok(SchemaV1 {
        schema_version: schema.schema_version.clone(),
        timeline_mode: TimelineMode::Baked,
        media: SchemaMedia {
            source: schema.media.source,
            source_id: schema.media.source_id.clone(),
            source_url: schema.media.source_url.clone(),
            title: schema.media.title.clone(),
            author: schema.media.author.clone(),
            language: schema.media.language.clone(),
            duration_ms: final_duration_ms,
            effective_duration_ms: final_duration_ms,
        },
        chapters: baked_chapters,
        skip_segments: Vec::new(),
    })
}

#[cfg(test)]
mod tests {
    use std::collections::HashMap;

    use super::{
        bake_timeline, compute_effective_duration_ms, map_raw_to_baked, merge_active_intervals,
    };
    use crate::timeline::models::{SchemaSkipSegment, SchemaV1, SkipAction, SkipCategory};

    #[test]
    fn golden_bakes_hermes_raw_to_exact_baked_schema() {
        let raw: SchemaV1 = serde_json::from_str(include_str!(
            "../../../docs/contracts/examples/hermes-schema-raw-v1.json"
        ))
        .expect("Valid raw fixture");
        let expected_baked: SchemaV1 = serde_json::from_str(include_str!(
            "../../../docs/contracts/examples/hermes-schema-baked-v1.json"
        ))
        .expect("Valid baked fixture");

        let baked = bake_timeline(&raw, None, None).expect("Bake should succeed");
        assert_eq!(baked, expected_baked);
    }

    #[test]
    fn merges_contiguous_and_overlapping_intervals_and_respects_toggles() {
        let skips = vec![
            SchemaSkipSegment {
                id: "skip_01".into(),
                start_ms: 10_000,
                end_ms: 20_000,
                category: SkipCategory::Sponsor,
                default_action: SkipAction::Skip,
                reason: "A".into(),
            },
            SchemaSkipSegment {
                id: "skip_02".into(),
                start_ms: 20_000,
                end_ms: 35_000,
                category: SkipCategory::SelfPromo,
                default_action: SkipAction::Skip,
                reason: "B".into(),
            },
            SchemaSkipSegment {
                id: "skip_03".into(),
                start_ms: 30_000,
                end_ms: 45_000,
                category: SkipCategory::Outro,
                default_action: SkipAction::EndPlayback,
                reason: "C".into(),
            },
        ];

        assert_eq!(
            merge_active_intervals(&skips, None, 60_000),
            vec![(10_000, 45_000)]
        );
        assert_eq!(
            compute_effective_duration_ms(60_000, &[(10_000, 45_000)]),
            25_000
        );
        assert_eq!(map_raw_to_baked(50_000, &[(10_000, 45_000)]), 15_000);

        let mut toggles = HashMap::new();
        toggles.insert("skip_02".into(), false);
        assert_eq!(
            merge_active_intervals(&skips, Some(&toggles), 60_000),
            vec![(10_000, 20_000), (30_000, 45_000)]
        );
    }

    #[test]
    fn drops_absorbed_chapter_and_shifts_chapter_starting_inside_cut() {
        let mut raw: SchemaV1 = serde_json::from_str(include_str!(
            "../../../docs/contracts/examples/hermes-schema-raw-v1.json"
        ))
        .expect("Valid raw fixture");

        // Make ch_01 completely absorbed by a new intro cut [0, 40_000], which also covers ch_02 start (34_000)
        raw.skip_segments.insert(
            0,
            SchemaSkipSegment {
                id: "skip_00".into(),
                start_ms: 0,
                end_ms: 40_000,
                category: SkipCategory::Intro,
                default_action: SkipAction::Skip,
                reason: "Long intro".into(),
            },
        );

        let baked = bake_timeline(&raw, None, None).expect("Bake should handle edge cases");
        assert!(!baked.chapters.iter().any(|c| c.id == "ch_01"));
        let ch02 = baked
            .chapters
            .iter()
            .find(|c| c.id == "ch_02")
            .expect("ch_02 kept");
        assert_eq!(ch02.start_ms, 0);
        assert_eq!(ch02.end_ms, 71_000);
        assert_eq!(ch02.subchapters[0].start_ms, 0);
        assert_eq!(ch02.subchapters[1].start_ms, 46_000);
    }
}
