import type {
  AudioPreset_Serialize,
  EngineSource,
  SkipAction,
  SkipCategory,
} from '../ipc/bindings';

export type { SkipAction, SkipCategory };

export type OpusPreset = AudioPreset_Serialize;

export type EngineName = 'yt-dlp' | 'ffmpeg' | 'ffprobe';
export type EngineOrigin = EngineSource;

export interface EngineInfo {
  name: EngineName;
  available: boolean;
  version: string | null;
  origin: EngineOrigin;
  pathLabel: string;
}

export interface SubchapterItem {
  id: string;
  startTime: string; // HH:MM:SS
  title: string;
}

export interface ChapterItem {
  id: string;
  startTime: string; // HH:MM:SS
  title: string;
  collapsed?: boolean;
  subchapters: SubchapterItem[];
}

export interface SkipSegmentItem {
  id: string;
  enabled: boolean;
  startTime: string; // HH:MM:SS
  endTime: string; // HH:MM:SS
  category: SkipCategory;
  action: SkipAction;
  reason: string;
}

export interface CoverConfig {
  sourceType: 'youtube_preset' | 'custom_file';
  presetId?: 'hermes' | 'stoicism' | 'generic';
  /** Data URL loaded from cached `cover.jpg` / thumbnail or picked local image */
  customDataUrl?: string;
  /** True only when user just selected an un-persisted local image file via <input type="file"> */
  pendingUpload?: boolean;
  zoom: number; // 1.0 - 2.5
  offsetX: number; // -45 to 45 (% pan)
  offsetY: number; // -45 to 45 (% pan)
  loadError?: boolean;
}

export interface ProjectData {
  id: string;
  orderVersion: '1.0';
  sourceUrl: string;
  title: string;
  author: string;
  language: string;
  durationMs: number;
  effectiveDurationMs?: number;
  cachedRaw: boolean;
  updatedAt: string;
  outputPath: string;
  cover: CoverConfig;
  chapters: ChapterItem[];
  skipSegments: SkipSegmentItem[];
  /** Indicates whether full chapters/skips have been loaded from `proyecto.json` */
  hydrated?: boolean;
}

export interface ValidationIssue {
  itemId: string;
  target: 'chapter' | 'subchapter' | 'skip';
  message: string;
  suggestedTime?: string;
}

export type PipelinePhase =
  | 'idle'
  | 'analyzing'
  | 'downloading'
  | 'cover'
  | 'recalculating'
  | 'encoding'
  | 'muxing'
  | 'verifying'
  | 'completed'
  | 'error';

export interface PipelineState {
  phase: PipelinePhase;
  downloadPercent: number;
  exportPercent?: number;
  statusMessage?: string;
  errorMessage?: string;
  lastExportedPath?: string;
}

/**
 * Canonical `order_version: "1.0"` JSON payload aligned with `docs/contracts/mka-format-v1.md`.
 * Also tolerates legacy `metadata` / `action` keys on paste for backward compatibility.
 */
export interface OrderJsonPayload {
  order_version: '1.0';
  source_url: string;
  media?: {
    title?: string;
    author?: string;
    language?: string;
  };
  metadata?: {
    title?: string;
    author?: string;
    language?: string;
  };
  chapters: Array<{
    id?: string;
    start: string;
    title: string;
    subchapters?: Array<{
      id?: string;
      start: string;
      title: string;
    }>;
  }>;
  skip_segments: Array<{
    id?: string;
    enabled?: boolean;
    start: string;
    end: string;
    category: SkipCategory;
    default_action?: SkipAction;
    action?: SkipAction;
    reason: string;
  }>;
}
