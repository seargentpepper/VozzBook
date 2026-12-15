# Changelog — VozzBook Suite

## [0.2.1-suite] — 2026-12-15 (Evolución App + Documentación Web Bilingüe)

### Añadido / Mejorado
- **Branding VozzBook Suite (`DEBT-006`):** título de ventana, `productName` en [`src-tauri/tauri.conf.json`](src-tauri/tauri.conf.json), [`index.html`](index.html), portada SVG de respaldo y diccionarios UI actualizados.
- **Portada real inmediata en análisis (`DEBT-007`):** `analyze_youtube_source` descarga automáticamente la miniatura de YouTube (`--write-thumbnail --skip-download`) en caché para mostrar y encuadrar la portada 1:1 desde el primer instante.
- **Acerca de enriquecido + enlace GitHub (`DEBT-008`):** [`src/components/AboutDialog.tsx`](src/components/AboutDialog.tsx) muestra resumen de arquitectura desde `README.md` y botón directo a `https://github.com/seargentpepper/VozzBook` mediante `open_external_url`.
- **Internacionalización comunitaria desacoplada (`DEBT-009`):** diccionarios externos [`src/locales/`](src/locales/) (`es.json`, `en.json`, `README.md` de contribución vía PR), selector **ES | EN** en menú y Preferencias, Plantilla Gemini bilingüe y test automático de paridad de claves.
- **Rutas claras y selector nativo de carpetas (`DEBT-010`):** comandos IPC `get_storage_info` y `pick_folder` (`rfd`), soporte de `custom_cache_dir` en `config.json`, carpeta de exportación por defecto (`Music/VozzBook` en lugar de `.`) y botones nativos en Preferencias y barra de exportación.
- **Documentación y sitio web bilingüe (`docs/`):** guía en inglés para reproductores ([`docs/contracts/mka-player-guide.md`](docs/contracts/mka-player-guide.md)), landing bilingüe ([`docs/index.html`](docs/index.html)) y especificación web `.mka v1.0` ([`docs/mka-format.html`](docs/mka-format.html)).

## [0.2.0-ui] — 2026-12-15 (Iteración 2 — Frontend Integrado + Homologación IPC/CLI)

### Añadido / Conectado
- **Frontend React integrado en raíz (`src/` + Vite + Tailwind CSS + Vitest):**
  - Portada e integración de la UI en raíz ([`src/App.tsx`](src/App.tsx), [`src/components/`](src/components/)) manteniendo `vozzbook-UI/` intacta hasta validación del usuario.
  - Cliente IPC tipado [`src/ipc/client.ts`](src/ipc/client.ts) y mappers [`src/lib/mappers.ts`](src/lib/mappers.ts) conectados a los 19 comandos IPC y eventos en streaming (`download-progress`, `export-progress`), con respaldo informativo en navegador fuera de Tauri.
  - Generador **"Copiar Plantilla Gemini"** ([`src/lib/geminiTemplate.ts`](src/lib/geminiTemplate.ts)) alineado al esquema `order_version: "1.0"` (`DEBT-004` resuelta).
  - Suite Vitest ([`src/lib/__tests__/`](src/lib/__tests__/)) cubriendo plantilla Gemini, mappers, rutas, parsing tolerante y balance de cortes (3 archivos, 10 tests).
- **Homologación Backend/IPC/CLI:**
  - Comandos IPC añadidos en `src-tauri/src/ipc/commands.rs`: `clear_all_cache`, `get_app_config`, `save_app_config`, `get_project_cover_data_url` y variante `CoverInput::CustomBase64` (`src/ipc/bindings.ts` regenerado).
  - Serialización canónica `AudioPreset` (`enriched_64k_mono`, `compact_48k_mono`, `hifi_96k_stereo`) con alias retrocompatibles en Rust y emisión canónica `media` / `default_action` en JSON `v1.0`.
  - Unificación de marca/ruta (`VozzBook Studio`, `%LOCALAPPDATA%\VozzBookStudio\cache`) y `devUrl` configurado en [`src-tauri/tauri.conf.json`](src-tauri/tauri.conf.json).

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
