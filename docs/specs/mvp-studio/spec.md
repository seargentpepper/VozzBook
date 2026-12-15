# Especificación Funcional (MVP) — VozzBook Studio (`spec.md`)

> **Estado:** Fase 2–3 SDD (pendiente de validación final del usuario antes de pasar a Fase 4 `plan.md`).  
> **Documento normativo de formato:** [`docs/contracts/mka-format-v1.md`](../../contracts/mka-format-v1.md).

---

## 1. Alcance, Actores y Exclusiones del MVP

### 1.1 Propósito y Actor Principal

- **Actor principal:** Creador o editor personal de audiolibros en escritorio que transforma videos largos de YouTube en archivos `.mka` autocontenidos, libres de anuncios o rellenos, con portada cuadrada y capítulos jerárquicos.
- **Valor central:** Unificar en una sola ventana la ingesta desde YouTube (con o sin Orden JSON generada por un LLM), la edición no destructiva sobre caché local semicruda (`raw`) y la exportación definitiva (`baked`) a formato `.mka` con audio Opus enriquecido sin distorsión.

### 1.2 Matriz de Alcance del MVP (`v0.1`)

| Incluido en el MVP | Excluido explícitamente del MVP (iteraciones posteriores) |
| :--- | :--- |
| Ingesta exclusiva de videos individuales de **YouTube** (vía Orden JSON `order_version: "1.0"` o URL directa). | Carga o arrastre de archivos de audio locales (`.mp3`, `.m4a`, `.opus`). |
| Edición manual e importación de capítulos, subcapítulos y `skip_segments` mediante el contrato JSON. | Detección automática vía SponsorBlock o servicios de terceros. |
| Procesamiento de un proyecto activo a la vez. | Cola de procesamiento por lotes de múltiples videos simultáneos. |
| Exportación definitiva en modo **`baked`** (cortes físicos aplicados, capítulos recalculados). | Exportación en modo **`raw`** con saltos virtuales. |
| Presets Opus enriquecidos: `64 kbps` mono (por defecto), `48 kbps` mono y `96 kbps` estéreo. | Reproductor / preescucha de audio integrada para afinar cortes al milisegundo (iteración 2). |
| Caché local persistente en directorio estándar del sistema con lista de recientes y acceso directo en UI. | Sincronización en la nube o envío directo hacia dispositivos Android. |
| Detección de motores externos independientes + botón para abrir carpeta de motores y re-escanear. | Auto-actualizador integrado en UI para descargar versiones de motores desde internet. |

---

## 2. Historias de Usuario

1. **HU-01 (Gestión de motores independientes):** Como usuario, quiero ver si mis motores externos de descarga y multimedia están disponibles y abrir su carpeta desde la aplicación para reemplazar cualquiera si YouTube cambia, sin reinstalar Studio.
2. **HU-02 (Ingesta rápida desde LLM o URL):** Como usuario, quiero pegar la Orden JSON devuelta por un chat LLM (incluso con texto o formato Markdown alrededor) o una URL de YouTube para cargar al instante metadatos, capítulos, omisiones y miniatura.
3. **HU-03 (Edición sobre caché reversible):** Como usuario, quiero descargar el audio original a una caché local, revisar errores de tiempos, editar capítulos/subcapítulos y activar o desactivar omisiones sin perder el audio original si necesito ajustar algo después.
4. **HU-04 (Portada y exportación limpia):** Como usuario, quiero encuadrar la portada en 1:1 (o elegir otra imagen), seleccionar la calidad Opus enriquecida y exportar un `.mka` definitivo sin anuncios ni chasquidos audibles.
5. **HU-05 (Control de caché reciente):** Como usuario, quiero reabrir proyectos recientes desde caché, abrir la carpeta de caché con un botón y limpiar manualmente proyectos antiguos cuando ya no los necesite.

---

## 3. Requisitos Funcionales (Sintaxis EARS)

