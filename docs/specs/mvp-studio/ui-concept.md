# Maqueta Visual y Entendimiento de Interfaz — VozzBook Studio (`ui-concept.md`)

> **Propósito:** Documento editable para alinear contigo **cómo se ve y opera VozzBook Studio** antes de pasar a `plan.md` y escribir código.  
> **Base funcional:** [`spec.md`](spec.md) (`REQ-001` a `REQ-015`) y reglas de [`skills/UI-Skills.md`](../../../skills/UI-Skills.md).

---

## 1. Entendimiento General de la Aplicación (Modelo Mental)

**VozzBook Studio** es una **mesa de trabajo de una sola ventana dividida en 3 zonas** (Ingesta superior · Estudio dividido central · Exportación inferior). No tiene menús profundos, pestañas múltiples de ventanas ni barras laterales pesadas.

- **Qué domina visualmente la pantalla:**
  1. La **portada cuadrada 1:1** (`1000×1000 px`) a la izquierda y el **balance de tiempo ahorrado** (`Original` vs. `Recorte` vs. `Duración final`).
  2. El **editor estructurado de capítulos y omisiones** a la derecha, diseñado para detectar de un vistazo filas en conflicto (`REQ-007`) y confirmar qué bloques comerciales se van a cortar (`REQ-010`).
- **Qué mantiene el cromo tranquilo:** bordes finos de 1 px, neutros cálidos o grafito discretos, cero gradientes genéricos y un único color de acento reservado para la acción principal (**Analizar / Exportar `.mka`**) y el progreso activo.
- **Qué queda fuera de esta v1 (acordado en `spec.md`):** sin reproductor/preescucha integrada, sin archivos locales, sin SponsorBlock automático y sin auto-actualizador web de motores.

---

## 2. Maqueta Visual Editable (Wireframes)

### Vista A — Estado Principal (Proyecto Cargado en Estudio)

