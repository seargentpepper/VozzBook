import { useEffect } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  FolderOpen,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { EngineInfo, EngineName } from '../types/vozzbook';

interface EnginesDialogProps {
  open: boolean;
  onClose: () => void;
  engines: EngineInfo[];
  resolvedEnginesDir: string;
  customPath: string;
  onCustomPathChange: (path: string) => void;
  onApplyCustomPath: () => void;
  onOpenEnginesFolder: () => void;
  onRescan: () => void;
  isRescanning: boolean;
  onDownloadEngines: () => void;
  isDownloadingEngines: boolean;
}

const ENGINE_DESCRIPTIONS: Record<EngineName, { role: string; missingImpact: string }> = {
  'yt-dlp': {
    role: 'Lee los datos del video y descarga el audio desde YouTube.',
    missingImpact: 'Sin ella no podrás analizar enlaces ni descargar audio.',
  },
  ffmpeg: {
    role: 'Recorta los bloques omitidos, incrusta la portada y genera el .mka.',
    missingImpact: 'Sin ella no podrás exportar el audiolibro final.',
  },
  ffprobe: {
    role: 'Mide la duración exacta del audio para validar tus capítulos.',
    missingImpact: 'Necesaria junto con ffmpeg para validar tiempos y exportar.',
  },
};

const ORIGIN_LABELS: Record<EngineInfo['origin'], string> = {
  custom: 'ruta personalizada',
  engines_dir: 'engines/',
  path: 'PATH del sistema',
  missing: 'no encontrado',
};