### REQ-001 — Detección inicial de motores externos sin bloquear el arranque
- **Requisito:** WHEN la aplicación inicia, THEN el sistema SHALL verificar la disponibilidad y versión de los tres motores externos requeridos (extractor de YouTube, procesador multimedia e inspector de medios) en orden determinista (ruta personalizada si existe, carpeta local de motores junto a la aplicación y variable de entorno del sistema), permitiendo abrir la interfaz incluso si falta alguno.
- **Escenario 1 (Motores disponibles):** Todos los motores están presentes en la carpeta local de motores; la barra superior muestra estado disponible y versión de cada uno en menos de 2 segundos.
- **Escenario 2 (Motor faltante):** Falta el extractor de YouTube; la aplicación abre normalmente, marca el motor faltante con indicador de alerta y deshabilita las acciones de análisis/descarga hasta resolverlo.
- **Criterio de aceptación:** Al iniciar con o sin motores presentes, la ventana principal responde de inmediato y refleja con precisión cuáles motores fueron detectados y desde qué origen.

### REQ-002 — Acceso directo a la carpeta de motores y re-escaneo en caliente
- **Requisito:** WHEN el usuario activa la acción para abrir la carpeta de motores o re-escanear motores, THEN el sistema SHALL abrir la carpeta local de motores en el explorador de archivos del sistema o volver a ejecutar la detección de versiones sin requerir reiniciar la aplicación.
- **Escenario:** El usuario reemplaza el binario del extractor de YouTube dentro de la carpeta local de motores mientras la aplicación está abierta y pulsa re-escanear.
- **Criterio de aceptación:** La versión mostrada en la interfaz se actualiza al nuevo binario detectado y habilita las acciones de ingesta si antes estaban bloqueadas.

### REQ-003 — Ruta personalizada opcional para motores externos
- **Requisito:** WHEN el usuario selecciona una carpeta personalizada válida para localizar los motores externos, THEN el sistema SHALL persistir esa preferencia y priorizarla en las detecciones actuales y futuras por encima de la carpeta local predeterminada y del sistema.
- **Escenario:** El usuario apunta a una carpeta propia donde mantiene versiones validadas de los motores.
- **Criterio de aceptación:** Tras reiniciar la aplicación, la detección sigue resolviendo primero desde la carpeta personalizada configurada.

### REQ-004 — Sanitización tolerante de Orden JSON (`order_version: "1.0"`)
- **Requisito:** WHEN el usuario pega o importa texto en el área de Orden JSON, THEN el sistema SHALL extraer el primer objeto JSON válido compatible con `order_version: "1.0"` ignorando cercas de código Markdown o texto introductorio/final sobrante.
- **Escenario 1 (Pegado con formato Markdown):** El usuario pega un bloque que comienza con texto explicativo del chat LLM y encierra el JSON entre triple acento grave.
- **Escenario 2 (JSON malformado):** El usuario pega texto sin un objeto JSON válido o sin `order_version` compatible.
- **Criterio de aceptación:** En el escenario 1 se carga el proyecto completo sin error; en el escenario 2 se muestra un mensaje específico indicando que el bloque no contiene una Orden JSON válida sin cerrar ni limpiar el texto pegado.

### REQ-005 — Análisis previo de video de YouTube sin descarga completa
- **Requisito:** WHEN el usuario solicita analizar una URL válida de YouTube (ingresada directamente o extraída de una Orden JSON), THEN el sistema SHALL consultar sus metadatos remotos sin descargar el flujo de audio completo para obtener duración total real, título, autor/canal y miniatura disponible.
- **Escenario 1 (URL directa):** El usuario pega una URL de YouTube válida sin Orden JSON; la aplicación carga título, autor, duración real y miniatura, dejando las listas de capítulos y omisiones vacías o editables.
- **Escenario 2 (URL inválida o video no disponible):** El video es privado, eliminado o la URL no pertenece a YouTube.
- **Criterio de aceptación:** La duración total y miniatura se obtienen en pocos segundos sin almacenar el audio completo; ante URL inválida o inaccesible se informa el motivo comprensible al usuario.

