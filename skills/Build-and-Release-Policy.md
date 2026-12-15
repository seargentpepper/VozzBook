---
name: build-and-release-policy
description: Política obligatoria de compilación y empaquetado para VozzBook Studio (adaptada de la política original de Proyecto Clio). Prohíbe compilar la aplicación final o instaladores localmente para testing en esta o cualquier computadora; todas las compilaciones finales y releases las ejecuta manualmente el autor en GitHub.
---

# Política de Compilación y Empaquetado (GitHub-Only Builds)

## Mandato Central (Regla Dura)

**PROHIBIDO compilar la aplicación final de escritorio ni generar binarios o instaladores localmente para testing en esta computadora ni en ninguna otra máquina.**

Todas las compilaciones finales, empaquetados y distribuciones del binario de **VozzBook Studio** las dispara y gestiona **manualmente el autor en GitHub** (GitHub Actions / workflows de release).

> *Nota de crédito: Política adaptada del flujo original creado para Proyecto Clio.*

---

## 1. Comandos Prohibidos para el Agente

El agente **NUNCA** debe ejecutar ninguno de los siguientes comandos (ni siquiera al cerrar una etapa, en Fase 7/8 o para pruebas manuales locales):

- `npm run tauri build` / `npx tauri build` / `cargo tauri build` (con o sin `--no-bundle`)
- `cargo build --release` (ni `cargo build --manifest-path src-tauri/Cargo.toml --release`)
- Cualquier invocación a `makensis`, `candle`, `light`, `wix`, `linuxdeploy`, `create-dmg` o scripts de empaquetado `.exe`, `.msi`, `.dmg`, `.AppImage`, `.deb` o `.rpm`.
- Tampoco debe descargar herramientas de empaquetado de terceros (WiX, NSIS, etc.) en la máquina local.

> **Excepción única:** Únicamente si el usuario escribe de forma explícita en el turno actual que desea ignorar esta política para un diagnóstico puntual. En ausencia de una orden explícita de anulación, esta prohibición prevalece siempre.
> **Ejecución en modo desarrollo:** `npm run tauri dev` queda reservado exclusivamente para ejecución manual del desarrollador durante pruebas interactivas; el agente no debe lanzar builds de release ni instaladores locales.

---

## 2. Comandos Permitidos para Verificación Local (Fases 6 y 7 SDD)

Para validar código, tipos, pruebas unitarias/integración y auditorías locales **sin compilar el binario final de la app**, el agente debe usar exclusivamente:

| Área | Comandos permitidos | Propósito |
| :--- | :--- | :--- |
| **Rust (Tests)** | `cargo test --manifest-path src-tauri/Cargo.toml` | Ejecutar pruebas unitarias, integración y `tauri-specta` (comando exacto sin flags extra) |
| **Rust (Lint / Formato)** | `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings` y `cargo fmt --manifest-path src-tauri/Cargo.toml --check` | Validación estática y formato |
| **Frontend (Tipos y Tests)** | `npm run typecheck` y `npm test` | Verificación TypeScript y suite Vitest |
| **Frontend (Bundle Web estático)** | `npm run build` (`tsc -b && vite build`) | Verificar compilación del frontend web en `dist/` sin compilar ni empaquetar el binario nativo Tauri |
| **Contrato `.mka` y Esquema** | `cargo test --manifest-path src-tauri/Cargo.toml` (tests de `TimelineEngine` / esquema `v1.0`) y validación de esquema | Verificar determinismo en conversión `Order → Schema v1.0` y recálculo `raw → baked` |
| **E2E / Auditorías** | `npm run test:e2e` y auditorías de solo lectura (`check-ipc`, `check-capabilities`, `check-unsafe`, `check-async-blocking`, `check-todos`) | Validación de calidad transversal |

---

## 3. Flujo Obligatorio al Cerrar una Etapa o Iteración

1. Completar Fases 6, 7 y 8 del ciclo SDD con los comandos permitidos de la Sección 2.
2. Verificar que no queden binarios ni instaladores temporales sin rastrear generados accidentalmente.
3. Entregar el informe en `docs/reports/iteration-{N}.md`, actualizar `CHANGELOG.md`, `docs/debt-register.md` y el roadmap.
4. **Detenerse y ceder el control al autor** indicando que el repositorio está listo para hacer commit/push y lanzar la compilación final manualmente desde **GitHub**.
