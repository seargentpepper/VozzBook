use crate::error::AppError;
use crate::timeline::models::OrderV1;

/// Extracts and deserializes the first valid `order_version: "1.0"` JSON object
/// from raw clipboard or LLM output text.
pub fn parse_order_json(raw_text: &str) -> Result<OrderV1, AppError> {
    let candidates = extract_json_object_slices(raw_text);
    let mut last_error: Option<String> = None;

    for slice in candidates {
        match serde_json::from_str::<OrderV1>(slice) {
            Ok(order) => {
                if order.order_version.trim() != "1.0" {
                    last_error = Some(format!(
                        "Versión de orden no soportada: '{}'. Se esperaba '1.0'.",
                        order.order_version
                    ));
                    continue;
                }
                if order.media.title.trim().is_empty() {
                    last_error = Some("El campo media.title no puede estar vacío.".into());
                    continue;
                }
                return Ok(order);
            }
            Err(err) => {
                last_error = Some(err.to_string());
            }
        }
    }

    Err(AppError::InvalidOrderJson {
        message: "No se encontró una Orden JSON válida (order_version \"1.0\") en el texto proporcionado.".into(),
        detail: last_error,
    })
}

fn extract_json_object_slices(text: &str) -> Vec<&str> {
    let mut slices = Vec::new();
    let mut depth: usize = 0;
    let mut start_idx: Option<usize> = None;
    let mut in_string = false;
    let mut escaped = false;

    for (idx, ch) in text.char_indices() {
        if in_string {
            if escaped {
                escaped = false;
                continue;
            }
            match ch {
                '\\' => escaped = true,
                '"' => in_string = false,
                _ => {}
            }
            continue;
        }

        match ch {
            '"' => in_string = true,
            '{' => {
                if depth == 0 {
                    start_idx = Some(idx);
                }
                depth += 1;
            }
            '}' if depth > 0 => {
                depth -= 1;
                if depth == 0 {
                    if let Some(start) = start_idx.take() {
                        slices.push(&text[start..=idx]);
                    }
                }
            }
            _ => {}
        }
    }

    slices
}

#[cfg(test)]
mod tests {
    use super::parse_order_json;

    #[test]
    fn extracts_order_from_markdown_fences_with_surrounding_prose() {
        let fixture = include_str!("../../../docs/contracts/examples/hermes-order-v1.json");
        let noisy = format!(
            "Aqui tienes tu orden en JSON lista para pegar:\n\n```json\n{}\n```\n\nEspero que te sirva.",
            fixture
        );

        let parsed = parse_order_json(&noisy).expect("Should extract valid OrderV1 from markdown");
        assert_eq!(parsed.order_version, "1.0");
        assert_eq!(parsed.chapters.len(), 7);
        assert_eq!(parsed.skip_segments.len(), 2);
    }

    #[test]
    fn rejects_invalid_or_unsupported_order_version() {
        let err = parse_order_json("Hola, esto no tiene ningun JSON valido")
            .expect_err("Should reject text without JSON");
        assert_eq!(err.code(), "INVALID_ORDER_JSON");

        let wrong_version = r#"{"order_version":"2.0","source_url":"https://youtu.be/8kiCDZc3rRQ","media":{"title":"T","author":"A","language":"es"}}"#;
        let err_ver =
            parse_order_json(wrong_version).expect_err("Should reject unsupported order_version");
        assert_eq!(err_ver.code(), "INVALID_ORDER_JSON");
    }
}
