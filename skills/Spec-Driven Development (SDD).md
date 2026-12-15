---
name: sdd-refinement
description: >
  Metodología Spec-Driven Development (SDD) con fase de refinamiento obligatoria.
  Úsala cuando el usuario pida crear, modificar o reescribir una funcionalidad.
  El agente NO debe generar código hasta completar la especificación, la
  clarificación y el plan técnico. Compatible con VS Code (GitHub Copilot) y
  Google Antigravity (incl. Gemini 4 Neon).
license: MIT
compatibility: Claude Code, Cursor, VS Code, Windsurf, Antigravity
metadata:
  category: methodology
  complexity: intermediate
  author: Adaptado de MoureDev (Spec-Driven Development) y del flujo previo del autor original para Tauri v2
  version: 1.1.0-vozzbook
---

# Spec-Driven Development con Refinamiento Previo

## Principio fundamental

**Ninguna línea de código se escribe ni se reescribe hasta que exista una especificación aprobada por el humano.** El agente actúa como un ingeniero de requisitos y arquitecto, no como un generador de código impulsivo. El *vibe coding* queda prohibido en este flujo.

## Cuándo activar este skill

- El usuario pide implementar una nueva funcionalidad.
- El usuario pide **reescribir** o refactorizar código existente.
- El usuario menciona "SDD", "spec-driven", "especificación" o "refinar antes de codificar".

## Flujo obligatorio de 7 fases (adaptado)

Antes de la fase 6 (Implementación), el agente debe ejecutar las fases 1 a 5 y **detenerse a validar con el humano** tras cada una.

### Fase 0 — Contexto raíz (si no existe)

Verifica si existen `AGENTS.md` y `docs/constitution.md`. Si faltan, generarlos primero:

- **`AGENTS.md`**: resumen del proyecto, comandos de build/test, convenciones de estilo y límites operativos.
- **`docs/constitution.md`**: principios técnicos innegociables (arquitectura, testing, persistencia, seguridad).

### Fase 1 — Preguntas de refinamiento (obligatoria)

Antes de redactar `spec.md`, formula al usuario **como mínimo** las siguientes preguntas. Puedes agruparlas por bloques. **No avances hasta tener respuestas explícitas.**

**Bloque A — Alcance y valor**

1. ¿Qué problema de negocio o de usuario resuelve esta funcionalidad? ¿Cuál es el "porqué"?
2. ¿Qué queda **fuera** del alcance de esta iteración? (exclusiones explícitas)
3. ¿Quiénes son los actores/stakeholders que interactúan con la funcionalidad?

**Bloque B — Comportamiento esperado**
4. Describe el flujo principal paso a paso, desde el punto de vista del usuario o del sistema.
5. ¿Qué casos límite o errores previsibles deben manejarse? (entradas inválidas, fallos de red, permisos, concurrencia, etc.)
6. ¿Existen criterios de aceptación medibles u observables? Si no los tienes, los propondré en formato EARS.

**Bloque C — Restricciones técnicas**
7. ¿Hay restricciones de stack, librerías, versiones o infraestructura que deba respetar?
8. ¿La funcionalidad toca datos persistentes? ¿Hay requisitos de migración, compatibilidad o rendimiento?
9. ¿Se requiere cobertura de tests específica (unitarios, integración, E2E) o algún framework concreto?

**Bloque D — Riesgos y alternativas**
10. ¿Qué es lo más arriesgado o desconocido de esta funcionalidad? ¿Hay una prueba de concepto previa?
11. ¿Has considerado alguna alternativa de diseño que quieras que evaluemos juntos?

> **Regla de bloqueo:** si el usuario no responde a los bloques A y B, el agente debe negarse a generar `spec.md` y mucho menos código.

### Fase 2 — Especificación (`spec.md`)

Con las respuestas, redacta `spec.md` usando **sintaxis EARS** para los requisitos funcionales[reference:2]. Incluye:

- Historias de usuario con valor.
- Requisitos funcionales en EARS (`WHEN … THEN … SHALL …`, `IF … THEN … SHALL …`, etc.).
- Casos límite y criterios de aceptación.
- **Sin detalles de implementación** (nada de nombres de clases, librerías concretas ni estructura de carpetas).

