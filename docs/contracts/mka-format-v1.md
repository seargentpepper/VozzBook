# Contrato Abierto de Formato `.mka` + JSON `v1.0` (VozzBook)

Este documento es la especificación autoritativa del archivo `.mka` producido por **VozzBook Studio** y de la orden JSON de ingesta para LLMs. Su propósito es que **cualquier reproductor externo** (Desktop, Android o de terceros) pueda abrir, decodificar, navegar y mostrar un archivo `.mka` de VozzBook sin depender del código fuente de Studio.

---

## 1. Especificación del Contenedor Matroska Audio (`.mka`)

Un archivo `.mka` válido de VozzBook es un contenedor **Matroska Audio** autocontenido con cuatro elementos obligatorios:

| Elemento | Especificación | Propósito |
| :--- | :--- | :--- |
| **Pista de audio** | Códec **Opus** (`A_OPUS`), perfil `-application audio` VBR (para sonido enriquecido sin distorsión ni timbre metálico). En exportación definitiva (`baked`): por defecto **`64 kbps` mono** (~28 MB/hora), con presets seleccionables **`48 kbps` mono** (compacto limpio) y **`96 kbps` estéreo** (alta fidelidad). En exportación `raw`: stream Opus original sin recodificar. | Alta transparencia tonal en voz y música de fondo suave junto con *seeking* rápido en Desktop y Android (Media3/ExoPlayer). |
| **Portada binaria** | Adjunto Matroska (`Attachment`) con nombre `cover.jpg` (MIME `image/jpeg`) o `cover.webp` (MIME `image/webp`), proporción **1:1**, resolución recomendada **`1000×1000 px`**. | Compatibilidad nativa con exploradores de archivos, VLC y reproductores dedicados sin codificación Base64. |
| **Capítulos estándar Matroska** | Árbol de capítulos nativo de Matroska (`Chapters` / `EditionEntry` / `ChapterAtom` / `ChapterTimeStart` / `ChapterString`). | Permite navegación básica de respaldo en reproductores genéricos (VLC, MPV) aunque no lean la etiqueta JSON. |
| **Metadatos híbridos (Etiqueta JSON)** | Tag global Matroska llamado **`VOZZBOOK_METADATA_JSON`** conteniendo la cadena UTF-8 del **Esquema Compilado `v1.0`**. Además se escriben tags Matroska estándar (`TITLE`, `ARTIST`, `LANGUAGE`). | Fuente de verdad completa para reproductores compatibles con VozzBook (subcapítulos, IDs estables, modo `raw`/`baked`, metadatos de origen). |

> **Nota para implementadores de `ffmpeg` en Studio:** En Matroska, las etiquetas globales personalizadas se incrustan mediante `-metadata VOZZBOOK_METADATA_JSON='<json>'` (o archivo de tags XML/FFMETADATA equivalente según límites de longitud del sistema operativo; si se usa archivo XML de Matroska o `mkvpropedit`/argumento vía archivo, debe preservar UTF-8 íntegro sin truncamiento).

---

## 2. Contrato JSON Compilado (`schema_version: "1.0"`)

Contenido exacto almacenado dentro de `VOZZBOOK_METADATA_JSON` (y en el `proyecto.json` interno de Studio).

### 2.1 Reglas estructurales inmutables

1. **Milisegundos enteros (`u64`) como única fuente de verdad:** Todos los tiempos se almacenan en `start_ms`, `end_ms`, `duration_ms` y `effective_duration_ms`. El formato `HH:MM:SS` se calcula únicamente en la interfaz del usuario.
2. **Cero campos derivados:** Prohibido incluir cadenas redundantes (como `formatted_label` o duraciones por capítulo) dentro del JSON compilado.
3. **IDs estables:**
   - Capítulos: `ch_01`, `ch_02`, … (cero-relleno a 2 o más dígitos según conteo).
   - Subcapítulos: `ch_02_01`, `ch_02_02`, …
   - Segmentos de omisión: `skip_01`, `skip_02`, …
