import type { EngineInfo, OpusPreset, SkipAction, SkipCategory } from '../types/vozzbook';

export const OPUS_PRESETS: Array<{
  value: OpusPreset;
  label: string;
  labelEn: string;
  hint: string;
  hintEn: string;
}> = [
  {
    value: 'enriched_64k_mono',
    label: '64 kbps mono — Enriquecido (defecto)',
    labelEn: '64 kbps mono — Enriched (default)',
    hint: 'Transparente para voz y música suave (~28 MB/h)',
    hintEn: 'Transparent for voice & soft music (~28 MB/h)',
  },
  {
    value: 'compact_48k_mono',
    label: '48 kbps mono — Compacto limpio',
    labelEn: '48 kbps mono — Clean compact',
    hint: 'Menor tamaño manteniendo claridad (~21 MB/h)',
    hintEn: 'Smaller file size keeping crisp clarity (~21 MB/h)',
  },
  {
    value: 'hifi_96k_stereo',
    label: '96 kbps estéreo — Alta fidelidad',
    labelEn: '96 kbps stereo — High fidelity',
    hint: 'Conserva espacialidad y música de fondo (~43 MB/h)',
    hintEn: 'Preserves stereo stage & background music (~43 MB/h)',
  },
];

export const SKIP_CATEGORIES: Array<{ value: SkipCategory; label: string }> = [
  { value: 'intro', label: 'intro' },
  { value: 'sponsor', label: 'sponsor' },
  { value: 'self_promo', label: 'self_promo' },
  { value: 'outro', label: 'outro' },
];

export const SKIP_ACTIONS: Array<{ value: SkipAction; label: string }> = [
  { value: 'SKIP', label: 'SKIP' },
  { value: 'END_PLAYBACK', label: 'END_PLAYBACK' },
];

export const INITIAL_MISSING_ENGINES: EngineInfo[] = [
  {
    name: 'yt-dlp',
    available: false,
    version: null,
    origin: 'missing',
    pathLabel: 'No detectado',
  },
  {
    name: 'ffmpeg',
    available: false,
    version: null,
    origin: 'missing',
    pathLabel: 'No detectado',
  },
  {
    name: 'ffprobe',
    available: false,
    version: null,
    origin: 'missing',
    pathLabel: 'No detectado',
  },
];