Tienes razón: las fases 3, 4 y 5 estaban enunciadas como intenciones, pero carecían de los **mecanismos de control, verificación y bloqueo** que impiden que el agente “rellene huecos” con suposiciones. Un agente sin *grounding* explícito puede producir artefactos internamente coherentes pero incompatibles con el repositorio real —el fenómeno de la “ceguera de contexto” que lleva a APIs inventadas y violaciones arquitectónicas.

A continuación expandimos cada fase con directrices operativas, *checklists* de verificación y **gates** (puertas de bloqueo) que el agente debe superar antes de pasar a la siguiente.

---

## Fase 3 expandida — Clarificación adversarial con *grounding* en el repositorio

La clarificación no puede ser una conversación abstracta. Debe anclarse en evidencia del código y en criterios objetivos de “spec lista”.

### 3.1 *Grounding* previo obligatorio (antes de preguntar)

Antes de formular una sola pregunta, el agente debe ejecutar una **sonda de solo lectura** sobre el repositorio para no preguntar lo que ya puede verificar:

- Buscar en el código existente los términos clave de la funcionalidad (nombres de endpoints, modelos, componentes, servicios ya presentes).
- Leer `AGENTS.md` y `docs/constitution.md` para no violar convenciones ya establecidas.
- Revisar specs o planes previos que puedan solaparse o contradecirse.

> **Regla:** ninguna pregunta de clarificación puede referirse a algo que ya esté resuelto en el repositorio. Si el agente pregunta algo que podía verificar, la clarificación se considera fallida.

### 3.2 Preguntas adversariales estructuradas

Cada pregunta debe llevar asociada una **opción por defecto razonable** y un **impacto explícito** si no se responde. El objetivo es forzar decisiones, no generar un cuestionario infinito.

| Tipo de pregunta        | Formato obligatorio                                                          | Ejemplo                                                                        |
| ----------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Ambigüedad de alcance   | “¿X incluye también Y, o Y queda fuera? Si no respondes, asumiré **fuera**.” | “¿La paginación por cursor debe funcionar también con ordenación descendente?” |
| Contradicción detectada | “La spec dice A en §2 pero B en §4. ¿Cuál prevalece?”                        | —                                                                              |
| Caso límite no cubierto | “¿Qué debe ocurrir si [condición]? Opciones: a) … b) … c) …”                 | —                                                                              |
| Suposición oculta       | “Estoy asumiendo que [suposición]. ¿Es correcta?”                            | —                                                                              |

### 3.3 Marcadores `[NEEDS CLARIFICATION]` como deuda bloqueante

Todo hueco que no pueda resolverse en la conversación debe quedar marcado en `spec.md` con la sintaxis:

```markdown
[NEEDS CLARIFICATION: pregunta concreta — opciones consideradas]
```

Un `spec.md` con cualquier marcador de este tipo **no es válido para avanzar**. No se permite “arreglarlo” después en el plan ni en las tareas.

### 3.4 *Checklist* de salida de la Fase 3 (verificación obligatoria)

El agente debe completar esta lista antes de declarar la spec clarificada:

- [ ] Todas las preguntas de los Bloques A y B de la Fase 1 tienen respuesta explícita del humano.
- [ ] Cada requisito funcional usa un patrón EARS válido y contiene **un único resultado `SHALL` testeable**.
- [ ] Ningún requisito contiene detalles de implementación (nombres de clases, librerías, estructura de carpetas).
- [ ] No quedan marcadores `[NEEDS CLARIFICATION]`.
- [ ] Cada requisito tiene **al menos un escenario** asociado.
- [ ] Los criterios de aceptación son medibles u observables (no “funciona bien”).
- [ ] La sonda de *grounding* se ejecutó y sus hallazgos están incorporados en la spec (por ejemplo, reutilización de entidades existentes).

> **Gate:** si algún ítem falla, el agente **no puede pasar a la Fase 4**. Debe volver a clarificar o marcar la deuda explícitamente.

---

## Fase 4 expandida — Plan técnico con contratos explícitos y trazabilidad

