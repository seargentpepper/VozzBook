import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FolderOpen,
  HardDriveDownload,
  Loader2,
} from 'lucide-react';
import { OPUS_PRESETS } from '../data/mockProjects';
import type {
  EngineInfo,
  OpusPreset,
  PipelinePhase,
  PipelineState,
  ProjectData,
  ValidationIssue,
} from '../types/vozzbook';

interface ExportBarProps {
  project: ProjectData;
  preset: OpusPreset;
  onPresetChange: (preset: OpusPreset) => void;
  onOutputPathChange: (path: string) => void;
  onBrowseOutputPath: () => void;
  engines: EngineInfo[];
  validationIssues: ValidationIssue[];
  pipeline: PipelineState;
  onDownloadRawCache: () => void;
  onExportMka: () => void;
  onOpenOutputFolder: () => void;
  onJumpToFirstIssue: () => void;
  onOpenEnginesModal: () => void;
}

const MILESTONES: Array<{ key: PipelinePhase; label: string }> = [
  { key: 'downloading', label: 'Descargando' },
  { key: 'cover', label: 'Portada 1:1' },
  { key: 'recalculating', label: 'Recalculando esquema' },
  { key: 'packaging', label: 'Empaquetando .mka' },
];

const PHASE_ORDER: Record<PipelinePhase, number> = {
  idle: -1,
  analyzing: -1,
  downloading: 0,
  cover: 1,
  recalculating: 2,
  packaging: 3,
  completed: 4,
  error: -1,
};

