# Desglose de Tareas Verificables — Backend Core VozzBook Studio (`tasks.md`)

> **Fase:** 5 SDD — Criterio de granularidad: **una tarea, una verificación en aislamiento** (`skills/Spec-Driven Development (SDD).md` §5).  
> **Anclas normativas:** [`spec.md`](spec.md) (`REQ-001`..`REQ-015`) y [`plan.md`](plan.md) (`M1`..`M7`).  
> **Regla de ejecución (Fase 6):** Cada tarea sigue estrictamente `RED → GREEN → REFACTOR`.

---

## Grafo de Tareas (`T-001` a `T-015`)

### T-001 — Inicializar crate Rust y catálogo serializable `AppError`
- **Requirement anchors:** `REQ-015`
- **Slice type:** `horizontal` (base transversal de errores serializables requerida por todo comando IPC).
- **Independently verifiable:** `sí` — `cargo test --manifest-path src-tauri/Cargo.toml error::tests`
- **Dependencies:** Ninguna
- **Acceptance criteria:** `IF ocurre un fallo durante la inspección, descarga, procesamiento de imagen o exportación (error de red, bloqueo de YouTube, carpeta destino sin permisos, espacio insuficiente o fallo de motor externo), THEN el sistema SHALL abortar únicamente la operación en curso, preservar los datos editados y la caché existente sin corromperlos, y mostrar un mensaje de error claro con la causa reportada.`
- **Files affected:** `.gitignore`, `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, `src-tauri/src/error.rs`

---

### T-002 — Implementar `CacheStore` atómico (`config.json` y `proyecto.json`)
- **Requirement anchors:** `REQ-008`, `REQ-009`, `REQ-014`
- **Slice type:** `vertical` (persistencia, listado de recientes, borrado manual y apertura de carpeta de caché).
- **Independently verifiable:** `sí` — `cargo test --manifest-path src-tauri/Cargo.toml cache::tests`
- **Dependencies:** `T-001`
- **Acceptance criteria:** `WHEN una exportación finaliza con éxito, THEN el sistema SHALL conservar intacta la carpeta semicruda del proyecto en caché para re-exportaciones futuras, listar el proyecto en recientes y ofrecer en la interfaz un botón directo para abrir la carpeta de caché en el explorador del sistema y acciones manuales para eliminar un proyecto o vaciar la caché.`
- **Files affected:** `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, `src-tauri/src/cache/mod.rs`, `src-tauri/src/cache/store.rs`

---

### T-003 — Implementar `EngineResolver` (detección determinista y versiones)
- **Requirement anchors:** `REQ-001`
- **Slice type:** `vertical` (resolución `custom → engines/ → PATH` y reporte de estado/versión sin bloquear arranque).
- **Independently verifiable:** `sí` — `cargo test --manifest-path src-tauri/Cargo.toml engines::tests::test_resolution_order`
- **Dependencies:** `T-001`, `T-002`
- **Acceptance criteria:** `WHEN la aplicación inicia, THEN el sistema SHALL verificar la disponibilidad y versión de los tres motores externos requeridos (extractor de YouTube, procesador multimedia e inspector de medios) en orden determinista (ruta personalizada si existe, carpeta local de motores junto a la aplicación y variable de entorno del sistema), permitiendo abrir la interfaz incluso si falta alguno.`
- **Files affected:** `src-tauri/src/lib.rs`, `src-tauri/src/engines/mod.rs`, `src-tauri/src/engines/resolver.rs`

---

### T-004 — Ruta personalizada de motores, apertura de carpeta y re-escaneo en caliente
- **Requirement anchors:** `REQ-002`, `REQ-003`
- **Slice type:** `vertical` (persistencia de ruta personalizada y refresco en caliente de `EngineHealthReport`).
- **Independently verifiable:** `sí` — `cargo test --manifest-path src-tauri/Cargo.toml engines::tests::test_custom_dir_and_rescan`
- **Dependencies:** `T-002`, `T-003`
- **Acceptance criteria:** `WHEN el usuario activa la acción para abrir la carpeta de motores o re-escanear motores, THEN el sistema SHALL abrir la carpeta local de motores en el explorador de archivos del sistema o volver a ejecutar la detección de versiones sin requerir reiniciar la aplicación.` · `WHEN el usuario selecciona una carpeta personalizada válida para localizar los motores externos, THEN el sistema SHALL persistir esa preferencia y priorizarla en las detecciones actuales y futuras por encima de la carpeta local predeterminada y del sistema.`
- **Files affected:** `src-tauri/src/engines/resolver.rs`, `src-tauri/src/cache/store.rs`