4. **Separación entre clasificación y preferencia:** El JSON describe *qué es* cada segmento mediante un catálogo cerrado de 4 categorías (`intro`, `sponsor`, `self_promo`, `outro`) y sugiere `default_action` (`SKIP` o `END_PLAYBACK`). Las preferencias locales de un reproductor pueden sobrescribir la acción si el archivo está en modo `raw`.
5. **Estado explícito de línea de tiempo (`timeline_mode`):**
   - `"raw"`: Audio íntegro descargado; `skip_segments` contiene los bloques marcados para saltar/cortar y `effective_duration_ms` refleja la duración neta estimada.
   - `"baked"`: Audio recortado físicamente en exportación; todos los capítulos/subcapítulos están recalculados al audio final, `duration_ms == effective_duration_ms`, y `skip_segments` queda vacío `[]` (o solo conserva segmentos que el usuario desmarcó explícitamente del corte físico si en el futuro se soporta ese híbrido; en v1 exportado limpio siempre es `[]`).

### 2.2 Definición de campos (`v1.0`)

```json
{
  "schema_version": "1.0",
  "timeline_mode": "baked",
  "media": {
    "source": "youtube",
    "source_id": "8kiCDZc3rRQ",
    "source_url": "https://www.youtube.com/watch?v=8kiCDZc3rRQ",
    "title": "¿Evidencias Arqueológicas? - Hermes Trismegisto en la Arqueología",
    "author": "Laura Egiptología",
    "language": "es",
    "duration_ms": 1040000,
    "effective_duration_ms": 1040000
  },
  "chapters": [
    {
      "id": "ch_01",
      "start_ms": 0,
      "end_ms": 34000,
      "title": "Introducción: ¿Quién fue Hermes Trismegisto?",
      "subchapters": []
    },
    {
      "id": "ch_02",
      "start_ms": 34000,
      "end_ms": 111000,
      "title": "El mito esotérico y el origen egipcio del hermetismo",
      "subchapters": [
        {
          "id": "ch_02_01",
          "start_ms": 34000,
          "title": "La leyenda del 3000 a.C. y el significado de Hermes Trismegisto"
        },
        {
          "id": "ch_02_02",
          "start_ms": 86000,
          "title": "Los manuscritos de Nag Hammadi y el origen faraónico"
        }
      ]
    }
  ],
  "skip_segments": []
}
```

#### Referencia de tipos y restricciones

- `schema_version`: string literal `"1.0"`.
- `timeline_mode`: enum `"raw" | "baked"`.
- `media.source`: enum `"youtube" | "local"`.
- `media.source_id`: string (ID de YouTube de 11 caracteres o identificador/hash estable si es `"local"`).
- `media.source_url`: string URL o cadena vacía/ruta si es local.
- `media.title`: string no vacío.
- `media.author`: string no vacío.
- `media.language`: código ISO 639-1 (ej. `"es"`, `"en"`).
- `media.duration_ms`: entero ≥ 1. Duración real medida por `ffprobe` del archivo actual.
- `media.effective_duration_ms`: entero ≥ 1 y ≤ `duration_ms`.
- `chapters[]`: lista ordenada cronológicamente (`start_ms` estrictamente creciente, `0 ≤ start_ms < end_ms ≤ duration_ms`):
  - `id`: string único estable.
  - `start_ms`: entero ≥ 0.
  - `end_ms`: entero > `start_ms`.
  - `title`: string no vacío.
  - `subchapters[]`: lista ordenada cronológicamente; cada elemento tiene `id` (string), `start_ms` (entero dentro de `[chapter.start_ms, chapter.end_ms)`), `title` (string no vacío). *(El `end_ms` implícito de un subcapítulo es el `start_ms` del siguiente subcapítulo o el `end_ms` del capítulo padre.)*
- `skip_segments[]`: lista ordenada cronológicamente sin solapamientos inválidos tras normalización:
  - `id`: string único estable.
  - `start_ms`: entero ≥ 0.
  - `end_ms`: entero > `start_ms` y ≤ `duration_ms`.
  - `category`: enum cerrado `"intro" | "sponsor" | "self_promo" | "outro"`.
  - `default_action`: enum cerrado `"SKIP" | "END_PLAYBACK"`.
  - `reason`: string breve explicativo.