Un plan no es un documento de prosa técnica. Es un **contrato verificable** entre la spec y las tareas. Su calidad se mide por lo que permite comprobar, no por lo que describe.

### 4.1 *Entry gate* estricto

El agente solo puede iniciar el plan si:

- `spec.md` existe y ha superado el *checklist* de la Fase 3.
- `docs/constitution.md` existe y es legible.
- Se ha ejecutado una **exploración del código existente** (*technical discovery*) para identificar qué se puede reutilizar, extender o debe crearse nuevo. Sin este paso, el plan corre el riesgo de duplicar componentes o inventar APIs que ya existen.

### 4.2 Secciones obligatorias del plan (cada una con su criterio de verificación)

| Sección                              | Qué debe contener                                                                                            | Cómo se verifica que no es una alucinación                                                                                                                                                             |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **0. Restricciones globales**        | Valores literales que *todas* las tareas deben respetar (versiones, límites, flags).                         | Cada valor debe citar su fuente: `constitution.md §X` o una respuesta explícita de la Fase 3.                                                                                                          |
| **1. Contexto y anclaje**            | Referencias a secciones concretas de `spec.md` y `constitution.md` que fijan el diseño.                      | Cada afirmación del plan debe poder rastrearse a una línea de la spec o a un hecho verificado en el repositorio.                                                                                       |
| **2. Arquitectura y componentes**    | Qué piezas existen, cómo se relacionan, qué se reutiliza y qué es nuevo.                                     | Para cada componente “nuevo”, el plan debe justificar por qué no existe uno equivalente (resultado del *discovery*).                                                                                   |
| **3. Interfaces y contratos**        | Firmas, estructuras de datos de entrada/salida, errores esperados.                                           | Los nombres de métodos, endpoints o tipos deben existir en el repositorio o estar definidos aquí de forma inequívoca. Prohibido referenciar APIs “que deberían existir” sin crearlas en este contrato. |
| **4. Modelo de datos y flujo**       | Entidades, estados, transiciones, persistencia.                                                              | Cada entidad debe mapearse a una tabla, clase o tipo existente, o declararse explícitamente como nueva con su justificación.                                                                           |
| **5. Estrategia de pruebas**         | Qué se probará, con qué tipo de test, y **cómo se demostrará que el test falla antes de implementar (RED)**. | Cada requisito EARS de la spec debe tener al menos una prueba nombrada que lo cubra.                                                                                                                   |
| **6. Secuenciación y dependencias**  | Orden de construcción y verificación.                                                                        | Debe ser un grafo acíclico; ninguna tarea puede depender de un artefacto que aún no existe.                                                                                                            |
| **7. Riesgos y decisiones abiertas** | Lo más probable que salga mal y lo que aún no está decidido.                                                 | Las decisiones abiertas deben tener un **responsable humano** y una fecha límite antes de la implementación.                                                                                           |

### 4.3 Regla anti-alucinación: “cita o no existe”

Cada afirmación técnica del plan (una ruta de archivo, un nombre de método, un tipo de dato) debe ir acompañada de **una de estas tres anclas**:

1. `[repo: ruta/al/archivo.ts:línea]` — existe en el código actual.
2. `[spec: REQ-XXX]` — deriva directamente de un requisito clarificado.
3. `[contrato: §X]` — se define por primera vez en este plan, y por tanto se convierte en una obligación para las tareas.

Si una afirmación no tiene ancla, es una suposición y debe marcarse como `[SUPOSICIÓN — verificar]`.

### 4.4 *Checklist* de salida de la Fase 4

- [ ] Cada requisito de `spec.md` (REQ-*) aparece al menos una vez en el plan (en una interfaz, en el modelo o en la estrategia de pruebas).
- [ ] No hay rutas de archivo ni nombres de API que no estén anclados (`[repo]`, `[spec]` o `[contrato]`).
- [ ] Las decisiones abiertas están listadas con responsable y plazo.
- [ ] El plan no contiene código de implementación (decoradores de framework, boilerplate de ORM, flags de test runner). Eso pertenece a la implementación.
- [ ] Existe una **matriz de trazabilidad** REQ → AC → Sección del plan → Tarea prevista.

