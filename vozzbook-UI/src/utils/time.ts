import type {
  ChapterItem,
  OrderJsonPayload,
  ProjectData,
  SkipSegmentItem,
  ValidationIssue,
} from '../types/vozzbook';

const TIME_REGEX = /^(\d{1,2}):([0-5]\d):([0-5]\d)$/;

/**
 * Parses HH:MM:SS into milliseconds. Returns null if invalid.
 */
export function parseTimeToMs(value: string): number | null {
  const trimmed = value.trim();
  const match = TIME_REGEX.exec(trimmed);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  return (hours * 3600 + minutes * 60 + seconds) * 1000;
}

/**
 * Formats milliseconds into HH:MM:SS with leading zeros.
 */
export function formatMsToTime(ms: number): string {
  const safe = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return [
    String(hours).padStart(2, '0'),
    String(minutes).padStart(2, '0'),
    String(seconds).padStart(2, '0'),
  ].join(':');
}

/**
 * Formats a short delta like -00:11 or -01:44.
 */
export function formatCutDuration(ms: number): string {
  const safe = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `-${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `-${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export interface MergedInterval {
  startMs: number;
  endMs: number;
}

/**
 * Merges active overlapping or contiguous skip segments (REQ-010)
 * and computes total cut ms and final baked duration.
 */
export function computeTimeBalance(
  durationMs: number,
  skipSegments: SkipSegmentItem[],
): {
  activeCount: number;
  mergedIntervals: MergedInterval[];
  totalCutMs: number;
  finalBakedMs: number;
} {
  const activeIntervals: MergedInterval[] = [];

  for (const seg of skipSegments) {
    if (!seg.enabled) continue;
    const startMs = parseTimeToMs(seg.startTime);
    const endMs = parseTimeToMs(seg.endTime);
    if (startMs === null || endMs === null) continue;
    const clampedStart = Math.max(0, Math.min(startMs, durationMs));
    const clampedEnd = Math.max(0, Math.min(endMs, durationMs));
    if (clampedEnd > clampedStart) {
      activeIntervals.push({ startMs: clampedStart, endMs: clampedEnd });
    }
  }

  activeIntervals.sort((a, b) => a.startMs - b.startMs);

  const merged: MergedInterval[] = [];
  for (const interval of activeIntervals) {
    const last = merged[merged.length - 1];
    if (!last || interval.startMs > last.endMs) {
      merged.push({ ...interval });
    } else {
      last.endMs = Math.max(last.endMs, interval.endMs);
    }
  }

  const totalCutMs = merged.reduce((sum, seg) => sum + (seg.endMs - seg.startMs), 0);
  const finalBakedMs = Math.max(0, durationMs - totalCutMs);

  return {
    activeCount: skipSegments.filter((s) => s.enabled).length,
    mergedIntervals: merged,
    totalCutMs,
    finalBakedMs,
  };
}

/**
 * Validates chapters, subchapters, and skip segments against duration_ms
 * and chronological ordering (REQ-007 & REQ-010).
 */
export function validateProjectTiming(
  durationMs: number,
  chapters: ChapterItem[],
  skipSegments: SkipSegmentItem[],
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const maxLabel = formatMsToTime(durationMs);

  let prevChapterMs = -1;
  chapters.forEach((chapter, idx) => {
    const ms = parseTimeToMs(chapter.startTime);
    if (ms === null) {
      issues.push({
        itemId: chapter.id,
        target: 'chapter',
        message: 'Formato inválido. Usa HH:MM:SS (ejemplo: 00:04:15).',
      });
    } else if (ms > durationMs) {
      issues.push({
        itemId: chapter.id,
        target: 'chapter',
        message: `Excede la duración real del video (${maxLabel}).`,
        suggestedTime: formatMsToTime(Math.max(0, durationMs - 30000)),
      });
    } else if (prevChapterMs !== -1 && ms < prevChapterMs) {
      issues.push({
        itemId: chapter.id,
        target: 'chapter',
        message: `Fuera de orden cronológico (anterior: ${formatMsToTime(prevChapterMs)}).`,
        suggestedTime: formatMsToTime(Math.min(durationMs, prevChapterMs + 10000)),
      });
    } else if (idx > 0 && ms === prevChapterMs) {
      issues.push({
        itemId: chapter.id,
        target: 'chapter',
        message: `Marca de tiempo duplicada con el capítulo anterior (${chapter.startTime}).`,
      });
    }

    if (ms !== null && ms <= durationMs) {
      prevChapterMs = Math.max(prevChapterMs, ms);
    }

    let prevSubMs = ms !== null ? ms : -1;
    chapter.subchapters.forEach((sub) => {
      const subMs = parseTimeToMs(sub.startTime);
      if (subMs === null) {
        issues.push({
          itemId: sub.id,
          target: 'subchapter',
          message: 'Formato inválido. Usa HH:MM:SS.',
        });
      } else if (subMs > durationMs) {
        issues.push({
          itemId: sub.id,
          target: 'subchapter',
          message: `Excede la duración real del video (${maxLabel}).`,
          suggestedTime: formatMsToTime(Math.max(0, durationMs - 15000)),
        });
      } else if (ms !== null && subMs < ms) {
        issues.push({
          itemId: sub.id,
          target: 'subchapter',
          message: `Inicia antes que su capítulo padre (${chapter.startTime}).`,
          suggestedTime: chapter.startTime,
        });
      } else if (prevSubMs !== -1 && subMs < prevSubMs) {
        issues.push({
          itemId: sub.id,
          target: 'subchapter',
          message: `Fuera de orden cronológico (anterior: ${formatMsToTime(prevSubMs)}).`,
          suggestedTime: formatMsToTime(Math.min(durationMs, prevSubMs + 5000)),
        });
      }
      if (subMs !== null && subMs <= durationMs) {
        prevSubMs = Math.max(prevSubMs, subMs);
      }
    });
  });

  skipSegments.forEach((seg) => {
    const startMs = parseTimeToMs(seg.startTime);
    const endMs = parseTimeToMs(seg.endTime);
    if (startMs === null || endMs === null) {
      issues.push({
        itemId: seg.id,
        target: 'skip',
        message: 'Inicio y fin deben usar el formato HH:MM:SS.',
      });
    } else if (endMs <= startMs) {
      issues.push({
        itemId: seg.id,
        target: 'skip',
        message: 'El tiempo final debe ser posterior al inicio del corte.',
      });
    } else if (endMs > durationMs) {
      issues.push({
        itemId: seg.id,
        target: 'skip',
        message: `El fin del segmento excede la duración real del video (${maxLabel}).`,
        suggestedTime: maxLabel,
      });
    }
  });

  return issues;
}

/**
 * Serializes current project into order_version 1.0 JSON for the JSON/Text editor view.
 */
export function projectToOrderJson(project: ProjectData): string {
  const payload: OrderJsonPayload = {
    order_version: '1.0',
    source_url: project.sourceUrl,
    metadata: {
      title: project.title,
      author: project.author,
      language: project.language,
    },
    chapters: project.chapters.map((ch) => ({
      id: ch.id,
      start: ch.startTime,
      title: ch.title,
      ...(ch.subchapters.length > 0
        ? {
            subchapters: ch.subchapters.map((sub) => ({
              id: sub.id,
              start: sub.startTime,
              title: sub.title,
            })),
          }
        : {}),
    })),
    skip_segments: project.skipSegments.map((seg) => ({
      id: seg.id,
      enabled: seg.enabled,
      start: seg.startTime,
      end: seg.endTime,
      category: seg.category,
      action: seg.action,
      reason: seg.reason,
    })),
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Detects whether pasted text is a YouTube URL or a JSON Order (cleaning markdown fences or surrounding text).
 */
export function parseIngestInput(raw: string):
  | { kind: 'url'; cleanUrl: string; hadPlaylistParam: boolean }
  | { kind: 'json'; order: OrderJsonPayload }
  | { kind: 'error'; message: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { kind: 'error', message: 'Pega una URL de YouTube o una Orden JSON para analizar.' };
  }

  // Detect YouTube URL directly
  const ytMatch = trimmed.match(
    /https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/watch\?[^\s]+|youtu\.be\/[A-Za-z0-9_-]+[^\s]*)/i,
  );
  const looksLikeJson = trimmed.includes('{') && trimmed.includes('}');

  if (!looksLikeJson && ytMatch) {
    const rawUrl = ytMatch[0];
    try {
      const parsed = new URL(rawUrl);
      const hadPlaylistParam = parsed.searchParams.has('list') || parsed.searchParams.has('index');
      if (parsed.hostname.includes('youtube.com')) {
        const videoId = parsed.searchParams.get('v');
        if (!videoId) {
          return {
            kind: 'error',
            message: 'La URL parece una lista de reproducción sin un video individual (?v=...). Pega el enlace de un solo video.',
          };
        }
        return {
          kind: 'url',
          cleanUrl: `https://www.youtube.com/watch?v=${videoId}`,
          hadPlaylistParam,
        };
      }
      return {
        kind: 'url',
        cleanUrl: `https://youtu.be/${parsed.pathname.replace('/', '')}`,
        hadPlaylistParam,
      };
    } catch {
      return { kind: 'error', message: 'La URL de YouTube no tiene un formato válido.' };
    }
  }

  // Attempt JSON extraction (cleaning markdown fences ```json ... ``` or extra prose)
  let jsonCandidate = trimmed;
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    jsonCandidate = fenceMatch[1].trim();
  } else {
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      jsonCandidate = trimmed.slice(firstBrace, lastBrace + 1);
    }
  }

  try {
    const parsed = JSON.parse(jsonCandidate) as Partial<OrderJsonPayload>;
    if (!parsed || typeof parsed !== 'object') {
      return { kind: 'error', message: 'El contenido JSON no es un objeto válido.' };
    }
    if (!parsed.source_url && !Array.isArray(parsed.chapters)) {
      return {
        kind: 'error',
        message: 'La Orden JSON debe incluir "source_url" o un arreglo "chapters". Se conservó tu texto para corregirlo.',
      };
    }
    return {
      kind: 'json',
      order: {
        order_version: '1.0',
        source_url: parsed.source_url || 'https://www.youtube.com/watch?v=hermes-archeology',
        metadata: parsed.metadata,
        chapters: Array.isArray(parsed.chapters) ? parsed.chapters : [],
        skip_segments: Array.isArray(parsed.skip_segments) ? parsed.skip_segments : [],
      },
    };
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Sintaxis incorrecta';
    return {
      kind: 'error',
      message: `JSON inválido (${detail}). Conservamos el texto pegado para que puedas corregirlo.`,
    };
  }
}

export function slugifyFilename(title: string): string {
  const clean = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return clean || 'audiolibro';
}
