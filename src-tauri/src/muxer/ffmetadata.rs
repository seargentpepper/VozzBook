use std::fmt::Write;

use crate::error::AppError;
use crate::timeline::SchemaV1;

/// Escapes special characters (`\`, `=`, `;`, `#`, newline) per `ffmpeg` FFMETADATA1 rules.
pub fn escape_ffmetadata_value(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    for ch in value.chars() {
        match ch {
            '\r' => {}
            '\\' | '=' | ';' | '#' => {
                out.push('\\');
                out.push(ch);
            }
            '\n' => {
                out.push('\\');
                out.push('\n');
            }
            other => out.push(other),
        }
    }
    out
}

/// Generates an `FFMETADATA1` document containing global tags, `VOZZBOOK_METADATA_JSON` and chapters.
pub fn build_ffmetadata(schema: &SchemaV1) -> Result<String, AppError> {
    let json_compact =
        serde_json::to_string(schema).map_err(|err| AppError::TimelineValidation {
            message: "No se pudo serializar el esquema JSON v1.0 para incrustar en .mka.".into(),
            detail: Some(err.to_string()),
        })?;

    let mut doc = String::from(";FFMETADATA1\n");
    let _ = writeln!(
        doc,
        "TITLE={}",
        escape_ffmetadata_value(&schema.media.title)
    );
    let _ = writeln!(
        doc,
        "ARTIST={}",
        escape_ffmetadata_value(&schema.media.author)
    );
    let _ = writeln!(
        doc,
        "LANGUAGE={}",
        escape_ffmetadata_value(&schema.media.language)
    );
    let _ = writeln!(
        doc,
        "VOZZBOOK_METADATA_JSON={}",
        escape_ffmetadata_value(&json_compact)
    );

    for chapter in &schema.chapters {
        doc.push_str("\n[CHAPTER]\n");
        doc.push_str("TIMEBASE=1/1000\n");
        let _ = writeln!(doc, "START={}", chapter.start_ms);
        let _ = writeln!(doc, "END={}", chapter.end_ms);
        let _ = writeln!(doc, "title={}", escape_ffmetadata_value(&chapter.title));
    }

    Ok(doc)
}

#[cfg(test)]
mod tests {
    use super::{build_ffmetadata, escape_ffmetadata_value};
    use crate::timeline::SchemaV1;

    #[test]
    fn escapes_ffmetadata_special_characters() {
        let raw = "Titulo=Prueba; con #hash \\ barra\ny salto";
        assert_eq!(
            escape_ffmetadata_value(raw),
            "Titulo\\=Prueba\\; con \\#hash \\\\ barra\\\ny salto"
        );
    }

    #[test]
    fn builds_ffmetadata_with_embedded_v1_json_and_all_chapters() {
        let baked: SchemaV1 = serde_json::from_str(include_str!(
            "../../../docs/contracts/examples/hermes-schema-baked-v1.json"
        ))
        .expect("Valid baked fixture");

        let meta = build_ffmetadata(&baked).expect("Build FFMETADATA1");
        assert!(meta.starts_with(";FFMETADATA1\n"));
        assert!(meta
            .contains("TITLE=¿Evidencias Arqueológicas? - Hermes Trismegisto en la Arqueología\n"));
        assert!(meta.contains("ARTIST=Laura Egiptología\n"));
        assert!(meta.contains("LANGUAGE=es\n"));
        assert!(meta.contains("VOZZBOOK_METADATA_JSON="));
        assert!(meta.contains("[CHAPTER]\nTIMEBASE=1/1000\nSTART=0\nEND=34000\n"));
        assert!(meta
            .contains("START=895000\nEND=1040000\ntitle=La Tabla Esmeralda (Tabula Smaragdina)"));
    }
}
