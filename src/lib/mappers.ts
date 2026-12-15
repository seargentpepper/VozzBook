import type {
  CropRect,
  EngineBinaryStatus_Serialize,
  EngineHealthReport_Serialize,
  ProjectDocument_Serialize,
  ProjectDraft,
  RecentProjectSummary,
  SchemaChapter,
  SchemaSkipSegment,
  ValidationIssue as BackendValidationIssue,
} from '../ipc/bindings';
import type {
  CoverConfig,
  EngineInfo,
  EngineName,
  ProjectData,
  ValidationIssue,
} from '../types/vozzbook';
import { formatMsToTime, joinOutputPath, parseTimeToMs, slugifyFilename } from '../utils/time';

function mapEngineStatus(
  name: EngineName,
  status: EngineBinaryStatus_Serialize,
): EngineInfo {
  return {
    name,
    available: status.available,
    version: status.version,
    origin: status.source,
    pathLabel: status.path ?? (status.available ? status.source : 'No detectado'),
  };
}

export function mapEngineHealthReport(report: EngineHealthReport_Serialize): EngineInfo[] {
  return [
    mapEngineStatus('yt-dlp', report.yt_dlp),
    mapEngineStatus('ffmpeg', report.ffmpeg),
    mapEngineStatus('ffprobe', report.ffprobe),
  ];
}

/**
 * Converts UI `{ zoom, offsetX, offsetY }` pan/zoom cover state into normalized `[0, 1]` `CropRect`
 * accepted by Rust's `CoverProcessor`.
 */
export function mapCoverConfigToCropRect(cover: CoverConfig): CropRect {
  const zoom = Math.max(1.0, Math.min(2.5, cover.zoom || 1.0));
  const size = Number((1 / zoom).toFixed(4));
  const slack = Math.max(0, 1 - size);
  const normX = Math.max(0, Math.min(1, 0.5 - cover.offsetX / 90));
  const normY = Math.max(0, Math.min(1, 0.5 - cover.offsetY / 90));
  const x = Number((normX * slack).toFixed(4));
  const y = Number((normY * slack).toFixed(4));
  return { x, y, size };
}

export function mapCropRectToCoverConfig(
  crop: CropRect | null,
  customDataUrl?: string | null,
): CoverConfig {
  const size = crop?.size && crop.size > 0 && crop.size <= 1 ? crop.size : 1 / 1.15;
  const zoom = Number(Math.max(1.0, Math.min(2.5, 1 / size)).toFixed(2));
  const slack = Math.max(0, 1 - size);
  let offsetX = 0;
  let offsetY = 0;
  if (slack > 0.0001 && crop?.x !== null && crop?.x !== undefined && crop?.y !== null && crop?.y !== undefined) {
    const normX = Math.max(0, Math.min(1, crop.x / slack));
    const normY = Math.max(0, Math.min(1, crop.y / slack));
    offsetX = Math.round((0.5 - normX) * 90);
    offsetY = Math.round((0.5 - normY) * 90);
  }
  return {
    sourceType: customDataUrl ? 'custom_file' : 'youtube_preset',
    presetId: 'generic',
    customDataUrl: customDataUrl ?? undefined,
    pendingUpload: false,
    zoom,
    offsetX,
    offsetY,
    loadError: false,
  };
}

export function mapProjectDocumentToUi(
  doc: ProjectDocument_Serialize,
  outputDir: string,
  coverDataUrl?: string | null,
): ProjectData {
  const title = doc.schema.media.title || 'Sin título';
  return {
    id: doc.project_id,
    orderVersion: '1.0',
    sourceUrl: doc.schema.media.source_url,
    title,
    author: doc.schema.media.author,
    language: doc.schema.media.language || 'es',
    durationMs: doc.schema.media.duration_ms,
    effectiveDurationMs: doc.schema.media.effective_duration_ms,
    cachedRaw: doc.media_cached,
    updatedAt: doc.updated_at_iso,
    outputPath: joinOutputPath(outputDir, slugifyFilename(title)),
    cover: mapCropRectToCoverConfig(doc.cover_crop, coverDataUrl),
    chapters: doc.schema.chapters.map((ch) => ({
      id: ch.id,
      startTime: formatMsToTime(ch.start_ms),
      title: ch.title,
      subchapters: ch.subchapters.map((sub) => ({
        id: sub.id,
        startTime: formatMsToTime(sub.start_ms),
        title: sub.title,
      })),
    })),
    skipSegments: doc.schema.skip_segments.map((seg) => ({
      id: seg.id,
      enabled: doc.skip_enabled[seg.id] ?? true,
      startTime: formatMsToTime(seg.start_ms),
      endTime: formatMsToTime(seg.end_ms),
      category: seg.category,
      action: seg.default_action,
      reason: seg.reason,
    })),
    hydrated: true,
  };
}