> **Gate:** sin matriz de trazabilidad completa, el plan no se aprueba.

---

## Fase 5 expandida — Desglose de tareas con criterio de “verificable en aislamiento”

La tarea no es una unidad de tiempo (“20–30 minutos”); es una **unidad de verificación**. Una tarea mal definida es la puerta de entrada a la alucinación en la implementación.

### 5.1 Anatomía obligatoria de cada tarea

Cada entrada de `tasks.md` debe contener, como mínimo, estos campos:

| Campo                      | Contenido                                                            | Propósito anti-alucinación                                                                     |
| -------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `ID`                       | `T-{NNN}` estable.                                                   | Permite referenciarla desde el código y los informes de validación.                            |
| `Requirement anchors`      | Lista de `REQ-*` que esta tarea contribuye a cumplir.                | Si una tarea no tiene ancla, **no debe existir**: es trabajo especulativo.                     |
| `Slice type`               | `vertical` u `horizontal`, con justificación.                        | Obliga a que cada tarea entregue valor verificable, no capas técnicas aisladas.                |
| `Independently verifiable` | `sí/no`, y **cómo** se verifica (comando, test, inspección).         | Prohíbe tareas cuyo éxito solo se puede juzgar “al final”.                                     |
| `Dependencies`             | Otras tareas de las que depende, **solo por orden de construcción**. | Evita que una tarea dependa de un requisito aún no clarificado.                                |
| `Acceptance criteria`      | Extraídos directamente de la spec (no reformulados).                 | Elimina la paráfrasis que introduce ambigüedad.                                                |
| `Files affected`           | Lista explícita de rutas.                                            | Obliga al *grounding*: si la ruta no existe ni está prevista en el plan, la tarea es inválida. |

### 5.2 Regla de granularidad: “una tarea, una verificación”

Una tarea es demasiado grande si:

- Contiene más de un criterio de aceptación de la spec.
- Requiere más de un tipo de verificación (por ejemplo, un test unitario **y** un test de integración) para considerarse completa.
- Modifica más de un contrato de interfaz pública.

Una tarea es demasiado pequeña si no puede verificarse de forma independiente (por ejemplo, “crear el archivo vacío”).

> **Criterio operativo:** el tamaño no se mide en minutos, sino en **número de aserciones verificables**. Si una tarea tiene más de 3 aserciones independientes, debe dividirse.

### 5.3 *Checklist* de salida de la Fase 5

- [ ] Cada `REQ-*` de `spec.md` está cubierto por al menos una tarea con ese ancla.
- [ ] No existe ninguna tarea sin `Requirement anchors`.
- [ ] Cada tarea tiene un mecanismo de verificación nombrado (test, comando, revisión).
- [ ] Las dependencias forman un grafo acíclico y solo reflejan orden de construcción.
- [ ] Todas las rutas de `Files affected` existen en el repositorio o están declaradas como nuevas en el plan.
- [ ] Ninguna tarea parafrasea los criterios de aceptación; los cita textualmente desde la spec.

> **Gate final antes de la implementación:** si alguna tarea no es independientemente verificable o no tiene ancla, **no se puede iniciar la Fase 6**. El agente debe devolver la tarea al plan o a la spec, no “arreglarla” durante la codificación.

---

### Resumen del cambio de enfoque

Lo que hemos añadido no es más texto, sino **mecanismos de rendición de cuentas**:

- **Fase 3:** de “hacer preguntas” a **sondear el repositorio, marcar deuda bloqueante y verificar EARS**.
- **Fase 4:** de “traducir la spec” a **citar anclas, construir una matriz de trazabilidad y prohibir suposiciones sin marcar**.
- **Fase 5:** de “dividir en tareas” a **exigir ancla de requisito, verificación independiente y rutas de archivo reales**.

Estos gates son los que impiden que el agente “alucine” de forma plausible: cada artefacto debe poder contrastarse contra algo que ya existe (el repositorio, una respuesta humana o un contrato definido en el propio plan).

## Fase 6 expandida — Implementación TDD con gate por tarea