---

### T-005 — Implementar `TimelineEngine::parser` (sanitización tolerante `OrderV1`)
- **Requirement anchors:** `REQ-004`
- **Slice type:** `vertical` (extracción del primer objeto JSON válido `order_version: "1.0"` desde texto libre/Markdown).
- **Independently verifiable:** `sí` — `cargo test --manifest-path src-tauri/Cargo.toml timeline::parser::tests`
- **Dependencies:** `T-001`
- **Acceptance criteria:** `WHEN el usuario pega o importa texto en el área de Orden JSON, THEN el sistema SHALL extraer el primer objeto JSON válido compatible con order_version: "1.0" ignorando cercas de código Markdown o texto introductorio/final sobrante.`
- **Files affected:** `src-tauri/src/lib.rs`, `src-tauri/src/timeline/mod.rs`, `src-tauri/src/timeline/models.rs`, `src-tauri/src/timeline/parser.rs`

---

### T-006 — Implementar `TimelineEngine::compiler` (`OrderV1 → SchemaV1` + test golden)
- **Requirement anchors:** `REQ-006`
- **Slice type:** `vertical` (conversión `HH:MM:SS` → `ms`, IDs estables, `end_ms` automático y contraste contra `hermes-schema-raw-v1.json`).
- **Independently verifiable:** `sí` — `cargo test --manifest-path src-tauri/Cargo.toml timeline::compiler::tests`
- **Dependencies:** `T-005`
- **Acceptance criteria:** `WHEN existe una Orden JSON válida y la duración real del video fue obtenida, THEN el sistema SHALL compilar el proyecto al Esquema v1.0 convirtiendo todos los tiempos HH:MM:SS a milisegundos enteros, asignando identificadores secuenciales estables (ch_NN, ch_NN_MM, skip_NN) y calculando automáticamente el end_ms de cada capítulo a partir del inicio del siguiente o del segmento END_PLAYBACK de cierre.`
- **Files affected:** `src-tauri/src/timeline/models.rs`, `src-tauri/src/timeline/compiler.rs`

---

### T-007 — Implementar `TimelineEngine::validator` (validación no destructiva)
- **Requirement anchors:** `REQ-007`
- **Slice type:** `vertical` (detección de conflictos temporales por fila sin descartar el proyecto).
- **Independently verifiable:** `sí` — `cargo test --manifest-path src-tauri/Cargo.toml timeline::validator::tests`
- **Dependencies:** `T-006`
- **Acceptance criteria:** `IF algún capítulo, subcapítulo o segmento de omisión contiene tiempos inválidos, desorden cronológico o excede la duración real del audio, THEN el sistema SHALL cargar el proyecto igualmente marcando visualmente cada fila en conflicto y bloquear la exportación hasta que todas las filas sean válidas.`
- **Files affected:** `src-tauri/src/timeline/models.rs`, `src-tauri/src/timeline/validator.rs`

---

### T-008 — Implementar `TimelineEngine::baker` (fusión de cortes y recálculo `raw → baked`)
- **Requirement anchors:** `REQ-010`, `REQ-012`
- **Slice type:** `vertical` (fusión de intervalos contiguos/solapados, duración efectiva, casos borde y test golden `hermes-schema-baked-v1.json`).
- **Independently verifiable:** `sí` — `cargo test --manifest-path src-tauri/Cargo.toml timeline::baker::tests`
- **Dependencies:** `T-007`
- **Acceptance criteria:** `WHILE un proyecto está cargado en el estudio, THEN el sistema SHALL permitir activar o desactivar el corte físico de cada segmento de omisión (activados por defecto al importar), editar sus tiempos de inicio/fin, asignar una de las 4 categorías cerradas (intro, sponsor, self_promo, outro), seleccionar la acción (SKIP o END_PLAYBACK) y actualizar en tiempo real el tiempo total ahorrado y la duración efectiva resultante.` · `WHEN el usuario ejecuta la exportación a .mka eligiendo carpeta y nombre de destino junto con uno de los perfiles Opus enriquecidos (64 kbps mono por defecto, 48 kbps mono o 96 kbps estéreo), THEN el sistema SHALL recortar físicamente todos los segmentos activos con transiciones suaves sin chasquidos, recalcular los tiempos de capítulos y subcapítulos conforme al algoritmo raw → baked y reportar el avance por etapas hasta completar el archivo en destino.`
- **Files affected:** `src-tauri/src/timeline/models.rs`, `src-tauri/src/timeline/baker.rs`

