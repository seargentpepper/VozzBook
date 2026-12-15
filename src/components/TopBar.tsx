import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ClipboardPaste,
  Command,
  FolderOpen,
  HardDrive,
  Home,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { EngineInfo, ProjectData } from '../types/vozzbook';

interface TopBarProps {
  hasActiveProject: boolean;
  ingestText: string;
  onIngestTextChange: (value: string) => void;
  onPasteJson: () => void;
  onCopyGeminiTemplate: () => void;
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
  onCopyGeminiTemplate,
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
  const { t } = useI18n();
  const [recentMenuOpen, setRecentMenuOpen] = useState(false);
  const recentRef = useRef<HTMLDivElement>(null);

  const missingCount = engines.filter((e) => !e.available).length;
  const enginesReady = missingCount === 0;
  const activeProject = projects.find((p) => p.id === activeProjectId) ?? null;

  useEffect(() => {
    if (!recentMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (recentRef.current && !recentRef.current.contains(event.target as Node)) {
        setRecentMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [recentMenuOpen]);

  return (
    <header className="h-[52px] shrink-0 bg-[#FFFFFF] dark:bg-[#191917] border-b border-[#E6E5E0] dark:border-[#2B2B27] px-4 flex items-center gap-3 z-20 transition-colors">
      {/* Brand + Home button */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onGoHome}
          title={hasActiveProject ? t('topbar.homeTitle') : t('brand.full')}
          className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-[#F1F0EC] dark:hover:bg-[#242421] transition-colors group"
        >
          <div className="w-7 h-7 rounded-md bg-[#111110] dark:bg-[#242420] border border-transparent dark:border-[#34342E] flex items-center justify-center text-white shadow-xs">
            <span className="text-[11px] font-bold tracking-tight">Vz</span>
          </div>
          <div className="flex flex-col leading-none text-left">
            <span className="text-[13px] font-semibold tracking-tight text-[#111110] dark:text-[#F3F2EE]">
              {t('brand.short')}
            </span>
            <span className="text-[10px] font-medium text-[#8A8982] dark:text-[#8E8D86]">
              {t('brand.product')}
            </span>
          </div>
          {hasActiveProject && (
            <Home className="w-3.5 h-3.5 text-[#8A8982] group-hover:text-[#111110] dark:group-hover:text-[#F3F2EE] ml-0.5 transition-colors" />
          )}
        </button>
      </div>

      {/* Omnibox: URL / JSON ingestion */}
      <div className="flex-1 max-w-2xl flex items-center gap-1.5 mx-auto">
        <div className="relative flex-1 flex items-center">
          <input
            type="text"
            value={ingestText}
            onChange={(e) => onIngestTextChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && ingestText.trim()) {
                onAnalyze();
              }
            }}
            placeholder={t('topbar.inputPlaceholder')}
            aria-label={t('topbar.inputPlaceholder')}
            className="w-full h-8 pl-3 pr-24 text-[12.5px] bg-[#F1F0EC] dark:bg-[#232320] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg text-[#111110] dark:text-[#F3F2EE] placeholder:text-[#8A8982] dark:placeholder:text-[#787770] focus:outline-none focus:bg-[#FFFFFF] dark:focus:bg-[#191917] focus:border-[#1D4ED8] dark:focus:border-[#3B82F6] transition-all"
          />
          <button
            type="button"
            onClick={onPasteJson}
            title={t('menu.pasteJson')}
            className="absolute right-1.5 h-6 px-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#5C5B55] dark:text-[#A3A29B] hover:text-[#111110] dark:hover:text-[#F3F2EE] bg-[#FFFFFF] dark:bg-[#2A2A27] border border-[#E6E5E0] dark:border-[#3A3A34] rounded-md shadow-2xs transition-colors"
          >
            <ClipboardPaste className="w-3 h-3" />
            <span>{t('topbar.paste')}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onAnalyze}
          disabled={isAnalyzing}
          className="h-8 px-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] disabled:opacity-60 rounded-lg shadow-2xs transition-colors shrink-0"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{t('topbar.analyzing')}</span>
            </>
          ) : (
            <span>{t('topbar.analyze')}</span>
          )}
        </button>

