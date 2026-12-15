# Informe de Auditoría — Iteración 1 (Backend Core + IPC Tipado)

> **Fase:** 7 y 8 SDD (`skills/Spec-Driven Development (SDD).md` §7–§8)  
> **Alcance auditado:** Backend Core en `src-tauri/` (`T-001` a `T-014`), contrato abierto `.mka` v1.0 y generación de `src/ipc/bindings.ts` mediante `tauri-specta`.  
> **Política aplicada:** *GitHub-Only Builds* (`skills/Build-and-Release-Policy.md`).

---

## 1. Auditoría Requisito por Requisito (`spec.md`)

| REQ | Criterio de aceptación resumido | Test / Evidencia directa | Estado | Observaciones |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-001` | Detectar `yt-dlp`, `ffmpeg` y `ffprobe` en orden determinista sin bloquear arranque | `engines::resolver::tests::test_resolution_order_and_missing_binary_without_blocking` + `commands::check_engines` | `✅` | Cubierto en backend e IPC. |
| `REQ-002` | Abrir carpeta de motores y re-escanear en caliente sin reiniciar | `engines::resolver::tests::test_custom_dir_and_rescan_updates_report_live` + `commands::open_engines_folder` | `✅` | Cubierto en backend e IPC. |
| `REQ-003` | Persistir y priorizar carpeta personalizada de motores | `engines::resolver::tests::test_custom_dir_and_rescan_updates_report_live` + `commands::set_custom_engine_dir` | `✅` | Cubierto en backend e IPC. |
| `REQ-004` | Extraer primer JSON `order_version: "1.0"` tolerando Markdown/texto extra | `timeline::parser::tests::extracts_order_from_markdown_fences_with_surrounding_prose`, `rejects_invalid_or_unsupported_order_version` | `✅` | Cubierto en backend e IPC (`parse_order_json`). |
| `REQ-005` | Analizar URL YouTube sin descargar audio completo (`--no-playlist`) | `ingest::youtube::tests::test_analyze_args_and_dump_json_parser`, `test_analyze_rejects_non_youtube_urls_early` | `⚠️` | Lógica y parseo verificados; ejecución contra `yt-dlp` real pendiente de UI/integración en `DEBT-002`. |
| `REQ-006` | Compilar Orden JSON → Esquema `v1.0` en ms coincidiendo con `hermes-schema-raw-v1.json` | `timeline::compiler::tests::golden_compiles_hermes_order_to_exact_raw_schema` | `✅` | Igualdad exacta con fixture golden. |
| `REQ-007` | Cargar proyecto con conflictos temporales marcando filas y bloqueando exportación | `timeline::validator::tests::detects_out_of_range_chapter_disorder_and_invalid_skip_non_destructively` + `commands::validate_project` | `✅` | Bloqueo visual en UI pendiente de Iteración 2 (`DEBT-001`). |
| `REQ-008` | Descargar audio + miniatura a caché estándar con progreso `%` en vivo | `ingest::youtube::tests::test_download_args_and_progress_line_parser` + evento `download-progress` | `⚠️` | Parseo y streaming implementados; prueba real con `yt-dlp` registrada en `DEBT-002`. |
| `REQ-009` | Editar metadatos, capítulos y subcapítulos persistiendo en caché sin alterar audio | `cache::store::tests::project_lifecycle_saves_lists_loads_and_deletes_without_touching_external_files` + `commands::save_project_draft` | `✅` | Persistencia atómica verificada. |
| `REQ-010` | Activar/desactivar `skip_segments` y recalcular duración efectiva | `timeline::baker::tests::merges_contiguous_and_overlapping_intervals_and_respects_toggles` | `✅` | Fusión de intervalos y toggles cubiertos. |
| `REQ-011` | Recortar portada 1:1 a `1000×1000 px` desde miniatura o imagen local | `cover::processor::tests::crops_16_9_image_to_exact_1000x1000_jpeg`, `rejects_corrupt_image_bytes_and_invalid_crop_rect` | `✅` | Ejecuta dentro de `tokio::task::spawn_blocking`. |
| `REQ-012` | Exportar `.mka` `baked` con `atrim`/`acrossfade`, Opus enriquecido y capítulos recalculados | `timeline::baker::tests::golden_bakes_hermes_raw_to_exact_baked_schema`, `muxer::mka::tests::test_filters_and_ffmetadata_args_for_zero_one_and_multi_segments` | `⚠️` | Filtros, `FFMETADATA1` y algoritmo golden en verde; prueba E2E con binario `ffmpeg` real en `DEBT-002`. |
| `REQ-013` | Verificar con `ffprobe` pista Opus, portada binaria, capítulos y `VOZZBOOK_METADATA_JSON` | `muxer::mka::tests::test_pipeline_and_verify_ffprobe_inspection_and_destination_collision` | `✅` | Validador JSON de `ffprobe` y colisión verificados. |
| `REQ-014` | Conservar caché tras exportar, listar/abrir/eliminar recientes y abrir carpeta caché | `cache::store::tests::project_lifecycle_saves_lists_loads_and_deletes_without_touching_external_files` + `commands::open_cache_folder` | `✅` | Cubierto en backend e IPC. |
| `REQ-015` | Abortar fallos recuperables sin corromper caché/destino devolviendo `AppError` claro | `error::tests::all_error_variants_serialize_with_expected_taxonomy_codes`, `muxer::mka::tests::export_fails_cleanly_when_ffmpeg_or_ffprobe_is_missing` | `✅` | Las 9 variantes serializan `{ code, message, detail }`. |

---

## 2. Suite Técnica y Auditorías Transversales

| Verificación | Comando / Método | Resultado |
| :--- | :--- | :--- |
| **Tests Rust (Backend Core + `tauri-specta`)** | `cargo test --manifest-path src-tauri/Cargo.toml` | `28 passed; 0 failed` |
| **Lint estricto Rust** | `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings` | `0 warnings / exit 0` |
| **Formato Rust** | `cargo fmt --manifest-path src-tauri/Cargo.toml --check` | `exit 0` |
| **Frontera IPC y Capabilities** | `ipc::tests::exports_typescript_bindings_and_validates_capabilities` | `15 comandos + 2 eventos` exportados en `src/ipc/bindings.ts`; `capabilities/default.json` válido |
| **Bloques `unsafe`** | Escaneo `Select-String` en `src-tauri/src/**/*.rs` | `0 ocurrencias` |
| **`unwrap`/`expect`/`panic!` en comandos IPC** | Escaneo `Select-String` en `src-tauri/src/ipc/commands.rs` | `0 ocurrencias` |
| **Bloqueos síncronos en comandos `async`** | Escaneo `Select-String` (`std::fs::`, `std::thread::sleep`, `block_on`) en `commands.rs` | `0 ocurrencias` |
| **Frontend Web (`package.json`, `vitest`, HTMLs)** | Pendiente de Iteración 2 al recibir HTMLs del equipo de diseño | Registrado en `DEBT-001` |

---

## 3. Conclusión del Gate de Cierre (Iteración 1)

- Cero requisitos en estado `❌`.
- Los tres ítems `⚠️` (`REQ-005`, `REQ-008`, `REQ-012` integración real con binarios externos y capa visual React) quedan formalmente registrados con responsable e iteración objetivo en [`docs/debt-register.md`](../debt-register.md).
- El Backend Core y los bindings [`src/ipc/bindings.ts`](../../src/ipc/bindings.ts) quedan listos para conectar la UI de **VozzBook Studio**.
