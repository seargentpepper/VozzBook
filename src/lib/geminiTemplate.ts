const YOUTUBE_URL_REGEX =
  /https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?[^\s"'`]+|shorts\/[A-Za-z0-9_-]{11}|live\/[A-Za-z0-9_-]{11})|youtu\.be\/[A-Za-z0-9_-]{11}[^\s"'`]*)/i;

/**
 * Extracts a clean YouTube video URL if present in free text or URL input.
 */
export function extractYoutubeUrlCandidate(raw?: string | null): string | null {
  if (!raw) return null;
  const match = YOUTUBE_URL_REGEX.exec(raw.trim());
  return match ? match[0] : null;
}

/**
 * Generates the exact copy-paste prompt aligned 1:1 with `docs/contracts/mka-format-v1.md` §3.1
 * (`order_version: "1.0"`) so the user can process any video in Gemini Web and paste back into Suite.
 */
export function buildGeminiPrompt(
  rawUrlOrText?: string | null,
  locale: 'es' | 'en' = 'es',
): string {
  const detectedUrl = extractYoutubeUrlCandidate(rawUrlOrText);

  if (locale === 'en') {
    const sourceUrlValue = detectedUrl ?? 'VIDEO_URL';
    const sourceSection = detectedUrl ?? '[PASTE VIDEO URL, TRANSCRIPT, OR NOTES HERE]';
    return `Analyze the following video/transcript and output ONE single valid JSON order ready to import into VozzBook Suite.

STRICT RULES:
1. Return ONLY the JSON block (no intro prose or explanations).
2. Always use "HH:MM:SS" timestamps in strict chronological order.
3. Do NOT include milliseconds, calculated durations, or IDs (the app generates them).
4. In "chapters", group by main topics and use "subchapters" only when helpful. Do not put "end" on chapters.
5. In "skip_segments", detect irrelevant intros, mid-roll sponsor reads, self-promotion, and closing CTAs.
6. Allowed "category" values: "intro", "sponsor", "self_promo", "outro".
7. Allowed "default_action" values: "SKIP" or "END_PLAYBACK".
8. Closing consolidation: If multiple consecutive skip blocks appear at the end (CTAs, socials, ads, outro), merge them into ONE segment with "category": "outro" and "default_action": "END_PLAYBACK".

OUTPUT SCHEMA:
{
  "order_version": "1.0",
  "source_url": "${sourceUrlValue}",
  "media": {
    "title": "Clean audiobook or essay title",
    "author": "Channel or author name",
    "language": "en"
  },
  "chapters": [
    {
      "start": "00:00:00",
      "title": "Chapter title",
      "subchapters": [
        {
          "start": "00:00:00",
          "title": "Subchapter title"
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
      "reason": "Short description of skipped segment"
    }
  ]
}

SOURCE TO PROCESS:
${sourceSection}`;
  }

  const sourceUrlValue = detectedUrl ?? 'URL_DEL_VIDEO';
  const sourceSection = detectedUrl ?? '[PEGAR AQUÍ URL, TRANSCRIPCIÓN O NOTAS DEL VIDEO]';

  return `Analiza el siguiente video/transcripción y genera UNA ÚNICA orden en formato JSON válido para importar en VozzBook Suite.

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
  "source_url": "${sourceUrlValue}",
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
${sourceSection}`;
}
