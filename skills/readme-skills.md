# Skill: `readme-profesional-tech`

---

```markdown
---
name: readme-profesional-tech
version: 1.0.0
language: es
tags: [documentation, github, readme, architecture, homogenization]
applies-to: [repos, projects, monorepos, libraries, apps, engines]
---

# Skill: Generación de README Profesional de Alto Nivel Técnico

## 1. Cuándo usar esta skill

Activa esta skill cuando el usuario pida:
- "genera/reescribe el README de este proyecto"
- "documenta este repositorio estilo GitHub profesional"
- "quiero estandarizar mis READMEs"
- "explica la arquitectura de este proyecto en un README"
- "haz que este repo se vea serio / listo para open-source / listo para inversores técnicos"

**No** usar para: READMEs mínimos de librerías npm (`<200 líneas`), notas internas no públicas, o repos experimentales sin código funcional.

---

## 2. Filosofía de redacción (obligatoria)

Un README de este estilo **no es un README**, es un **documento de arquitectura vivo** que:

| Principio | Regla operativa |
|---|---|
| **Explicar el "por qué", no solo el "qué"** | Cada sección responde a "¿por qué existe esto?", "¿qué problema evita?", "¿qué se rompe si no se hace así?" |
| **Vocación de ecosistema** | El proyecto se sitúa explícitamente respecto a su dominio y contrato abierto (en **VozzBook Studio**, la especificación abierta `.mka` v1.0 para reproductores externos). Nunca existe aislado. |
| **Precisión numérica** | Nada de "muchas funciones". Siempre "48 funciones en 5 categorías", "5 niveles de clustering", "4 lentes de facetas", "12 comandos IPC". |
| **Invariantes explícitos** | Cada decisión técnica se justifica con un "**Por qué importa:**". El lector debe salir sabiendo qué NO se puede romper. |
| **Rutas reales** | Toda afirmación técnica cita un archivo concreto entre backticks: ``src/lib/timelineOrder.ts``, ``src-tauri/src/timeline_engine.rs``. Nunca "el backend". |
| **Determinismo auditables** | El lector debe poder reconstruir mentalmente el flujo (ingesta → transformación → salida) sin abrir el código. |
| **Seguridad visible** | Si hay credenciales, SQL, red o binarios: sección propia explicando sanitización, validación o sandbox. |
| **Honestidad de estado** | Tabla de versiones con `✅ Cerrada` / `🔜 Próximo` / `🚧 En curso`. Nunca "está casi listo". |
| **Sin marketing vacío** | Nada de "revolucionario", "blazing fast", "next-gen". Solo hechos medibles y trade-offs. |

**Tono**: directo, técnico, en segunda persona neutra ("puedes", "nota que", "recuerda"), con autoridad de ingeniero senior explicando a otro ingeniero senior.

**Longitud objetivo**: 350–600 líneas. Por debajo de 250 no tiene profundidad suficiente; por encima de 800 pierde foco.

---

## 3. Estructura obligatoria (7 bloques)

Todo README generado con esta skill **debe** contener estos 7 bloques en este orden exacto. Los títulos son plantilla, adapta el sustantivo al dominio.

### Bloque 0 — Hero + Badges (obligatorio)

```markdown
<p align="center">
  <img src="LOGO.png" width="128" height="128" alt="Nombre icon">
</p>

<h1 align="center">Nombre del Proyecto</h1>

**Una línea en negrita: qué es + para quién + stack principal + diferenciador + ecosistema al que pertenece.**

<p align="center">
  Transforma [INPUTS] en [OUTPUTS] en [TIEMPO/PASOS], sin/con [GARANTÍAS: reversibilidad, tipado, auditoría…].
</p>

<p align="center">
  <img alt="Versión X.Y.Z" src="https://img.shields.io/badge/versión-X.Y.Z%20(Estado)-color?style=flat-square">
  <img alt="Stack A + B" src="https://img.shields.io/badge/Stack%20A%20%2B%20B-Native%20Desktop-color?style=flat-square">
  <img alt="Diferenciador clave" src="https://img.shields.io/badge/Diferenciador-Sin%20WASM-color?style=flat-square">
  <img alt="Frontend" src="https://img.shields.io/badge/Frontend-React%2019-blue?style=flat-square">