La fase 6 no es “escribir el código de la tarea”. Es **demostrar que la tarea está hecha y que su contrato se cumple**. Una tarea que no puede verificarse de forma independiente ya debería haber sido rechazada en la Fase 5.

### 6.1 Entry gate de la tarea

Antes de tocar un solo archivo, el agente confirma en voz alta (en el chat):

1. `T-{NNN}` y sus `REQ-*` ancla.

2. El mecanismo de verificación nombrado (test, comando, inspección).

3. Los archivos que va a tocar y por qué (ya declarados en la Fase 5).

4. Si el cambio toca un contrato público (comando IPC existente, evento, tipo exportado), **detenerse y declararlo como cambio de contrato** antes de continuar.

Si cualquiera de los cuatro falla, la tarea vuelve al plan. No se “arregla escribiendo código”.

### 6.2 Ciclo RED → GREEN → REFACTOR por tarea

Cada tarea se ejecuta en tres sub-pasos no negociables:

| Paso         | Acción                                                                                                                                          | Verificación                                                                       |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **RED**      | Escribir primero el test que corresponde al criterio de aceptación (citado textualmente desde `spec.md`). Ejecutarlo y **confirmar que falla**. | Salida del test mostrada en el chat con el fallo esperado. Sin esto, no se avanza. |
| **GREEN**    | Implementar lo mínimo para pasar el test. Sin refactor, sin “aprovechar para limpiar”.                                                          | Test en verde. Suite de regresión de tareas anteriores también en verde.           |
| **REFACTOR** | Solo si mejora legibilidad sin cambiar comportamiento ni contratos.                                                                             | Suite completa en verde antes y después.                                           |

> **Regla anti-vibe:** si el agente escribe el código antes que el test, la tarea se considera inválida y se reinicia. La salida RED es la evidencia; sin evidencia, no hay tarea.

### 6.3 Reglas específicas de Tauri + Rust (directivas de creación)

Estas son las reglas que van a `stacks/tauri.md` y se aplican por encima de las genéricas:

**Frontera IPC**

- Todo comando nuevo o modificado debe ir declarado en `docs/contracts/ipc.md` con su firma exacta antes de implementarse (nombre, argumentos, tipo de retorno, tipo de error).

- **Prohibido `unwrap()` / `expect()` / `panic!()` en un `#[tauri::command]`.** Debe devolver `Result<T, AppError>`.

- `AppError` debe vivir en un único módulo y estar registrado en `docs/error-taxonomy.md`; si la tarea introduce una variante nueva, se añade primero al documento.

- Si el proyecto usa `tauri-specta` (o `specta`): los tipos TypeScript se regeneran **en la misma tarea**, no en una posterior. Un comando nuevo sin su tipo TS regenerado es una tarea incompleta.

- Si el proyecto **no** usa generación de tipos: la tarea debe incluir un test de contrato que verifique la forma del JSON serializado contra el tipo TS declarado a mano.

**Concurrencia y async**

- Comandos `async` que hagan trabajo bloqueante (I/O de disco, cómputo pesado, librerías `sync`) deben envolverlo en `tokio::task::spawn_blocking`. La tarea debe declarar por qué era bloqueante.

- Estado compartido: `tauri::State<'_, Mutex<T>>` u `RwLock<T>` explícito. Nada de `static mut`. Nada de `unsafe` para sortear el borrow checker.

- Comandos que emiten eventos (`emit`) deben documentar el nombre del evento en `docs/contracts/ipc.md` y el frontend debe escucharlo con el nombre tipado, no con string literal suelto.

**Permisos y capabilities (Tauri v2)**

- Cada comando nuevo debe añadirse a la capability correspondiente (`src-tauri/capabilities/*.json`) en la misma tarea. Un comando sin permiso es un comando que fallará en producción y pasará en dev (o al revés).

- La tarea debe declarar si el comando requiere permiso adicional del usuario en runtime (plugins como `fs`, `dialog`, `shell`).

**Código inseguro**

- `unsafe { … }` solo se permite si: (a) está registrado en `docs/unsafe-register.md` con justificación, (b) tiene un test que lo cubre, (c) tiene un comentario `// SAFETY: …` explicando la invariante.

- Si la tarea introduce `unsafe` sin las tres condiciones, se rechaza en revisión.