### REQ-006 — Compilación determinista de Orden JSON al Esquema `v1.0`
- **Requisito:** WHEN existe una Orden JSON válida y la duración real del video fue obtenida, THEN el sistema SHALL compilar el proyecto al Esquema `v1.0` convirtiendo todos los tiempos `HH:MM:SS` a milisegundos enteros, asignando identificadores secuenciales estables (`ch_NN`, `ch_NN_MM`, `skip_NN`) y calculando automáticamente el `end_ms` de cada capítulo a partir del inicio del siguiente o del segmento `END_PLAYBACK` de cierre.
- **Escenario:** Se carga el archivo de referencia [`hermes-order-v1.json`](../../contracts/examples/hermes-order-v1.json) con duración real `1144000 ms`.
- **Criterio de aceptación:** La estructura compilada en memoria y caché coincide campo por campo con [`hermes-schema-raw-v1.json`](../../contracts/examples/hermes-schema-raw-v1.json).

### REQ-007 — Validación no destructiva de integridad temporal
- **Requisito:** IF algún capítulo, subcapítulo o segmento de omisión contiene tiempos inválidos, desorden cronológico o excede la duración real del audio, THEN el sistema SHALL cargar el proyecto igualmente marcando visualmente cada fila en conflicto y bloquear la exportación hasta que todas las filas sean válidas.
- **Escenario:** Un LLM generó un último capítulo o corte con marca de tiempo `00:25:00` en un video de `00:19:04`.
- **Criterio de aceptación:** El proyecto no se descarta; la fila conflictiva muestra indicador de error con el motivo (fuera de rango / orden cronológico) y el botón de exportación permanece deshabilitado hasta corregir o eliminar el conflicto.

### REQ-008 — Descarga a caché local semicruda (`raw`) con progreso en vivo
- **Requisito:** WHEN el usuario inicia la descarga del audio para el proyecto analizado, THEN el sistema SHALL descargar el flujo de audio original y la miniatura en una subcarpeta aislada dentro del directorio estándar de caché del sistema junto con el archivo de proyecto persistido, reportando progreso porcentual continuo a la interfaz.
- **Escenario:** El usuario inicia la descarga de un video de YouTube y observa el avance de 0 % a 100 %.
- **Criterio de aceptación:** La carpeta de caché del proyecto contiene el audio original sin expandir a formato sin compresión, la imagen de miniatura descargada y el archivo de proyecto en estado `raw` reutilizable entre sesiones.

### REQ-009 — Edición de metadatos, capítulos y subcapítulos en estudio
- **Requisito:** WHILE un proyecto está cargado en el estudio, THEN el sistema SHALL permitir editar título, autor, idioma y agregar, modificar, reordenar o eliminar capítulos y subcapítulos persistiendo los cambios en la caché del proyecto sin alterar el audio original descargado.
- **Escenario:** El usuario corrige un título con errata y ajusta el tiempo de inicio de un subcapítulo tras analizar el video.
- **Criterio de aceptación:** Al reabrir el proyecto desde recientes, los cambios persisten y el audio original en caché permanece intacto.

### REQ-010 — Gestión de segmentos a omitir (`skip_segments`) y duración efectiva
- **Requisito:** WHILE un proyecto está cargado en el estudio, THEN el sistema SHALL permitir activar o desactivar el corte físico de cada segmento de omisión (activados por defecto al importar), editar sus tiempos de inicio/fin, asignar una de las 4 categorías cerradas (`intro`, `sponsor`, `self_promo`, `outro`), seleccionar la acción (`SKIP` o `END_PLAYBACK`) y actualizar en tiempo real el tiempo total ahorrado y la duración efectiva resultante.
- **Escenario:** El proyecto tiene dos segmentos (`11 s` de `self_promo` y `93 s` de `outro`); el usuario desmarca `self_promo` para conservar esa mención.
- **Criterio de aceptación:** La duración efectiva mostrada se recalcula al instante descontando únicamente los `93 s` activos y conservando los `11 s` en la línea de tiempo final.