```text
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ VozzBook Studio   [ URL YouTube o pega Orden JSON... ] [Pegar JSON] [Analizar]           │
│                   [Recientes ▾] [📁 Caché]   Motores: ● yt-dlp ● ffmpeg ● ffprobe [⚙]    │
├───────────────────────────────────┬──────────────────────────────────────────────────────┤
│ IDENTIDAD Y PORTADA               │ [ Capítulos y Subcapítulos (7) ] [ Omitir (2) ]      │
│                                   │ ──────────────────────────────────────────────────── │
│  ┌─────────────────────────────┐  │ [+ Añadir capítulo]  [Vista: ● Árbol  ○ JSON/Texto]  │
│  │        ░░░░░░░░░░░░░        │  │                                                      │
│  │        ░  PORTADA  ░        │  │ ▾ 00:00:00  Introducción: ¿Quién fue Hermes...?  [×] │
│  │        ░   1 : 1   ░        │  │ ▾ 00:00:34  El mito esotérico y origen egipcio   [×] │
│  │        ░░░░░░░░░░░░░        │  │     ├─ 00:00:34  La leyenda del 3000 a.C. ...    [×] │
│  │   [Marco 1000×1000 px]      │  │     └─ 00:01:26  Manuscritos de Nag Hammadi      [×] │
│  └─────────────────────────────┘  │ ▾ 00:01:51  Sincretismo greco-egipcio            [×] │
│  Zoom [──●────]  [Cambiar imagen] │     ├─ 00:01:51  La dinastía ptolemaica...       [×] │
│                                   │     └─ 00:03:22  La Interpretatio Graeca...      [×] │
│  Título                           │ ⚠ 00:25:00  Capítulo fuera de duración (>00:19:04)   │
│  [ ¿Evidencias Arqueológicas?... ]│   ↳ "Excede la duración real del video (00:19:04)"   │
│                                   │                                                      │
│  Autor / Canal          Idioma    │ ── Al cambiar a pestaña [ Omitir (2) ] ────────────  │
│  [ Laura Egiptología ]  [ es   ]  │ ☑ [00:13:14 → 00:13:25] (-00:11)                      │
│                                   │   Cat: [self_promo ▾] Acc: [SKIP ▾]                  │
│  ┌─────────────────────────────┐  │   Motivo: Autopromoción breve sobre gnosticismo  [×] │
│  │ Original     00:19:04       │  │ ☑ [00:17:31 → 00:19:04] (-01:33)                      │
│  │ Cortes (2)  -00:01:44       │  │   Cat: [outro ▾]      Acc: [END_PLAYBACK ▾]          │
│  │ Final baked  00:17:20       │  │   Motivo: Cierre consolidado CTA + Academia      [×] │
│  └─────────────────────────────┘  │ [+ Añadir segmento a omitir]                         │
├───────────────────────────────────┴──────────────────────────────────────────────────────┤
│ Calidad: [64 kbps mono — Enriquecido (defecto) ▾]   Salida: [C:\Audiolibros\hermes.mka…] │
│ [⬇ Descargar caché raw]  ─────●─────  [★ Exportar .mka baked]         [Abrir carpeta]    │
│ Estado: Descargando 68%  |  Portada 1:1  |  Recalculando esquema  |  Empaquetando .mka   │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

> **Nota de flujo en Zona 3:** Si el proyecto aún no tiene descargado el audio en caché `raw`, el botón primario muestra **Descargar a caché** (o al pulsar **Exportar `.mka`**, descarga primero a caché `raw` y encadena la exportación automáticamente mostrando los 4 hitos en orden). Una vez en caché, **Exportar `.mka` `baked`** re-exporta sin descargar de nuevo (`REQ-014`).

---

### Vista B — Estado Inicial (Sin Proyecto Activo)

```text
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ VozzBook Studio                               [📁 Caché]   Motores: ● yt-dlp ● ffmpeg ●  │
├──────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                          │
│              Prepara un audiolibro .mka limpio desde YouTube                             │
│                                                                                          │
│   ┌──────────────────────────────────────────────────────────────────────────────────┐   │
│   │  Pega aquí la URL de YouTube o el JSON devuelto por tu LLM (order_version 1.0)   │   │
│   │  { "order_version": "1.0", "source_url": "https://youtube.com/..." }             │   │
│   └──────────────────────────────────────────────────────────────────────────────────┘   │
│              [ Pegar desde portapapeles ]     [ Analizar proyecto ]                      │
│                                                                                          │
│   Proyectos recientes en caché (%LOCALAPPDATA%\VozzBookStudio\cache)   [Abrir carpeta]   │
│   ┌──────────────────────────────────────────────────────────────────────────────────┐   │
│   │ • ¿Evidencias Arqueológicas? - Hermes Trismegisto   raw · 00:19:04   [Abrir] [🗑] │   │
│   │ • Conferencia Estoicismo Práctico                   raw · 01:42:18   [Abrir] [🗑] │   │
│   └──────────────────────────────────────────────────────────────────────────────────┘   │
│                                                                                          │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

---

### Vista C — Panel / Drawer de Motores Externos (`engines/`)

Se abre al pulsar el semáforo de motores (`[⚙]`) o si falta algún binario al iniciar (`REQ-001` a `REQ-003`):

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ Motores Multimedia Independientes                                   [×] │
├─────────────────────────────────────────────────────────────────────────┤
│  yt-dlp    ● Disponible   v2026.xx.xx   Origen: carpeta engines/        │
│  ffmpeg    ● Disponible   v7.x          Origen: carpeta engines/        │
│  ffprobe   ● Disponible   v7.x          Origen: carpeta engines/        │
│                                                                         │
│  Carpeta personalizada (opcional):                                      │
│  [ C:\MisMotores\                                        ] [Examinar…]  │
│                                                                         │
│  Orden de búsqueda: 1) Ruta personalizada → 2) engines/ → 3) PATH       │
│                                                                         │
│  [ 📁 Abrir carpeta engines/ ]                 [ ↻ Re-escanear motores ]│
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Lista de Requisitos Visuales y de Interacción (Mapeo a `spec.md`)