**Frontend**

- Llamadas a `invoke()` deben ir a través de un módulo de cliente tipado (p. ej. `src/ipc/commands.ts`), no dispersas por componentes. Si la tarea toca un componente y necesita `invoke`, primero se amplía el módulo de cliente (lo cual suele ser una tarea separada del plan).

- No se “maqueta” la respuesta del backend en el frontend sin marcar el mock con un test de integración que se ejecute contra el backend real en CI o en un entorno de pruebas.

**Motores Externos Multimedia y Contrato `.mka` (VozzBook Studio)**

- Prohibido hardcodear rutas a `yt-dlp`, `ffmpeg` o `ffprobe` o empaquetarlos dentro del binario compilado de Studio. Toda invocación de binarios externos pasa obligatoriamente por `EngineResolver` (orden: ruta configurada → carpeta hermana `engines/` → `PATH` del sistema).
- Toda ejecución de motores externos debe usar `tokio::process::Command` con lectura asíncrona de `stdout`/`stderr` y salida estructurada (`yt-dlp --dump-json`, `ffprobe -print_format json`) sin depender de parseo frágil de texto libre cuando exista salida JSON.
- Toda lógica de `TimelineEngine` (compilación `Order → Schema v1.0` en milisegundos enteros y recálculo determinista `raw → baked` sobre capítulos/subcapítulos) debe cubrirse con tests unitarios deterministas.
- Toda exportación a `.mka` debe cumplir estrictamente `docs/contracts/mka-format-v1.md` (códec Opus, portada binaria 1:1, capítulos Matroska y etiqueta JSON `VOZZBOOK_METADATA_JSON`).

### 6.4 Checklist de salida por tarea

- □

  RED documentado (test fallando mostrado).

- □

  GREEN documentado (test pasando y regresión en verde).

- □

  Si toca IPC: `docs/contracts/ipc.md` actualizado.

- □

  Si añade error: `docs/error-taxonomy.md` actualizado.

- □

  Si añade comando: capability actualizada.

- □

  Si introduce `unsafe`: `docs/unsafe-register.md` actualizado.

- □

  `cargo clippy -- -D warnings` en el crate afectado.

- □

  Tipos TS regenerados o test de contrato pasado.

- □

  Sin `TODO`/`FIXME`/`unwrap` nuevos sin entrada en `docs/debt-register.md`.

> **Gate:** cualquier ítem fallido **para la tarea**, no para el módulo. La deuda no se acumula silenciosamente; se registra explícitamente.

---

## Fase 7 expandida — Validación con auditorías transversales

La Fase 7 no es “pasar la suite”. Es una **auditoría contra la spec + un escaneo de deuda transversal** del incremento completo.

### 7.1 Auditoría requisito por requisito

Construir una tabla (en `docs/reports/iteration-{N}.md`) con una fila por cada `REQ-*` de `spec.md`:

| REQ     | Criterio de aceptación | Test/evidencia    | Estado | Observaciones                       |
| ------- | ---------------------- | ----------------- | ------ | ----------------------------------- |
| REQ-001 | WHEN X THEN Y SHALL Z  | `test_z_succeeds` | ✅      | —                                   |
| REQ-002 | …                      | …                 | ⚠️      | cubierto parcialmente; ver T-014    |
| REQ-003 | …                      | —                 | ❌      | **no se puede cerrar la iteración** |

Un solo ❌ bloquea el cierre. Un ⚠️ permite cerrar **solo si** se registra como deuda con responsable y plazo en `docs/debt-register.md`.

### 7.2 Suite técnica completa (todas obligatorias, ninguna opcional)

- `cargo test --workspace` en verde.

- `cargo clippy --workspace --all-targets -- -D warnings`.

- `cargo fmt --check`.

- `cargo audit` sin vulnerabilidades críticas/altas sin justificar.

- Tests de frontend (`vitest`, `jest` o el que uses) en verde.

- Test de integración end-to-end (Playwright + `tauri-driver`, o equivalente) del flujo principal del incremento.

- `npm audit` / `pnpm audit` sin críticas sin justificar.

