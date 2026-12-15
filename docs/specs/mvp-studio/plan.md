# Plan Técnico — Backend Core y Frontera IPC de VozzBook Studio (`plan.md`)

> **Fase:** 4 SDD (Contrato verificable entre [`spec.md`](spec.md) y `tasks.md`).  
> **Alcance de este plan:** Backend Core en Rust + Tauri v2, contratos de estado/errores/IPC tipados con `tauri-specta` y pruebas TDD deterministas, dejando desacoplada la entrega de vistas web finales del equipo de diseño.

---

## 0. Restricciones Globales

Cada valor literal de esta sección vincula a todas las tareas de implementación:

| Restricción | Valor obligatorio | Fuente |
| :--- | :--- | :--- |
| **Stack host y backend** | Tauri v2 + Rust estable; `tokio::process::Command` para subprocesos | `[repo: AGENTS.md#L18-L23]` |
| **Frontera IPC tipada** | `tauri-specta` regenerando bindings TS en la misma tarea | `[repo: AGENTS.md#L21]` · `[repo: skills/Spec-Driven Development (SDD).md#L275]` |
| **Manejo de errores IPC** | Prohibido `unwrap()`, `expect()`, `panic!()`; retorno `Result<T, AppError>` | `[repo: docs/constitution.md#L58]` |
| **Trabajo bloqueante** | Toda operación síncrona pesada dentro de comando `async` usa `tokio::task::spawn_blocking` | `[repo: docs/constitution.md#L61]` |
| **Motores externos** | `yt-dlp`, `ffmpeg`, `ffprobe` fuera del binario; resolución `custom_path → engines/ → PATH` | `[repo: docs/constitution.md#L16-L20]` |
| **Inspección estructurada** | `yt-dlp --dump-json --no-playlist` y `ffprobe -print_format json` | `[repo: docs/constitution.md#L21]` |
| **Formato de salida** | `.mka` con Opus `-application audio -vbr on`; presets: `64k` mono (defecto), `48k` mono, `96k` estéreo | `[repo: docs/constitution.md#L33]` · `[repo: docs/contracts/mka-format-v1.md#L13]` |
| **Transición de corte** | Filtros `atrim` + `acrossfade` (35 ms, rango 30–50 ms) + `concat` | `[repo: docs/constitution.md#L32]` |
| **Portada binaria** | Recorte 1:1 escalado a `1000×1000 px` con crate nativo `image` (`cover.jpg` / `cover.webp`) | `[repo: AGENTS.md#L22]` · `[repo: docs/contracts/mka-format-v1.md#L14]` |
| **Caché local** | Directorio estándar del sistema (`%LOCALAPPDATA%\VozzBookStudio\` en Windows / equivalente SO); prohibido expandir audio a WAV/FLAC | `[repo: docs/constitution.md#L29-L30]` · `[spec: REQ-008]` |
| **Política de builds** | GitHub-Only Builds: prohibido `cargo build --release` o `tauri build` local | `[repo: skills/Build-and-Release-Policy.md#L10-L23]` |

---

## 1. Contexto y Anclaje

Este plan materializa los 15 requisitos funcionales (`REQ-001` a `REQ-015`) y los 6 casos límite definidos en [`docs/specs/mvp-studio/spec.md`](spec.md), cumpliendo la arquitectura normativa de [`docs/constitution.md`](../../constitution.md) y la especificación abierta [`docs/contracts/mka-format-v1.md`](../../contracts/mka-format-v1.md).

Durante la exploración del repositorio (*technical discovery*) se verificó que **no existe código fuente previo** (`src-tauri/` ni `src/`): únicamente existen los documentos de gobernanza (`AGENTS.md`, `docs/constitution.md`), los contratos (`docs/contracts/*.md`) y los 3 fixtures de referencia verificado en [`docs/contracts/examples/`](../../contracts/examples/hermes-order-v1.json) (`hermes-order-v1.json`, `hermes-schema-raw-v1.json`, `hermes-schema-baked-v1.json`). En consecuencia, todos los módulos definidos en §2 se crean por primera vez bajo este contrato `[contrato: §2]`.

---

## 2. Arquitectura y Componentes

El backend se divide en seis módulos Rust con responsabilidades estrictas y una capa IPC delgada:

1. **`EngineResolver` (`[contrato: §2.1]` → `src-tauri/src/engines/resolver.rs`):**
   - *Justificación:* No existe resolución previa de binarios; centraliza el descubrimiento determinista exigido por `[spec: REQ-001]`–`[spec: REQ-003]` y `[repo: docs/constitution.md#L16-L24]`.
   - *Responsabilidad:* Localiza `yt-dlp`, `ffmpeg` y `ffprobe` en orden `custom_engine_dir → <exe_dir>/engines (y <app_data>/engines) → PATH`, ejecuta consulta de versión asíncrona (`--version` / `-version`) con timeout acotado y abre la carpeta efectiva de motores en el explorador del SO.
2. **`TimelineEngine` (`[contrato: §2.2]` → `src-tauri/src/timeline/{parser,compiler,validator,baker}.rs`):**
   - *Justificación:* Núcleo de dominio puro sin I/O para garantizar compilación determinista y recálculo verificable mediante tests unitarios `[spec: REQ-004]`, `[spec: REQ-006]`, `[spec: REQ-007]`, `[spec: REQ-010]`, `[spec: REQ-012]`.
   - *Responsabilidad:*
     - `parser`: extracción tolerante del primer objeto JSON válido desde texto libre o cercas Markdown (`order_version: "1.0"`).
     - `compiler`: conversión `HH:MM:SS` / `H:MM:SS` / `MM:SS` → `u64` milisegundos, generación de IDs (`ch_NN`, `ch_NN_MM`, `skip_NN`) y cálculo de `end_ms` (respetando `END_PLAYBACK` en el último capítulo).
     - `validator`: validación no destructiva que devuelve `Vec<ValidationIssue>` con fila/campo exacto sin descartar el proyecto.
     - `baker`: fusión de `skip_segments` activos contiguos o solapados, cálculo de `effective_duration_ms`, función `map_raw_to_baked(t_raw)`, ajuste de capítulos que inician dentro de un corte y descarte de capítulos colapsados.
3. **`CacheStore` (`[contrato: §2.3]` → `src-tauri/src/cache/store.rs`):**
   - *Justificación:* Requerido para persistir proyectos semicrudos `raw`, configuración de usuario y listado de recientes sin destruir el stream original `[spec: REQ-008]`, `[spec: REQ-009]`, `[spec: REQ-014]`.
   - *Responsabilidad:* Administra `<app_local_data>/VozzBookStudio/config.json` y `<app_local_data>/VozzBookStudio/cache/<project_id>/` (`proyecto.json`, audio original descargado, miniatura original y `cover.jpg` procesada), con escrituras atómicas (`write temp + rename`), limpieza manual y apertura en explorador.
4. **`CoverProcessor` (`[contrato: §2.4]` → `src-tauri/src/cover/processor.rs`):**
   - *Justificación:* Procesa portadas `.webp`/`.jpg`/`.png` a `1000×1000 px` dentro de Rust usando el crate `image` sin lanzar subprocesos adicionales `[repo: AGENTS.md#L22]`, `[spec: REQ-011]`.
   - *Responsabilidad:* Valida formato y dimensiones origen, aplica `CropRect` normalizado (o recorte centrado por defecto), escala con filtro Lanczos3 a `1000×1000 px` y guarda `cover.jpg` dentro de `tokio::task::spawn_blocking`.
5. **`IngestService` (`[contrato: §2.5]` → `src-tauri/src/ingest/youtube.rs`):**
   - *Justificación:* Encapsula toda interacción con `yt-dlp` manteniendo parámetros `--no-playlist` y streaming de progreso `[spec: REQ-005]`, `[spec: REQ-008]`.
   - *Responsabilidad:* Valida dominio de URL YouTube, ejecuta `yt-dlp --dump-json --no-playlist` para inspección previa y descarga stream Opus (`-f "bestaudio[acodec=opus]/bestaudio"`) + miniatura (`--write-thumbnail`) emitiendo progreso porcentual por evento IPC.
6. **`MkaMuxerService` (`[contrato: §2.6]` → `src-tauri/src/muxer/mka.rs`):**
   - *Justificación:* Ejecuta recorte físico, codificación Opus enriquecida, generación de `FFMETADATA1` y verificación post-empaquetado conforme a `[repo: docs/contracts/mka-format-v1.md#L7-L19]`, `[spec: REQ-012]`, `[spec: REQ-013]`.
   - *Responsabilidad — Flujo atómico en 2 pasos sin doble recodificación:*
     - **Paso A (Corte y codificación):** Si hay `skip_segments` activos, construye grafo de filtros `atrim` + `acrossfade=d=0.035` + `concat`; si no hay cortes, transcodifica directo. Codifica con `libopus` (`-application audio -vbr on` y preset elegido) a un `.mka` temporal en caché, y ejecuta `ffprobe -print_format json` para obtener `actual_duration_ms`.
     - **Paso B (Metadatos finales + remux sin pérdida):** Recalcula capítulos `baked` acotando contra `actual_duration_ms`, serializa el `SchemaV1` (`timeline_mode: "baked"`, `skip_segments: []`, `duration_ms == effective_duration_ms == actual_duration_ms`), genera archivo temporal `FFMETADATA1` (capítulos estándar + tags globales + `VOZZBOOK_METADATA_JSON` escapado según especificación FFMETADATA1 para evitar truncamiento o límites de línea de comandos) y ejecuta `ffmpeg -c:a copy` adjuntando `cover.jpg` hacia `<destino>.mka.part`. Verifica el resultado con `ffprobe` y realiza renombrado atómico al destino final.
7. **Frontera IPC y Capabilities (`[contrato: §2.7]` → `src-tauri/src/ipc/{commands,events}.rs`, `src-tauri/src/error.rs`, `src-tauri/capabilities/default.json`, `src/ipc/bindings.ts`):**
   - *Justificación:* Expone los contratos tipados que consumirá directamente la UI web entregada por el equipo de diseño `[repo: docs/contracts/ipc.md]`, `[repo: docs/error-taxonomy.md]`.

---

## 3. Interfaces y Contratos

Todos los comandos IPC y eventos están registrados en [`docs/contracts/ipc.md`](../../contracts/ipc.md) (`[contrato: §3]`) y sus errores en [`docs/error-taxonomy.md`](../../error-taxonomy.md). Resumen de frontera tipada:

### 3.1 Comandos `#[tauri::command]` (`Result<T, AppError>`)

| Comando | Entrada | Salida | REQ cubierto |
| :--- | :--- | :--- | :--- |
| `check_engines` | — | `EngineHealthReport` | `REQ-001`, `REQ-002` |
| `set_custom_engine_dir` | `dir: Option<String>` | `EngineHealthReport` | `REQ-003` |
| `open_engines_folder` | — | `()` | `REQ-002` |
| `parse_order_json` | `raw_text: String` | `ParsedOrderPreview` | `REQ-004` |
| `analyze_youtube_source` | `input: AnalyzeInput` | `ProjectDocument` | `REQ-005`, `REQ-006`, `REQ-007` |
| `validate_project` | `project_id: String, draft: ProjectDraft` | `ValidatedProjectResult` | `REQ-007`, `REQ-009`, `REQ-010` |
| `save_project_draft` | `project_id: String, draft: ProjectDraft` | `ProjectDocument` | `REQ-009`, `REQ-010` |
| `download_project_media` | `project_id: String` | `ProjectDocument` | `REQ-008` |
| `process_cover_image` | `project_id: String, source: CoverInput, crop: CropRect` | `CoverPreviewResult` | `REQ-011` |
| `export_mka_baked` | `request: ExportRequest` | `ExportResult` | `REQ-012`, `REQ-013`, `REQ-015` |
| `list_recent_projects` | — | `Vec<RecentProjectSummary>` | `REQ-014` |
| `load_cached_project` | `project_id: String` | `ProjectDocument` | `REQ-009`, `REQ-014` |
| `delete_cached_project` | `project_id: String` | `()` | `REQ-014` |
| `open_cache_folder` | — | `()` | `REQ-014` |

*(Nota: se añade también `open_output_folder(path: String)` o se reutiliza `reveal_path` controlado dentro de `export_mka_baked` / comando utilitario si la UI lo invoca; queda documentado en `docs/contracts/ipc.md`.)*

### 3.2 Eventos Backend → Frontend (`emit`)

- `vozzbook://download-progress`: `{ project_id, stage, percent, downloaded_bytes, total_bytes }` (`[spec: REQ-008]`).
- `vozzbook://export-progress`: `{ project_id, stage: "downloading" | "cover" | "recalculating" | "encoding" | "muxing" | "verifying", percent, message }` (`[spec: REQ-012]`).

---

## 4. Modelo de Datos y Flujo

Todos los tipos siguientes son nuevos (`[contrato: §4]`) y se definen con `serde::{Serialize, Deserialize}` y `specta::Type`:

- **`AppConfig`** (persistido en `config.json`): `{ custom_engine_dir: Option<String>, last_output_dir: Option<String>, default_preset: AudioPreset }`.
- **`EngineHealthReport`**: `{ resolved_engines_dir: String, yt_dlp: EngineBinaryStatus, ffmpeg: EngineBinaryStatus, ffprobe: EngineBinaryStatus }` donde `EngineBinaryStatus` incluye `{ available: bool, version: Option<String>, source: "custom" | "engines_dir" | "path" | "missing", path: Option<String> }`.
- **`AudioPreset`**: enum `"enriched_64k_mono" | "compact_48k_mono" | "hifi_96k_stereo"` (defecto `enriched_64k_mono`).
- **`OrderV1`** (entrada LLM): espejo exacto de `order_version: "1.0"` en [`docs/contracts/mka-format-v1.md#L121-L154`](../../contracts/mka-format-v1.md).
- **`SchemaV1`** (contrato `.mka`): espejo exacto de `schema_version: "1.0"` en [`docs/contracts/mka-format-v1.md#L38-L80`](../../contracts/mka-format-v1.md).
- **`SkipSegmentEditorItem`**: extiende `SkipSegment` en caché/UI con `enabled: bool` (defecto `true` al importar, `[spec: REQ-010]`).
- **`CropRect`**: `{ x: f64, y: f64, size: f64 }` en coordenadas normalizadas `[0.0, 1.0]` respecto a la imagen origen (`[spec: REQ-011]`).
- **`ProjectDocument`** (persistido en `proyecto.json` dentro de `cache/<project_id>/`): `{ project_id, schema: SchemaV1, skip_enabled: HashMap<String, bool>, media_cached: bool, raw_audio_rel_path: Option<String>, raw_thumbnail_rel_path: Option<String>, processed_cover_rel_path: Option<String>, cover_crop: Option<CropRect>, updated_at_iso, validation_issues: Vec<ValidationIssue> }`.
- **`ValidationIssue`**: `{ target_kind: "chapter" | "subchapter" | "skip_segment" | "media", target_id: String, field: String, code: String, message: String }`.
- **`ExportRequest` / `ExportResult`**: `{ project_id, output_dir, file_name, preset, overwrite_confirmed }` → `{ output_path, final_duration_ms, file_size_bytes, verified_schema: SchemaV1 }`.

### Flujo de Estados del Proyecto

```text
[Order/URL] ─(analyze_youtube_source)─► [Draft Raw (sin audio en caché)]
                                               │
                                 (download_project_media)
                                               ▼
                                  [Cached Raw (audio + miniatura)] ◄──(reabrir desde Recientes)
                                               │
                          (edit + validate + process_cover_image)
                                               ▼
                        [Exportable (validation_issues == [])]
                                               │
                                    (export_mka_baked)
                                               ▼
                      [Archivo .mka baked verificado + Caché intacta]
```

---

## 5. Estrategia de Pruebas (TDD RED → GREEN → REFACTOR)

Toda tarea de Fase 6 iniciará escribiendo el test en rojo (**RED**) demostrando el fallo esperado antes de implementar:

1. **`EngineResolver` (`REQ-001`, `REQ-002`, `REQ-003`):**
   - Tests unitarios con directorios temporales simulando prioridades `custom > engines/ > PATH` y casos de binario faltante sin bloquear inicialización.
2. **`TimelineEngine` (`REQ-004`, `REQ-006`, `REQ-007`, `REQ-010`, `REQ-012`):**
   - Test de sanitización tolerante (texto previo + bloque ```` ```json ... ``` ```` + texto posterior; JSON roto devolviendo `InvalidOrderJson`).
   - **Test golden 1:** [`hermes-order-v1.json`](../../contracts/examples/hermes-order-v1.json) + `duration_ms = 1144000` → igualdad estructural exacta con [`hermes-schema-raw-v1.json`](../../contracts/examples/hermes-schema-raw-v1.json).
   - **Test golden 2:** [`hermes-schema-raw-v1.json`](../../contracts/examples/hermes-schema-raw-v1.json) + cortes activos → igualdad estructural exacta con [`hermes-schema-baked-v1.json`](../../contracts/examples/hermes-schema-baked-v1.json).
   - Tests de casos borde: fusión de intervalos contiguos/solapados, capítulo absorbido completamente por corte, capítulo que inicia dentro de corte, playlist URL stripping/aislamiento, timestamps fuera de rango (`ValidationIssue`).
3. **`CacheStore` (`REQ-008`, `REQ-009`, `REQ-014`):**
   - Tests de ciclo completo en directorio temporal (`save → list_recent → load → delete`), verificando atomicidad y que borrar caché no toca rutas externas.
4. **`CoverProcessor` (`REQ-011`):**
   - Test con imagen sintética `1280×720` (16:9) generada en memoria con `image` → recorte 1:1 → verificación de archivo resultante `1000×1000` válido y rechazo de bytes corruptos (`ImageProcessing`).
5. **`IngestService` y `MkaMuxerService` (`REQ-005`, `REQ-008`, `REQ-012`, `REQ-013`, `REQ-015`):**
   - Tests unitarios de construcción de argumentos `yt-dlp`/`ffmpeg` y escapado `FFMETADATA1` (incluyendo tildes, `¿?`, comillas y saltos de línea).
   - Test de integración condicional (ejecutado si `ffmpeg` + `ffprobe` existen en entorno) generando un audio sintético de 12 s, aplicando 1 corte de 3 s y verificando con `ffprobe` el stream Opus, adjunto de portada, capítulos Matroska y `VOZZBOOK_METADATA_JSON` con `duration_ms` coincidente.
6. **Frontera IPC (`tauri-specta`):**
   - Test de regeneración sin diff de `src/ipc/bindings.ts` y verificación de serialización de `AppError`.

---

## 6. Secuenciación y Dependencias (Grafo Acíclico)

```text
M1: Esqueleto Cargo/Tauri + AppError + Config/CacheStore
 ├──► M2: EngineResolver (engines/ + custom + PATH)
 ├──► M3: TimelineEngine (parser + compiler + validator + baker + golden tests)
 └──► M4: CoverProcessor (image 1:1 1000x1000)
        │
        ▼ (depende de M1, M2, M3)
      M5: IngestService (yt-dlp --dump-json + descarga stream + eventos)
        │
        ▼ (depende de M1, M2, M3, M4, M5)
      M6: MkaMuxerService (atrim/acrossfade + libopus + FFMETADATA1 + verificación ffprobe)
        │
        ▼ (depende de M1..M6)
      M7: Comandos IPC + capabilities + generación de bindings TS (tauri-specta)
```

---

## 7. Riesgos y Decisiones Abiertas

| Riesgo / Decisión | Impacto y Mitigación | Responsable | Plazo |
| :--- | :--- | :--- | :--- |
| **Escapado de `VOZZBOOK_METADATA_JSON` en `FFMETADATA1`** | `ffmpeg` requiere escapar `=`, `;`, `#`, `\` y saltos de línea en valores `FFMETADATA1`. Mitigación: serializar JSON compacto en una sola línea + función unit-tested de escape FFMETADATA1 y round-trip verificado con `ffprobe`. | Implementación M6 | Antes de cerrar M6 |
| **Deriva de milisegundos tras `acrossfade`/padding Opus** | El códec Opus añade pre-skip/frame padding que puede variar ±20–40 ms frente al cálculo teórico. Mitigación: estrategia en 2 pasos (§2.6) midiendo `actual_duration_ms` con `ffprobe` antes de escribir el JSON `v1.0` definitivo. | Implementación M6 | Antes de cerrar M6 |
| **Límites de longitud de argumentos en Windows** | Pasar el JSON largo por CLI (`-metadata ...`) puede fallar en Windows. Mitigación: escribir todo mediante archivo temporal `FFMETADATA1` (`-f ffmetadata -i ...`). | Implementación M6 | Antes de cerrar M6 |
| **Integración con UI web del equipo de diseño** | La UI llegará como páginas HTML/React mientras el backend avanza. Mitigación: entregar `src/ipc/bindings.ts` estable con DTOs claros en M7 para conectar las vistas sin tocar lógica Rust. | Usuario + Equipo Diseño | Al recibir vistas web |

---

## 8. Matriz de Trazabilidad (`REQ` → Plan → Tareas Previstas)

| REQ | Criterio de Aceptación Resumido (`spec.md`) | Sección del Plan | Tarea Prevista (`tasks.md`) |
| :--- | :--- | :--- | :--- |
| `REQ-001` | Detectar `yt-dlp`, `ffmpeg`, `ffprobe` en orden determinista sin bloquear arranque | §2.1, §3.1, §5.1 | `T-003` (`EngineResolver`) |
| `REQ-002` | Abrir carpeta `engines/` y re-escanear versiones en caliente sin reiniciar | §2.1, §3.1, §5.1 | `T-004` (`open/re-scan engines`) |
| `REQ-003` | Persistir y priorizar carpeta personalizada opcional de motores | §2.1, §4, §5.1 | `T-004` (`set_custom_engine_dir`) |
| `REQ-004` | Extraer primer JSON `order_version: "1.0"` válido tolerando texto/Markdown | §2.2, §3.1, §5.2 | `T-005` (`Order parser`) |
| `REQ-005` | Analizar URL YouTube sin descargar audio completo (aislando video de playlists) | §2.5, §3.1, §5.5 | `T-010` (`Ingest analyze`) |
| `REQ-006` | Compilar Orden JSON → Esquema `v1.0` en ms igual a `hermes-schema-raw-v1.json` | §2.2, §5.2 | `T-006` (`Order compiler`) |
| `REQ-007` | Cargar proyecto con conflictos temporales marcando filas y bloqueando export | §2.2, §4, §5.2 | `T-007` (`Timeline validator`) |
| `REQ-008` | Descargar audio original + miniatura a caché estándar con progreso `%` en vivo | §2.3, §2.5, §3.2 | `T-011` (`Ingest download`) |
| `REQ-009` | Editar metadatos, capítulos y subcapítulos persistiendo en caché sin alterar audio | §2.2, §2.3, §3.1 | `T-012` (`Draft persistence`) |
| `REQ-010` | Activar/desactivar `skip_segments`, editar categorías y recalcular duración efectiva | §2.2, §4, §5.2 | `T-008` (`Interval merger & effective duration`) |
| `REQ-011` | Recortar portada 1:1 a `1000×1000 px` desde miniatura o imagen local | §2.4, §3.1, §5.4 | `T-009` (`CoverProcessor`) |
| `REQ-012` | Exportar `.mka` `baked` con `atrim`/`acrossfade`, Opus enriquecido y capítulos `hermes-schema-baked-v1.json` | §2.2, §2.6, §5.2, §5.5 | `T-008`, `T-013`, `T-014` (`Baker + MkaMuxer`) |
| `REQ-013` | Verificar con `ffprobe` stream Opus, portada, capítulos Matroska y `VOZZBOOK_METADATA_JSON` | §2.6, §5.5 | `T-014` (`Post-mux verification`) |
| `REQ-014` | Conservar caché tras exportar, listar/abrir/eliminar recientes y abrir carpeta caché | §2.3, §3.1, §5.3 | `T-002` (`CacheStore`) |
| `REQ-015` | Abortar fallo recuperable sin corromper caché/destino devolviendo `AppError` claro | §0, §2.6, §3.1, §5.5 | `T-001` (`AppError`) + `T-015` (`IPC & Bindings`) |
| `REQ-016` | Aislamiento Zero-Lock en dev (`server.watch.ignored`) y manifiestos deterministas para CI | §9 | `Pre-Flight Dev/CI Gate` |

---

## 9. Plan de Acción SDD: Diagnóstico de Fallas de Compilación y Gate Pre-Release (`REQ-016`)

### 9.1 Causa raíz de las fallas registradas
1. **`EBUSY: resource busy or locked` en `vite` (`errno -4082`):** Vite observa por defecto todo el árbol raíz; al compilar `src-tauri/target/debug/.../vozzbook_studio.exe` en Windows, Cargo bloquea temporalmente el ejecutable durante el enlazado y el `FSWatcher` de Node aborta `beforeDevCommand`.
2. **Manifiestos incompletos entre capas:**
   - Ausencia inicial de `"tauri"` y `@tauri-apps/cli` en `package.json`.
   - Ausencia inicial de `beforeDevCommand` / `beforeBuildCommand` en `src-tauri/tauri.conf.json`.
   - Ambigüedad en `src-tauri/Cargo.toml` al coexistir dos binarios (`vozzbook_studio` y `vozzbook-cli`) sin `default-run = "vozzbook_studio"`.

### 9.2 Medidas técnicas obligatorias
1. **Exclusión explícita en `vite.config.ts`:** `server.watch.ignored` debe excluir `**/src-tauri/**`, `**/vozzbook-UI/**`, `**/engines/**` y `**/dist/**`.
2. **Determinismo de manifiestos:** `default-run = "vozzbook_studio"` en `src-tauri/Cargo.toml`, `beforeDevCommand: "npm run dev"` y `beforeBuildCommand: "npm run build"` en `src-tauri/tauri.conf.json`, y script `"tauri": "tauri"` en `package.json`.
3. **Gate de verificación antes de versión final (GitHub-Only Builds):**
   - Local: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`, `npm run typecheck`, `npm test`, `npm run build` y `npx tauri info`.
   - Nube (`.github/workflows/release.yml`): ejecuta las mismas comprobaciones antes de `tauri-apps/tauri-action@v0`.
