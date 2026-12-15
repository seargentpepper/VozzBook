import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FolderOpen,
  HardDriveDownload,
  Loader2,
  Sliders,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { OPUS_PRESETS } from '../lib/constants';
import type { OpusPreset, PipelinePhase, PipelineState, ProjectData } from '../types/vozzbook';

interface ExportBarProps {
  project: ProjectData;
  opusPreset: OpusPreset;
  onOpusPresetChange: (preset: OpusPreset) => void;
  onOutputPathChange: (path: string) => void;
  onPickExportFolder: () => void;
  onDownloadRawCache: () => void;
  onExportMka: (forceOverwrite?: boolean) => void;
  pipeline: PipelineState;
  validationCount: number;
  enginesReady: boolean;
  onOpenEnginesModal: () => void;
  onOpenOutputFolder: () => void;
  overwriteConfirmPath: string | null;
  onCancelOverwrite: () => void;
}

const PHASE_ORDER: Record<PipelinePhase, number> = {
  idle: -1,
  analyzing: 0,
  downloading: 1,
  cover: 2,
  recalculating: 3,
  encoding: 4,
  muxing: 5,
  verifying: 6,
  completed: 7,
  error: -1,
};

function computeOverallPercent(pipeline: PipelineState): number {
  if (typeof pipeline.exportPercent === 'number' && pipeline.exportPercent > 0) {
    return Math.min(100, Math.max(0, pipeline.exportPercent));
  }
  switch (pipeline.phase) {
    case 'analyzing':
      return 8;
    case 'downloading':
      return Math.round(10 + (pipeline.downloadPercent / 100) * 45);
    case 'cover':
      return 62;
    case 'recalculating':
      return 74;
    case 'encoding':
      return 82;
    case 'muxing':
      return 92;
    case 'verifying':
      return 97;
    case 'completed':
      return 100;
    default:
      return 0;
  }
}

