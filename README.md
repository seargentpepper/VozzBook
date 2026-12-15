<h1 align="center">VozzBook Studio</h1>

**Estudio de escritorio en Tauri v2 y Rust para transformar audio largo de YouTube en archivos `.mka` (Matroska Audio + Opus) con capítulos jerárquicos, portada 1:1 y cortes limpios de anuncios, guiado por un contrato JSON abierto.**

<p align="center">
  Transforma URLs y órdenes JSON en audiolibros <code>.mka</code> <code>baked</code> desde una caché local semicruda reversible, sin acoplar reproductores ni congelar motores externos.
</p>

<p align="center">
  <img alt="Versión 0.1.0-spec (Fase 0 SDD)" src="https://img.shields.io/badge/versión-0.1.0--spec%20(Fase%200%20SDD)-blue?style=flat-square">
  <img alt="Tauri v2 + Rust" src="https://img.shields.io/badge/Tauri%20v2%20%2B%20Rust-Native%20Desktop-orange?style=flat-square">
  <img alt="Motores Desacoplados" src="https://img.shields.io/badge/Motores-Sin%20binarios%20congelados-1f6feb?style=flat-square">
  <img alt="Frontend" src="https://img.shields.io/badge/Frontend-React%20%2B%20TypeScript-0969da?style=flat-square">
</p>

---

## 1. Propósito y Contrato Abierto

Quien convierte conferencias, ensayos o audiolibros largos de YouTube para escucharlos fuera de línea choca rápido con tres problemas concretos:

1. **Los contenedores `.m4b` y `.mp3` arrastran peso y rigidez:** un audiolibro de 10 horas en `.m4b` (AAC-LC a 64 kbps mono) ocupa alrededor de ~285 MB, frente a ~145–215 MB en Opus (32–48 kbps mono) con igual o mejor inteligibilidad de voz y soporte nativo de subcapítulos en Matroska.
2. **Las herramientas automáticas rompen el control editorial:** generan capítulos planos por silencios o descripciones incompletas, mezclan minutos de autopromoción y anuncios (`intro`, `sponsor`, `outro`) en el audio final y obligan a re-descargar todo si un corte quedó mal ajustado.
3. **Los reproductores externos necesitan recibir archivos `.mka` autocontenidos y deterministas**, no pistas crudas con etiquetas inconsistentes ni acopladas a un solo reproductor propietario.

**VozzBook Studio** resuelve el tramo de **ingesta, edición no destructiva y empaquetado `.mka` definitivo**:

- **Determinismo temporal:** compila órdenes legibles por humanos y LLMs (`order_version: "1.0"` en `HH:MM:SS`) al **Esquema `v1.0`** en milisegundos enteros (`u64`) con IDs estables (`ch_01`, `ch_01_01`, `skip_01`) y recálculo exacto `raw → baked`.
- **Reversibilidad en caché local:** conserva el stream original de YouTube junto con `proyecto.json` en una caché semicruda (`raw`), permitiendo ajustar cortes o capítulos y re-exportar a `.mka` `baked` sin volver a descargar.
- **Arquitectura nativa con motores independientes:** ejecuta la lógica de dominio y portada (`image`) en **Rust (Tauri v2)** y resuelve `yt-dlp`, `ffmpeg` y `ffprobe` fuera del binario mediante `EngineResolver`, absorbiendo cambios de YouTube sin recompilar Studio.

---

## 2. Flujo de Trabajo (Workflow)

```text
  [1. Orden LLM]         [2. Ingesta + Caché]         [3. Estudio Visual]
  • Plantilla 8 reglas   • yt-dlp --dump-json         • Recorte portada 1:1
  • JSON HH:MM:SS        • Stream Opus original       • Capítulos y subcapítulos
  • 4 categorías skip    • proyecto.json (raw)        • Casillas skip_segments
               │                                               │
               └───────────────────────┬───────────────────────┘
                                       ▼
  [4. Corte y Recálculo] ───────────► [5. Archivo .mka baked]
  • atrim + acrossfade (30–50 ms)      • Opus mono 32–48 kbps VBR
  • Recálculo raw → baked en ms        • Portada cover.jpg / cover.webp
  • Validación ffprobe                 • Tag VOZZBOOK_METADATA_JSON v1.0
```

### Etapas operativas del flujo