---

## 3. Capa de Entrada: Plantilla Maestra para LLMs (`order_version: "1.0"`)

Para evitar errores aritméticos de los LLMs al convertir horas/minutos a milisegundos o calcular cierres, el usuario utiliza una **Orden de Ingesta** en formato `HH:MM:SS` que **VozzBook Studio** compila al Esquema `v1.0`.

### 3.1 Plantilla Maestra (Copy-Paste para el chat LLM)

```markdown
Analiza el siguiente video/transcripción y genera UNA ÚNICA orden en formato JSON válido para importar en VozzBook Studio.

REGLAS ESTRICTAS:
1. Devuelve SOLO el bloque JSON (sin texto introductorio ni explicaciones).
2. Usa siempre formato de tiempo "HH:MM:SS" en orden cronológico estricto.
3. No incluyas milisegundos, duraciones calculadas ni IDs (la app los genera).
4. En "chapters", agrupa por temas principales y usa "subchapters" solo si aporta claridad. No pongas "end" en capítulos.
5. En "skip_segments", detecta intros irrelevantes, anuncios/infomerciales intermedios, autopromoción y bloques de cierre.
6. Valores permitidos para "category": "intro", "sponsor", "self_promo", "outro".
7. Valores permitidos para "default_action": "SKIP" o "END_PLAYBACK".
8. Consolidación de cierre: Si al final del video hay bloques consecutivos a omitir (CTA, redes sociales, publicidad o despedida), fusiónalos en UN SOLO segmento con "category": "outro" y "default_action": "END_PLAYBACK".

ESQUEMA DE SALIDA:
{
  "order_version": "1.0",
  "source_url": "URL_DEL_VIDEO",
  "media": {
    "title": "Título limpio del audiolibro/ensayo",
    "author": "Nombre del canal o autor",
    "language": "es"
  },
  "chapters": [
    {
      "start": "00:00:00",
      "title": "Título del capítulo",
      "subchapters": [
        {
          "start": "00:00:00",
          "title": "Título del subcapítulo"
        }
      ]
    }
  ],
  "skip_segments": [
    {
      "start": "00:00:00",
      "end": "00:00:00",
      "category": "self_promo",
      "default_action": "SKIP",
      "reason": "Breve descripción de lo que se omite"
    }
  ]
}

FUENTE A PROCESAR:
[PEGAR AQUÍ URL, TRANSCRIPCIÓN O NOTAS DEL VIDEO]
```

### 3.2 Reglas de Compilación Determinista en Studio (`Order → Schema v1.0`)

1. **Sanitización tolerante:** Extraer el primer objeto JSON válido aunque venga envuelto en cercas ```` ```json ... ``` ```` o texto adicional.
2. **Parseo temporal:** Aceptar `HH:MM:SS`, `H:MM:SS` o `MM:SS` y convertir a milisegundos enteros (`u64`).
3. **Resolución de límites (`end_ms`):**
   - Para el capítulo `i` (`i < n - 1`): `end_ms = chapters[i + 1].start_ms`.
   - Para el último capítulo: si existe un segmento con `default_action == "END_PLAYBACK"` cuyo `start_ms` es posterior al `start_ms` del último capítulo, `end_ms` se fija en ese `start_ms`; de lo contrario, `end_ms = duration_ms`.
4. **Generación de IDs:** Asignar `ch_01`, `ch_02`, ..., `ch_02_01`, ..., `skip_01`, ... en orden secuencial.
5. **Validación no destructiva:** Si algún timestamp excede `duration_ms` o viola el orden cronológico, Studio **no descarta** la orden: la carga señalando exactamente la fila conflictiva para edición manual antes de exportar.

---

## 4. Semántica de Recálculo de Línea de Tiempo (`raw → baked`)

Cuando Studio exporta en modo **`baked`** aplicando físicamente un conjunto de intervalos de corte activos `C = {[a_k, b_k)}` (ordenados y con solapamientos/adyacencias previamente fusionados):