### REQ-011 — Recorte interactivo 1:1 de portada o imagen alternativa
- **Requisito:** WHEN el usuario ajusta el encuadre cuadrado 1:1 sobre la miniatura descargada o carga una imagen alternativa desde disco, THEN el sistema SHALL generar la portada final en proporción 1:1 redimensionada a `1000×1000 px` dentro del proyecto para su incrustación en la exportación.
- **Escenario:** La miniatura de YouTube llega en formato rectangular `16:9` `.webp`; el usuario desplaza el área de recorte cuadrada hacia el centro y confirma.
- **Criterio de aceptación:** La portada preparada para el archivo exportado tiene dimensiones exactas `1000×1000 px` en formato compatible (`.jpg` o `.webp`) sin deformar la relación de aspecto.

### REQ-012 — Exportación definitiva `baked` con recálculo y perfil Opus enriquecido
- **Requisito:** WHEN el usuario ejecuta la exportación a `.mka` eligiendo carpeta y nombre de destino junto con uno de los perfiles Opus enriquecidos (`64 kbps` mono por defecto, `48 kbps` mono o `96 kbps` estéreo), THEN el sistema SHALL recortar físicamente todos los segmentos activos con transiciones suaves sin chasquidos, recalcular los tiempos de capítulos y subcapítulos conforme al algoritmo `raw → baked` y reportar el avance por etapas hasta completar el archivo en destino.
- **Escenario:** Se exporta el proyecto de referencia con los 2 segmentos activos usando el perfil predeterminado `64 kbps` mono.
- **Criterio de aceptación:** El audio exportado omite los bloques cortados sin saltos bruscos audibles, los capítulos recalculados coinciden con [`hermes-schema-baked-v1.json`](../../contracts/examples/hermes-schema-baked-v1.json) y la interfaz notifica la finalización con acceso directo a la carpeta de salida.

### REQ-013 — Conformidad con el contrato abierto `.mka` `v1.0`
- **Requisito:** WHEN finaliza una exportación `baked`, THEN el sistema SHALL verificar que el archivo `.mka` generado contiene pista de audio Opus, portada binaria 1:1 adjunta, capítulos estándar Matroska y la etiqueta global `VOZZBOOK_METADATA_JSON` con `timeline_mode: "baked"`, `skip_segments: []` y `duration_ms` igual a la duración real inspeccionada del archivo final.
- **Escenario:** Un reproductor externo o herramienta de inspección lee el archivo `.mka` recién exportado.
- **Criterio de aceptación:** La inspección del archivo confirma presencia de stream Opus, adjunto de portada, capítulos Matroska válidos y JSON `v1.0` deserializable cuya `duration_ms` coincide con la duración real del `.mka`.

### REQ-014 — Persistencia de recientes y acceso directo a la caché desde UI
- **Requisito:** WHEN una exportación finaliza con éxito, THEN el sistema SHALL conservar intacta la carpeta semicruda del proyecto en caché para re-exportaciones futuras, listar el proyecto en recientes y ofrecer en la interfaz un botón directo para abrir la carpeta de caché en el explorador del sistema y acciones manuales para eliminar un proyecto o vaciar la caché.
- **Escenario:** El usuario nota que un corte debe moverse 1 segundo después de exportar, abre el proyecto desde recientes, ajusta el tiempo y re-exporta sin descargar de nuevo; luego pulsa abrir carpeta de caché o eliminar proyecto.
- **Criterio de aceptación:** La re-exportación no invoca descarga de YouTube; pulsar el botón de caché abre el directorio estándar del sistema; eliminar un proyecto libera su subcarpeta sin afectar archivos `.mka` ya exportados en destino.

### REQ-015 — Recuperación y notificación clara ante fallos
- **Requisito:** IF ocurre un fallo durante la inspección, descarga, procesamiento de imagen o exportación (error de red, bloqueo de YouTube, carpeta destino sin permisos, espacio insuficiente o fallo de motor externo), THEN el sistema SHALL abortar únicamente la operación en curso, preservar los datos editados y la caché existente sin corromperlos, y mostrar un mensaje de error claro con la causa reportada.
- **Escenario:** La ruta de salida seleccionada queda sin permisos de escritura o se corta la conexión durante la descarga.
- **Criterio de aceptación:** La aplicación permanece operativa, no deja archivos finales corruptos a medio escribir en la carpeta de destino y conserva el estado del proyecto para reintentar.

