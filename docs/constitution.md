# Constitución Técnica — VozzBook Studio

Este documento define los principios técnicos innegociables del proyecto. Ninguna especificación, plan técnico o implementación puede contradecir estas reglas.

---

## §1. Alcance y Filosofía del Producto

1. **Propósito único:** VozzBook Studio transforma videos largos de YouTube (u audio local equivalente) en archivos `.mka` estructurados con capítulos jerárquicos, portada optimizada y sin segmentos comerciales o de relleno.
2. **Separación Creator / Consumer:** Este repositorio implementa únicamente **VozzBook Studio** y publica el contrato abierto [`.mka` v1.0](contracts/mka-format-v1.md). Los reproductores (Desktop, Android o terceros) son consumidores independientes guiados por ese contrato.
3. **Adiós al legado `.m4b`:** No se diseña ni se restringe el producto por compatibilidad con `.m4b`/AAC de Apple Books. El formato maestro del ecosistema es **Matroska Audio (`.mka`) con códec Opus**.

---

## §2. Motores Externos Desacoplados (`EngineResolver`)

1. **Cero binarios congelados:** `yt-dlp`, `ffmpeg` y `ffprobe` no se enlazan estáticamente ni se empaquetan dentro del binario compilado de VozzBook Studio.
2. **Resolución determinista:** Toda invocación debe obtener la ruta del ejecutable mediante `EngineResolver` siguiendo el orden estricto:
   - Ruta explícita configurada por el usuario.
   - Carpeta hermana `engines/` junto a la aplicación o en su directorio de datos.
   - `PATH` del sistema operativo.
3. **Interfaz por contratos estructurados:** Toda inspección de medios debe usar salida JSON (`yt-dlp --dump-json`, `ffprobe -print_format json`) y procesos asíncronos con `tokio::process::Command`, evitando parseo frágil de salida visual cuando exista JSON estructurado.
4. **Actualización independiente:** El usuario debe poder actualizar `yt-dlp` en caliente (reemplazando el binario en `engines/` o ejecutando su mecanismo de actualización) sin recompilar Studio.

---

## §3. Modelo Semicrudo (`raw`) en Caché → Definitivo (`baked`) al Exportar

1. **Caché local no destructiva:** Studio conserva por proyecto el stream original descargado (preferentemente Opus/WebM tal como lo entrega YouTube) junto con un archivo `proyecto.json`.
2. **Prohibido expandir a PCM sin compresión en caché:** No se convierte audio de varias horas a WAV/FLAC en disco para editar.
3. **Exportación `baked` por defecto:** Al exportar el `.mka` definitivo para reproductores:
   - `ffmpeg` aplica físicamente los cortes marcados mediante filtros (`atrim` + `acrossfade` corto de 30–50 ms + `concat`) para evitar chasquidos audibles.
   - Recodifica a **Opus enriquecido** (`-application audio`, VBR) para evitar distorsión o audio chillante: por defecto **`64 kbps` mono**, con presets seleccionables **`48 kbps` mono** y **`96 kbps` estéreo**.
   - Recalcula todos los `start_ms` y `end_ms` de capítulos y subcapítulos descontando los cortes aplicados, actualiza `timeline_mode` a `"baked"` y `duration_ms` al nuevo total.
4. **Reversibilidad:** La exportación no destruye la caché `raw`, permitiendo ajustar un corte al milisegundo y re-exportar sin volver a descargar el video.

---

## §4. Contrato de Datos en Dos Capas

1. **Capa de entrada humana / LLM (`order_version: "1.0"`):** Acepta tiempos en formato `HH:MM:SS` sin IDs ni campos derivados para evitar errores aritméticos de los LLMs durante el flujo *copy-paste*.
2. **Capa compilada (`schema_version: "1.0"`):**
   - **Milisegundos enteros (`u64`)** como única fuente de verdad temporal (`start_ms`, `end_ms`, `duration_ms`, `effective_duration_ms`).
   - **Cero campos derivados** (sin etiquetas preformateadas ni tiempos duplicados).
   - **IDs estables** en `chapters` (`ch_01`), `subchapters` (`ch_01_01`) y `skip_segments` (`skip_01`).
   - **Catálogo cerrado de categorías:** únicamente `"intro"`, `"sponsor"`, `"self_promo"`, `"outro"`.
   - **Acciones permitidas:** `"SKIP"` y `"END_PLAYBACK"`.
3. **Consolidación de cierre:** Bloques consecutivos al final del contenido se consolidan en `"outro"` con `"default_action": "END_PLAYBACK"`.

---

## §5. Invariantes de Tauri v2 + Rust

1. **Errores tipados:** Prohibido `unwrap()`, `expect()` y `panic!()` en comandos `#[tauri::command]`. Todo comando devuelve `Result<T, AppError>` registrado en [`docs/error-taxonomy.md`](error-taxonomy.md).
2. **Contratos IPC declarados:** Ningún comando o evento se implementa sin estar declarado antes en [`docs/contracts/ipc.md`](contracts/ipc.md) y tipado con `tauri-specta`.
3. **Estado sin doble fuente de verdad:** Toda propiedad compartida declara su fuente de verdad en [`docs/contracts/state.md`](contracts/state.md).
4. **No bloquear el hilo async:** Todo trabajo síncrono pesado (I/O de archivos grandes, procesamiento con `image`, hash) dentro de comandos `async` debe ejecutarse en `tokio::task::spawn_blocking`.
5. **Capabilities explícitas:** Todo comando nuevo debe registrarse en `src-tauri/capabilities/*.json` en la misma tarea.
6. **Cero `unsafe` silencioso:** Cualquier bloque `unsafe` requiere registro en [`docs/unsafe-register.md`](unsafe-register.md), test dedicado y comentario `// SAFETY:`.

---

## §6. Metodología SDD + TDD

1. **Orden estricto:** Fase 1 (Refinamiento) → Fase 2 (`spec.md` EARS) → Fase 3 (Clarificación) → Fase 4 (`plan.md`) → Fase 5 (`tasks.md`) → Fase 6 (TDD RED → GREEN → REFACTOR) → Fase 7 (Auditoría) → Fase 8 (Cierre y deuda).
2. **Deuda visible:** Todo `TODO`/`FIXME` o compromiso temporal queda registrado en [`docs/debt-register.md`](debt-register.md) con responsable e iteración objetivo.

---

## §7. Política de Compilación y Releases

1. **GitHub-Only Builds:** Rige de forma estricta [`skills/Build-and-Release-Policy.md`](../skills/Build-and-Release-Policy.md). El agente nunca compila instaladores ni ejecutables `--release` localmente; la verificación local se realiza mediante tests, clippy, fmt, typecheck y build web estático.
