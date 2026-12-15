# Contrato de Estado Compartido — VozzBook Studio (`docs/contracts/state.md`)

> **Estado:** Activo — Fase 4 SDD (`plan.md` §4). Define qué vive en Rust, qué vive en disco y qué vive en la interfaz web para evitar doble fuente de verdad o estados obsoletos.

## 1. Matriz de Fuente de Verdad

| Entidad | Fuente de verdad | Sincronización hacia consumidor | Persistencia |
| :--- | :--- | :--- | :--- |
| **Configuración global (`AppConfig`)** | Backend (Rust) + disco | Comandos `check_engines`, `set_custom_engine_dir` | `%LOCALAPPDATA%\VozzBookStudio\config.json` |
| **Estado de motores (`EngineHealthReport`)** | Backend (Rust) | Retorno explícito de `check_engines` / `set_custom_engine_dir` | Efímero en memoria (recalculado bajo demanda) |
| **Proyecto compilado (`ProjectDocument` / `SchemaV1`)** | Backend (Rust) + disco | Comandos `analyze_youtube_source`, `validate_project`, `save_project_draft`, `load_cached_project` | `%LOCALAPPDATA%\VozzBookStudio\cache\<project_id>\proyecto.json` |
| **Borrador visual en edición (texto pegado, zoom/arrastre 1:1 antes de aplicar)** | Frontend (UI Web) | Enviado al backend en `validate_project`, `save_project_draft`, `process_cover_image` | Memoria UI hasta confirmar o guardar borrador |
| **Progreso de descarga y exportación** | Backend (Rust) | Eventos en streaming `vozzbook://download-progress` y `vozzbook://export-progress` | Efímero en memoria |

## 2. Invariantes de Concurrencia y Sincronización

1. **Bloqueo por estado gestionado:** `AppState` en Rust protege operaciones de escritura sobre `config.json` y `proyecto.json` mediante sincronización explícita (`tokio::sync::Mutex` / `RwLock` por proyecto) evitando escrituras concurrentes durante descarga o exportación.
2. **Escrituras atómicas en disco:** Toda actualización de `config.json`, `proyecto.json` y archivo `.mka` final escribe primero a archivo temporal (`.part` / `.tmp`) y reemplaza atómicamente tras validar éxito.
3. **Cero aritmética definitiva en frontend:** La UI puede mostrar previsualizaciones inmediatas de duración estimada, pero toda validación oficial (`ValidationIssue[]`), compilación de IDs y recálculo final `raw → baked` proviene del `TimelineEngine` en Rust y de la medición real de `ffprobe`.
