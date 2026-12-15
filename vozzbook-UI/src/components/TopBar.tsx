import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
  Command,
  FolderOpen,
  Loader2,
  Plus,
} from 'lucide-react';
import type { EngineInfo, ProjectData } from '../types/vozzbook';
import { formatMsToTime } from '../utils/time';

export type PreviewScenarioId =
  | 'empty'
  | 'analyzing'
  | 'downloading'
  | 'conflict'
  | 'error'
  | 'exporting'
  | 'completed'
  | 'missing_engine';

interface TopBarProps {
  hasActiveProject: boolean;
  ingestText: string;
  onIngestTextChange: (val: string) => void;
  onPasteJson: () => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  projects: ProjectData[];
  activeProjectId: string | null;
  onSelectProject: (id: string) => void;
  onGoHome: () => void;
  onOpenCacheFolder: () => void;
  engines: EngineInfo[];
  onOpenEnginesModal: () => void;
  onOpenCommandPalette: () => void;
}

export function TopBar({
  hasActiveProject,
  ingestText,
  onIngestTextChange,
  onPasteJson,
  onAnalyze,
  isAnalyzing,
  projects,
  activeProjectId,
  onSelectProject,
  onGoHome,
  onOpenCacheFolder,
  engines,
  onOpenEnginesModal,
  onOpenCommandPalette,
}: TopBarProps) {
  const [recentsOpen, setRecentsOpen] = useState(false);
  const recentsRef = useRef<HTMLDivElement>(null);

  const ytDlpAvailable = engines.find((e) => e.name === 'yt-dlp')?.available ?? false;
  const availableCount = engines.filter((e) => e.available).length;
  const missingEngines = engines.filter((e) => !e.available);

  const enginesTooltip =
    missingEngines.length === 0
      ? `Motores listos: ${engines.map((e) => `${e.name} (${e.version})`).join(' · ')}`
      : `Faltan motores: ${missingEngines.map((e) => e.name).join(', ')}. Haz clic para configurar.`;

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (recentsRef.current && !recentsRef.current.contains(e.target as Node)) {
        setRecentsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header
      data-zone="ingest-bar"
      className="shrink-0 bg-[#FFFFFF] dark:bg-[#1C1C1A] border-b border-[#E6E5E0] dark:border-[#2B2B27] px-4 py-2"
    >
      <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-4">
        {/* Left: Brand wordmark + Recientes & Caché */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onGoHome}
            title="Volver al inicio y proyectos recientes"
            className="text-[15px] font-bold tracking-[-0.02em] text-[#181816] dark:text-[#F3F3F0] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded-[6px] px-1 py-0.5"
          >
            VozzBook Suite
          </button>

          {hasActiveProject && (
            <div className="hidden lg:flex items-center gap-1 pl-2 border-l border-[#E6E5E0] dark:border-[#2B2B27]">
              {/* Recientes Dropdown */}
              <div className="relative" ref={recentsRef}>
                <button
                  type="button"
                  onClick={() => setRecentsOpen((prev) => !prev)}
                  className="h-8 inline-flex items-center gap-1 px-2.5 text-[12px] font-medium text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] rounded-[7px] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Recientes</span>
                  <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>

                {recentsOpen && (
                  <div
                    role="menu"
                    className="absolute left-0 top-full mt-1.5 w-[340px] bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[10px] shadow-lg py-1.5 z-40"
                  >
                    <div className="px-3 py-1.5 flex items-center justify-between border-b border-[#E6E5E0] dark:border-[#2B2B27]">
                      <span className="text-[11px] font-semibold text-[#8A8982]">
                        Proyectos en caché ({projects.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setRecentsOpen(false);
                          onGoHome();
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline"
                      >
                        <Plus className="w-3 h-3" strokeWidth={1.75} />
                        Nuevo
                      </button>
                    </div>
                    <div className="max-h-[240px] overflow-y-auto py-1">
                      {projects.length === 0 ? (
                        <p className="px-3 py-4 text-[12px] text-[#8A8982] text-center">
                          No hay proyectos en caché.
                        </p>
                      ) : (
                        projects.map((proj) => {
                          const isCurrent = proj.id === activeProjectId;
                          return (
                            <button
                              key={proj.id}
                              type="button"
                              onClick={() => {
                                onSelectProject(proj.id);
                                setRecentsOpen(false);
                              }}
                              className={`w-full text-left px-3 py-2 flex items-center justify-between gap-3 transition-colors ${
                                isCurrent
                                  ? 'bg-[#F1F0EC] dark:bg-[#262622]'
                                  : 'hover:bg-[#F7F7F5] dark:hover:bg-[#232320]'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="text-[12.5px] font-medium text-[#181816] dark:text-[#F3F3F0] truncate">
                                  {proj.title}
                                </p>
                                <p className="text-[11px] text-[#8A8982] truncate">
                                  {proj.author} · {proj.cachedRaw ? 'raw' : 'sin caché'}
                                </p>
                              </div>
                              <span className="font-mono tabular-nums text-[11px] text-[#5C5B56] dark:text-[#A8A7A0] shrink-0">
                                {formatMsToTime(proj.durationMs)}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                data-ipc="open_cache_folder"
                onClick={onOpenCacheFolder}
                className="h-8 inline-flex items-center gap-1.5 px-2.5 text-[12px] font-medium text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] rounded-[7px] transition-colors whitespace-nowrap shrink-0"
              >
                <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Caché</span>
              </button>
            </div>
          )}
        </div>

        {/* Center: Compact URL / JSON ingest bar when in Studio view */}
        {hasActiveProject ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onAnalyze();
            }}
            className="flex-1 min-w-0 max-w-[560px] flex items-center gap-2"
          >
            <div className="relative flex-1 min-w-0">
              <input
                type="text"
                value={ingestText}
                onChange={(e) => onIngestTextChange(e.target.value)}
                placeholder="URL de YouTube o pega Orden JSON..."
                aria-label="URL de YouTube o Orden JSON"
                className="w-full h-8 pl-3 pr-24 text-[12.5px] bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0] placeholder:text-[#8A8982] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[7px] focus:outline-none focus:border-[#1D4ED8] dark:focus:border-[#3B82F6] transition-colors"
              />
              <button
                type="button"
                onClick={onPasteJson}
                className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0] hover:bg-[#E6E5E0]/60 dark:hover:bg-[#2B2B27] rounded-[5px] transition-colors whitespace-nowrap"
              >
                <ClipboardPaste className="w-3 h-3" strokeWidth={1.5} />
                <span>Pegar JSON</span>
              </button>
            </div>

            <button
              type="submit"
              data-ipc="analyze_source"
              disabled={!ytDlpAvailable || isAnalyzing}
              title={
                !ytDlpAvailable
                  ? 'Falta yt-dlp. Abre Motores para configurarlo.'
                  : 'Analizar URL de YouTube u Orden JSON'
              }
              className="h-8 px-3.5 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-45 disabled:pointer-events-none rounded-[7px] transition-colors whitespace-nowrap shrink-0"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                  <span>Analizando…</span>
                </>
              ) : (
                <span>Analizar</span>
              )}
            </button>
          </form>
        ) : (
          <div className="flex-1" />
        )}

        {/* Right: Compact Engines button + Ctrl+K */}
        <div className="flex items-center gap-2 shrink-0">
          {!hasActiveProject && (
            <button
              type="button"
              data-ipc="open_cache_folder"
              onClick={onOpenCacheFolder}
              className="h-8 inline-flex items-center gap-1.5 px-2.5 text-[12px] font-medium text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] rounded-[7px] transition-colors whitespace-nowrap shrink-0"
            >
              <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Caché</span>
            </button>
          )}

          {/* Compact, snug Engines Status Button (REQ-001) */}
          <button
            type="button"
            data-ipc="open_engines_panel"
            onClick={onOpenEnginesModal}
            title={enginesTooltip}
            aria-label={enginesTooltip}
            className={`h-8 px-2.5 inline-flex items-center gap-1.5 text-[12px] font-medium border rounded-[7px] transition-colors whitespace-nowrap shrink-0 ${
              missingEngines.length > 0
                ? 'border-[#B45309]/40 bg-[#B45309]/[0.07] text-[#B45309] dark:text-[#FBBF24] hover:bg-[#B45309]/[0.12]'
                : 'border-[#E6E5E0] dark:border-[#2B2B27] bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0] hover:bg-[#ECEBE6] dark:hover:bg-[#232320]'
            }`}
          >
            {missingEngines.length === 0 ? (
              <CheckCircle2
                className="w-3.5 h-3.5 text-[#15803D] dark:text-[#4ADE80] shrink-0"
                strokeWidth={1.75}
              />
            ) : (
              <AlertTriangle
                className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FBBF24] shrink-0"
                strokeWidth={1.75}
              />
            )}
            <span>Motores</span>
            <span className="font-mono tabular-nums text-[11px] text-[#8A8982]">
              {availableCount}/{engines.length}
            </span>
          </button>

          {/* Compact Ctrl+K Command Palette trigger */}
          <button
            type="button"
            onClick={onOpenCommandPalette}
            title="Abrir paleta de comandos (Ctrl+K)"
            className="hidden sm:inline-flex items-center gap-1 h-8 px-2 text-[11.5px] text-[#5C5B56] dark:text-[#A8A7A0] bg-[#F7F7F5] dark:bg-[#141413] hover:bg-[#ECEBE6] dark:hover:bg-[#232320] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[7px] transition-colors whitespace-nowrap shrink-0"
          >
            <Command className="w-3 h-3" strokeWidth={1.5} />
            <span className="font-mono">Ctrl+K</span>
          </button>
        </div>
      </div>
    </header>
  );
}
