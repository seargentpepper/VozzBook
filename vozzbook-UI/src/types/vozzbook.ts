export type SkipCategory = 'intro' | 'sponsor' | 'self_promo' | 'outro';
export type SkipAction = 'SKIP' | 'END_PLAYBACK';

export type OpusPreset = '64k_mono' | '48k_mono' | '96k_stereo';

export type EngineName = 'yt-dlp' | 'ffmpeg' | 'ffprobe';
export type EngineOrigin = 'custom' | 'engines_dir' | 'path' | 'missing';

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
  customDataUrl?: string;
  zoom: number; // 1.0 - 2.5
  offsetX: number; // -50 to 50 (% pan)
  offsetY: number; // -50 to 50 (% pan)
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
  cachedRaw: boolean;
  cacheSizeMb: number;
  updatedAt: string;
  outputPath: string;
  cover: CoverConfig;
  chapters: ChapterItem[];
  skipSegments: SkipSegmentItem[];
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
  | 'packaging'
  | 'completed'
  | 'error';

export interface PipelineState {
  phase: PipelinePhase;
  downloadPercent: number;
  statusMessage?: string;
  errorMessage?: string;
  lastExportedPath?: string;
}

export interface OrderJsonPayload {
  order_version: '1.0';
  source_url: string;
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
    action: SkipAction;
    reason: string;
  }>;
}
