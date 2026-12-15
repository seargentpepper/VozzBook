# Guía de Uso CLI — VozzBook Studio (`vozzbook-cli`)

> **Estado actual del binario CLI:** Operativo. El binario `vozzbook-cli` ([`src-tauri/src/bin/cli.rs`](../../src-tauri/src/bin/cli.rs)) ya está implementado y conectado a los 6 módulos de `vozzbook_studio_lib` ([`src-tauri/src/lib.rs`](../../src-tauri/src/lib.rs)) sin depender de Tauri ni del WebView. Puedes ejecutarlo directamente en consola mediante `cargo run --manifest-path src-tauri/Cargo.toml --bin vozzbook-cli -- <subcomando>`.

---

## 1. Requisitos y Preparación de Motores Externos

La versión CLI comparte exactamente el mismo mecanismo [`EngineResolver`](../../src-tauri/src/engines/resolver.rs) que la aplicación de escritorio, manteniendo los motores externos desacoplados del binario principal:

1. **Binarios requeridos:** `yt-dlp`, `ffmpeg` y `ffprobe` (`*.exe` en Windows).
2. **Orden determinista de búsqueda:**
   1. Carpeta personalizada configurada en `config.json` (`custom_engine_dir`).
   2. Carpeta hermana `engines/` junto al ejecutable (o en `%LOCALAPPDATA%\VozzBookStudio\engines\` en Windows / `$XDG_DATA_HOME/VozzBookStudio/engines/` en Unix).
   3. Variable de entorno `PATH` del sistema operativo.

Para preparar la carpeta local sin depender del `PATH` global:

```text
VozzBookStudio/
├── vozzbook-cli.exe
└── engines/
    ├── yt-dlp.exe
    ├── ffmpeg.exe
    └── ffprobe.exe
```

### Recuperación automática en Windows desde releases oficiales

El script [`scripts/fetch-engines.ps1`](../../scripts/fetch-engines.ps1) descarga `yt-dlp.exe` (desde `yt-dlp/yt-dlp`) y `ffmpeg.exe` + `ffprobe.exe` (desde `BtbN/FFmpeg-Builds`), valida sus checksums SHA-256 oficiales y comprueba que los tres ejecutables respondan correctamente:

```powershell
# Instalar en la carpeta local engines/ del repositorio (ignorada en .gitignore)
powershell -ExecutionPolicy Bypass -File .\scripts\fetch-engines.ps1

# O instalar directamente en %LOCALAPPDATA%\VozzBookStudio\engines
powershell -ExecutionPolicy Bypass -File .\scripts\fetch-engines.ps1 -UseAppData

# Forzar actualización de los tres binarios
powershell -ExecutionPolicy Bypass -File .\scripts\fetch-engines.ps1 -Force
```

---

## 2. Referencia de Subcomandos (`vozzbook-cli`)

> **Nota de desarrollo:** Mientras no exista release binario en GitHub, en entorno de desarrollo se invoca a través de Cargo sin generar compilaciones `--release` (ver [`skills/Build-and-Release-Policy.md`](../../skills/Build-and-Release-Policy.md)):
> `cargo run --manifest-path src-tauri/Cargo.toml --bin vozzbook-cli -- <subcomando>`

### 2.1 Diagnóstico y configuración de motores

```bash
# Verifica disponibilidad, origen (custom | engines_dir | path | missing) y versión
vozzbook-cli engines check

# Configura y persiste una carpeta personalizada en config.json
vozzbook-cli engines set-dir "C:\Herramientas\engines"

# Limpia la ruta personalizada para volver al orden engines/ -> PATH
vozzbook-cli engines set-dir --clear
```

### 2.2 Validación previa de una Orden LLM (`order_version: "1.0"`)

Permite comprobar si un archivo `.txt`, `.md` o `.json` copiado de un chat LLM contiene una orden válida antes de consultar YouTube:

```bash
vozzbook-cli parse ./orden-hermes.txt
```

- Extrae el primer objeto JSON válido aunque tenga cercas ```` ```json ... ``` ```` o texto introductorio alrededor.
- Muestra `video_id` detectado (aislando el video aunque la URL incluya `&list=...`), conteo de capítulos y `skip_segments` declarados.

### 2.3 Flujo completo de ingesta, caché `raw` y exportación `.mka` `baked`

```bash
vozzbook-cli build \
  --order ./docs/contracts/examples/hermes-order-v1.json \
  --out "C:\Audiolibros" \
  --name "hermes-trismegisto.mka" \
  --preset enriched_64k_mono
```

**Opciones del subcomando `build`:**

| Flag | Valores / Tipo | Por defecto | Descripción |
| :--- | :--- | :--- | :--- |
| `--order <ruta>` | Archivo `.json`/`.txt`/`.md` | — | Orden de ingesta (`order_version: "1.0"`). Alternativa a `--url`. |
| `--url <url>` | URL de video YouTube | — | Analiza solo el video (`--no-playlist`) sin capítulos predefinidos. |
| `--out <carpeta>` | Ruta de salida | Carpeta actual | Directorio donde se guardará el `.mka` final. |
| `--name <archivo>` | Nombre `.mka` | `<titulo>.mka` | Nombre de salida (agrega `.mka` automáticamente si falta). |
| `--preset <perfil>` | `enriched_64k_mono` \| `compact_48k_mono` \| `hifi_96k_stereo` | `enriched_64k_mono` | Perfil Opus `-application audio -vbr on`. |
| `--cover <imagen>` | Ruta `.jpg`/`.png`/`.webp` | Miniatura YouTube | Sustituye la miniatura descargada; siempre se recorta 1:1 a `1000×1000 px`. |
| `--keep-skip <id>` | Repetible (ej. `--keep-skip skip_01`) | Corta todos | Desmarca un `skip_segment` específico del corte físico. |
| `--overwrite` | Booleano (flag) | `false` | Autoriza sobrescribir si el `.mka` destino ya existe (`DESTINATION_EXISTS` si se omite). |
| `--from-cache <project_id>` | ID en caché (`yt_<video_id>`) | — | Re-exporta usando el audio `raw` en caché sin volver a descargar de YouTube. |

### 2.4 Gestión de la caché semicruda (`%LOCALAPPDATA%\VozzBookStudio\cache\`)

```bash
# Lista proyectos recientes en caché con project_id, título, duración original vs efectiva
vozzbook-cli cache list

# Elimina un proyecto específico de caché (no toca archivos .mka exportados)
vozzbook-cli cache delete yt_8kiCDZc3rRQ

# Vacía toda la carpeta cache/
vozzbook-cli cache clear
```

### 2.5 Modo Demo Interactivo paso a paso (`vozzbook-cli wizard`)

Alternativa guiada sin necesidad de redactar ni pegar JSON manualmente. Construye el proyecto paso a paso (`A → B → C`) utilizando el mismo modelo de datos (`ProjectDocument` y `SchemaV1`) que luego consumirá el frontend:

```bash
cargo run --manifest-path src-tauri/Cargo.toml --bin vozzbook-cli -- wizard
```

1. **Paso A (Fuente):** pide la URL de YouTube y extrae metadatos y duración real.
2. **Paso B (Construcción guiada):** confirma o edita título, autor e idioma; agrega capítulos/subcapítulos (`HH:MM:SS`) y segmentos a omitir (`intro`, `sponsor`, `self_promo`, `outro`), guardando el borrador validado en caché.
3. **Paso C (Exportación opcional):** permite exportar inmediatamente a `.mka` `baked` o conservar el proyecto en caché para reabrirlo después con `--from-cache` o desde la interfaz gráfica.

---

## 3. Ejemplo Completo Paso a Paso (Caso de Referencia)

Usando el fixture [`hermes-order-v1.json`](../contracts/examples/hermes-order-v1.json):

```bash
# 1. Comprobar motores independientes
vozzbook-cli engines check

# 2. Ejecutar pipeline completo (análisis -> descarga raw -> portada 1:1 -> corte -> mux .mka -> ffprobe)
vozzbook-cli build \
  --order ./docs/contracts/examples/hermes-order-v1.json \
  --out ./salida \
  --name hermes-trismegisto.mka \
  --preset enriched_64k_mono
```

**Salida esperada por etapas en consola:**

```text
[1/5] Analizando metadatos de YouTube (8kiCDZc3rRQ)... duración real: 00:19:04 (1144000 ms)
[2/5] Compilando orden v1.0 y validando 7 capítulos, 2 skip_segments (ahorro: 00:01:44)
[3/5] Descargando stream Opus original y miniatura en caché (yt_8kiCDZc3rRQ)... 100%
[4/5] Procesando portada 1:1 (1000x1000 px) y codificando Opus 64 kbps mono (acrossfade 35 ms)...
[5/5] Verificando con ffprobe: stream A_OPUS ok, adjunto cover.jpg ok, VOZZBOOK_METADATA_JSON baked ok.
Listo: ./salida/hermes-trismegisto.mka (duración final: 00:17:20)
```

**Re-exportar tras ajustar un capítulo o conservar una autopromoción (sin re-descargar):**

```bash
vozzbook-cli build \
  --from-cache yt_8kiCDZc3rRQ \
  --keep-skip skip_01 \
  --out ./salida \
  --name hermes-con-promo.mka \
  --preset hifi_96k_stereo
```

**Inspección manual opcional con `ffprobe`:**

```bash
ffprobe -v quiet -print_format json -show_format -show_streams ./salida/hermes-trismegisto.mka
```

El bloque `format.tags.VOZZBOOK_METADATA_JSON` debe coincidir estructuralmente con [`hermes-schema-baked-v1.json`](../contracts/examples/hermes-schema-baked-v1.json) (`timeline_mode: "baked"`, `skip_segments: []`).

---

## 4. Mapeo Directo CLI → Núcleo Rust (`vozzbook_studio_lib`)

Todo subcomando de la guía delega directamente en las funciones públicas ya implementadas en [`src-tauri/src/`](../../src-tauri/src/lib.rs):

| Subcomando CLI | Módulo y función en `vozzbook_studio_lib` | Errores posibles ([`error-taxonomy.md`](../error-taxonomy.md)) |
| :--- | :--- | :--- |
| `engines check` | `engines::EngineResolver::check_engines` | `IO_ERROR` |
| `engines set-dir` | `engines::EngineResolver::set_custom_engine_dir` | `IO_ERROR` |
| `parse` | `timeline::parse_order_json` + `timeline::extract_youtube_video_id` | `INVALID_ORDER_JSON`, `INVALID_YOUTUBE_URL` |
| `build` (análisis) | `ingest::analyze_youtube_url` + `timeline::compile_order_to_raw` + `timeline::validate_schema` | `ENGINE_NOT_FOUND`, `INVALID_YOUTUBE_URL`, `ENGINE_EXECUTION_FAILED`, `TIMELINE_VALIDATION` |
| `build` (descarga `raw`) | `ingest::download_youtube_media` + `cache::CacheStore::save_project` | `ENGINE_NOT_FOUND`, `ENGINE_EXECUTION_FAILED`, `IO_ERROR` |
| `build` (portada) | `cover::process_cover_image` | `IMAGE_PROCESSING`, `IO_ERROR` |
| `build` (exportación `baked`) | `muxer::export_mka_baked` (usa `timeline::bake_timeline`, `muxer::build_ffmetadata`, `muxer::parse_ffprobe_inspection`) | `ENGINE_NOT_FOUND`, `TIMELINE_VALIDATION`, `DESTINATION_EXISTS`, `ENGINE_EXECUTION_FAILED`, `IO_ERROR` |
| `cache list` | `cache::CacheStore::list_recent_projects` | `IO_ERROR` |
| `cache delete` | `cache::CacheStore::delete_project` | `PROJECT_NOT_FOUND`, `IO_ERROR` |
| `cache clear` | `cache::CacheStore::clear_all_projects` | `IO_ERROR` |

### Códigos de salida recomendados para automatización

- `0`: Operación completada y verificada (`ffprobe` OK en `build`).
- `1`: Error de dominio o ejecución (`AppError` serializado en `stderr` con su `code`, `message` y `detail`).
- `2`: Uso incorrecto de flags o argumentos en línea de comandos.

---

## 5. Política de Compilación y Releases

De acuerdo con [`skills/Build-and-Release-Policy.md`](../../skills/Build-and-Release-Policy.md):

- **Prohibido en local por agentes:** ejecutar `cargo build --release` o generar instaladores/binarios finales de distribución en la máquina local.
- **Permitido en local:** verificación mediante `cargo test --manifest-path src-tauri/Cargo.toml`, `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings` y `cargo fmt --manifest-path src-tauri/Cargo.toml --check`, además de ejecución manual de desarrollo con `cargo run`.
- **Releases oficiales:** se compilan y empaquetan únicamente desde **GitHub Actions**.
