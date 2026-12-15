# AGENTS.md — Reglas Operativas de VozzBook Studio

## 1. Identidad y Alcance del Repositorio

**VozzBook Studio** es la aplicación de escritorio encargada de ingerir audio largo desde YouTube (o fuentes locales), mantener una caché semicruda reversible (`raw`), estructurar capítulos/subcapítulos y segmentos de omisión (`skip_segments`), recortar portada 1:1 y exportar archivos definitivos **`baked` en formato `.mka` (Matroska Audio + códec Opus)**.

Este repositorio contiene **únicamente**:
1. **VozzBook Studio** (aplicación de escritorio).
2. **La especificación abierta del formato `.mka` + Esquema JSON `v1.0`** ([`docs/contracts/mka-format-v1.md`](docs/contracts/mka-format-v1.md)), para que reproductores externos (Desktop, Android o de terceros) puedan interpretar fielmente los archivos exportados.

No se desarrollan aplicaciones de reproductor dentro de este repositorio.

---

## 2. Stack Tecnológico Oficial

- **Host Desktop y Backend:** **Tauri v2 (Rust)**
- **Frontend Web:** **React + TypeScript + Vite + Tailwind CSS**
- **Pruebas Frontend:** **Vitest**
- **Frontera IPC Tipada:** **`tauri-specta`**
- **Procesamiento de Portada:** Crate nativo **`image`** en Rust (recorte 1:1 a `1000×1000 px`, `.jpg`/`.webp`)
- **Orquestación de Procesos:** `tokio::process::Command` con lectura asíncrona en streaming de `stdout`/`stderr`

---

## 3. Motores Multimedia Externos Desacoplados (`EngineResolver`)

Los binarios **`yt-dlp`**, **`ffmpeg`** y **`ffprobe`** **no se compilan ni se incrustan** dentro del binario de VozzBook Studio. Viven independientes para absorber cambios frecuentes de YouTube sin recompilar Studio.

Orden determinista de resolución en `EngineResolver`:
1. Ruta personalizada configurada por el usuario (si existe).
2. Carpeta hermana `engines/` junto al ejecutable (o en el directorio de datos de la app).
3. `PATH` del sistema operativo como respaldo.

---

## 4. Índice de Skills Obligatorias (`skills/`)

Todo agente debe cargar y obedecer las skills aplicables antes de actuar:

| Skill | Archivo | Cuándo activarla |
| :--- | :--- | :--- |
| **Autonomía Operativa** | [`skills/Autonomous-Workspace-Execution.md`](skills/Autonomous-Workspace-Execution.md) | Siempre activa para exploración, edición y verificación dentro del workspace. |
| **SDD + TDD** | [`skills/Spec-Driven Development (SDD).md`](skills/Spec-Driven%20Development%20(SDD).md) | Obligatoria antes de escribir o modificar código (`spec.md` → `plan.md` → `tasks.md` → TDD). |
| **Política de Builds** | [`skills/Build-and-Release-Policy.md`](skills/Build-and-Release-Policy.md) | Siempre activa. Prohíbe builds finales e instaladores locales (**GitHub-Only Builds**). |
| **Diseño UI** | [`skills/UI-Skills.md`](skills/UI-Skills.md) | Obligatoria antes de diseñar o implementar cualquier pantalla/componente React de Studio. |
| **Páginas Web Planas** | [`skills/Static-Web-Pages-Policy.md`](skills/Static-Web-Pages-Policy.md) | Obligatoria para toda página web pública en `docs/` (HTML/CSS/JS planos editables a mano, sin bundler). |
| **README Profesional** | [`skills/readme-skills.md`](skills/readme-skills.md) | Al redactar o actualizar `README.md` cuando exista código funcional. |

---

## 5. Regla de Oro SDD (Pre-código)

**Ninguna línea de código de aplicación se escribe sin especificación (`spec.md`), plan técnico (`plan.md`) y desglose de tareas (`tasks.md`) aprobados.** El *vibe coding* está prohibido.

---

## 6. Comandos Permitidos vs. Prohibidos

### Prohibidos para el agente (ver `skills/Build-and-Release-Policy.md`)
- `npm run tauri build` / `npx tauri build` / `cargo tauri build`
- `cargo build --release`
- Cualquier empaquetador de instaladores (`.exe`, `.msi`, `.dmg`, `.AppImage`, `.deb`, `.rpm`).
- `npm run tauri dev` queda reservado para ejecución manual del usuario.

### Permitidos para verificación local
- **Rust Tests:** `cargo test --manifest-path src-tauri/Cargo.toml`
- **Rust Lint/Formato:** `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings` y `cargo fmt --manifest-path src-tauri/Cargo.toml --check`
- **Frontend Tipos y Tests:** `npm run typecheck` y `npm test`
- **Frontend Bundle Web:** `npm run build` (`tsc -b && vite build`, sin empaquetado Tauri)

---

## 7. Documentos de Gobernanza

- [`docs/constitution.md`](docs/constitution.md) — Principios técnicos innegociables.
- [`docs/contracts/mka-format-v1.md`](docs/contracts/mka-format-v1.md) — Especificación del contenedor `.mka`, JSON `v1.0` y plantilla LLM.
- [`docs/contracts/ipc.md`](docs/contracts/ipc.md) — Contrato de comandos y eventos Tauri.
- [`docs/contracts/state.md`](docs/contracts/state.md) — Fuente de verdad y sincronización de estado.
- [`docs/error-taxonomy.md`](docs/error-taxonomy.md) — Taxonomía única `AppError`.
- [`docs/unsafe-register.md`](docs/unsafe-register.md) — Registro obligatorio de bloques `unsafe`.
- [`docs/debt-register.md`](docs/debt-register.md) — Registro explícito de deuda técnica.