---

### T-009 — Implementar `CoverProcessor` (recorte 1:1 a `1000×1000 px` con `image`)
- **Requirement anchors:** `REQ-011`
- **Slice type:** `vertical` (recorte normalizado 1:1, redimensionado Lanczos3 y guardado en `spawn_blocking`).
- **Independently verifiable:** `sí` — `cargo test --manifest-path src-tauri/Cargo.toml cover::tests`
- **Dependencies:** `T-001`, `T-002`
- **Acceptance criteria:** `WHEN el usuario ajusta el encuadre cuadrado 1:1 sobre la miniatura descargada o carga una imagen alternativa desde disco, THEN el sistema SHALL generar la portada final en proporción 1:1 redimensionada a 1000×1000 px dentro del proyecto para su incrustación en la exportación.`
- **Files affected:** `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, `src-tauri/src/cover/mod.rs`, `src-tauri/src/cover/processor.rs`

---

### T-010 — Implementar `IngestService::analyze` (`yt-dlp --dump-json --no-playlist`)
- **Requirement anchors:** `REQ-005`
- **Slice type:** `vertical` (validación URL YouTube, aislamiento de video de playlist y parseo de metadatos JSON).
- **Independently verifiable:** `sí` — `cargo test --manifest-path src-tauri/Cargo.toml ingest::tests::test_analyze`
- **Dependencies:** `T-001`, `T-003`, `T-006`
- **Acceptance criteria:** `WHEN el usuario solicita analizar una URL válida de YouTube (ingresada directamente o extraída de una Orden JSON), THEN el sistema SHALL consultar sus metadatos remotos sin descargar el flujo de audio completo para obtener duración total real, título, autor/canal y miniatura disponible.`
- **Files affected:** `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, `src-tauri/src/ingest/mod.rs`, `src-tauri/src/ingest/youtube.rs`

---

### T-011 — Implementar `IngestService::download` (caché `raw` + streaming de progreso)
- **Requirement anchors:** `REQ-008`
- **Slice type:** `vertical` (descarga Opus original + miniatura a subcarpeta de caché y parseo `%`).
- **Independently verifiable:** `sí` — `cargo test --manifest-path src-tauri/Cargo.toml ingest::tests::test_download_progress_parser`
- **Dependencies:** `T-002`, `T-010`
- **Acceptance criteria:** `WHEN el usuario inicia la descarga del audio para el proyecto analizado, THEN el sistema SHALL descargar el flujo de audio original y la miniatura en una subcarpeta aislada dentro del directorio estándar de caché del sistema junto con el archivo de proyecto persistido, reportando progreso porcentual continuo a la interfaz.`
- **Files affected:** `src-tauri/src/ingest/youtube.rs`, `src-tauri/src/cache/store.rs`

---

### T-012 — Implementar constructor `ffmpeg` (`atrim`/`acrossfade`, presets Opus y `FFMETADATA1`)
- **Requirement anchors:** `REQ-012`
- **Slice type:** `vertical` (generación pura y verificable de filtros de audio, argumentos `libopus` y archivo `FFMETADATA1` escapado).
- **Independently verifiable:** `sí` — `cargo test --manifest-path src-tauri/Cargo.toml muxer::tests::test_filters_and_ffmetadata`
- **Dependencies:** `T-008`
- **Acceptance criteria:** `WHEN el usuario ejecuta la exportación a .mka eligiendo carpeta y nombre de destino junto con uno de los perfiles Opus enriquecidos (64 kbps mono por defecto, 48 kbps mono o 96 kbps estéreo), THEN el sistema SHALL recortar físicamente todos los segmentos activos con transiciones suaves sin chasquidos, recalcular los tiempos de capítulos y subcapítulos conforme al algoritmo raw → baked y reportar el avance por etapas hasta completar el archivo en destino.`
- **Files affected:** `src-tauri/src/lib.rs`, `src-tauri/src/muxer/mod.rs`, `src-tauri/src/muxer/ffmetadata.rs`, `src-tauri/src/muxer/mka.rs`

