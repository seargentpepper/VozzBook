import { useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FolderOpen,
  FolderSearch,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import type { EngineInfo, EngineName } from '../types/vozzbook';

interface EnginesDialogProps {
  open: boolean;
  onClose: () => void;
  engines: EngineInfo[];
  customPath: string;
  onCustomPathChange: (path: string) => void;
  onBrowseCustomPath: () => void;
  onOpenEnginesFolder: () => void;
  onRescan: () => void;
  isRescanning: boolean;
  onToggleMockAvailability: (name: EngineName) => void;
}

const ENGINE_DESCRIPTIONS: Record<
  EngineName,
  { role: string; missingImpact: string }
> = {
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

export function EnginesDialog({
  open,
  onClose,
  engines,
  customPath,
  onCustomPathChange,
  onBrowseCustomPath,
  onOpenEnginesFolder,
  onRescan,
  isRescanning,
  onToggleMockAvailability,
}: EnginesDialogProps) {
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
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E6E5E0] dark:border-[#2B2B27] flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="engines-dialog-title"
              className="text-[15px] font-semibold text-[#181816] dark:text-[#F3F3F0]"
            >
              Motores de audio y descarga
            </h2>
            <p className="text-[12.5px] leading-[1.45] text-[#5C5B56] dark:text-[#A8A7A0]">
              {missingCount === 0
                ? 'Las tres herramientas necesarias están listas en tu equipo. No necesitas configurar nada más.'
                : 'Falta al menos una herramienta. Colócala en la carpeta engines/ y pulsa Re-escanear sin reiniciar la app.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de motores"
            className="h-8 w-8 inline-flex items-center justify-center text-[#8A8982] hover:text-[#181816] dark:hover:text-[#F3F3F0] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] rounded-[8px] transition-colors shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>

        {/* Engine Status List */}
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
                        <span>{engine.available ? 'Listo' : 'Faltante'}</span>
                      </span>
                      {engine.available && (
                        <span className="font-mono tabular-nums text-[11.5px] text-[#8A8982]">
                          {engine.version} · {engine.pathLabel}
                        </span>
                      )}
                    </div>

                    <p className="text-[12.5px] text-[#5C5B56] dark:text-[#A8A7A0]">
                      {copy.role}
                    </p>

                    {!engine.available && (
                      <p className="text-[12px] font-medium text-[#B45309] dark:text-[#FBBF24]">
                        {copy.missingImpact}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    data-ui-preview-only="true"
                    onClick={() => onToggleMockAvailability(engine.name)}
                    className="text-[11px] font-medium text-[#8A8982] hover:text-[#181816] dark:hover:text-[#F3F3F0] underline underline-offset-2 whitespace-nowrap shrink-0 pt-0.5"
                  >
                    {engine.available ? 'Simular faltante' : 'Restaurar'}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Custom Path Input */}
          <div className="space-y-2">
            <label
              htmlFor="custom-engines-path"
              className="block text-[12.5px] font-medium text-[#181816] dark:text-[#F3F3F0]"
            >
              ¿Ya los tienes en otra carpeta? <span className="font-normal text-[#8A8982]">(Opcional)</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="custom-engines-path"
                type="text"
                value={customPath}
                onChange={(e) => onCustomPathChange(e.target.value)}
                placeholder="Ej. C:\MisMotores\"
                className="flex-1 h-9 px-3 font-mono text-[12.5px] bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0] placeholder:text-[#8A8982] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] focus:outline-none focus:border-[#1D4ED8]"
              />
              <button
                type="button"
                onClick={onBrowseCustomPath}
                className="h-9 px-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#181816] dark:text-[#F3F3F0] bg-[#F7F7F5] dark:bg-[#232320] hover:bg-[#ECEBE6] dark:hover:bg-[#2B2B27] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] transition-colors whitespace-nowrap shrink-0"
              >
                <FolderSearch className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Examinar…</span>
              </button>
            </div>
            <p className="text-[12px] text-[#8A8982]">
              Si lo dejas vacío, VozzBook los buscará primero en <code className="font-mono">engines/</code> y luego en los programas instalados en tu equipo.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#F7F7F5] dark:bg-[#141413] border-t border-[#E6E5E0] dark:border-[#2B2B27] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            data-ipc="open_engines_folder"
            onClick={onOpenEnginesFolder}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#181816] dark:text-[#F3F3F0] bg-[#FFFFFF] dark:bg-[#1C1C1A] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] transition-colors whitespace-nowrap"
          >
            <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Abrir carpeta engines/</span>
          </button>

          <button
            type="button"
            data-ipc="rescan_engines"
            onClick={onRescan}
            disabled={isRescanning}
            className="h-9 px-4 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-[8px] transition-colors whitespace-nowrap"
          >
            {isRescanning ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                <span>Comprobando…</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Re-escanear motores</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
