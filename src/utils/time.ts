import type {
  ChapterItem,
  OrderJsonPayload,
  ProjectData,
  SkipSegmentItem,
  ValidationIssue,
} from '../types/vozzbook';

const FULL_TIME_REGEX = /^(\d{1,3}):([0-5]\d):([0-5]\d)$/;
const SHORT_TIME_REGEX = /^([0-5]?\d):([0-5]\d)$/;

/**
 * Parses HH:MM:SS, H:MM:SS or MM:SS into milliseconds. Returns null if invalid.
 */
export function parseTimeToMs(value: string): number | null {
  const trimmed = value.trim();
  const full = FULL_TIME_REGEX.exec(trimmed);
  if (full) {
    const hours = Number(full[1]);
    const minutes = Number(full[2]);
    const seconds = Number(full[3]);
    return (hours * 3600 + minutes * 60 + seconds) * 1000;
  }
  const short = SHORT_TIME_REGEX.exec(trimmed);
  if (short) {
    const minutes = Number(short[1]);
    const seconds = Number(short[2]);
    return (minutes * 60 + seconds) * 1000;
  }
  return null;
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
 * Serializes current project into canonical `order_version: "1.0"` JSON (`media` + `default_action`)
 * matching `docs/contracts/mka-format-v1.md` §3.1.
 */
export function projectToOrderJson(project: ProjectData): string {
  const payload: OrderJsonPayload = {
    order_version: '1.0',
    source_url: project.sourceUrl,
    media: {
      title: project.title,
      author: project.author,
      language: project.language,
    },
    chapters: project.chapters.map((ch) => ({
      start: ch.startTime,
      title: ch.title,
      ...(ch.subchapters.length > 0
        ? {
            subchapters: ch.subchapters.map((sub) => ({
              start: sub.startTime,
              title: sub.title,
            })),
          }
        : {}),
    })),
    skip_segments: project.skipSegments.map((seg) => ({
      start: seg.startTime,
      end: seg.endTime,
      category: seg.category,
      default_action: seg.action,
      reason: seg.reason,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Tolerant extractor for YouTube URL or Order JSON pasted by user (REQ-004).
 */
export function parseIngestInput(rawInput: string):
  | { kind: 'url'; url: string }
  | { kind: 'order'; payload: OrderJsonPayload }
  | { kind: 'error'; message: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { kind: 'error', message: 'Pega una URL de YouTube o una Orden JSON para analizar.' };
  }

  const ytRegex =
    /^https?:\/\/(www\.|m\.|music\.)?(youtube\.com\/(watch\?|shorts\/|live\/)|youtu\.be\/)/i;
  if (ytRegex.test(trimmed) && !trimmed.includes('{')) {
    return { kind: 'url', url: trimmed };
  }

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  let jsonCandidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  if (!jsonCandidate.startsWith('{')) {
    const firstBrace = jsonCandidate.indexOf('{');
    const lastBrace = jsonCandidate.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      jsonCandidate = jsonCandidate.slice(firstBrace, lastBrace + 1);
    }
  }

  try {
    const parsed = JSON.parse(jsonCandidate) as Partial<OrderJsonPayload>;
    if (!parsed || typeof parsed !== 'object') {
      return { kind: 'error', message: 'El contenido pegado no es un objeto JSON válido.' };
    }
    if (parsed.order_version !== '1.0') {
      return {
        kind: 'error',
        message: 'La Orden JSON debe incluir "order_version": "1.0".',
      };
    }
    if (!parsed.source_url || typeof parsed.source_url !== 'string') {
      return {
        kind: 'error',
        message: 'Falta el campo obligatorio "source_url" con el enlace de YouTube.',
      };
    }
    return {
      kind: 'order',
      payload: {
        order_version: '1.0',
        source_url: parsed.source_url,
        media: parsed.media ?? parsed.metadata,
        chapters: Array.isArray(parsed.chapters) ? parsed.chapters : [],
        skip_segments: Array.isArray(parsed.skip_segments) ? parsed.skip_segments : [],
      },
    };
  } catch {
    return {
      kind: 'error',
      message:
        'No se detectó una URL de YouTube ni un bloque JSON válido (order_version 1.0). Tu texto se conserva intacto.',
    };
  }
}

export function slugifyFilename(title: string): string {
  const cleaned = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return `${cleaned || 'vozzbook-audiolibro'}.mka`;
}

export function splitOutputPath(fullPath: string): { outputDir: string; fileName: string } {
  const normalized = fullPath.trim();
  const lastSep = Math.max(normalized.lastIndexOf('\\'), normalized.lastIndexOf('/'));
  if (lastSep === -1) {
    return { outputDir: '.', fileName: normalized || 'audiolibro.mka' };
  }
  const dir = normalized.slice(0, lastSep) || normalized.slice(0, lastSep + 1);
  const fileName = normalized.slice(lastSep + 1) || 'audiolibro.mka';
  return { outputDir: dir, fileName };
}

export function joinOutputPath(dir: string, fileName: string): string {
  const trimmedDir = dir.trim().replace(/[\\/]+$/, '');
  if (!trimmedDir) return fileName;
  const sep = trimmedDir.includes('\\') || /^[A-Za-z]:/.test(trimmedDir) ? '\\' : '/';
  return `${trimmedDir}${sep}${fileName}`;
}