</p>
```

**Reglas del hero**:
- Badge 1 = versión + estado cualitativo (`(Fluent 2 Light)`, `(beta)`, `(LTS)`).
- Badge 2 = stack nativo/diferenciador de runtime.
- Badge 3 = **el "anti-X"**: la cosa que el proyecto NO usa pero sus competidores sí (`Sin WASM`, `Sin servidor`, `Sin cookies`, `Sin ORM`).
- Badge 4 = frontend/lenguaje de UI.
- El one-liner debe caber en **una sola frase** y mencionar **input → output → promesa**.

### Bloque 1 — Propósito y Lugar en el Ecosistema (`## 1. Propósito y Contrato Abierto`)

Debe contener, en este orden:

1. **Párrafo de dolor real** (2–4 líneas): "Quien [hace tarea común] choca rápido con [3 problemas concretos]".
2. **Lista numerada de 3 problemas** del status quo, cada uno con **ejemplo concreto con datos** (números, fechas, rutas, códigos).
   - Ej.: `archivos .m4b/AAC de ~350 MB que obligan a escuchar 12 minutos de anuncios y requieren re-descargar todo para corregir un capítulo`.
3. **Cómo el proyecto resuelve** el tramo del pipeline (frase con etiqueta `Ingesta`, `Studio`, `Exportación`, `Contrato .mka`…).
4. **Bala 1: determinismo/auditoría** — qué garantiza y con qué mecanismo.
5. **Bala 2: reproducibilidad/recetas** — qué formato, qué extensión, qué se guarda y qué no.
6. **Bala 3: arquitectura diferenciadora** — qué se desacopla o elimina (motores congelados, formatos cerrados) y con qué se reemplaza (motores externos en `engines/`, `.mka` + Opus, Rust nativo).

```markdown
## 1. Propósito y Contrato Abierto

Quien [tarea cotidiana] choca rápido con tres problemas:
1. **Herramienta A falla en X:** borra/sobrescribe [ejemplo concreto y numérico].
2. **Herramienta B arrastra Z:** formato cerrado / UI acoplada / sin [capacidad moderna].
3. **Los reproductores externos necesitan recibir [INPUTS CONFIABLES]**, no [INPUTS ROTOS].

**Proyecto** resuelve el tramo **[ETAPA]**:
- **Promesa 1: determinismo** — mecanismo concreto (compilación `HH:MM:SS` → `ms`, IDs estables, recálculo `raw → baked`).
- **Promesa 2: reproducibilidad** — archivo de proyecto/contrato (`.mka` + `proyecto.json`) sin secretos embebidos.
- **Promesa 3: arquitectura nativa con motores independientes** — stack (`Tauri v2`, `Rust`, `engines/`).
```

### Bloque 2 — Flujo de Trabajo End-to-End (`## 2. Flujo de Trabajo (Workflow)`)

Debe contener:

1. **Diagrama ASCII de 5 etapas** con alineación `│` y `▼` mostrando el pipeline.
2. **Sub-bullets por etapa** con 2–4 ítems concretos (nombres de archivos, funcionalidades, límites).
3. **Subsección `### Cómo funciona la interfaz`** (o `Cómo se usa`) desglosando las zonas de la UI o los comandos CLI por zona/panel.
   - Cada zona listada como `- **Nombre (atajo)**: descripción funcional + widgets`.

**Regla del diagrama**: usa siempre el mismo patrón de caja:

```text
  [1. Etapa]          [2. Etapa]              [3. Etapa]
  • Item              • Item                   • Item
  • Item              • Item                   • Item
               │                              │
               └──────────────┬───────────────┘
                              ▼
  [4. Etapa] ───────────────► [5. Salida]
  • Item                       • Item
```

### Bloque 3 — Cómo Funciona por Dentro (`## 3. Cómo Funciona por Dentro (Guía de Arquitectura)`)

**Esta es la sección más importante y la que diferencia el README.** Debe tener un preámbulo:

> Esta sección resume los invariantes técnicos del código para que cualquier desarrollador o agente LLM entienda dónde vive cada responsabilidad sin recorrer todo el repositorio a ciegas.

Luego **subsecciones A, B, C, D…** (una por capa o subsistema). Cada subsección debe:

1. **Nombrar archivos exactos** entre backticks con rutas completas.
2. **Enumerar invariantes numerados** (1, 2, 3…).
3. **Cerrar con `**Por qué importa:**`** explicando el trade-off o la catástrofe que evita.
4. Usar formato:

```markdown
### A. <Nombre del subsistema> (`ruta/archivo1.ts`, `ruta/archivo2.rs`)

1. Descripción del invariante con tipo/estructura/función concreta.
2. Descripción del invariante 2.
3. Ante [evento], la función pura **`nombreFuncion`** recalcula X.
4. **Por qué importa:** permite [capacidad] sin [riesgo].
```

Cubrir como mínimo estas 4 dimensiones si aplican:
- **A. Modelo de datos / invariantes del dominio** (índices, sesiones, transacciones).
- **B. Capa dual (Web vs Nativo / Dev vs Prod / Local vs Cloud)** — qué corre dónde y por qué.
- **C. Motores internos** (parser, evaluador, registry, helpers) — con conteo exacto de funciones/categorías.
- **D. Seguridad e ingesta** (sanitización, validación SQL, credenciales, snapshots).

### Bloque 4 — Estructura Completa de Carpetas (`## 4. Estructura Completa de Carpetas y Archivos`)

Debe contener:

1. **Árbol anotado** en bloque ` ```text ` con **comentarios `#` alineados** a la derecha.
2. **Profundidad mínima**: 3 niveles (raíz → carpeta → archivo).
3. **Toda carpeta generada** (`node_modules/`, `target/`, `dist/`, `__pycache__/`) debe estar en el árbol **con nota de `.gitignore`** o excluirse explícitamente.
4. **Cada archivo importante** debe tener comentario de una línea explicando su responsabilidad.
5. **Nota al pie** sobre tamaño en disco y cómo limpiar cachés:

```markdown
> **Nota sobre tamaño en disco:** las carpetas generadas `target/`, `node_modules/`, `dist/` están ignoradas en `.gitignore`. Si necesitas liberar varios gigabytes de caché local, ejecuta `cargo clean` dentro de `src-tauri/` y `src-rust/` sin afectar el código fuente.
```

### Bloque 5 — Puesta en Marcha (`## 5. Puesta en Marcha y Comandos de Desarrollo`)

Debe contener:

1. **`### Requisitos previos`** en lista: Node, Rust, Cargo, WebView2, MSVC Build Tools, Python, JDK… con versión mínima.
2. **3–5 subsecciones `### N. <Escenario>`** (nativo, web, build producción, tests, migraciones).
3. **Cada escenario** = bloque ` ```bash ` + una línea de "esto inicia X en Y y abre Z".
4. **Advertencias inline** en cursiva cuando algo puede chocar con otro proceso.

```markdown
### 1. Aplicación Nativa de Escritorio (Tauri v2 + Rust)
```bash
cd modern-refine
npm install
npm run dev:desktop
```
Esto inicia Vite en `http://localhost:5174` y abre la ventana nativa.
*(Si ya tenías corriendo `npm run dev` en el puerto `5174`, deténlo antes.)*

### 2. Solo Interfaz Web (Preview rápido en navegador)
...

### 3. Verificación, Pruebas y Build de Producción
```bash
npm run build       # validar TS estricto
cargo test          # suite Rust + TimelineEngine
cargo check         # verificar host Tauri
npm run build:desktop
```
```

### Bloque 6 — Estado de Madurez y Hoja de Ruta (`## 6. Estado de Madurez y Hoja de Ruta`)

**Tabla obligatoria** con exactamente estas columnas:

| Versión / Hito | Estado | Qué incluye |
|---|---|---|
| `0.1.0` — Nombre del hito | `✅ Cerrada` | 2–3 bullets condensados con `·` |
| `0.2.0` — Nombre del hito | `✅ Cerrada` | … |
| `0.5.1` — **Hito actual** | `✅ Actual` | … |
| **Post-X.Y.x — Evolución** | `🔜 Próximo` | Nuevas capacidades concretas |

**Reglas de la tabla**:
- Siempre de más antigua a más reciente.
- La fila actual va **en negrita** en el nombre del hito.
- Los estados solo pueden ser: `✅ Cerrada`, `✅ Actual`, `🚧 En curso`, `🔜 Próximo`, `⏸️ Pausada`, `❌ Cancelada`.
- "Qué incluye" es una **frase con bullets unidos por `·`** (no sub-bullets).
- Debe haber **al menos 4 versiones** históricas + 1 fila de futuro.

### Bloque 7 — Documentación Relacionada (`## 7. Documentación Relacionada`)