- Build de producción por plataforma objetivo: se ejecuta **únicamente en GitHub Actions** conforme a `skills/Build-and-Release-Policy.md` (prohibido `npm run tauri build` o `cargo build --release` en local; en local solo se valida `npm run build` del frontend web y los checks/tests de Rust).

### 7.3 Auditorías transversales específicas de Tauri

| Auditoría                  | Comprobación                                                                               | Herramienta / comando                          |
| -------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| **Contratos IPC**          | Todos los comandos del código están en `docs/contracts/ipc.md`; ninguno huérfano.          | Script `scripts/check-ipc.ts` o grep dirigido. |
| **Capabilities**           | Todos los comandos registrados en `generate_handler!` están en alguna capability.          | Script `scripts/check-capabilities.ts`.        |
| **Tipos frontend↔backend** | Si hay `specta`: `specta` regenera tipos sin diff. Si no: test de contrato.                | `npm run gen-types && git diff --exit-code`.   |
| **Unsafe**                 | Grep `unsafe {` en `src-tauri/`; cada aparición debe estar en `unsafe-register.md`.        | `scripts/check-unsafe.sh`.                     |
| **Bloqueos en async**      | Grep de `block_on`, `std::fs::`, `std::thread::sleep` dentro de `#[tauri::command] async`. | `scripts/check-async-blocking.sh`.             |
| **Errores serializables**  | Todos los comandos devuelven `Result<_, E>` donde `E: Serialize + Send + Sync`.            | `cargo check` con lint específico o test.      |
| **Deuda registrada**       | Todo `TODO`/`FIXME` nuevo aparece en `debt-register.md`.                                   | `scripts/check-todos.sh`.                      |

### 7.4 Gate de cierre de iteración

- □

  Tabla de auditoría sin ❌.

- □

  Todos los ⚠️ tienen entrada en `debt-register.md` con responsable y plazo.

- □

  Suite técnica completa en verde.

- □

  Auditorías transversales pasan sin excepciones no registradas.

- □

  Informe de iteración generado en `docs/reports/iteration-{N}.md`.

Sin este gate, la iteración **no se cierra**. No se “sigue adelante y se limpia luego”.

---

## Fase 8 (nueva) — Cierre y registro de deuda

Una fase corta, pero crítica: **convierte la deuda invisible en deuda visible**. Aquí es donde se evita que el proyecto se degrade iteración tras iteración.

1. Cualquier `[SUPOSICIÓN — verificar]` que haya sobrevivido desde `plan.md` se resuelve **o** se convierte en una entrada formal de deuda.

2. Cualquier atajo tomado en la Fase 6 para pasar el gate se registra en `docs/debt-register.md` con: causa, riesgo, esfuerzo estimado, iteración objetivo de pago.

3. Se actualiza `CHANGELOG.md` con los requisitos cubiertos.

4. Se cierra la iteración y se abre la siguiente, retomando la Fase 1 para la nueva funcionalidad.

---

## Nuevos MDs a crear (reducen deuda backend↔frontend en Tauri)

Estos cinco documentos son los que separan un proyecto Tauri mantenible de uno que se degrada. Cada uno tiene **consumidores reales** (el agente los lee y los verifica), no son decorativos.

| MD                        | Qué contiene                                                                                                                                      | Qué deuda previene                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `docs/contracts/ipc.md`   | Tabla de todos los comandos y eventos: nombre, firma, tipo de retorno, tipo de error, capability requerida, versión de contrato.                  | Comandos fantasma, firmas inconsistentes, eventos no escuchados.          |
| `docs/error-taxonomy.md`  | Jerarquía única de errores (`AppError`), variantes, cuándo se usa cada una, mapeo a códigos HTTP si aplica, mensajes de cara al usuario.          | Errores ad-hoc con `String`, `unwrap`, inconsistencia entre módulos.      |
| `docs/contracts/state.md` | Modelo de estado compartido: qué vive en Rust, qué vive en el frontend, qué es fuente de verdad, cómo se sincroniza (eventos vs polling vs push). | Doble fuente de verdad, race conditions, estados obsoletos en el webview. |
| `docs/unsafe-register.md` | Una entrada por bloque `unsafe`: ubicación, invariante, test que la cubre, autor, fecha.                                                          | `unsafe` invisible que envejece mal y rompe al actualizar toolchains.     |
| `docs/debt-register.md`   | Tabla de deuda explícita: ID, causa, riesgo, esfuerzo, iteración objetivo, estado.                                                                | Acumulación silenciosa, TODOs huérfanos, deudas olvidadas.                |