| Zona / Elemento Visual | Comportamiento Esperado | Estados Clave (Normal / Error / Bloqueo) | REQ |
| :--- | :--- | :--- | :--- |
| **Semáforo de motores en barra superior** | Muestra estado y versión de `yt-dlp`, `ffmpeg` y `ffprobe` sin bloquear la apertura de la app. | Verde (`Disponible`), Ámbar/Rojo (`Faltante`). Si falta `yt-dlp`, deshabilita **Analizar** y **Descargar**; si falta `ffmpeg`/`ffprobe`, deshabilita **Exportar `.mka`**. | `REQ-001` |
| **Panel de Motores (`Dialog`/`Sheet` `shadcn/ui`: `Abrir carpeta engines/`, `Re-escanear`, ruta personalizada)** | Abre el explorador del SO en `engines/`, guarda carpeta personalizada y re-evalúa versiones en caliente sin reiniciar. | Al pulsar **Re-escanear**, actualiza inmediatamente versiones y desbloquea acciones si los binarios ya están presentes. | `REQ-002`, `REQ-003` |
| **Entrada de Orden JSON / URL YouTube** | Detecta si el texto pegado es una URL de YouTube o una Orden JSON (limpiando cercas Markdown o texto extra). | Si el JSON es inválido, conserva el texto pegado y muestra un aviso claro sin borrar el trabajo del usuario. | `REQ-004`, `REQ-005` |
| **Tarjeta de análisis remoto** | Consulta metadatos y miniatura de YouTube antes de descargar el audio completo; rechaza o aísla parámetros de playlist procesando solo el video individual. | Estado cargando (`Analizando video…`); error de red o video privado muestra mensaje comprensible recuperable. | `REQ-005`, `REQ-015` |
| **Editor de Capítulos y Subcapítulos (Árbol + Texto/JSON)** | Muestra capítulos con `id` implícito estable, permite editar títulos/tiempos `HH:MM:SS`, añadir/eliminar y cambiar entre vista árbol y vista texto/JSON crudo. | Filas fuera de `duration_ms` o en desorden cronológico se marcan en rojo con explicación exacta y bloquean **Exportar `.mka`**. | `REQ-006`, `REQ-007`, `REQ-009` |
| **Pestaña Segmentos a Omitir (`skip_segments`)** | Lista cada segmento con casilla de corte físico activada por defecto, tiempos `Inicio → Fin`, selector cerrado (`intro`, `sponsor`, `self_promo`, `outro`), acción (`SKIP` / `END_PLAYBACK`) y `Motivo`. | Al marcar/desmarcar o editar rangos, recalcula al instante `Cortes (-MM:SS)` y `Final baked` (incluyendo fusión de segmentos contiguos/solapados). | `REQ-010` |
| **Marco de Portada 1:1** | Permite arrastrar y hacer zoom sobre la miniatura `16:9` dentro de un visor cuadrado 1:1 o sustituirla por una imagen local, generando salida `1000×1000 px`. | Error de imagen corrupta o formato inválido permite restaurar la miniatura original de YouTube. | `REQ-011` |
| **Lista de Recientes y botón `📁 Caché`** | Persiste proyectos `raw` en `%LOCALAPPDATA%\VozzBookStudio\`, permite abrir la carpeta de caché con un clic y eliminar proyectos individuales o vaciar caché manualmente. | Eliminar un proyecto de caché pide confirmación y nunca borra archivos `.mka` ya exportados en destino. | `REQ-008`, `REQ-014` |
| **Barra Inferior de Exportación (`baked`)** | Permite elegir preset Opus enriquecido (`64 kbps` mono defecto, `48 kbps` mono, `96 kbps` estéreo) y carpeta/nombre destino (evitando sobrescritura silenciosa), mostrando 4 hitos de progreso. | Deshabilitado si hay errores de validación temporal (`REQ-007`) o falta `ffmpeg`/`ffprobe`. Al finalizar, muestra botón **Abrir carpeta**. | `REQ-012`, `REQ-013`, `REQ-015` |

---

## 4. Decisiones de Diseño Aprobadas (`UI-Skills.md` — Fases 2 y 3)

### 4.1 Selecciones bloqueadas (`1C, 2A, 3(A+C), 4F`)

- **Carácter Visual (`1C`):** Estilo App Nativa Ligera (tipo macOS/Apple sobrio), superficies despejadas con neutros suaves, radios `8px–10px` y jerarquía tipográfica centrada en la portada 1:1.
- **Tier 1 (`2A`):** `shadcn/ui` personalizado en el repositorio (radios, paleta neutra teñida y tipografía sobrescritos desde cero; el panel de Motores usa `Dialog` / `Sheet` de `shadcn/ui`, sin `Vaul`).
- **Tier 2 (`3A + 3C`):** `Sonner` (toasts no bloqueantes) + `cmdk` (paleta rápida `Ctrl+K`).
- **Tier 3 (`4F`):** Cromo Silencioso Puro (el peso visual lo llevan la portada 1:1, la tabla de tiempos y el progreso de exportación).

### 4.2 5-Line Director's Note (Fase 3 `UI-Skills.md`)

- **Product:** Mesa de trabajo desktop para ingesta de YouTube, edición de capítulos/omisiones y exportación `.mka` `baked`.
- **Character:** Editorial de precisión con aire táctil de aplicación nativa de escritorio, sereno y legible en sesiones largas.
- **World:** Superficie principal neutro cálido (`#F7F7F5`), tarjetas elevadas (`#FFFFFF`), bordes finos 1 px (`#E6E5E0`) y soporte oscuro opcional (`#141413` / `#1C1C1A` / `#2B2B27`), radios `8px–10px` y cifras tabulares (`tabular-nums`).
- **Rich Moment:** Marco interactivo de portada 1:1 (`1000×1000 px`) emparejado con el bloque de balance temporal (`Original` vs. `Cortes` vs. `Final baked`).
- **Signature Detail:** Filas con conflictos temporales resaltadas en sitio sin descartar la orden + paleta de comandos `Ctrl+K` (`cmdk`) para operar sin soltar el teclado.

