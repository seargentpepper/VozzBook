import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ClipboardPaste,
  FolderOpen,
  HardDrive,
  Loader2,
  Trash2,
} from 'lucide-react';
import type { EngineInfo, ProjectData } from '../types/vozzbook';
import { formatMsToTime } from '../utils/time';

interface EmptyWorkspaceProps {
  ingestText: string;
  onIngestTextChange: (val: string) => void;
  ingestError: string | null;
  onPasteClipboard: () => void;
  onLoadSampleJson: () => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  projects: ProjectData[];
  onOpenProject: (id: string) => void;
  onRequestDeleteProject: (project: ProjectData) => void;
  onOpenCacheFolder: () => void;
  onClearAllCache: () => void;
  engines: EngineInfo[];
  onOpenEnginesModal: () => void;
}

export function EmptyWorkspace({
  ingestText,
  onIngestTextChange,
  ingestError,
  onPasteClipboard,
  onLoadSampleJson,
  onAnalyze,
  isAnalyzing,
  projects,
  onOpenProject,
  onRequestDeleteProject,
  onOpenCacheFolder,
  onClearAllCache,
  engines,
  onOpenEnginesModal,
}: EmptyWorkspaceProps) {
  const ytDlpAvailable = engines.find((e) => e.name === 'yt-dlp')?.available ?? false;
  const missingEngines = engines.filter((e) => !e.available);

  return (
    <main
      data-zone="empty-workspace"
      className="flex-1 overflow-y-auto px-6 py-12 flex flex-col items-center justify-center"
    >
      <div className="w-full max-w-[780px] space-y-10">
        {/* Missing engine inline notice if any binary is absent (REQ-001) */}
        {missingEngines.length > 0 && (
          <div
            role="alert"
            className="flex items-center justify-between gap-4 px-4 py-3 rounded-[10px] border border-[#B45309]/35 bg-[#B45309]/[0.06] text-[#92400E] dark:text-[#FBBF24]"
          >
            <div className="flex items-center gap-2.5 text-[13px]">
              <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.6} />
              <span>
                Faltan motores multimedia ({missingEngines.map((e) => e.name).join(', ')}). Algunas
                acciones permanecen deshabilitadas hasta configurarlos.
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenEnginesModal}
              className="text-[12px] font-semibold underline underline-offset-2 whitespace-nowrap shrink-0"
            >
              Configurar motores
            </button>
          </div>
        )}

        {/* Headline + Primary Ingest Surface */}
        <section className="space-y-5">
          <div className="space-y-2 text-center">
            <h1 className="text-[28px] leading-[1.2] font-bold tracking-[-0.02em] text-[#181816] dark:text-[#F3F3F0] [text-wrap:balance]">
              Prepara un audiolibro .mka limpio desde YouTube
            </h1>
            <p className="text-[14px] text-[#5C5B56] dark:text-[#A8A7A0]">
              Pega una URL individual de YouTube o una Orden JSON estructurada para editar capítulos,
              cortes físicos y portada 1:1.
            </p>
          </div>

          <div className="bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[10px] p-4 space-y-4">
            <textarea
              value={ingestText}
              onChange={(e) => onIngestTextChange(e.target.value)}
              rows={5}
              spellCheck={false}
              aria-label="URL de YouTube u Orden JSON"
              placeholder={`Pega aquí la URL de YouTube o el JSON devuelto por tu LLM (order_version 1.0)\n{\n  "order_version": "1.0",\n  "source_url": "https://www.youtube.com/watch?v=..."\n}`}
              className="w-full resize-none bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0] placeholder:text-[#8A8982] font-mono text-[12.5px] leading-[1.6] p-3.5 rounded-[8px] border border-[#E6E5E0] dark:border-[#2B2B27] focus:outline-none focus:border-[#1D4ED8] dark:focus:border-[#3B82F6] transition-colors"
            />

            {/* Recoverable JSON / URL parse error (REQ-004) */}
            {ingestError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-[8px] bg-[#B91C1C]/[0.06] dark:bg-[#F87171]/[0.10] border border-[#B91C1C]/30 text-[#B91C1C] dark:text-[#F87171] text-[12.5px]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.6} />
                <span>{ingestError}</span>
              </div>
            )}

            {/* Analyzing progress card (REQ-005) */}
            {isAnalyzing && (
              <div
                role="status"
                className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-[8px] bg-[#F7F7F5] dark:bg-[#141413] border border-[#E6E5E0] dark:border-[#2B2B27]"
              >
                <div className="flex items-center gap-2.5 text-[13px] text-[#181816] dark:text-[#F3F3F0]">
                  <Loader2
                    className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA] animate-spin shrink-0"
                    strokeWidth={1.75}
                  />
                  <span>Analizando video y obteniendo metadatos y miniatura desde YouTube…</span>
                </div>
                <span className="font-mono text-[11px] text-[#8A8982] shrink-0">yt-dlp</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onPasteClipboard}
                  className="h-9 px-3.5 inline-flex items-center gap-2 text-[13px] font-medium text-[#181816] dark:text-[#F3F3F0] bg-[#F7F7F5] dark:bg-[#232320] hover:bg-[#ECEBE6] dark:hover:bg-[#2B2B27] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] transition-colors whitespace-nowrap"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Pegar desde portapapeles</span>
                </button>
                <button
                  type="button"
                  onClick={onLoadSampleJson}
                  className="h-9 px-3 text-[12px] font-medium text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0] rounded-[8px] transition-colors whitespace-nowrap"
                >
                  Cargar orden de ejemplo
                </button>
              </div>

              <button
                type="button"
                data-ipc="analyze_source"
                onClick={onAnalyze}
                disabled={!ytDlpAvailable || isAnalyzing}
                className="h-9 px-5 inline-flex items-center gap-2 text-[13px] font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-45 disabled:pointer-events-none rounded-[8px] transition-colors whitespace-nowrap"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                    <span>Analizando proyecto…</span>
                  </>
                ) : (
                  <>
                    <span>Analizar proyecto</span>
                    <ArrowRight className="w-4 h-4" strokeWidth={1.6} />
                  </>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Recent cached projects (REQ-008 & REQ-014) */}
        <section className="space-y-3" aria-labelledby="recents-heading">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px]">
              <h2
                id="recents-heading"
                className="font-semibold text-[#181816] dark:text-[#F3F3F0]"
              >
                Proyectos recientes en caché
              </h2>
              <span className="text-[#8A8982] hidden sm:inline">·</span>
              <span className="font-mono text-[11.5px] text-[#8A8982] hidden sm:inline">
                %LOCALAPPDATA%\VozzBookSuite\cache
              </span>
            </div>

            <div className="flex items-center gap-2">
              {projects.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAllCache}
                  className="text-[12px] font-medium text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#B91C1C] dark:hover:text-[#F87171] px-2 py-1 rounded-[6px] transition-colors whitespace-nowrap"
                >
                  Vaciar caché
                </button>
              )}
              <button
                type="button"
                data-ipc="open_cache_folder"
                onClick={onOpenCacheFolder}
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0] px-2.5 py-1 rounded-[6px] hover:bg-[#ECEBE6] dark:hover:bg-[#232320] transition-colors whitespace-nowrap"
              >
                <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Abrir carpeta</span>
              </button>
            </div>
          </div>

          <div className="bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[10px] divide-y divide-[#E6E5E0] dark:divide-[#2B2B27]">
            {projects.length === 0 ? (
              <div className="px-6 py-10 text-center space-y-2">
                <HardDrive
                  className="w-5 h-5 mx-auto text-[#8A8982]"
                  strokeWidth={1.5}
                />
                <p className="text-[13px] font-medium text-[#181816] dark:text-[#F3F3F0]">
                  La caché local está vacía
                </p>
                <p className="text-[12px] text-[#8A8982]">
                  Los proyectos descargados en formato raw aparecerán aquí para re-exportar sin
                  descargar de nuevo.
                </p>
              </div>
            ) : (
              projects.map((proj) => (
                <div
                  key={proj.id}
                  className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-[#F7F7F5]/70 dark:hover:bg-[#232320]/60 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProject(proj.id)}
                    className="flex-1 min-w-0 text-left group"
                  >
                    <p className="text-[13.5px] font-medium text-[#181816] dark:text-[#F3F3F0] group-hover:text-[#1D4ED8] dark:group-hover:text-[#60A5FA] transition-colors truncate">
                      {proj.title}
                    </p>
                    <div className="flex items-center gap-2 text-[12px] text-[#8A8982] mt-0.5">
                      <span className="truncate">{proj.author}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[11.5px]">
                        {proj.cachedRaw ? `raw · ${proj.cacheSizeMb.toFixed(1)} MB` : 'sin audio raw'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-[11.5px] text-[#5C5B56] dark:text-[#A8A7A0]">
                        {formatMsToTime(proj.durationMs)}
                      </span>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenProject(proj.id)}
                      className="h-8 px-3 text-[12px] font-medium text-[#181816] dark:text-[#F3F3F0] bg-[#F7F7F5] dark:bg-[#232320] hover:bg-[#ECEBE6] dark:hover:bg-[#2B2B27] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] transition-colors whitespace-nowrap"
                    >
                      Abrir
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteProject(proj)}
                      aria-label={`Eliminar ${proj.title} de la caché`}
                      title="Eliminar de caché local (no borra .mka exportados)"
                      className="h-8 w-8 inline-flex items-center justify-center text-[#8A8982] hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-[#B91C1C]/[0.07] rounded-[8px] transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