**Sobre `docs/contracts/state.md`:** en Tauri, la deuda más grave suele ser de sincronización. El frontend cree que controla un estado que el backend también modifica, o viceversa. Un documento que declare la fuente de verdad por entidad elimina la mitad de los bugs intermitentes.

---

## ¿Más preguntas al usuario? Solo en cinco puntos quirúrgicos

Estas son las **cinco decisiones irreversibles** donde una pregunta específica en el momento exacto ahorra iteraciones enteras. No preguntes fuera de estos contextos; en el resto, aplica directivas y gates.

| #   | Cuándo preguntar                                                            | Qué preguntar                                                                                                | Por qué                                                          |
| --- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| 1   | Un cambio toca un contrato IPC existente                                    | “¿Este cambio puede romper consumidores actuales? ¿Versionamos el contrato o migramos?”                      | Los contratos IPC rotos son la deuda más cara de revertir.       |
| 2   | Se introduce `unsafe` o `block_on`                                          | “¿Podemos evitarlo con `spawn_blocking` / refactor de tipos? Si no, ¿qué invariante garantiza la seguridad?” | El unsafe no justificado envejece peor que cualquier otra deuda. |
| 3   | Se toca persistencia (SQLite, archivos, `keyring`)                          | “¿Requiere migración de datos existentes? ¿Hay rollback?”                                                    | Migraciones mal pensadas son el segundo mayor riesgo.            |
| 4   | Se añade una capability o plugin nuevo                                      | “¿Aceptas ampliar la superficie de permisos? ¿Hay alternativa sin plugin?”                                   | Cada capability es superficie de ataque y deuda de auditoría.    |
| 5   | Un requisito de la spec es ambiguo y no puede resolverse con el repositorio | “¿Prefieres opción A, B o C? Si no respondes, asumiré A y lo marcaré como deuda.”                            | Ambigüedad residual, no ambigüedad evitable.                     |

**Regla:** fuera de estos cinco contextos, el agente **no pregunta**. Aplica el gate correspondiente o registra deuda. La conversación se reserva para lo que realmente lo merece.

---

## Directrices de comportamiento actualizadas (de 6 a 12)

Las seis originales se mantienen, pero se añaden las que hacen el flujo operable en Tauri:

7. **Evidencia o no hay tarea.** Cada paso de la Fase 6 produce una salida verificable (test fallando, test pasando, diff, informe). Sin evidencia en el chat, la tarea no avanzó.

8. **Una pregunta, un gate.** Si una pregunta no está asociada a un gate que la consuma, no la formules.

9. **La deuda se registra, no se esconde.** Cualquier atajo, `unwrap`, `TODO` o supuesto no resuelto va a `docs/debt-register.md` en la misma tarea.

10. **Los contratos IPC son públicos.** Ningún cambio a un comando o evento existente se hace sin actualizar `docs/contracts/ipc.md` y sin declarar compatibilidad.

11. **El frontend no inventa el backend.** Toda llamada a `invoke()` pasa por el módulo de cliente tipado; ningún mock de backend sobrevive a la Fase 7.

12. **La iteración cierra cuando la auditoría cierra.** No hay “después lo limpiamos”. Si no pasa el gate de la Fase 7, no hay cierre.

---

### Sobre la proporción, en una frase

**70 % directivas y gates, 30 % preguntas quirúrgicas.** Más preguntas no mejora la spec: la cansa. Lo que mejora la spec es que el agente **no pueda avanzar** cuando falta algo, y que cada artefacto que produce sea contrastable contra el repositorio, los contratos o una respuesta humana previa. En Tauri, ese contraste vive fundamentalmente en la frontera IPC, y por eso los cinco MDs nuevos son los que más deuda evitan por unidad de esfuerzo.