### 4.3 Stack Visual, Tokens y Guía para Diseñadores (HTMLs de Concepto)

| Token / Pieza | Valor / Regla obligatoria |
| :--- | :--- |
| **Escala de espaciado** | Grilla estricta base `4px` (`4, 8, 12, 16, 24, 32, 48, 64`). |
| **Color de acento único** | Cobalto sobrio `#1D4ED8` (hover `#1E40AF`) reservado para acciones primarias (`Analizar`, `Exportar .mka`) y barra de progreso activa. |
| **Estados semánticos** | Disponible: `#15803D` · Alerta/Motor faltante: `#B45309` · Error/Conflicto temporal: `#B91C1C`. |
| **Tipografía** | Sans nativa / `Plus Jakarta Sans` en títulos y controles; `JetBrains Mono` con `font-variant-numeric: tabular-nums` en todo `HH:MM:SS` y duraciones. |
| **Iconografía** | Set único `lucide-react` (trazo `1.5px` uniforme). **Prohibido usar emojis como iconos o etiquetas de interfaz** en los HTML finales. |
| **Acciones en `Ctrl+K` (`cmdk`)** | `Pegar Orden JSON`, `Analizar URL`, `Añadir capítulo`, `Añadir segmento a omitir`, `Abrir panel de Motores`, `Abrir carpeta engines/`, `Re-escanear motores`, `Abrir carpeta caché`, `Exportar .mka`. |
| **Estados obligatorios en HTML** | 1) Vacío + recientes, 2) Analizando URL, 3) Descargando `%`, 4) Conflicto de validación en rojo (`Exportar` bloqueado), 5) Error recuperable (toast/alerta), 6) Exportación en hitos, 7) Completado + `Abrir carpeta`. |
| **Contrato de conexión** | La UI final se conectará al cliente tipado `src/ipc/bindings.ts` generado por `tauri-specta` conforme a [`docs/contracts/ipc.md`](../../contracts/ipc.md). |

---

## 5. Registro de Decisiones Cerradas

- **Selección aprobada:** `1C, 2A, 3(A+C), 4F`.
- **Entrega paralela:** El equipo de diseño trabaja sobre esta referencia y devolverá maquetas HTML para validación; el Backend Core implementa paralelamente los contratos en [`plan.md`](plan.md) y [`docs/contracts/ipc.md`](../../contracts/ipc.md).
- **Evolución UI planificada (`DEBT-004`):** Incorporar en la zona de ingesta (Vista A/B) un botón **"Copiar Plantilla Gemini"** que copie al portapapeles el prompt exacto de [`docs/contracts/mka-format-v1.md`](../../contracts/mka-format-v1.md) (`order_version: "1.0"`, pre-rellenando la URL de YouTube si ya se pegó) para procesarlo en Gemini navegador y pegarlo de vuelta en Studio recuperando capítulos, `skip_segments` y metadatos en un paso.