export function ExportBar({
  project,
  preset,
  onPresetChange,
  onOutputPathChange,
  onBrowseOutputPath,
  engines,
  validationIssues,
  pipeline,
  onDownloadRawCache,
  onExportMka,
  onOpenOutputFolder,
  onJumpToFirstIssue,
  onOpenEnginesModal,
}: ExportBarProps) {
  const ytDlpOk = engines.find((e) => e.name === 'yt-dlp')?.available ?? false;
  const ffmpegOk = engines.find((e) => e.name === 'ffmpeg')?.available ?? false;
  const ffprobeOk = engines.find((e) => e.name === 'ffprobe')?.available ?? false;
  const exportEnginesOk = ffmpegOk && ffprobeOk;

  const isRunning =
    pipeline.phase === 'downloading' ||
    pipeline.phase === 'cover' ||
    pipeline.phase === 'recalculating' ||
    pipeline.phase === 'packaging';

  const hasValidationErrors = validationIssues.length > 0;
  const canDownloadRaw = ytDlpOk && !isRunning && !project.cachedRaw;
  const canExport =
    exportEnginesOk &&
    (project.cachedRaw || ytDlpOk) &&
    !hasValidationErrors &&
    !isRunning;

  const activeOrder = PHASE_ORDER[pipeline.phase];

  const computeOverallPercent = (): number => {
    if (pipeline.phase === 'completed') return 100;
    if (pipeline.phase === 'downloading') return Math.round(pipeline.downloadPercent * 0.45);
    if (pipeline.phase === 'cover') return 60;
    if (pipeline.phase === 'recalculating') return 78;
    if (pipeline.phase === 'packaging') return 92;
    return 0;
  };

  const progressPct = computeOverallPercent();

  return (
    <footer
      data-zone="export-bar"
      className="shrink-0 bg-[#FFFFFF] dark:bg-[#1C1C1A] border-t border-[#E6E5E0] dark:border-[#2B2B27] px-5 py-3.5"
    >
      <div className="max-w-[1600px] mx-auto space-y-3">
        {/* Row 1: Quality preset, Output destination, and Primary Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Quality + Output Path */}
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
            <label className="inline-flex items-center gap-2 text-[12.5px] text-[#5C5B56] dark:text-[#A8A7A0] shrink-0">
              <span className="font-medium">Calidad</span>
              <select
                value={preset}
                onChange={(e) => onPresetChange(e.target.value as OpusPreset)}
                disabled={isRunning}
                className="h-9 px-2.5 text-[12.5px] font-medium bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] focus:outline-none focus:border-[#1D4ED8] disabled:opacity-50"
              >
                {OPUS_PRESETS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center gap-2 flex-1 min-w-[240px] max-w-[460px]">
              <label
                htmlFor="output-path-input"
                className="text-[12.5px] font-medium text-[#5C5B56] dark:text-[#A8A7A0] shrink-0"
              >
                Salida
              </label>
              <div className="flex items-center flex-1 min-w-0">
                <input
                  id="output-path-input"
                  type="text"
                  value={project.outputPath}
                  onChange={(e) => onOutputPathChange(e.target.value)}
                  disabled={isRunning}
                  className="w-full h-9 px-2.5 font-mono text-[12px] bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-l-[8px] focus:outline-none focus:border-[#1D4ED8] disabled:opacity-50 truncate"
                />
                <button
                  type="button"
                  onClick={onBrowseOutputPath}
                  disabled={isRunning}
                  className="h-9 px-2.5 text-[12px] font-medium text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0] bg-[#F1F0EC] dark:bg-[#232320] hover:bg-[#E6E5E0] dark:hover:bg-[#2B2B27] border border-l-0 border-[#E6E5E0] dark:border-[#2B2B27] rounded-r-[8px] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  Cambiar…
                </button>
              </div>
            </div>
          </div>

          {/* Right: Raw cache action + Export CTA + Open Folder */}
          <div className="flex items-center gap-2.5 shrink-0">
            {project.cachedRaw ? (
              <span
                title="El audio raw ya está en caché local; re-exportar no descarga de nuevo"
                className="hidden xl:inline-flex items-center gap-1.5 text-[12px] text-[#15803D] dark:text-[#4ADE80] px-2 py-1 whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span>Caché raw lista</span>
              </span>
            ) : (
              <button
                type="button"
                data-ipc="download_raw_cache"
                onClick={onDownloadRawCache}
                disabled={!canDownloadRaw}
                className="h-9 px-3.5 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#181816] dark:text-[#F3F3F0] bg-[#F7F7F5] dark:bg-[#232320] hover:bg-[#ECEBE6] dark:hover:bg-[#2B2B27] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] transition-colors disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap"
              >
                <HardDriveDownload className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>Descargar caché raw</span>
              </button>
            )}

            <button
              type="button"
              data-ipc="export_mka"
              onClick={onExportMka}
              disabled={!canExport}
              className="h-9 px-4 inline-flex items-center gap-2 text-[13px] font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-45 disabled:pointer-events-none rounded-[8px] transition-colors whitespace-nowrap"
            >
              {isRunning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                  <span>Procesando…</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" strokeWidth={1.75} />
                  <span>
                    {project.cachedRaw ? 'Exportar .mka baked' : 'Descargar y exportar .mka'}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              data-ipc="open_output_folder"
              onClick={onOpenOutputFolder}
              className={`h-9 px-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium rounded-[8px] border transition-colors whitespace-nowrap ${
                pipeline.phase === 'completed'
                  ? 'border-[#15803D]/40 bg-[#15803D]/[0.08] text-[#15803D] dark:text-[#4ADE80] hover:bg-[#15803D]/[0.14]'
                  : 'border-[#E6E5E0] dark:border-[#2B2B27] text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0] hover:bg-[#F1F0EC] dark:hover:bg-[#262622]'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Abrir carpeta</span>
            </button>
          </div>
        </div>

        {/* Row 2: Progress bar & 4 Milestones OR Blocking/Error Status */}
        <div className="space-y-2">
          {(isRunning || pipeline.phase === 'completed') && (
            <div className="h-1.5 w-full rounded-full bg-[#ECEBE6] dark:bg-[#2B2B27] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ease-out ${
                  pipeline.phase === 'completed'
                    ? 'bg-[#15803D] dark:bg-[#4ADE80]'
                    : 'bg-[#1D4ED8] dark:bg-[#3B82F6]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 text-[12px]">
            {/* Left side: Status / 4 Milestones */}
            {pipeline.phase === 'error' ? (
              <div
                role="alert"
                className="flex items-center gap-2 text-[#B91C1C] dark:text-[#F87171] font-medium"
              >
                <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>{pipeline.errorMessage || 'Ocurrió un error recuperable durante el proceso.'}</span>
              </div>
            ) : !exportEnginesOk ? (
              <div className="flex items-center gap-2 text-[#B45309] dark:text-[#FBBF24]">
                <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>
                  Exportación bloqueada: falta{' '}
                  {[!ffmpegOk && 'ffmpeg', !ffprobeOk && 'ffprobe'].filter(Boolean).join(' y ')}.
                </span>
                <button
                  type="button"
                  onClick={onOpenEnginesModal}
                  className="font-semibold underline underline-offset-2"
                >
                  Abrir panel de Motores
                </button>
              </div>
            ) : hasValidationErrors ? (
              <div className="flex items-center gap-2 text-[#B91C1C] dark:text-[#F87171]">
                <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>
                  Exportación bloqueada: {validationIssues.length}{' '}
                  {validationIssues.length === 1
                    ? 'conflicto temporal pendiente.'
                    : 'conflictos temporales pendientes.'}
                </span>
                <button
                  type="button"
                  onClick={onJumpToFirstIssue}
                  className="font-semibold underline underline-offset-2"
                >
                  Revisar conflicto
                </button>
              </div>
            ) : (
              <ol
                aria-label="Hitos de exportación"
                className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#8A8982]"
              >
                {MILESTONES.map((step, idx) => {
                  const isDone = activeOrder > idx || (idx === 0 && project.cachedRaw && pipeline.phase === 'idle');
                  const isActive = activeOrder === idx;
                  const displayLabel =
                    idx === 0
                      ? isActive
                        ? `Descargando ${pipeline.downloadPercent}%`
                        : project.cachedRaw && pipeline.phase !== 'downloading'
                          ? 'Caché raw reutilizada'
                          : 'Descargando'
                      : step.label;

                  return (
                    <li key={step.key} className="inline-flex items-center gap-2">
                      {idx > 0 && (
                        <span aria-hidden="true" className="text-[#D4D3CC] dark:text-[#3A3A35]">
                          |
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1.5 font-mono tabular-nums text-[11.5px] ${
                          isActive
                            ? 'text-[#1D4ED8] dark:text-[#60A5FA] font-semibold'
                            : isDone
                              ? 'text-[#15803D] dark:text-[#4ADE80]'
                              : 'text-[#8A8982]'
                        }`}
                      >
                        {isActive ? (
                          <Loader2 className="w-3 h-3 animate-spin" strokeWidth={2} />
                        ) : isDone ? (
                          <CheckCircle2 className="w-3 h-3" strokeWidth={2} />
                        ) : null}
                        <span>{displayLabel}</span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}

            {/* Right side: Completed summary or non-overwrite guarantee */}
            <div className="text-[11.5px] text-[#8A8982] whitespace-nowrap">
              {pipeline.phase === 'completed' ? (
                <span className="inline-flex items-center gap-1.5 text-[#15803D] dark:text-[#4ADE80] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Archivo .mka exportado correctamente</span>
                </span>
              ) : (
                <span>Protección activa: evita sobrescritura silenciosa</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