export function ExportBar({
  project,
  opusPreset,
  onOpusPresetChange,
  onOutputPathChange,
  onPickExportFolder,
  onDownloadRawCache,
  onExportMka,
  pipeline,
  validationCount,
  enginesReady,
  onOpenEnginesModal,
  onOpenOutputFolder,
  overwriteConfirmPath,
  onCancelOverwrite,
}: ExportBarProps) {
  const { locale, t } = useI18n();
  const milestones: Array<{ key: PipelinePhase; label: string }> = [
    { key: 'downloading', label: t('export.milestoneRaw') },
    { key: 'cover', label: t('export.milestoneCover') },
    { key: 'recalculating', label: t('export.milestoneTiming') },
    { key: 'encoding', label: t('export.milestoneEncode') },
  ];
  const isBusy =
    pipeline.phase === 'analyzing' ||
    pipeline.phase === 'downloading' ||
    pipeline.phase === 'cover' ||
    pipeline.phase === 'recalculating' ||
    pipeline.phase === 'encoding' ||
    pipeline.phase === 'muxing' ||
    pipeline.phase === 'verifying';

  const canExport = validationCount === 0 && enginesReady && !isBusy;
  const currentPresetInfo = OPUS_PRESETS.find((p) => p.value === opusPreset) ?? OPUS_PRESETS[0];
  const progressPercent = computeOverallPercent(pipeline);

  return (
    <footer className="shrink-0 bg-[#FFFFFF] dark:bg-[#191917] border-t border-[#E6E5E0] dark:border-[#2B2B27] px-5 py-3 z-20 space-y-2.5">
      {/* Overwrite Confirmation Strip (when DESTINATION_EXISTS triggers) */}
      {overwriteConfirmPath && (
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-[#FFFBEB] dark:bg-[#2A2110] border border-[#FDE68A] dark:border-[#78350F]">
          <div className="flex items-center gap-2 text-[12px] text-[#78350F] dark:text-[#FDE68A] min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#B45309] dark:text-[#FBBF24]" />
            <span className="truncate">
              {t('export.overwritePrompt', { path: overwriteConfirmPath })}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onCancelOverwrite}
              className="h-7 px-2.5 text-[11.5px] font-medium text-[#5C5B55] dark:text-[#D6D4CC] bg-[#FFFFFF] dark:bg-[#232320] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg"
            >
              {t('export.cancel')}
            </button>
            <button
              type="button"
              onClick={() => onExportMka(true)}
              className="h-7 px-3 text-[11.5px] font-medium text-white bg-[#B45309] hover:bg-[#92400E] rounded-lg"
            >
              {t('export.overwriteBtn')}
            </button>
          </div>
        </div>
      )}

      {/* Progress / Result Banner */}
      {pipeline.phase !== 'idle' && (
        <div className="max-w-[1440px] mx-auto space-y-1.5">
          {pipeline.phase === 'error' ? (
            <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#FEF2F2] dark:bg-[#2C1515] border border-[#FECACA] dark:border-[#7F1D1D] text-[12px] text-[#B91C1C] dark:text-[#FCA5A5]">
              <span className="inline-flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span className="truncate">{pipeline.errorMessage || 'Error en el pipeline.'}</span>
              </span>
            </div>
          ) : pipeline.phase === 'completed' ? (
            <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#F0FDF4] dark:bg-[#14532D]/30 border border-[#BBF7D0] dark:border-[#166534] text-[12px] text-[#15803D] dark:text-[#4ADE80]">
              <span className="inline-flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {pipeline.statusMessage || 'Archivo .mka exportado correctamente.'}
                  {pipeline.lastExportedPath && (
                    <code className="ml-2 font-mono text-[11px]">{pipeline.lastExportedPath}</code>
                  )}
                </span>
              </span>
              <button
                type="button"
                onClick={onOpenOutputFolder}
                className="h-6 px-2.5 shrink-0 inline-flex items-center gap-1 text-[11px] font-medium bg-[#FFFFFF] dark:bg-[#1E1E1C] border border-[#BBF7D0] dark:border-[#166534] rounded-md"
              >
                <FolderOpen className="w-3 h-3" />
                <span>{t('export.openFolder')}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-[11.5px]">
                <div className="flex items-center gap-2 text-[#111110] dark:text-[#F3F2EE] font-medium">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1D4ED8] dark:text-[#60A5FA]" />
                  <span>{pipeline.statusMessage || t('export.processing')}</span>
                </div>
                <div className="hidden md:flex items-center gap-3 text-[11px]">
                  {milestones.map((m) => {
                    const active =
                      pipeline.phase === m.key ||
                      (m.key === 'encoding' &&
                        (pipeline.phase === 'muxing' || pipeline.phase === 'verifying'));
                    const done = PHASE_ORDER[pipeline.phase] > PHASE_ORDER[m.key];
                    return (
                      <span
                        key={m.key}
                        className={
                          done
                            ? 'text-[#15803D] dark:text-[#4ADE80] font-medium'
                            : active
                              ? 'text-[#1D4ED8] dark:text-[#60A5FA] font-semibold'
                              : 'text-[#8A8982]'
                        }
                      >
                        {done ? '✓ ' : ''}
                        {m.label}
                      </span>
                    );
                  })}
                  <span className="font-mono tabular-nums text-[#5C5B55] dark:text-[#A3A29B]">
                    {progressPercent}%
                  </span>
                </div>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#F1F0EC] dark:bg-[#262623] overflow-hidden">
                <div
                  className="h-full bg-[#1D4ED8] dark:bg-[#3B82F6] transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Action Row */}
      <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
        {/* Preset + Output Path */}
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <Sliders className="w-3.5 h-3.5 text-[#8A8982] shrink-0" />
            <select
              value={opusPreset}
              onChange={(e) => onOpusPresetChange(e.target.value as OpusPreset)}
              disabled={isBusy}
              title={locale === 'en' ? currentPresetInfo.hintEn : currentPresetInfo.hint}
              aria-label={t('prefs.presetLabel')}
              className="h-8 px-2.5 text-[12px] font-medium bg-[#F7F7F5] dark:bg-[#141412] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg text-[#111110] dark:text-[#F3F2EE] focus:outline-none focus:border-[#1D4ED8]"
            >
              {OPUS_PRESETS.map((preset) => (
                <option key={preset.value} value={preset.value}>
                  {locale === 'en' ? preset.labelEn : preset.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 min-w-[220px] flex items-center gap-1.5">
            <input
              type="text"
              value={project.outputPath}
              onChange={(e) => onOutputPathChange(e.target.value)}
              disabled={isBusy}
              aria-label={t('export.outputPlaceholder')}
              placeholder={t('export.outputPlaceholder')}
              className="flex-1 h-8 px-2.5 text-[12px] font-mono bg-[#F7F7F5] dark:bg-[#141412] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg text-[#111110] dark:text-[#F3F2EE] focus:outline-none focus:border-[#1D4ED8]"
            />
            <button
              type="button"
              onClick={onPickExportFolder}
              disabled={isBusy}
              title={t('export.chooseFolder')}
              className="h-8 px-2.5 inline-flex items-center gap-1 text-[12px] font-medium text-[#111110] dark:text-[#E7E6E2] bg-[#FFFFFF] dark:bg-[#232320] hover:bg-[#F1F0EC] dark:hover:bg-[#2B2B27] border border-[#E6E5E0] dark:border-[#32322D] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#5C5B55] dark:text-[#A3A29B]" />
              <span className="hidden xl:inline">{t('export.chooseFolder')}</span>
            </button>
            <button
              type="button"
              onClick={onOpenOutputFolder}
              title={t('export.openFolder')}
              className="h-8 px-2.5 inline-flex items-center gap-1 text-[12px] font-medium text-[#5C5B55] dark:text-[#A3A29B] hover:text-[#111110] dark:hover:text-[#F3F2EE] bg-[#FFFFFF] dark:bg-[#232320] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg transition-colors"
            >
              <FolderOpen className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 shrink-0">
          {!enginesReady && (
            <button
              type="button"
              onClick={onOpenEnginesModal}
              className="h-8 px-2.5 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#B45309] dark:text-[#FBBF24] bg-[#FFFBEB] dark:bg-[#78350F]/30 border border-[#FDE68A] dark:border-[#92400E] rounded-lg"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{t('empty.configureEngines')}</span>
            </button>
          )}

          {validationCount > 0 && (
            <span className="text-[11.5px] font-medium text-[#B91C1C] dark:text-[#FCA5A5] px-2">
              {validationCount === 1
                ? t('export.timeError', { count: validationCount })
                : t('export.timeErrors', { count: validationCount })}
            </span>
          )}

          <button
            type="button"
            onClick={onDownloadRawCache}
            disabled={!enginesReady || isBusy}
            title={t('menu.downloadRaw')}
            className="h-8 px-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#111110] dark:text-[#E7E6E2] bg-[#FFFFFF] dark:bg-[#232320] hover:bg-[#F1F0EC] dark:hover:bg-[#2B2B27] border border-[#E6E5E0] dark:border-[#32322D] disabled:opacity-50 rounded-lg transition-colors"
          >
            <HardDriveDownload className="w-3.5 h-3.5 text-[#5C5B55] dark:text-[#A3A29B]" />
            <span>{project.cachedRaw ? t('export.rawCached') : t('export.downloadRaw')}</span>
          </button>

          <button
            type="button"
            onClick={() => onExportMka(false)}
            disabled={!canExport}
            className="h-8 px-4 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] disabled:opacity-50 rounded-lg shadow-2xs transition-colors"
          >
            {isBusy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>{t('export.exportMka')}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