1. **Orden de Ingesta (`order_version: "1.0"`):** pegas una plantilla maestra en un chat LLM junto con el video o transcripción para obtener un JSON ligero con tiempos `HH:MM:SS`, jerarquía de capítulos/subcapítulos y segmentos de omisión en 4 categorías (`intro`, `sponsor`, `self_promo`, `outro`), consolidando el cierre en un único segmento `END_PLAYBACK`.
2. **Ingesta y Caché Semicruda (`raw`):** VozzBook Studio extrae el primer objeto JSON válido (incluso si incluye cercas Markdown), resuelve metadatos con `yt-dlp --dump-json` y guarda en caché el stream de audio original junto con `proyecto.json`.
3. **Edición en Estudio:** revisas filas conflictivas marcadas en pantalla, editas metadatos base (`title`, `author`, `language`), ajustas el encuadre cuadrado 1:1 de la portada y activas o desactivas cada casilla de `skip_segments`.
4. **Corte Físico y Recálculo:** al exportar, Rust recalcula todos los `start_ms` y `end_ms` de capítulos y subcapítulos descontando los cortes activos, actualiza `timeline_mode` a `"baked"` y vacía `skip_segments`.
5. **Empaquetado `.mka` Abierto:** `ffmpeg` ejecuta el recorte sin chasquidos (`atrim` + `acrossfade` de 30–50 ms + `concat`), comprime a Opus mono e incrusta portada binaria, capítulos estándar Matroska y la etiqueta `VOZZBOOK_METADATA_JSON`.

### Cómo funciona la interfaz (ventana única en 3 zonas)

- **Barra superior de ingesta y motores:** campo para URL de YouTube o pegado directo de Orden JSON, selector de proyectos recientes en caché e indicador de estado para `yt-dlp`, `ffmpeg` y `ffprobe` con acceso rápido de actualización.
- **Columna izquierda (identidad y portada):** marco interactivo de recorte 1:1 (`1000×1000 px`) sobre la miniatura descargada o imagen local de reemplazo, campos de metadatos y comparativa en vivo de `duration_ms` original frente a duración efectiva.
- **Columna derecha (editor dual en pestañas):** pestaña de **Capítulos y Subcapítulos** (pegado rápido de texto/JSON + árbol jerárquico editable con validación de rangos) y pestaña de **Segmentos a Omitir** (casillas de corte físico, categoría, acción y nota descriptiva).
- **Barra inferior de exportación:** selector de carpeta de salida, bitrate Opus mono (`32–48 kbps`), botón principal de exportación `baked` y progreso por etapas (`Descargando` → `Procesando portada` → `Recalculando esquema` → `Empaquetando .mka`).

---

## 3. Cómo Funciona por Dentro (Guía de Arquitectura)

> Esta sección resume los invariantes técnicos y contratos definidos en Fase 0 para que cualquier desarrollador o agente LLM entienda dónde vive cada responsabilidad antes de escribir código de aplicación.

### A. Contrato Abierto `.mka` y Esquema `v1.0` (`docs/contracts/mka-format-v1.md`)

1. **Dos capas explícitas:** la capa de entrada humana (`order_version: "1.0"`) usa `HH:MM:SS` sin IDs; la capa compilada (`schema_version: "1.0"`) almacena únicamente milisegundos enteros (`u64`) y omite campos derivados como etiquetas preformateadas.
2. **Identificadores estables:** capítulos (`ch_01`), subcapítulos (`ch_01_01`) y omisiones (`skip_01`) conservan IDs deterministas para que reproductores externos guarden marcadores y progreso sin romperse al renombrar títulos.
3. **Catálogo cerrado de omisiones:** solo admite 4 categorías (`intro`, `sponsor`, `self_promo`, `outro`) y 2 acciones (`SKIP`, `END_PLAYBACK`), declarando explícitamente `"timeline_mode": "raw" | "baked"`.
4. **Por qué importa:** desacopla por completo a **VozzBook Studio** de cualquier reproductor Desktop o Android; cualquier cliente que implemente `docs/contracts/mka-format-v1.md` interpreta portada, capítulos y metadatos sin conocer la lógica interna de Studio.

### B. Frontera Desktop Tauri v2, Estado e IPC (`AGENTS.md`, `docs/contracts/ipc.md`, `docs/contracts/state.md`)

1. **Frontera IPC tipada:** todo comando `#[tauri::command]` se declara primero en `docs/contracts/ipc.md`, se registra en `src-tauri/capabilities/*.json` y genera tipos TypeScript mediante `tauri-specta`.
2. **Manejo estricto de errores (`docs/error-taxonomy.md`):** queda prohibido usar `unwrap()`, `expect()` o `panic!()` en comandos IPC; toda operación devuelve `Result<T, AppError>` serializable en 6 variantes base (`EngineNotFound`, `EngineExecutionFailed`, `InvalidOrderJson`, `TimelineValidation`, `ImageProcessing`, `IoError`).
3. **Fuente única de verdad (`docs/contracts/state.md`):** el backend Rust y `proyecto.json` en disco gobiernan el esquema compilado, el estado de motores y las duraciones medidas por `ffprobe`; React solo mantiene el borrador visual mientras se edita.
4. **Concurrencia segura:** el trabajo bloqueante (I/O de audio, recorte de portada con el crate `image`) corre dentro de `tokio::task::spawn_blocking` y todo bloque `unsafe` exige entrada en `docs/unsafe-register.md`.
5. **Por qué importa:** elimina estados desincronizados entre el WebView y el sistema de archivos, y evita caídas silenciosas durante procesos multimedia de varias horas.

