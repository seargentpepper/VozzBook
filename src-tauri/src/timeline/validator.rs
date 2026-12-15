use crate::timeline::models::{SchemaV1, ValidationIssue, ValidationTargetKind};

/// Non-destructively validates chronological order, bounds against `duration_ms` and chapter hierarchy.
pub fn validate_schema(schema: &SchemaV1) -> Vec<ValidationIssue> {
    let mut issues = Vec::new();
    let duration_ms = schema.media.duration_ms;

    if duration_ms == 0 {
        issues.push(ValidationIssue {
            target_kind: ValidationTargetKind::Media,
            target_id: schema.media.source_id.clone(),
            field: "duration_ms".into(),
            code: "ZERO_DURATION".into(),
            message: "La duración total del medio debe ser mayor a 0 ms.".into(),
        });
    }

    let mut prev_chapter_start: Option<u64> = None;
    for chapter in &schema.chapters {
        if chapter.title.trim().is_empty() {
            issues.push(ValidationIssue {
                target_kind: ValidationTargetKind::Chapter,
                target_id: chapter.id.clone(),
                field: "title".into(),
                code: "EMPTY_TITLE".into(),
                message: "El título del capítulo no puede estar vacío.".into(),
            });
        }
        if chapter.start_ms >= chapter.end_ms {
            issues.push(ValidationIssue {
                target_kind: ValidationTargetKind::Chapter,
                target_id: chapter.id.clone(),
                field: "end_ms".into(),
                code: "INVALID_RANGE".into(),
                message: "El fin del capítulo debe ser posterior a su inicio.".into(),
            });
        }
        if chapter.end_ms > duration_ms {
            issues.push(ValidationIssue {
                target_kind: ValidationTargetKind::Chapter,
                target_id: chapter.id.clone(),
                field: "end_ms".into(),
                code: "OUT_OF_DURATION".into(),
                message: "El capítulo excede la duración real del audio.".into(),
            });
        }
        if let Some(prev) = prev_chapter_start {
            if chapter.start_ms < prev {
                issues.push(ValidationIssue {
                    target_kind: ValidationTargetKind::Chapter,
                    target_id: chapter.id.clone(),
                    field: "start_ms".into(),
                    code: "CHRONOLOGICAL_ORDER".into(),
                    message: "El inicio del capítulo es anterior al capítulo previo.".into(),
                });
            }
        }
        prev_chapter_start = Some(chapter.start_ms);

        let mut prev_sub_start: Option<u64> = None;
        for sub in &chapter.subchapters {
            if sub.title.trim().is_empty() {
                issues.push(ValidationIssue {
                    target_kind: ValidationTargetKind::Subchapter,
                    target_id: sub.id.clone(),
                    field: "title".into(),
                    code: "EMPTY_TITLE".into(),
                    message: "El título del subcapítulo no puede estar vacío.".into(),
                });
            }
            if sub.start_ms < chapter.start_ms || sub.start_ms >= chapter.end_ms {
                issues.push(ValidationIssue {
                    target_kind: ValidationTargetKind::Subchapter,
                    target_id: sub.id.clone(),
                    field: "start_ms".into(),
                    code: "OUT_OF_PARENT_CHAPTER".into(),
                    message: "El subcapítulo está fuera de los límites de su capítulo padre."
                        .into(),
                });
            }
            if let Some(prev_sub) = prev_sub_start {
                if sub.start_ms < prev_sub {
                    issues.push(ValidationIssue {
                        target_kind: ValidationTargetKind::Subchapter,
                        target_id: sub.id.clone(),
                        field: "start_ms".into(),
                        code: "CHRONOLOGICAL_ORDER".into(),
                        message: "El subcapítulo es anterior al subcapítulo previo.".into(),
                    });
                }
            }
            prev_sub_start = Some(sub.start_ms);
        }
    }

    let mut prev_skip_start: Option<u64> = None;
    for skip in &schema.skip_segments {
        if skip.start_ms >= skip.end_ms {
            issues.push(ValidationIssue {
                target_kind: ValidationTargetKind::SkipSegment,
                target_id: skip.id.clone(),
                field: "end_ms".into(),
                code: "INVALID_RANGE".into(),
                message: "El fin del segmento a omitir debe ser mayor al inicio.".into(),
            });
        }
        if skip.end_ms > duration_ms {
            issues.push(ValidationIssue {
                target_kind: ValidationTargetKind::SkipSegment,
                target_id: skip.id.clone(),
                field: "end_ms".into(),
                code: "OUT_OF_DURATION".into(),
                message: "El segmento a omitir excede la duración real del audio.".into(),
            });
        }
        if let Some(prev_skip) = prev_skip_start {
            if skip.start_ms < prev_skip {
                issues.push(ValidationIssue {
                    target_kind: ValidationTargetKind::SkipSegment,
                    target_id: skip.id.clone(),
                    field: "start_ms".into(),
                    code: "CHRONOLOGICAL_ORDER".into(),
                    message: "El segmento a omitir es anterior al segmento previo.".into(),
                });
            }
        }
        prev_skip_start = Some(skip.start_ms);
    }

    issues
}

#[cfg(test)]
mod tests {
    use super::validate_schema;
    use crate::timeline::models::{SchemaV1, ValidationTargetKind};

    #[test]
    fn valid_hermes_raw_schema_produces_zero_issues() {
        let raw: SchemaV1 = serde_json::from_str(include_str!(
            "../../../docs/contracts/examples/hermes-schema-raw-v1.json"
        ))
        .expect("Valid raw fixture");
        let issues = validate_schema(&raw);
        assert!(issues.is_empty(), "Expected no issues, got {:?}", issues);
    }

    #[test]
    fn detects_out_of_range_chapter_disorder_and_invalid_skip_non_destructively() {
        let mut raw: SchemaV1 = serde_json::from_str(include_str!(
            "../../../docs/contracts/examples/hermes-schema-raw-v1.json"
        ))
        .expect("Valid raw fixture");

        raw.chapters[6].end_ms = 1_500_000;
        raw.chapters[2].start_ms = 300_000;
        raw.skip_segments[0].start_ms = raw.skip_segments[0].end_ms;

        let issues = validate_schema(&raw);
        assert!(issues
            .iter()
            .any(|i| i.target_kind == ValidationTargetKind::Chapter && i.target_id == "ch_07"));
        assert!(issues
            .iter()
            .any(|i| i.target_kind == ValidationTargetKind::Chapter && i.target_id == "ch_03"));
        assert!(issues.iter().any(
            |i| i.target_kind == ValidationTargetKind::SkipSegment && i.target_id == "skip_01"
        ));
    }
}