export function mapRecentSummaryToUi(
  summary: RecentProjectSummary,
  outputDir: string,
): ProjectData {
  return {
    id: summary.project_id,
    orderVersion: '1.0',
    sourceUrl: '',
    title: summary.title,
    author: summary.author,
    language: 'es',
    durationMs: summary.duration_ms,
    effectiveDurationMs: summary.effective_duration_ms,
    cachedRaw: summary.media_cached,
    updatedAt: summary.updated_at_iso,
    outputPath: joinOutputPath(outputDir, slugifyFilename(summary.title)),
    cover: {
      sourceType: 'youtube_preset',
      presetId: 'generic',
      zoom: 1.15,
      offsetX: 0,
      offsetY: 0,
    },
    chapters: [],
    skipSegments: [],
    hydrated: false,
  };
}

/**
 * Converts editable UI `ProjectData` back into Rust `ProjectDraft` computing deterministic
 * integer milliseconds (`start_ms`, `end_ms`) for chapters and skip segments.
 */
export function mapUiProjectToDraft(project: ProjectData): ProjectDraft {
  const skipSegments: SchemaSkipSegment[] = project.skipSegments.map((seg, idx) => {
    const startMs = parseTimeToMs(seg.startTime) ?? 0;
    const endMs = parseTimeToMs(seg.endTime) ?? startMs;
    return {
      id: seg.id || `skip_${String(idx + 1).padStart(2, '0')}`,
      start_ms: startMs,
      end_ms: endMs,
      category: seg.category,
      default_action: seg.action,
      reason: seg.reason.trim(),
    };
  });

  const skipEnabled: Record<string, boolean> = {};
  project.skipSegments.forEach((seg, idx) => {
    const id = seg.id || `skip_${String(idx + 1).padStart(2, '0')}`;
    skipEnabled[id] = seg.enabled;
  });

  const parsedStarts = project.chapters.map((ch) => parseTimeToMs(ch.startTime) ?? 0);
  const lastChapterStart = parsedStarts[parsedStarts.length - 1] ?? 0;
  const endPlaybackSkip = skipSegments.find(
    (s) => s.default_action === 'END_PLAYBACK' && s.start_ms > lastChapterStart,
  );

  const chapters: SchemaChapter[] = project.chapters.map((ch, idx) => {
    const startMs = parsedStarts[idx];
    const endMs =
      idx + 1 < project.chapters.length
        ? parsedStarts[idx + 1]
        : endPlaybackSkip
          ? endPlaybackSkip.start_ms
          : project.durationMs;

    return {
      id: ch.id || `ch_${String(idx + 1).padStart(2, '0')}`,
      start_ms: startMs,
      end_ms: endMs,
      title: ch.title.trim(),
      subchapters: ch.subchapters.map((sub, subIdx) => ({
        id: sub.id || `ch_${String(idx + 1).padStart(2, '0')}_${String(subIdx + 1).padStart(2, '0')}`,
        start_ms: parseTimeToMs(sub.startTime) ?? startMs,
        title: sub.title.trim(),
      })),
    };
  });

  return {
    title: project.title.trim(),
    author: project.author.trim(),
    language: project.language.trim() || 'es',
    chapters,
    skip_segments: skipSegments,
    skip_enabled: skipEnabled,
  };
}

export function mapBackendValidationIssues(issues: BackendValidationIssue[]): ValidationIssue[] {
  return issues
    .filter((issue) => issue.target_kind !== 'media')
    .map((issue) => ({
      itemId: issue.target_id,
      target:
        issue.target_kind === 'skip_segment'
          ? 'skip'
          : issue.target_kind === 'subchapter'
            ? 'subchapter'
            : 'chapter',
      message: issue.message,
    }));
}
