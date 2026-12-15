# Registro de Deuda Técnica — VozzBook Studio

> Toda concesión temporal, `TODO`/`FIXME` aceptado o requisito marcado como `⚠️` en una auditoría SDD debe registrarse aquí de inmediato.

| ID | Causa / Descripción | Riesgo | Esfuerzo estimado | Iteración objetivo | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `DEBT-001` | Interfaz web React + `shadcn/ui` + `Sonner` + `cmdk` y suite Vitest/E2E pendientes hasta recibir los HTML de validación del equipo de diseño (`ui-concept.md`). | Medio (sin UI gráfica hasta conectar `src/ipc/bindings.ts`) | 1 iteración | Iteración 2 (Frontend UI) | Abierta |
| `DEBT-002` | Pruebas de integración en vivo contra binarios reales (`yt-dlp`, `ffmpeg`, `ffprobe`) sobre `REQ-005`, `REQ-008` y `REQ-012` pendientes de entorno con motores en `engines/` o `PATH`. | Bajo-Medio (la lógica de argumentos, filtros, FFMETADATA1 y parseo `ffprobe` ya está cubierta por tests unitarios) | 0.5 día | Iteración 2 (con motores locales/CI) | Abierta |
| `DEBT-003` | `src-tauri/icons/icon.ico` e `icon.png` son iconos placeholder mínimos (`32×32`) creados para satisfacer `tauri-build` en Windows antes del branding definitivo. | Bajo (solo visual en barra de título/instalador) | 0.2 día | Iteración 2 (antes de primer release en GitHub) | Abierta |
| `DEBT-004` | Integración en UI de un generador con botón **"Copiar Plantilla Gemini"** sincronizado 1:1 con `order_version: "1.0"` (`docs/contracts/mka-format-v1.md` §3.1) y `timeline/parser.rs` (opcionalmente pre-inyectando la URL de YouTube), para copiar en 1 clic, procesar en el chat web de Gemini y pegar de vuelta en Studio cargando cortes y metadatos automáticamente. | Bajo-Medio (sin bloqueos técnicos; el backend `parse_order_json` y `analyze_youtube_source` ya lo soportan) | 0.5 día | Iteración 2 / Evolución UI | Abierta |
| `DEBT-004` | Binario entrypoint CLI (`src-tauri/src/bin/cli.rs`, binario `vozzbook-cli`) implementado conforme a `docs/cli/README.md` delegando en `vozzbook_studio_lib`. | Bajo | 0.5 día | Iteración 1 / CLI | Cerrada |