Lista de enlaces internos y externos:

```markdown
- [CHANGELOG.md](./CHANGELOG.md) — Historial técnico detallado de todas las versiones (`0.1.0` a `0.5.1`).
- [AGENTS.md](./AGENTS.md) — Reglas de oro e invariantes del proyecto para desarrolladores y agentes IA.
- [Contrato .mka v1.0](docs/contracts/mka-format-v1.md) — Especificación del contenedor Matroska Audio y esquema JSON para reproductores.
- [Constitución Técnica](docs/constitution.md) — Principios innegociables del proyecto.
```

**Regla**: cada enlace debe tener **1 línea de valor** (no solo el título). Mínimo 4 enlaces, máximo 8.

---

## 4. Reglas de formato transversales

### 4.1 Headers
- `#` solo una vez (el `<h1>` del hero).
- `##` para los 7 bloques numerados.
- `###` para subsecciones dentro del bloque (`### A.`, `### 1.`, `### Cómo funciona…`).
- Nunca `####` (si necesitas 4 niveles, aplana el contenido).
- Cada bloque numerado debe empezar con `## N. ` (con espacio después del punto).

### 4.2 Código
- Bloques ` ```bash ` para comandos.
- Bloques ` ```text ` para diagramas ASCII y árboles de carpetas.
- Bloques ` ```markdown ` cuando la plantilla se está mostrando a sí misma.
- **Nunca** ` ```sh ` ni ` ```shell ` — siempre ` ```bash `.
- Rutas de archivo siempre entre backticks: `` `src/lib/foo.ts` ``.

### 4.3 Negritas y énfasis
- **Negrita** para: nombres de archivos clave, versiones, comandos, `Por qué importa:`, conceptos invariantes.
- *Cursiva* para: advertencias suaves, notas al margen, aclaraciones del tipo "si ya tienes X corriendo…".
- `Código inline` para: funciones, variables, tipos, rutas, extensiones, comandos cortos, puertos, credenciales de ejemplo.
- **Nunca** negrita + cursiva combinadas.

### 4.4 Emojis (permitidos pero controlados)
| Emoji | Uso |
|---|---|
| `✅` | Estado cerrado en tabla de versiones |
| `🔜` | Próximo hito |
| `🚧` | En curso |
| `⏸️` | Pausado |
| `❌` | Cancelado |
| `⚠️` | Advertencia inline |
| `> **Nota:**` | Prefijo de blockquote para notas al pie |

**Prohibido**: emojis decorativos en títulos, en bullets de contenido, o más de 6 emojis en todo el documento.

### 4.5 Enlaces
- Enlaces relativos con `./` explícito: `[CHANGELOG](./CHANGELOG.md)`.
- Enlaces externos con `https://` completos.
- Nunca uses enlaces vacíos o `#`.
- Los enlaces a especificaciones o contratos de referencia van **al final** del bloque 7.

### 4.6 Idioma y voz
- Español neutro (o el idioma del proyecto).
- Segunda persona neutra: "puedes", "deténlo", "nota que".
- Nunca "nosotros", "hemos hecho", "en nuestro proyecto".
- Verbos en presente de indicativo: "transforma", "garantiza", "recalcula".
- Sin gerundios innecesarios: "Esto inicia Vite" > "Esto está iniciando Vite".

---

## 5. Checklist de calidad (validar antes de entregar)

Antes de devolver el README, verifica **todos** estos ítems:

### Estructura
- [ ] Existen los 7 bloques numerados en orden.
- [ ] Hero con `<p align="center">` + `<h1>` + one-liner en negrita + 4 badges.
- [ ] Bloque 3 tiene subsecciones A, B, C, D (o las que apliquen) con `**Por qué importa:**`.
- [ ] Bloque 4 tiene árbol ` ```text ` con comentarios `#`.
- [ ] Bloque 6 tiene tabla con 4+ versiones históricas y 1 futura.
- [ ] Bloque 7 tiene 4+ enlaces con descripción de 1 línea.

### Contenido
- [ ] Cada bloque responde al menos un "¿por qué?".
- [ ] Hay al menos **8 rutas de archivo** citadas entre backticks.
- [ ] Hay al menos **5 números precisos** (funciones, categorías, niveles, comandos, puertos).
- [ ] Hay al menos **3 advertencias** en cursiva (ports, procesos, credenciales, cache).
- [ ] Hay una sección de seguridad/sanitización **si el proyecto toca red, SQL o binarios**.
- [ ] La tabla de versiones cierra con `🔜 Próximo` con capacidades concretas.

