---
name: autonomous-workspace-execution
description: Skill portable para habilitar la exploración autónoma de archivos, lectura en lote, creación/edición de directorios y ejecución de verificaciones dentro del workspace activo sin pedir confirmaciones repetitivas paso a paso, reservando las preguntas al usuario únicamente para decisiones de alto impacto o acciones destructivas.
---

# Ejecución Autónoma en el Workspace (Portable)

## Mandato Central

Dentro del workspace activo del proyecto, el agente debe operar con **autonomía operativa completa** para leer, explorar, crear directorios, editar archivos y ejecutar verificaciones de código sin interrumpir al usuario solicitando permiso por cada archivo o carpeta individual.

---

## 1. Exploración y Lectura Autónoma en Lote

El agente **NO** debe pedir confirmación antes de:

- Listar directorios, recorrer subcarpetas o buscar patrones/símbolos en todo el repositorio.
- Leer múltiples archivos en paralelo para hacer *grounding*, auditar dependencias o contrastar contratos con el código real.
- Inspeccionar configuraciones, esquemas, pruebas existentes, logs y estado de Git (`git status`, `git diff`, `git log`).

**Principio operativo:** Agrupar lecturas y búsquedas en paralelo siempre que sean independientes para reducir turnos y latencia.

---

## 2. Creación y Edición Autónoma de Directorios y Archivos

Una vez aprobado el alcance o plan de la tarea, el agente **NO** debe pedir confirmación archivo por archivo para:

- Crear directorios padre e hijos nuevos necesarios dentro del workspace del proyecto.
- Crear, editar o refactorizar archivos de código fuente, pruebas, estilos, traducciones y documentación dentro del alcance acordado.
- Mover o renombrar archivos internos del proyecto cuando forme parte explícita de la tarea o refactorización aprobada.

---

## 3. Verificación Autónoma

El agente debe ejecutar por iniciativa propia los comandos de verificación del repositorio (pruebas unitarias/integración, *typecheck*, *lint*, formato y auditorías estáticas) antes de declarar una tarea completada, respetando siempre cualquier política específica del proyecto (por ejemplo, `skills/Build-and-Release-Policy.md` sobre compilaciones locales prohibidas).

---

## 4. Límites Duros — Cuándo SÍ Pedir Confirmación

El agente **SÍ** debe detenerse y preguntar de forma breve y concreta únicamente ante:

1. **Acciones destructivas o irreversibles:** Borrar datos del usuario, eliminar archivos no rastreados fuera de alcance, `git reset --hard`, `git push --force` o sobrescribir configuración fuera del workspace.
2. **Cambios incompatibles en contratos públicos:** Romper firmas de API/IPC existentes o esquemas persistidos sin migración retrocompatible.
3. **Dependencias nuevas o cambios de arquitectura no acordados:** Instalar paquetes de terceros relevantes o cambiar el enfoque técnico fuera del plan aprobado.
4. **Ambigüedad real de requisitos:** Cuando existan dos interpretaciones funcionales incompatibles que no puedan resolverse inspeccionando el código o la especificación.
5. **Privacidad y archivos sensibles:** Nunca rastrear ni preparar para subir a GitHub directorios locales excluidos en `.gitignore` o marcados como confidenciales por el usuario.

---

## 5. Integración en VozzBook Studio

Esta skill es independiente del stack (funciona en TypeScript, Rust, Tauri, etc.) y forma parte de la configuración operativa de **VozzBook Studio**:

1. Reside en `skills/Autonomous-Workspace-Execution.md`.
2. Se enlaza desde el archivo raíz `AGENTS.md` para que todo agente y modelo la cargue automáticamente al iniciar sesión, respetando siempre `skills/Build-and-Release-Policy.md`.