1. **Función de mapeo temporal `map_raw_to_baked(t_raw)`:**
   Para cualquier marca de tiempo original `t` en `[0, duration_raw_ms]`:
   - Sea `removed_before(t)` la suma de `min(t, b_k) - a_k` para todos los intervalos `[a_k, b_k)` en `C` donde `a_k < t`.
   - Entonces `t_baked = t - removed_before(t)`.
2. **Capítulos y subcapítulos:**
   - Para cada capítulo: `new_start = map_raw_to_baked(start_ms)` y `new_end = map_raw_to_baked(end_ms)`.
   - **Caso borde — Capítulo completamente contenido en un corte (`new_end <= new_start`):** Se elimina el capítulo (o se descarta con advertencia previa en UI antes de exportar).
   - **Caso borde — Inicio de capítulo dentro de un corte:** `map_raw_to_baked` lo desplaza automáticamente al instante exacto donde se reanuda el audio útil tras el corte.
   - Misma regla aplicada a cada `subchapter.start_ms`: si cae después de `new_end` del padre o queda duplicado en el mismo `start_ms` de forma colapsada, se recorta o consolida limpiamente.
3. **Actualización de cabecera:**
   - `timeline_mode` cambia de `"raw"` a `"baked"`.
   - `duration_ms` y `effective_duration_ms` se actualizan con la duración real medida por `ffprobe` sobre el `.mka` exportado.
   - `skip_segments` se vacía (`[]`).

---

## 5. Guía de Implementación para Reproductores Externos

Todo reproductor (Desktop, Android Media3/ExoPlayer o de terceros) que consuma archivos `.mka` de VozzBook debe seguir este flujo al abrir un archivo:

1. **Extracción de metadatos:**
   - Leer la etiqueta global `VOZZBOOK_METADATA_JSON` del contenedor Matroska y deserializarla verificando `schema_version` (`"1.0"`).
   - **Fallback:** Si la etiqueta no existe (archivo `.mka` genérico externo), usar los capítulos y metadatos estándar de Matroska.
   - Extraer la portada desde el `Attachment` binario (`cover.jpg` / `cover.webp`).
2. **Modo `"baked"` (Flujo estándar v1):**
   - Reproducir el stream Opus de forma lineal.
   - Pintar el árbol de `chapters` y `subchapters` usando `start_ms` y `end_ms` (recordar que el fin de un subcapítulo es el inicio del siguiente o el `end_ms` de su capítulo padre).
   - Usar `chapter.id` / `subchapter.id` como clave para persistir marcadores, notas y última posición escuchada.
3. **Modo `"raw"` (Soporte opcional para reproductores avanzados):**
   - Filtrar `skip_segments` activos según preferencias por `category` y fusionar intervalos contiguos o solapados en memoria antes de reproducir.
   - Aplicar **Manual Scrub Override**: disparar `SKIP` / `END_PLAYBACK` únicamente al cruzar `start_ms` durante reproducción continua, permitiendo que el usuario arrastre el cursor manualmente dentro de un segmento omitido sin quedar atrapado en bucle.
   - Mostrar notificación breve con acción **Deshacer** tras un salto automático.

---

## 6. Biblioteca de Referencia JSON (`docs/contracts/examples/`)

Los siguientes archivos contienen un caso completo verificado de extremo a extremo (video `8kiCDZc3rRQ`, 7 capítulos con subcapítulos y cierre consolidado) para pruebas de contrato y validación de reproductores:

- [`hermes-order-v1.json`](examples/hermes-order-v1.json) — Orden de ingesta (`order_version: "1.0"`) generada desde plantilla LLM en `HH:MM:SS`.
- [`hermes-schema-raw-v1.json`](examples/hermes-schema-raw-v1.json) — Esquema compilado `v1.0` en estado `"raw"` (`duration_ms: 1144000`, `effective_duration_ms: 1040000`).
- [`hermes-schema-baked-v1.json`](examples/hermes-schema-baked-v1.json) — Esquema compilado `v1.0` tras recálculo físico `"baked"` (`duration_ms: 1040000`, `skip_segments: []`).