### Formato
- [ ] Cero `####`.
- [ ] Cero ` ```sh ` (todo es `bash`).
- [ ] Cero emojis decorativos (solo los de la tabla permitida).
- [ ] Cero frases de marketing vacío ("revolucionario", "blazing", "next-gen").
- [ ] Cero "nosotros/hemos".
- [ ] Longitud entre 350 y 600 líneas.

### Honestidad
- [ ] Los estados de versión reflejan realidad (si es un MVP, dice `0.1.0-proto`).
- [ ] Las capacidades futuras están en `🔜 Próximo`, no en el cuerpo como si existieran.
- [ ] No se promete integración con servicios de terceros que no estén implementados.

---

## 6. Plantilla completa (copiar y rellenar)

```markdown
<p align="center">
  <img src="LOGO.png" width="128" height="128" alt="<Proyecto> icon">
</p>

<h1 align="center"><Proyecto></h1>

**<Una línea: qué es + para quién + stack + diferenciador + ecosistema.>**

<p align="center">
  <Transforma X en Y en Z, sin/con [garantía].>
</p>

<p align="center">
  <img alt="Versión: X.Y.Z (<Estado>)" src="https://img.shields.io/badge/versión-X.Y.Z%20(<Estado>)-color?style=flat-square">
  <img alt="<Stack nativo>" src="https://img.shields.io/badge/<Stack>-Native-orange?style=flat-square">
  <img alt="<Anti-X>" src="https://img.shields.io/badge/<Diferenciador>-Sin%20WASM-fff100?style=flat-square&labelColor=1e1e1e">
  <img alt="<Frontend>" src="https://img.shields.io/badge/<Frontend>-UI-blue?style=flat-square">
</p>

---

## 1. Propósito y Contrato Abierto

<Párrafo del dolor: 2-4 líneas.>

1. **Herramienta A falla en X:** borra/sobrescribe [ejemplo numérico concreto].
2. **Herramienta B arrastra Z:** formato heredado / sin [capacidad].
3. **Los reproductores externos necesitan recibir [INPUTS CONFIABLES]**, no [INPUTS ROTOS].

**<Proyecto>** resuelve el tramo **<Etapa>**:
- **Determinismo:** <mecanismo>.
- **Reproducibilidad:** formato `.ext` sin secretos embebidos.
- **Arquitectura nativa desacoplada:** <stack>.

---

## 2. Flujo de Trabajo (Workflow)

<Diagrama ASCII de 5 etapas>

### Cómo funciona la interfaz
- **Zona 1 (atajo):** descripción + widgets.
- **Zona 2 (atajo):** descripción + widgets.

---

## 3. Cómo Funciona por Dentro (Guía de Arquitectura)

Esta sección resume los invariantes técnicos del código para que cualquier desarrollador o agente LLM entienda dónde vive cada responsabilidad sin recorrer todo el repositorio a ciegas.

### A. <Subsistema 1> (`ruta/archivo.ts`)

1. Invariante 1.
2. Invariante 2.
3. Ante <evento>, **`funcionPura`** recalcula X.
4. **Por qué importa:** permite <capacidad> sin <riesgo>.

### B. <Subsistema 2> (`ruta/archivo.rs`)

1. …
4. **Por qué importa:** …

### C. <Motor interno> (`ruta/`)

1. Parser propio (sin `eval`/`Function`): `tokenizer.ts` → `parser.ts` → `validator.ts` → `evaluator.ts`.
2. **`registry.ts` define N funciones en M categorías:** `cat1` (n1), `cat2` (n2)…

### D. Seguridad e Ingesta (`ruta/`)

1. Modo <importar/snapshot/sandbox>.
2. `validarX` bloquea <peligros>.
3. `sanitizarY` elimina <secretos> antes de <persistir>.

---

## 4. Estructura Completa de Carpetas y Archivos

```text
<proyecto>/
├── archivo1                  # Responsabilidad
├── archivo2                  # Responsabilidad
├── carpeta/
│   ├── sub/
│   │   └── archivo           # Responsabilidad
│   └── archivo               # Responsabilidad
└── ...                       # (sigue)
```