export function EnginesDialog({
  open,
  onClose,
  engines,
  resolvedEnginesDir,
  customPath,
  onCustomPathChange,
  onApplyCustomPath,
  onOpenEnginesFolder,
  onRescan,
  isRescanning,
  onDownloadEngines,
  isDownloadingEngines,
}: EnginesDialogProps) {
  const { t } = useI18n();
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const missingCount = engines.filter((e) => !e.available).length;
  const supportsWindowsAutoDownload = /Windows/i.test(navigator.userAgent);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="engines-dialog-title"
      data-zone="engines-dialog"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/35 dark:bg-black/60 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[600px] bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[10px] shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6E5E0] dark:border-[#2B2B27] flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="engines-dialog-title"
              className="text-[15px] font-semibold text-[#181816] dark:text-[#F3F3F0]"
            >
              {t('engines.title')}
            </h2>
            <p className="text-[12.5px] leading-[1.45] text-[#5C5B56] dark:text-[#A8A7A0]">
              {missingCount === 0 ? t('engines.subtitleReady') : t('engines.subtitleMissing')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('engines.close')}
            className="h-8 w-8 inline-flex items-center justify-center text-[#8A8982] hover:text-[#181816] dark:hover:text-[#F3F3F0] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] rounded-[8px] transition-colors shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] divide-y divide-[#E6E5E0] dark:divide-[#2B2B27]">
            {engines.map((engine) => {
              const copy = ENGINE_DESCRIPTIONS[engine.name];
              return (
                <div
                  key={engine.name}
                  data-engine={engine.name}
                  className={`px-4 py-3.5 flex items-start justify-between gap-4 transition-colors ${
                    engine.available
                      ? 'bg-[#F7F7F5]/60 dark:bg-[#141413]/60'
                      : 'bg-[#B45309]/[0.05] dark:bg-[#FBBF24]/[0.07]'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                      <span className="font-mono text-[13px] font-semibold text-[#181816] dark:text-[#F3F3F0]">
                        {engine.name}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[12px] font-medium ${
                          engine.available
                            ? 'text-[#15803D] dark:text-[#4ADE80]'
                            : 'text-[#B45309] dark:text-[#FBBF24]'
                        }`}
                      >
                        {engine.available ? (
                          <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.75} />
                        )}
                        <span>{engine.available ? t('engines.readyBadge') : t('engines.missingBadge')}</span>
                      </span>
                      {engine.available && (
                        <span className="font-mono tabular-nums text-[11.5px] text-[#8A8982]">
                          {engine.version ?? 'detectado'} · {ORIGIN_LABELS[engine.origin]}
                        </span>
                      )}
                    </div>

                    <p className="text-[12.5px] text-[#5C5B56] dark:text-[#A8A7A0]">{copy.role}</p>

                    {engine.available ? (
                      <p className="font-mono text-[11px] text-[#8A8982] truncate">
                        {engine.pathLabel}
                      </p>
                    ) : (
                      <p className="text-[12px] font-medium text-[#B45309] dark:text-[#FBBF24]">
                        {copy.missingImpact}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="custom-engines-path"
              className="block text-[12.5px] font-medium text-[#181816] dark:text-[#F3F3F0]"
            >
              {t('engines.customLabel')}{' '}
              <span className="font-normal text-[#8A8982]">{t('engines.optional')}</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="custom-engines-path"
                type="text"
                value={customPath}
                onChange={(e) => onCustomPathChange(e.target.value)}
                placeholder={t('engines.customPlaceholder')}
                className="flex-1 h-9 px-3 font-mono text-[12.5px] bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0] placeholder:text-[#8A8982] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] focus:outline-none focus:border-[#1D4ED8]"
              />
              <button
                type="button"
                onClick={onApplyCustomPath}
                disabled={isRescanning}
                className="h-9 px-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#181816] dark:text-[#F3F3F0] bg-[#F7F7F5] dark:bg-[#232320] hover:bg-[#ECEBE6] dark:hover:bg-[#2B2B27] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>{t('engines.savePath')}</span>
              </button>
            </div>
            <p className="text-[12px] text-[#8A8982]">
              Orden de búsqueda: <code className="font-mono">ruta personalizada</code> →{' '}
              <code className="font-mono">{resolvedEnginesDir || 'engines/'}</code> →{' '}
              <code className="font-mono">PATH</code>.
            </p>
            <p className="text-[12px] text-[#8A8982]">{t('engines.checksumNotice')}</p>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-[#F7F7F5] dark:bg-[#141413] border-t border-[#E6E5E0] dark:border-[#2B2B27] flex flex-wrap items-center justify-between gap-3">
          {!supportsWindowsAutoDownload && (
            <p className="w-full text-[12px] text-[#8A8982]">{t('engines.windowsOnly')}</p>
          )}
          <button
            type="button"
            data-ipc="open_engines_folder"
            onClick={onOpenEnginesFolder}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#181816] dark:text-[#F3F3F0] bg-[#FFFFFF] dark:bg-[#1C1C1A] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] transition-colors whitespace-nowrap"
          >
            <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>{t('engines.openFolder')}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-ipc="download_engines"
              onClick={onDownloadEngines}
              disabled={!supportsWindowsAutoDownload || isDownloadingEngines || isRescanning}
              title={
                supportsWindowsAutoDownload
                  ? t('engines.downloadHelp')
                  : t('engines.windowsOnly')
              }
              className={`h-9 px-3.5 inline-flex items-center gap-1.5 text-[12.5px] font-semibold rounded-[8px] transition-colors whitespace-nowrap disabled:opacity-50 ${
                engines.some((e) => !e.available)
                  ? 'text-white bg-[#15803D] hover:bg-[#166534]'
                  : 'text-[#181816] dark:text-[#F3F3F0] bg-[#FFFFFF] dark:bg-[#1C1C1A] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] border border-[#E6E5E0] dark:border-[#2B2B27]'
              }`}
            >
              {isDownloadingEngines ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                  <span>{t('engines.downloading')}</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>
                    {!supportsWindowsAutoDownload
                      ? t('engines.windowsOnlyButton')
                      : engines.some((e) => !e.available)
                        ? t('engines.download')
                        : t('engines.update')}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              data-ipc="rescan_engines"
              onClick={onRescan}
              disabled={isRescanning || isDownloadingEngines}
              className="h-9 px-4 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-[8px] transition-colors whitespace-nowrap"
            >
              {isRescanning ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                  <span>{t('engines.checking')}</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{t('engines.rescan')}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
