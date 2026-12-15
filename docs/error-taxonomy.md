# Taxonomía de Errores (`AppError`) — VozzBook Studio

> **Estado:** Activo — Fase 4 SDD (`plan.md` §3). Toda variante de `AppError` en `src-tauri/src/error.rs` debe declararse aquí antes de introducirse en código.

## 1. Estructura Serializable

Todo error devuelto por un comando `#[tauri::command]` se serializa con estructura estable:

```json
{
  "code": "ENGINE_NOT_FOUND",
  "message": "Mensaje legible para el usuario final",
  "detail": "Detalle técnico opcional para diagnóstico"
}
```

Ningún comando Tauri expone errores crudos sin clasificar ni usa `String` ad-hoc como tipo de error.

## 2. Variantes Oficiales (`AppError::*`)

| Variante (`AppError::*`) | `code` estable | Causa típica | Acción sugerida en UI |
| :--- | :--- | :--- | :--- |
| `EngineNotFound` | `ENGINE_NOT_FOUND` | No se localiza `yt-dlp`, `ffmpeg` o `ffprobe` en ruta personalizada, `engines/` ni `PATH`. | Abrir drawer de Motores (`open_engines_folder` + `check_engines`). |
| `EngineExecutionFailed` | `ENGINE_EXECUTION_FAILED` | `yt-dlp`, `ffmpeg` o `ffprobe` terminó con código distinto de cero o timeout. | Mostrar causa resumida; sugerir actualizar `yt-dlp` en `engines/` si falló extracción. |
| `InvalidOrderJson` | `INVALID_ORDER_JSON` | El texto pegado no contiene JSON válido o no cumple `order_version: "1.0"`. | Conservar texto pegado e indicar línea/campo faltante. |
| `InvalidYoutubeUrl` | `INVALID_YOUTUBE_URL` | La URL ingresada no corresponde a un video válido de YouTube o es inaccesible. | Solicitar URL válida de video individual de YouTube. |
| `TimelineValidation` | `TIMELINE_VALIDATION` | Intento de exportar con filas en error cronológico, fuera de `duration_ms` o todos los capítulos absorbidos. | Resaltar filas conflictivas devueltas en `ValidationIssue[]`. |
| `ImageProcessing` | `IMAGE_PROCESSING` | Imagen corrupta, formato no soportado o coordenadas `CropRect` inválidas. | Permitir restaurar miniatura original o elegir otra imagen. |
| `ProjectNotFound` | `PROJECT_NOT_FOUND` | El `project_id` solicitado no existe en caché o su `proyecto.json` está ausente. | Refrescar lista de recientes. |
| `DestinationExists` | `DESTINATION_EXISTS` | El archivo `.mka` destino ya existe y `overwrite_confirmed` es `false`. | Pedir confirmación de sobrescritura o sugerir sufijo único. |
| `IoError` | `IO_ERROR` | Error de lectura/escritura/permisos o espacio insuficiente en caché o carpeta destino. | Verificar permisos y espacio en disco sin corromper archivos existentes. |