### REQ-016 — Aislamiento del entorno de desarrollo y compilación reproducible (Zero-Lock Dev/CI)
- **Requisito:** WHEN se inicia el entorno interactivo de desarrollo o se ejecuta la compilación oficial de distribución, THEN el sistema SHALL aislar los artefactos nativos en compilación del observador de archivos de la interfaz web y definir de forma explícita y determinista el punto de entrada nativo y los comandos previos de empaquetado.
- **Escenario:** El desarrollador ejecuta el comando de desarrollo local en Windows mientras el compilador nativo enlaza ejecutables temporales en disco, o el flujo automatizado en la nube genera el instalador final.
- **Criterio de aceptación:** El servidor de desarrollo web no falla por bloqueos de archivo (`EBUSY`) sobre ejecutables nativos en compilación, el arranque selecciona automáticamente la aplicación de escritorio sin ambigüedad frente a la herramienta CLI y la validación previa de tipos, pruebas y empaquetado web concluye con código de salida `0` antes de generar la versión final.

---

## 4. Casos Límite Obligatorios

1. **Segmentos de omisión contiguos o solapados:** Si existen dos o más segmentos activos que se tocan o solapan (por ejemplo `[05:00, 06:00]` y `[05:50, 06:30]`), el cálculo previo a la exportación debe fusionarlos en un único intervalo (`[05:00, 06:30]`) antes de cortar y recalcular capítulos, evitando cortes duplicados o duraciones negativas.
2. **Capítulo absorbido completamente por un corte:** Si todos los instantes de un capítulo quedan dentro de un segmento de omisión activo (`new_end_ms <= new_start_ms`), debe advertirse al usuario y excluirse limpiamente del árbol recalculado `baked` sin dejar capítulos de duración `0 ms`.
3. **Inicio de capítulo o subcapítulo dentro de un corte:** Si un capítulo inicia en medio de un segmento eliminado, su nuevo `start_ms` se ajusta al punto exacto de reanudación tras el corte.
4. **URL de lista de reproducción (playlist) de YouTube:** Si el usuario pega una URL de video que incluye parámetros de lista (`&list=...`), el análisis debe procesar únicamente el video individual referenciado sin intentar descargar una lista completa en el MVP.
5. **Orden JSON sin `skip_segments` o sin `subchapters`:** Debe compilarse y exportarse válidamente como un `.mka` limpio con capítulos planos y `skip_segments: []`.
6. **Colisión de nombre en carpeta destino:** Si ya existe un `.mka` con el mismo nombre en la carpeta de salida, debe evitar sobrescritura silenciosa (solicitando confirmación o sugiriendo sufijo único).
7. **Bloqueo concurrente de artefactos nativos durante desarrollo (`EBUSY` en Windows):** Mientras el compilador nativo enlaza o copia binarios temporales en disco, el observador de archivos de la interfaz web debe excluir los directorios de compilación nativa, motores externos y prototipos heredados para evitar cierres abruptos del servidor local.

---

## 5. Checklist de Salida (Fases 2 y 3 SDD)

- [x] Todos los bloques de refinamiento (A, B, C, D) tienen respuesta explícita del usuario.
- [x] Todos los requisitos (`REQ-001` a `REQ-016`) usan sintaxis EARS con un único resultado `SHALL` testeable.
- [x] Ningún requisito contiene detalles de implementación (ni nombres de librerías, clases, comandos internos o estructura de código).
- [x] No quedan marcadores `[NEEDS CLARIFICATION]`.
- [x] Cada requisito incluye escenarios concretos y criterios de aceptación medibles u observables.
- [x] Los hallazgos del contrato abierto (`docs/contracts/mka-format-v1.md`) y ejemplos de referencia (`docs/contracts/examples/`) están integrados sin contradicciones.
