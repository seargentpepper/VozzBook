# Changelog — VozzBook Studio

## [0.2.0-backend] — 2026-12-15 (Iteración 1 — Backend Core + Contrato `.mka` v1.0)

### Añadido
- **Gobernanza y Contratos SDD:**
  - `AGENTS.md`, `docs/constitution.md`, `docs/contracts/mka-format-v1.md`, `docs/contracts/ipc.md`, `docs/contracts/state.md`, `docs/error-taxonomy.md`, `docs/unsafe-register.md`, `docs/debt-register.md`.
  - Biblioteca JSON de referencia en `docs/contracts/examples/` (`hermes-order-v1.json`, `hermes-schema-raw-v1.json`, `hermes-schema-baked-v1.json`).
  - Especificación MVP (`docs/specs/mvp-studio/spec.md`), maqueta editable (`docs/specs/mvp-studio/ui-concept.md`), plan técnico (`docs/specs/mvp-studio/plan.md`) y desglose verificable (`docs/specs/mvp-studio/tasks.md`).
- **Backend Core en Rust (`src-tauri/`):**
  - `AppError` serializable con 9 códigos estables (`src-tauri/src/error.rs`).
  - `TimelineEngine` puro (`src-tauri/src/timeline/`): sanitización de `order_version: "1.0"`, compilación a milisegundos enteros con IDs estables, validación no destructiva y recálculo determinista `raw → baked` validado con tests *golden*.
  - `CacheStore` atómico (`src-tauri/src/cache/store.rs`): gestión de `config.json`, `proyecto.json`, recientes y limpieza segura sin tocar `.mka` exportados.
  - `EngineResolver` (`src-tauri/src/engines/resolver.rs`): resolución desacoplada `custom → engines/ → PATH` para `yt-dlp`, `ffmpeg` y `ffprobe`, re-escaneo en caliente y apertura en explorador.
  - `CoverProcessor` (`src-tauri/src/cover/processor.rs`): recorte 1:1 a `1000×1000 px` JPEG con crate `image` en `tokio::task::spawn_blocking`.
  - `IngestService` (`src-tauri/src/ingest/youtube.rs`): inspección `yt-dlp --dump-json --no-playlist` y descarga Opus + miniatura con streaming de progreso.
  - `MkaMuxerService` (`src-tauri/src/muxer/`): generador `FFMETADATA1` con `VOZZBOOK_METADATA_JSON`, filtros `atrim` + `acrossfade` (35 ms), perfiles Opus enriquecidos (`64k mono` defecto, `48k mono`, `96k stereo`), pipeline atómico en 2 pasos y verificación `ffprobe`.
- **Frontera IPC Tauri v2 + `tauri-specta`:**
  - 15 comandos IPC, 2 eventos en streaming (`download-progress`, `export-progress`), `capabilities/default.json` y cliente tipado generado en `src/ipc/bindings.ts`.
- **Auditoría Iteración 1:** Informe en `docs/reports/iteration-1.md` (28 tests Rust en verde, `clippy -D warnings` y `fmt --check` limpios).
