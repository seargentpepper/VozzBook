import { useEffect } from 'react';
import { Command } from 'cmdk';
import {
  ClipboardPaste,
  Download,
  FolderOpen,
  Home,
  Info,
  Moon,
  Plus,
  RefreshCw,
  Scissors,
  Search,
  Settings,
  Settings2,
  Sparkles,
  Sun,
  Wand2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  hasActiveProject: boolean;
  canExport: boolean;
  theme: 'light' | 'dark';
  onCopyGeminiTemplate: () => void;
  onPasteJson: () => void;
  onAnalyze: () => void;
  onAddChapter: () => void;
  onAddSkipSegment: () => void;
  onOpenEnginesModal: () => void;
  onOpenEnginesFolder: () => void;
  onRescanEngines: () => void;
  onOpenCacheFolder: () => void;
  onExportMka: () => void;
  onGoHome: () => void;
  onToggleTheme: () => void;
  onOpenPreferences: () => void;
  onOpenAbout: () => void;
}

export function CommandPalette({
  open,
  onClose,
  hasActiveProject,
  canExport,
  theme,
  onCopyGeminiTemplate,
  onPasteJson,
  onAnalyze,
  onAddChapter,
  onAddSkipSegment,
  onOpenEnginesModal,
  onOpenEnginesFolder,
  onRescanEngines,
  onOpenCacheFolder,
  onExportMka,
  onGoHome,
  onToggleTheme,
  onOpenPreferences,
  onOpenAbout,
}: CommandPaletteProps) {
  const { t } = useI18n();
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) onClose();
      } else if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const runAndClose = (fn: () => void) => {
    onClose();
    fn();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Paleta de comandos rápidos"
      data-zone="command-palette"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4 bg-black/35 dark:bg-black/60 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[540px] bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[10px] shadow-2xl overflow-hidden">
        <Command label={t('brand.full')}>
          <div className="flex items-center gap-2.5 px-4 border-b border-[#E6E5E0] dark:border-[#2B2B27]">
            <Search className="w-4 h-4 text-[#8A8982] shrink-0" strokeWidth={1.5} />
            <Command.Input
              autoFocus
              placeholder={t('palette.placeholder')}
              className="w-full h-12 bg-transparent text-[13.5px] text-[#181816] dark:text-[#F3F3F0] placeholder:text-[#8A8982] focus:outline-none"
            />
            <kbd className="font-mono text-[11px] text-[#8A8982] px-1.5 py-0.5 border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[5px]">
              Esc
            </kbd>
          </div>

          <Command.List className="max-h-[340px] overflow-y-auto p-2 space-y-1">
            <Command.Empty className="py-8 text-center text-[13px] text-[#8A8982]">
              {t('palette.empty')}
            </Command.Empty>

            <Command.Group heading={t('menu.file')}>
              <Command.Item onSelect={() => runAndClose(onCopyGeminiTemplate)}>
                <span className="inline-flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" strokeWidth={1.5} />
                  <span>{t('menu.copyGemini')}</span>
                </span>
              </Command.Item>
              <Command.Item onSelect={() => runAndClose(onPasteJson)}>
                <span className="inline-flex items-center gap-2.5">
                  <ClipboardPaste className="w-4 h-4 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.pasteJson')}</span>
                </span>
              </Command.Item>
              <Command.Item onSelect={() => runAndClose(onAnalyze)}>
                <span className="inline-flex items-center gap-2.5">
                  <Wand2 className="w-4 h-4 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('topbar.analyze')}</span>
                </span>
              </Command.Item>
              <Command.Item
                disabled={!hasActiveProject}
                onSelect={() => runAndClose(onAddChapter)}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Plus className="w-4 h-4 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.addChapter')}</span>
                </span>
              </Command.Item>
              <Command.Item
                disabled={!hasActiveProject}
                onSelect={() => runAndClose(onAddSkipSegment)}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Scissors className="w-4 h-4 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.addSkip')}</span>
                </span>
              </Command.Item>
              <Command.Item
                disabled={!hasActiveProject || !canExport}
                onSelect={() => runAndClose(onExportMka)}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Download className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" strokeWidth={1.6} />
                  <span>{t('export.exportMka')}</span>
                </span>
              </Command.Item>
            </Command.Group>

            <Command.Group heading={t('menu.tools')}>
              <Command.Item onSelect={() => runAndClose(onOpenEnginesModal)}>
                <span className="inline-flex items-center gap-2.5">
                  <Settings2 className="w-4 h-4 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.enginesConfig')}</span>
                </span>
              </Command.Item>
              <Command.Item onSelect={() => runAndClose(onOpenEnginesFolder)}>
                <span className="inline-flex items-center gap-2.5">
                  <FolderOpen className="w-4 h-4 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.openEnginesFolder')}</span>
                </span>
              </Command.Item>
              <Command.Item onSelect={() => runAndClose(onRescanEngines)}>
                <span className="inline-flex items-center gap-2.5">
                  <RefreshCw className="w-4 h-4 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.rescanEngines')}</span>
                </span>
              </Command.Item>
              <Command.Item onSelect={() => runAndClose(onOpenCacheFolder)}>
                <span className="inline-flex items-center gap-2.5">
                  <FolderOpen className="w-4 h-4 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.openCacheFolder')}</span>
                </span>
              </Command.Item>
            </Command.Group>

            <Command.Group heading={t('brand.full')}>
              <Command.Item onSelect={() => runAndClose(onGoHome)}>
                <span className="inline-flex items-center gap-2.5">
                  <Home className="w-4 h-4 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.home')}</span>
                </span>
              </Command.Item>
              <Command.Item onSelect={() => runAndClose(onOpenPreferences)}>
                <span className="inline-flex items-center gap-2.5">
                  <Settings className="w-4 h-4 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.preferences')}</span>
                </span>
                <kbd className="font-mono text-[11px] text-[#8A8982]">Ctrl+,</kbd>
              </Command.Item>
              <Command.Item onSelect={() => runAndClose(onOpenAbout)}>
                <span className="inline-flex items-center gap-2.5">
                  <Info className="w-4 h-4 text-[#8A8982]" strokeWidth={1.5} />
                  <span>{t('menu.about')} {t('brand.full')}</span>
                </span>
              </Command.Item>
              <Command.Item onSelect={() => runAndClose(onToggleTheme)}>
                <span className="inline-flex items-center gap-2.5">
                  {theme === 'light' ? (
                    <Moon className="w-4 h-4 text-[#8A8982]" strokeWidth={1.5} />
                  ) : (
                    <Sun className="w-4 h-4 text-[#8A8982]" strokeWidth={1.5} />
                  )}
                  <span>{theme === 'light' ? t('menu.themeDark') : t('menu.themeLight')}</span>
                </span>
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