### C. Modelo Semicrudo `raw` → Definitivo `baked` (`docs/constitution.md`)

1. **Caché no destructiva:** la descarga conserva el stream Opus original de YouTube sin expandir a WAV o FLAC (evitando archivos temporales de varios gigabytes por libro).
2. **Función pura de recálculo:** `map_raw_to_baked(t_raw)` resta a cada marca de tiempo la duración acumulada de los intervalos de corte fusionados que la preceden, ajustando capítulos que inician dentro de un corte y descartando capítulos colapsados.
3. **Cortes limpios sin chasquidos:** en exportación `baked`, `ffmpeg` aplica `atrim` + `acrossfade` (30–50 ms) + `concat` y actualiza `duration_ms` con la medición real de `ffprobe`.
4. **Por qué importa:** permite corregir un corte desfasado por 500 ms y re-exportar en segundos sin repetir la descarga desde YouTube.

### D. Seguridad, Binarios Externos y Política de Builds (`docs/constitution.md`, `skills/Build-and-Release-Policy.md`)

1. **Resolución determinista (`EngineResolver`):** `yt-dlp`, `ffmpeg` y `ffprobe` nunca se incrustan en el binario de Studio; se buscan en orden estricto: ruta configurada por el usuario → carpeta hermana `engines/` → `PATH` del sistema.
2. **Contratos de proceso sin parseo frágil:** toda invocación usa `tokio::process::Command` con lectura asíncrona y salida estructurada (`yt-dlp --dump-json`, `ffprobe -print_format json`).
3. **Compilación controlada (*GitHub-Only Builds*):** los agentes tienen prohibido ejecutar `tauri build`, `cargo build --release` o empaquetadores locales; toda distribución final se construye exclusivamente en GitHub Actions.
4. **Por qué importa:** cuando YouTube cambia su lógica de extracción, actualizas solo `yt-dlp` en `engines/` sin recompilar Studio ni esperar un nuevo instalador.

---

## 4. Estructura Completa de Carpetas y Archivos

```text
VozzBook-Studio/
├── AGENTS.md                              # Reglas operativas, stack oficial e índice de skills
├── README.md                              # Documentación de arquitectura y estado del repositorio
├── docs/
│   ├── constitution.md                    # Principios técnicos innegociables (§1 a §7)
│   ├── debt-register.md                   # Registro explícito de deuda técnica y supuestos
│   ├── error-taxonomy.md                  # Catálogo único de variantes AppError para IPC
│   ├── unsafe-register.md                 # Registro obligatorio para cualquier bloque unsafe
│   └── contracts/
│       ├── ipc.md                         # Contrato de comandos invoke y eventos emit (Tauri)
│       ├── mka-format-v1.md               # Especificación abierta .mka + JSON v1.0 + plantilla LLM
│       └── state.md                       # Fuente de verdad entre Rust, disco y React
└── skills/
    ├── Autonomous-Workspace-Execution.md  # Mandato de exploración y verificación autónoma
    ├── Build-and-Release-Policy.md        # Política dura de GitHub-Only Builds
    ├── Spec-Driven Development (SDD).md   # Flujo SDD en 8 fases con gates y TDD
    ├── UI-Skills.md                       # Metodología unslop-ui-architect en 9 pasadas
    └── readme-skills.md                   # Estándar de documentación arquitectónica del repo
```

> **Nota sobre estado actual y caché en disco:** este repositorio se encuentra en **Fase 0 SDD** (especificación y arquitectura aprobadas, sin código fuente generado aún). Los directorios `src/`, `src-tauri/`, `node_modules/`, `target/` y `dist/` se crearán a partir de la Fase 6 SDD; `engines/` vivirá junto al ejecutable o en el directorio de datos local para alojar `yt-dlp`, `ffmpeg` y `ffprobe` de forma independiente.

---

## 5. Puesta en Marcha y Comandos de Desarrollo

### Requisitos previos (para Fase 6+ cuando exista el código base)