> **Nota sobre tamaño en disco:** `<carpetas>` están ignoradas en `.gitignore`. Si necesitas liberar caché, ejecuta `<comando>`.

---

## 5. Puesta en Marcha y Comandos de Desarrollo

### Requisitos previos
- **Node.js** (vX+) y **npm**
- **Rust / Cargo** (para modo nativo)
- **<Otras tools>** (`MSVC Build Tools`, `WebView2`, `JDK`, `Python`…)

### 1. <Escenario principal>
```bash
cd <proyecto>
<npm install>
<comando>
```
Descripción de lo que inicia y dónde.
*(Advertencia en cursiva si choca con otro proceso.)*

### 2. <Escenario secundario>
```bash
<comando>
```

### 3. Verificación, Pruebas y Build de Producción
```bash
<build>     # comentario
<test>      # comentario
<check>     # comentario
<pack>      # comentario
```

---

## 6. Estado de Madurez y Hoja de Ruta

| Versión / Hito | Estado | Qué incluye |
|---|---|---|
| `0.1.0` — <Hito> | `✅ Cerrada` | A · B · C. |
| `0.2.0` — <Hito> | `✅ Cerrada` | D · E · F. |
| **`X.Y.Z` — <Hito actual>** | `✅ Actual` | G · H · I. |
| **Post-X.Y.x — Evolución** | `🔜 Próximo` | J · K · L. |

---

## 7. Documentación Relacionada

- [CHANGELOG.md](./CHANGELOG.md) — Historial técnico de `0.1.0` a `X.Y.Z`.
- [AGENTS.md](./AGENTS.md) — Reglas de oro para desarrolladores y agentes IA.
- [Contrato de formato](docs/contracts/mka-format-v1.md) — Especificación abierta para consumidores externos.
```

---

## 7. Anti-patrones (prohibidos)

| Anti-patrón | Reemplazo correcto |
|---|---|
| "Esta librería es rapidísima" | "Clustering paralelo con `rayon` sobre `strsim`" |
| "Muchas funciones" | "48 funciones en 5 categorías" |
| "Backend en Rust" | "`src-tauri/src/lib.rs` → comandos IPC y `TimelineEngine`" |
| "Pronto habrá X" | Fila `🔜 Próximo` en la tabla de versiones |
| "Fácil de usar" | "Se inicia con `npm run dev:desktop` en `<puerto>`" |
| Sección "Contributing" vacía | Omítela si no hay flujo definido |
| Badge de build rota | Omitir el badge |
| `## Installation` en inglés dentro de README español | `### 5. Puesta en Marcha` |
| Diagrama sin `│` y `▼` | Usar patrón de caja con alineación |
| Árbol sin comentarios `#` | Comentar cada archivo |

---

## 8. Variantes por tipo de proyecto

Esta skill se adapta; ajusta secciones según dominio:

| Tipo de proyecto | Ajustes |
|---|---|
| **Librería / SDK** | Reemplaza Bloque 2 (Workflow) por "API pública y ciclo de uso"; Bloque 4 por "módulos exportados". |
| **CLI** | Reemplaza Bloque 2 por "Comandos y flags"; añade tabla de subcomandos. |
| **Servicio / API** | Añade `### Endpoints principales` en Bloque 2; tabla de códigos de error en Bloque 3. |
| **App desktop** | Como VozzBook Studio (referencia principal en este repo). |
| **App web** | Bloque 3 subsección B se centra en "client vs server", no "web vs native". |
| **Motor / engine** | Bloque 3 subsección A (invariantes) gana peso; Bloque 2 puede ser "Pipeline de datos". |
| **Monorepo** | Bloque 4 se expande a árbol de `packages/*` o `apps/*`; Bloque 6 se mantiene global. |

---

## 9. Criterio de Referencia

Al redactar o actualizar el README de **VozzBook Studio**, verifica especialmente:
- Cómo se ve un diagrama ASCII de 5 etapas bien alineado.
- Cómo se redacta un `**Por qué importa:**` con profundidad real.
- Cómo se anota un árbol de carpetas con 3 niveles y comentarios alineados.
- Cómo se documenta la frontera Frontend ↔ Tauri Rust ↔ `engines/` sin redundancia.
- Cómo se cierra una tabla de versiones con un `🔜 Próximo` honesto.

---

*Skill adaptada para VozzBook Studio (v1.0.0) con crédito al autor original de la plantilla (`readme-profesional-tech`).*
```

---
