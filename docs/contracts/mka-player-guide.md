# How VozzBook `.mka` Works — Player Integration Guide

> **Audience:** Audio player developers (Desktop, Android / Media3, iOS, or third-party players) who want to open, display, and navigate `.mka` audiobooks exported by **VozzBook**.
>
> **Authoritative Schema Reference:** [`mka-format-v1.md`](mka-format-v1.md)

---

## 1. The Short Version (Human Overview)

A VozzBook `.mka` file is a **self-contained Matroska Audio file**. Think of it as an open, modern audiobook container that packs four things inside a single file:

1. **The Audio:** A clean **Opus** audio track (no DRM, fast seeking even in 10+ hour files).
2. **The Cover Art:** A square **`1000×1000 px`** image (`cover.jpg` or `cover.webp`) stored as a native binary attachment—no messy Base64 strings.
3. **Standard Chapters:** Native Matroska chapter markers so any generic player (VLC, mpv, ExoPlayer) can jump between chapters immediately.
4. **Rich VozzBook Metadata (`VOZZBOOK_METADATA_JSON`):** A single UTF-8 JSON tag (`schema_version: "1.0"`) containing nested subchapters, stable IDs for bookmarking, source info, and timeline state (`baked` vs. `raw`).

If your player only understands standard Matroska + Opus, the file **still plays with cover art and top-level chapters**. If your player reads `VOZZBOOK_METADATA_JSON`, it unlocks **subchapters, exact millisecond precision, and stable resume/bookmark IDs**.

---

## 2. Inside the `.mka` Container (Technical Anatomy)

Every `.mka` exported by VozzBook contains these exact components:

| Layer | Technical Specification | Why It Matters for Players |
| :--- | :--- | :--- |
| **Audio Track** | Codec **`A_OPUS`** (48 kHz Opus, `-application audio` VBR). Presets: `64 kbps` mono (default), `48 kbps` mono, or `96 kbps` stereo. | High vocal clarity, small footprint (~28 MB/hour at 64 kbps), and sample-accurate seeking. |
| **Cover Attachment** | Matroska `Attachment` named `cover.jpg` (`image/jpeg`) or `cover.webp` (`image/webp`), **1:1** (`1000×1000 px`). | Works directly with OS thumbnails, VLC, and standard Matroska attachment readers. |
| **Native Chapters** | Standard Matroska `Chapters` (`EditionEntry` → `ChapterAtom`, `1/1000` ms timebase). | Universal fallback navigation if the player does not parse `VOZZBOOK_METADATA_JSON`. |
| **Standard Tags** | Global Matroska tags: `TITLE`, `ARTIST`, `LANGUAGE` (ISO 639-1, e.g. `"es"`, `"en"`). | Populates library lists, lock-screen controls, and car/Bluetooth displays automatically. |
| **VozzBook JSON Tag** | Global Matroska tag **`VOZZBOOK_METADATA_JSON`** containing a compact UTF-8 JSON object (`schema_version: "1.0"`). | Single source of truth for nested `subchapters[]`, stable IDs, and `timeline_mode`. |

---

## 3. What Your Audio Player Needs to Support

### Tier 1 — Minimum Viable Playback (Standard Matroska)
To play an exported `.mka` at all, your player only needs:
- A **Matroska/WebM demuxer** + **Opus decoder** (`A_OPUS`).
- Standard tag reading (`TITLE`, `ARTIST`, `LANGUAGE`).
- Matroska attachment extraction (look for attachment filename `cover.jpg` or `cover.webp`, or MIME type `image/jpeg` / `image/webp`).
- Standard Matroska chapter reading for basic chapter list and next/previous chapter buttons.

### Tier 2 — Full VozzBook Experience (Recommended)
To unlock the full audiobook experience, read the global tag **`VOZZBOOK_METADATA_JSON`** and parse it as UTF-8 JSON:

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
          "title": "La leyenda del 3000 a.C."
        },
        {
          "id": "ch_02_02",
          "start_ms": 86000,
          "title": "Los manuscritos de Nag Hammadi"
        }
      ]
    }
  ],
  "skip_segments": []
}
```

#### Key Rules for Tier 2 Players
1. **All timestamps are integer milliseconds (`u64`):**
   Never parse formatted strings from the JSON—there are none. Format `start_ms` / `end_ms` into `HH:MM:SS` only in your UI layer.
2. **Subchapter end times are implicit:**
   Each item in `subchapters[]` has `id`, `start_ms`, and `title`. Its end time is simply the `start_ms` of the next subchapter, or the parent `chapter.end_ms` if it is the last subchapter.
3. **Use stable IDs for bookmarks & progress:**
   Chapter IDs (`ch_01`, `ch_02`) and subchapter IDs (`ch_02_01`) remain deterministic so your player can store bookmarks, playback history, or notes cleanly.
4. **Always keep a fallback path:**
   If `VOZZBOOK_METADATA_JSON` is absent or has an unknown `schema_version`, fall back gracefully to native Matroska chapters + `TITLE`/`ARTIST`.

### Tier 3 — Understanding `"baked"` vs. `"raw"` (`timeline_mode`)
- **`"baked"` (all exported `.mka` files from VozzBook):**
  Ad breaks, intros, and outros have **already been physically cut out** of the audio stream. Chapter timestamps are recalculated to match the final audio, `duration_ms == effective_duration_ms`, and `skip_segments` is `[]`. **Your player just plays the file linearly.**
- **`"raw"` (optional / future compatibility):**
  If a file ever arrives with `timeline_mode: "raw"` and non-empty `skip_segments[]`, each segment has:
  - `start_ms`, `end_ms`
  - `category`: `"intro" | "sponsor" | "self_promo" | "outro"`
  - `default_action`: `"SKIP"` (seek immediately to `end_ms`) or `"END_PLAYBACK"` (stop playback cleanly)
  - `reason`: short human-readable note

---

## 4. Quick Inspection with `ffprobe`

You can inspect any exported `.mka` file from the terminal to verify what your player will receive:

```bash
ffprobe -v quiet -print_format json -show_format -show_streams -show_chapters audiobook.mka
```

Look for:
- `streams[0].codec_name == "opus"`
- `streams[1]` (attached picture / cover) or attachment `cover.jpg` / `cover.webp`
- `format.tags.VOZZBOOK_METADATA_JSON` (note: Matroska demuxers unescape `FFMETADATA1` characters automatically, so `ffprobe` returns clean JSON ready for `JSON.parse`)
- `chapters[]` matching the top-level chapters in `VOZZBOOK_METADATA_JSON`

---

## 5. Player Implementation Checklist

- [ ] Decode Matroska Audio (`.mka`) with `A_OPUS` stream.
- [ ] Read global `TITLE`, `ARTIST`, `LANGUAGE` tags.
- [ ] Extract `cover.jpg` / `cover.webp` binary attachment for artwork.
- [ ] Parse `VOZZBOOK_METADATA_JSON` (`schema_version === "1.0"`) when present.
- [ ] Render hierarchical `chapters[]` → `subchapters[]` using integer millisecond seeking.
- [ ] Fall back to native Matroska chapters if `VOZZBOOK_METADATA_JSON` is missing.
- [ ] Handle `timeline_mode === "baked"` linearly (`skip_segments: []`), and optionally honor `skip_segments` if `timeline_mode === "raw"`.