        <button
          type="button"
          onClick={onCopyGeminiTemplate}
          title={t('menu.copyGemini')}
          className="hidden sm:inline-flex h-8 px-2.5 items-center gap-1.5 text-[11.5px] font-medium text-[#111110] dark:text-[#F3F2EE] bg-[#FFFFFF] dark:bg-[#232320] hover:bg-[#F7F7F5] dark:hover:bg-[#2B2B27] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg transition-colors shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
          <span>{t('topbar.geminiBtn')}</span>
        </button>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Recents Dropdown */}
        <div className="relative" ref={recentRef}>
          <button
            type="button"
            onClick={() => setRecentMenuOpen((v) => !v)}
            className="h-8 px-2.5 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#111110] dark:text-[#E7E6E2] bg-[#FFFFFF] dark:bg-[#232320] hover:bg-[#F1F0EC] dark:hover:bg-[#2B2B27] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg transition-colors"
            title="Proyectos en caché local"
          >
            <HardDrive className="w-3.5 h-3.5 text-[#5C5B55] dark:text-[#A3A29B]" />
            <span className="hidden md:inline max-w-[140px] truncate">
              {activeProject ? activeProject.title : t('topbar.recents', { count: projects.length })}
            </span>
            <ChevronDown className="w-3 h-3 text-[#8A8982]" />
          </button>

          {recentMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-80 bg-[#FFFFFF] dark:bg-[#1E1E1C] border border-[#E6E5E0] dark:border-[#32322D] rounded-xl shadow-lg py-1.5 z-50">
              <div className="px-3 py-1.5 border-b border-[#E6E5E0] dark:border-[#2B2B27] flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8982]">
                  {t('topbar.recentsHeader', { count: projects.length })}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRecentMenuOpen(false);
                    onGoHome();
                  }}
                  className="text-[11px] font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline"
                >
                  {t('topbar.viewHome')}
                </button>
              </div>
              {projects.length === 0 ? (
                <div className="px-3 py-4 text-center text-[12px] text-[#8A8982]">
                  {t('topbar.noRecents')}
                </div>
              ) : (
                <div className="max-h-64 overflow-y-auto py-1">
                  {projects.map((p) => {
                    const isCurrent = p.id === activeProjectId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setRecentMenuOpen(false);
                          onSelectProject(p.id);
                        }}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-[#F7F7F5] dark:hover:bg-[#262623] transition-colors ${
                          isCurrent ? 'bg-[#F1F0EC] dark:bg-[#282824]' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-medium text-[#111110] dark:text-[#F3F2EE] truncate">
                            {p.title}
                          </div>
                          <div className="text-[11px] text-[#8A8982] truncate">{p.author}</div>
                        </div>
                        <span
                          className={`shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-full ${
                            p.cachedRaw
                              ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-[#14532D]/40 dark:text-[#4ADE80]'
                              : 'bg-[#F1F0EC] text-[#5C5B55] dark:bg-[#2A2A27] dark:text-[#A3A29B]'
                          }`}
                        >
                          {p.cachedRaw ? 'raw' : 'metadata'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Open cache folder */}
        <button
          type="button"
          onClick={onOpenCacheFolder}
          title={t('topbar.openCacheTitle')}
          className="h-8 px-2.5 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#111110] dark:text-[#E7E6E2] bg-[#FFFFFF] dark:bg-[#232320] hover:bg-[#F1F0EC] dark:hover:bg-[#2B2B27] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg transition-colors"
        >
          <FolderOpen className="w-3.5 h-3.5 text-[#5C5B55] dark:text-[#A3A29B]" />
          <span className="hidden xl:inline">{t('topbar.cache')}</span>
        </button>

        {/* Engines badge */}
        <button
          type="button"
          onClick={onOpenEnginesModal}
          title={t('menu.enginesConfig')}
          className={`h-8 px-2.5 inline-flex items-center gap-1.5 text-[12px] font-medium border rounded-lg transition-colors ${
            enginesReady
              ? 'text-[#15803D] dark:text-[#4ADE80] bg-[#F0FDF4] dark:bg-[#14532D]/25 border-[#BBF7D0] dark:border-[#166534] hover:bg-[#DCFCE7] dark:hover:bg-[#14532D]/40'
              : 'text-[#B45309] dark:text-[#FBBF24] bg-[#FFFBEB] dark:bg-[#78350F]/25 border-[#FDE68A] dark:border-[#92400E] hover:bg-[#FEF3C7] dark:hover:bg-[#78350F]/40'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${enginesReady ? 'bg-[#15803D] dark:bg-[#4ADE80]' : 'bg-[#B45309] dark:bg-[#FBBF24]'}`}
          />
          <span>
            {enginesReady
              ? t('topbar.enginesOk')
              : missingCount === 1
                ? t('topbar.enginesMissingOne')
                : t('topbar.enginesMissingMany', { count: missingCount })}
          </span>
        </button>

        {/* Command Palette trigger */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          title={t('topbar.paletteTitle')}
          className="h-8 px-2 inline-flex items-center gap-1 text-[11.5px] font-medium text-[#5C5B55] dark:text-[#A3A29B] hover:text-[#111110] dark:hover:text-[#F3F2EE] bg-[#F7F7F5] dark:bg-[#232320] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg transition-colors"
        >
          <Command className="w-3 h-3" />
          <kbd className="font-mono text-[10px]">K</kbd>
        </button>
      </div>
    </header>
  );
}
