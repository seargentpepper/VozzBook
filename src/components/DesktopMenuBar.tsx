import { useEffect, useRef, useState } from 'react';
import {
  ClipboardPaste,
  Code2,
  Command,
  Download,
  FolderOpen,
  HardDriveDownload,
  Home,
  Info,
  Moon,
  Plus,
  RefreshCw,
  Scissors,
  Settings,
  Settings2,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

type MenuKey = 'archivo' | 'edicion' | 'herramientas' | null;

interface DesktopMenuBarProps {
  hasActiveProject: boolean;
  canExport: boolean;
  canDownloadRaw: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onGoHome: () => void;
  onCopyGeminiTemplate: () => void;
  onPasteJson: () => void;
  onDownloadRaw: () => void;
  onExportMka: () => void;
  onOpenCacheFolder: () => void;
  onOpenOutputFolder: () => void;
  onAddChapter: () => void;
  onAddSkipSegment: () => void;
  onToggleChaptersViewMode: () => void;
  onOpenCommandPalette: () => void;
  onOpenEnginesModal: () => void;
  onRescanEngines: () => void;
  onOpenEnginesFolder: () => void;
  onClearAllCache: () => void;
  onOpenPreferences: () => void;
  onOpenAbout: () => void;
}

export function DesktopMenuBar({
  hasActiveProject,
  canExport,
  canDownloadRaw,
  theme,
  onToggleTheme,
  onGoHome,
  onCopyGeminiTemplate,
  onPasteJson,
  onDownloadRaw,
  onExportMka,
  onOpenCacheFolder,
  onOpenOutputFolder,
  onAddChapter,
  onAddSkipSegment,
  onToggleChaptersViewMode,
  onOpenCommandPalette,
  onOpenEnginesModal,
  onRescanEngines,
  onOpenEnginesFolder,
  onClearAllCache,
  onOpenPreferences,
  onOpenAbout,
}: DesktopMenuBarProps) {
  const { locale, setLocale, availableLocales, t } = useI18n();
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [openMenu]);

  const run = (fn: () => void) => {
    setOpenMenu(null);
    fn();
  };

  const menuBtnClass = (active: boolean) =>
    `h-6 px-2.5 inline-flex items-center gap-1 text-[12px] font-medium rounded-[5px] transition-colors whitespace-nowrap select-none ${
      active
        ? 'bg-[#E6E5E0] dark:bg-[#2B2B27] text-[#181816] dark:text-[#F3F3F0]'
        : 'text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0] hover:bg-[#ECEBE6] dark:hover:bg-[#232320]'
    }`;

  const itemBtnClass =
    'w-full px-3 py-1.5 flex items-center justify-between gap-4 text-[12.5px] text-[#181816] dark:text-[#F3F3F0] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] disabled:opacity-40 disabled:pointer-events-none transition-colors text-left';

  return (
    <nav
      ref={barRef}
      aria-label="Barra de menú de la aplicación"
      data-zone="desktop-menu-bar"
      className="shrink-0 h-8 px-3 bg-[#F7F7F5] dark:bg-[#141413] border-b border-[#E6E5E0] dark:border-[#2B2B27] flex items-center justify-between gap-4 select-none"
    >
      <div className="flex items-center gap-0.5">
        <div className="relative">
          <button
            type="button"
            aria-expanded={openMenu === 'archivo'}
            onClick={() => setOpenMenu((m) => (m === 'archivo' ? null : 'archivo'))}
            onMouseEnter={() => {
              if (openMenu) setOpenMenu('archivo');
            }}
            className={menuBtnClass(openMenu === 'archivo')}
          >
            {t('menu.file')}
          </button>

          {openMenu === 'archivo' && (
            <div
              role="menu"
              className="absolute left-0 top-full mt-1 w-[264px] bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] shadow-lg py-1 z-50"
            >
              <button type="button" onClick={() => run(onGoHome)} className={itemBtnClass}>
                <span className="inline-flex items-center gap-2">
                  <Home className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.home')}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => run(onCopyGeminiTemplate)}
                className={itemBtnClass}
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" strokeWidth={1.5} />
                  <span>{t('menu.copyGemini')}</span>
                </span>
              </button>
              <button type="button" onClick={() => run(onPasteJson)} className={itemBtnClass}>
                <span className="inline-flex items-center gap-2">
                  <ClipboardPaste className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.pasteJson')}</span>
                </span>
              </button>
              <div className="my-1 border-t border-[#E6E5E0] dark:border-[#2B2B27]" />
              <button
                type="button"
                disabled={!hasActiveProject || !canDownloadRaw}
                onClick={() => run(onDownloadRaw)}
                className={itemBtnClass}
              >
                <span className="inline-flex items-center gap-2">
                  <HardDriveDownload className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.downloadRaw')}</span>
                </span>
              </button>
              <button
                type="button"
                disabled={!hasActiveProject || !canExport}
                onClick={() => run(onExportMka)}
                className={itemBtnClass}
              >
                <span className="inline-flex items-center gap-2">
                  <Download className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" strokeWidth={1.6} />
                  <span>{t('menu.exportMka')}</span>
                </span>
                <span className="font-mono text-[11px] text-[#8A8982]">Ctrl+E</span>
              </button>
              <div className="my-1 border-t border-[#E6E5E0] dark:border-[#2B2B27]" />
              <button type="button" onClick={() => run(onOpenCacheFolder)} className={itemBtnClass}>
                <span className="inline-flex items-center gap-2">
                  <FolderOpen className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.openCacheFolder')}</span>
                </span>
              </button>
              <button
                type="button"
                disabled={!hasActiveProject}
                onClick={() => run(onOpenOutputFolder)}
                className={itemBtnClass}
              >
                <span className="inline-flex items-center gap-2">
                  <FolderOpen className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.openOutputFolder')}</span>
                </span>
              </button>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            aria-expanded={openMenu === 'edicion'}
            onClick={() => setOpenMenu((m) => (m === 'edicion' ? null : 'edicion'))}
            onMouseEnter={() => {
              if (openMenu) setOpenMenu('edicion');
            }}
            className={menuBtnClass(openMenu === 'edicion')}
          >
            {t('menu.edit')}
          </button>

          {openMenu === 'edicion' && (
            <div
              role="menu"
              className="absolute left-0 top-full mt-1 w-[248px] bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] shadow-lg py-1 z-50"
            >
              <button
                type="button"
                disabled={!hasActiveProject}
                onClick={() => run(onAddChapter)}
                className={itemBtnClass}
              >
                <span className="inline-flex items-center gap-2">
                  <Plus className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.addChapter')}</span>
                </span>
              </button>
              <button
                type="button"
                disabled={!hasActiveProject}
                onClick={() => run(onAddSkipSegment)}
                className={itemBtnClass}
              >
                <span className="inline-flex items-center gap-2">
                  <Scissors className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.addSkip')}</span>
                </span>
              </button>
              <button
                type="button"
                disabled={!hasActiveProject}
                onClick={() => run(onToggleChaptersViewMode)}
                className={itemBtnClass}
              >
                <span className="inline-flex items-center gap-2">
                  <Code2 className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.toggleView')}</span>
                </span>
              </button>
              <div className="my-1 border-t border-[#E6E5E0] dark:border-[#2B2B27]" />
              <button type="button" onClick={() => run(onOpenCommandPalette)} className={itemBtnClass}>
                <span className="inline-flex items-center gap-2">
                  <Command className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.commandPalette')}</span>
                </span>
                <span className="font-mono text-[11px] text-[#8A8982]">Ctrl+K</span>
              </button>
              <button type="button" onClick={() => run(onOpenPreferences)} className={itemBtnClass}>
                <span className="inline-flex items-center gap-2">
                  <Settings className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.preferences')}…</span>
                </span>
                <span className="font-mono text-[11px] text-[#8A8982]">Ctrl+,</span>
              </button>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            aria-expanded={openMenu === 'herramientas'}
            onClick={() => setOpenMenu((m) => (m === 'herramientas' ? null : 'herramientas'))}
            onMouseEnter={() => {
              if (openMenu) setOpenMenu('herramientas');
            }}
            className={menuBtnClass(openMenu === 'herramientas')}
          >
            {t('menu.tools')}
          </button>

          {openMenu === 'herramientas' && (
            <div
              role="menu"
              className="absolute left-0 top-full mt-1 w-[256px] bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] shadow-lg py-1 z-50"
            >
              <button type="button" onClick={() => run(onOpenEnginesModal)} className={itemBtnClass}>
                <span className="inline-flex items-center gap-2">
                  <Settings2 className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.enginesConfig')}</span>
                </span>
              </button>
              <button type="button" onClick={() => run(onRescanEngines)} className={itemBtnClass}>
                <span className="inline-flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.rescanEngines')}</span>
                </span>
              </button>
              <button type="button" onClick={() => run(onOpenEnginesFolder)} className={itemBtnClass}>
                <span className="inline-flex items-center gap-2">
                  <FolderOpen className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.openEnginesFolder')}</span>
                </span>
              </button>
              <div className="my-1 border-t border-[#E6E5E0] dark:border-[#2B2B27]" />
              <button type="button" onClick={() => run(onClearAllCache)} className={itemBtnClass}>
                <span className="inline-flex items-center gap-2 text-[#B91C1C] dark:text-[#F87171]">
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>{t('menu.clearCache')}</span>
                </span>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          data-ipc="open_preferences"
          onClick={() => run(onOpenPreferences)}
          className={menuBtnClass(false)}
        >
          <Settings className="w-3 h-3 text-[#8A8982]" strokeWidth={1.5} />
          <span>{t('menu.preferences')}</span>
        </button>

        <button
          type="button"
          data-ipc="open_about"
          onClick={() => run(onOpenAbout)}
          className={menuBtnClass(false)}
        >
          <Info className="w-3 h-3 text-[#8A8982]" strokeWidth={1.5} />
          <span>{t('menu.about')}</span>
        </button>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div
          role="group"
          aria-label={t('menu.languageTitle')}
          title={t('menu.languageTitle')}
          className="inline-flex items-center p-0.5 rounded-[6px] bg-[#ECEBE6] dark:bg-[#232320] border border-[#E6E5E0] dark:border-[#32322D]"
        >
          {availableLocales.map((item) => {
            const active = locale === item.code;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => setLocale(item.code)}
                aria-pressed={active}
                className={`h-5 px-1.5 font-mono text-[10.5px] font-semibold rounded-[4px] transition-colors ${
                  active
                    ? 'bg-[#FFFFFF] dark:bg-[#191917] text-[#111110] dark:text-[#F3F2EE] shadow-2xs'
                    : 'text-[#6E6D66] dark:text-[#A3A29B] hover:text-[#111110] dark:hover:text-[#F3F2EE]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'light' ? t('menu.themeDark') : t('menu.themeLight')}
          title={theme === 'light' ? t('menu.themeDark') : t('menu.themeLight')}
          className="h-6 w-6 inline-flex items-center justify-center text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0] hover:bg-[#ECEBE6] dark:hover:bg-[#232320] rounded-[5px] transition-colors"
        >
          {theme === 'light' ? (
            <Moon className="w-3.5 h-3.5" strokeWidth={1.5} />
          ) : (
            <Sun className="w-3.5 h-3.5" strokeWidth={1.5} />
          )}
        </button>
      </div>
    </nav>
  );
}