- **Node.js** (v20+) y **npm**
- **Rust / Cargo** (toolchain estable)
- **Windows:** **MSVC Build Tools** y **WebView2** (requeridos por Tauri v2)
- **Motores externos en `engines/` o `PATH`:** `yt-dlp`, `ffmpeg` y `ffprobe` actualizados

### 1. Inspección del contrato abierto y gobernanza (estado actual)

```bash
cat docs/contracts/mka-format-v1.md
cat docs/constitution.md
```

Esto muestra la especificación del contenedor `.mka`, el esquema `v1.0` y las reglas de diseño vigentes antes de redactar `spec.md`.

*(Nota: el repositorio aún no incluye `package.json` ni `src-tauri/Cargo.toml`; se inicializarán únicamente tras aprobar `spec.md`, `plan.md` y `tasks.md`.)*

### 2. Verificación local permitida (una vez inicializado el código en Fase 6 SDD)

```bash
cargo test --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo fmt --manifest-path src-tauri/Cargo.toml --check
npm run typecheck
npm test
npm run build
```

Esto ejecuta las pruebas unitarias/de contrato en Rust, el análisis estático estricto, la verificación de tipos TypeScript, Vitest y la compilación estática del frontend web en `dist/`.

*(Advertencia: el comando `npm run tauri dev` queda reservado exclusivamente para pruebas manuales del desarrollador; si tienes otro servidor Vite corriendo en el mismo puerto, deténlo antes.)*

### 3. Compilación de instaladores y releases (GitHub-Only Builds)

```bash
git push origin main
```

Las compilaciones de producción y empaquetadores (`.exe`, `.msi`, `.dmg`, `.AppImage`) se disparan únicamente mediante workflows en GitHub.

*(Advertencia: conforme a `skills/Build-and-Release-Policy.md`, queda prohibido ejecutar `npm run tauri build` o `cargo build --release` en local salvo anulación explícita del autor.)*

---

## 6. Estado de Madurez y Hoja de Ruta

| Versión / Hito | Estado | Qué incluye |
|---|---|---|
| `0.0.1` — Conceptualización inicial | `✅ Cerrada` | Evolución desde conversor `.m4b` hacia ecosistema `.mka` + Opus · Separación Creator/Consumer · Acuerdo de caché `raw` y exportación `baked`. |
| `0.0.2` — Contrato `.mka` y Gobernanza SDD | `✅ Cerrada` | Especificación `mka-format-v1.md` · Plantilla LLM `order_version: "1.0"` · Constitución técnica · Adaptación de las 5 skills en `skills/`. |
| **`0.1.0-spec` — Especificación y Plan MVP** | `✅ Cerrada` | Refinamiento SDD (Fase 1) · `spec.md` EARS (`REQ-001`–`REQ-015`) · `ui-concept.md` · `plan.md` y `tasks.md` (`T-001`–`T-015`). |
| **`0.2.0` — Backend Core e IPC Tipado** | `✅ Cerrada` | `TimelineEngine` · `CacheStore` · `EngineResolver` · `CoverProcessor` · `IngestService` · `MkaMuxerService` · `src/ipc/bindings.ts` (`28 tests`). |
| **`0.3.0` — Interfaz Desktop React + `shadcn/ui`** | `🚧 En curso` | Integración de maquetas HTML del equipo de diseño sobre `src/ipc/bindings.ts` · Vitest · pruebas con motores reales en `engines/`. |
| **Post-0.3.x — Mejoras de productividad** | `🔜 Próximo` | Generador en UI **"Copiar Plantilla Gemini"** (prompt `order_version: "1.0"` listo para chat web y pegado de vuelta) · Preescucha de cortes al milisegundo · Sugerencias opcionales con SponsorBlock · Soporte de archivos locales adicionales. |

---

## 7. Documentación Relacionada

- [AGENTS.md](./AGENTS.md) — Reglas operativas, stack oficial, comandos permitidos e índice de skills de VozzBook Studio.
- [Constitución Técnica](./docs/constitution.md) — Principios arquitectónicos innegociables del proyecto (§1 a §7).
- [Contrato `.mka` v1.0](./docs/contracts/mka-format-v1.md) — Especificación abierta del contenedor Matroska Audio, JSON `v1.0` y plantilla copy-paste para LLMs.
- [Contrato IPC](./docs/contracts/ipc.md) — Registro de comandos `invoke` y eventos `emit` entre React y Rust.
- [Taxonomía de Errores](./docs/error-taxonomy.md) — Definición única de variantes `AppError` para el backend Tauri.
- [Política de Builds](./skills/Build-and-Release-Policy.md) — Reglas de *GitHub-Only Builds* y comandos de verificación local permitidos.