---

### T-013 — Implementar pipeline atómico en 2 pasos de `MkaMuxerService` + verificación `ffprobe`
- **Requirement anchors:** `REQ-012`, `REQ-013`, `REQ-015`
- **Slice type:** `vertical` (corte/codificación → medición `ffprobe` → remux `.mka.part` con portada y JSON `v1.0` → verificación y renombrado atómico).
- **Independently verifiable:** `sí` — `cargo test --manifest-path src-tauri/Cargo.toml muxer::tests::test_pipeline_and_verify`
- **Dependencies:** `T-002`, `T-003`, `T-009`, `T-012`
- **Acceptance criteria:** `WHEN finaliza una exportación baked, THEN el sistema SHALL verificar que el archivo .mka generado contiene pista de audio Opus, portada binaria 1:1 adjunta, capítulos estándar Matroska y la etiqueta global VOZZBOOK_METADATA_JSON con timeline_mode: "baked", skip_segments: [] y duration_ms igual a la duración real inspeccionada del archivo final.`
- **Files affected:** `src-tauri/src/muxer/mka.rs`

---

### T-014 — Cablear frontera IPC Tauri v2 (`commands.rs`, `events.rs`, capabilities y `tauri-specta`)
- **Requirement anchors:** `REQ-001`, `REQ-002`, `REQ-003`, `REQ-004`, `REQ-005`, `REQ-006`, `REQ-007`, `REQ-008`, `REQ-009`, `REQ-010`, `REQ-011`, `REQ-012`, `REQ-013`, `REQ-014`, `REQ-015`
- **Slice type:** `horizontal` (expone los 15 comandos y 2 eventos declarados en `docs/contracts/ipc.md` generando `src/ipc/bindings.ts`).
- **Independently verifiable:** `sí` — `cargo test --manifest-path src-tauri/Cargo.toml ipc::tests`
- **Dependencies:** `T-004`, `T-008`, `T-009`, `T-011`, `T-013`
- **Acceptance criteria:** Todos los comandos listados en `docs/contracts/ipc.md` devuelven `Result<T, AppError>` sin `unwrap`/`expect`/`panic!`, están autorizados en `src-tauri/capabilities/default.json` y regeneran `src/ipc/bindings.ts` sin diff.
- **Files affected:** `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `src-tauri/capabilities/default.json`, `src-tauri/src/main.rs`, `src-tauri/src/lib.rs`, `src-tauri/src/ipc/mod.rs`, `src-tauri/src/ipc/commands.rs`, `src-tauri/src/ipc/events.rs`, `src/ipc/bindings.ts`

---

### T-015 — Auditoría transversal del Backend Core (Fase 7 SDD)
- **Requirement anchors:** `REQ-001`..`REQ-015`
- **Slice type:** `horizontal` (validación integral de tests, lint, formato, contratos IPC y ausencia de `unsafe`/`unwrap`).
- **Independently verifiable:** `sí` — `cargo test --manifest-path src-tauri/Cargo.toml` + `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings` + `cargo fmt --manifest-path src-tauri/Cargo.toml --check`
- **Dependencies:** `T-014`
- **Acceptance criteria:** Tabla de auditoría en `docs/reports/iteration-1.md` sin ningún ❌, suite completa en verde y cero incumplimientos de `skills/Build-and-Release-Policy.md`.
- **Files affected:** `docs/reports/iteration-1.md`, `CHANGELOG.md`, `docs/debt-register.md`

---

## Checklist de Salida (Fase 5 SDD)

- [x] Cada `REQ-001`..`REQ-015` de `spec.md` está cubierto por al menos una tarea con su ancla.
- [x] No existe ninguna tarea sin `Requirement anchors`.
- [x] Cada tarea define su mecanismo de verificación independiente.
- [x] Las dependencias forman un grafo acíclico (`T-001` → … → `T-015`).
- [x] Todas las rutas afectadas pertenecen al plan técnico `plan.md`.
- [x] Los criterios de aceptación se citan textualmente desde `spec.md`.
