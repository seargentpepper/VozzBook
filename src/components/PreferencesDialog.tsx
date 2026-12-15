import { useEffect, useState } from 'react';
import { FolderOpen, RotateCcw, Settings, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { OPUS_PRESETS } from '../lib/constants';
import type { LocaleCode } from '../locales';
import type { OpusPreset } from '../types/vozzbook';

export interface StudioPreferences {
  defaultOutputDir: string;
  customCacheDir: string | null;
  defaultPreset: OpusPreset;
  defaultLanguage: string;
  openFolderAfterExport: boolean;
  preventOverwrite: boolean;
}

interface PreferencesDialogProps {
  open: boolean;
  preferences: StudioPreferences;
  resolvedCacheDir: string;
  onSave: (next: StudioPreferences) => void;
  onClose: () => void;
  onPickFolder: (title: string, initialDir?: string | null) => Promise<string | null>;
  onOpenExportFolder: (dir: string) => void;
  onOpenCacheFolder: () => void;
}

export function PreferencesDialog({
  open,
  preferences,
  resolvedCacheDir,
  onSave,
  onClose,
  onPickFolder,
  onOpenExportFolder,
  onOpenCacheFolder,
}: PreferencesDialogProps) {
  const { locale, setLocale, availableLocales, t } = useI18n();
  const [draft, setDraft] = useState<StudioPreferences>(preferences);

  useEffect(() => {
    if (open) setDraft(preferences);
  }, [open, preferences]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleBrowseExport = async () => {
    const picked = await onPickFolder(t('prefs.exportSection'), draft.defaultOutputDir);
    if (picked) {
      setDraft((prev) => ({ ...prev, defaultOutputDir: picked }));
    }
  };

  const handleBrowseLibrary = async () => {
    const picked = await onPickFolder(
      t('prefs.librarySection'),
      draft.customCacheDir || resolvedCacheDir,
    );
    if (picked) {
      setDraft((prev) => ({ ...prev, customCacheDir: picked }));
    }
  };

  const displayedCachePath = draft.customCacheDir || resolvedCacheDir;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 dark:bg-black/65 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="prefs-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#32322D] rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#E6E5E0] dark:border-[#2B2B27] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Settings className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
            <h2
              id="prefs-title"
              className="text-[14px] font-semibold text-[#111110] dark:text-[#F3F2EE]"
            >
              {t('prefs.title')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('prefs.cancel')}
            className="p-1 text-[#8A8982] hover:text-[#111110] dark:hover:text-[#F3F2EE] rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* 1. Export Folder (.mka) */}
          <div className="rounded-xl bg-[#F7F7F5] dark:bg-[#141412] border border-[#E6E5E0] dark:border-[#2B2B27] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-semibold text-[#111110] dark:text-[#F3F2EE]">
                {t('prefs.exportSection')}
              </span>
              <button
                type="button"
                onClick={() => onOpenExportFolder(draft.defaultOutputDir)}
                className="h-6 px-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#5C5B55] dark:text-[#A3A29B] hover:text-[#111110] dark:hover:text-[#F3F2EE] rounded-md"
              >
                <FolderOpen className="w-3 h-3" />
                <span>{t('prefs.open')}</span>
              </button>
            </div>
            <p className="text-[11.5px] text-[#8A8982]">{t('prefs.exportHint')}</p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={draft.defaultOutputDir}
                onChange={(e) => setDraft({ ...draft, defaultOutputDir: e.target.value })}
                className="flex-1 h-8 px-2.5 text-[12px] font-mono bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg text-[#111110] dark:text-[#F3F2EE] focus:outline-none focus:border-[#1D4ED8]"
              />
              <button
                type="button"
                onClick={handleBrowseExport}
                className="h-8 px-3 shrink-0 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#111110] dark:text-[#F3F2EE] bg-[#FFFFFF] dark:bg-[#232320] hover:bg-[#F1F0EC] dark:hover:bg-[#2B2B27] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg"
              >
                <FolderOpen className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                <span>{t('prefs.browse')}</span>
              </button>
            </div>
          </div>

          {/* 2. Library / Cache Folder (raw) */}
          <div className="rounded-xl bg-[#F7F7F5] dark:bg-[#141412] border border-[#E6E5E0] dark:border-[#2B2B27] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-semibold text-[#111110] dark:text-[#F3F2EE]">
                {t('prefs.librarySection')}
              </span>
              <button
                type="button"
                onClick={onOpenCacheFolder}
                className="h-6 px-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#5C5B55] dark:text-[#A3A29B] hover:text-[#111110] dark:hover:text-[#F3F2EE] rounded-md"
              >
                <FolderOpen className="w-3 h-3" />
                <span>{t('prefs.open')}</span>
              </button>
            </div>
            <p className="text-[11.5px] text-[#8A8982]">{t('prefs.libraryHint')}</p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={displayedCachePath}
                onChange={(e) =>
                  setDraft({ ...draft, customCacheDir: e.target.value.trim() || null })
                }
                className="flex-1 h-8 px-2.5 text-[12px] font-mono bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg text-[#111110] dark:text-[#F3F2EE] focus:outline-none focus:border-[#1D4ED8]"
              />
              <button
                type="button"
                onClick={handleBrowseLibrary}
                className="h-8 px-3 shrink-0 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#111110] dark:text-[#F3F2EE] bg-[#FFFFFF] dark:bg-[#232320] hover:bg-[#F1F0EC] dark:hover:bg-[#2B2B27] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg"
              >
                <FolderOpen className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#60A5FA]" />
                <span>{t('prefs.changeLibrary')}</span>
              </button>
              {draft.customCacheDir && (
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, customCacheDir: null })}
                  title={t('prefs.libraryDefaultTag')}
                  className="h-8 px-2.5 shrink-0 inline-flex items-center gap-1 text-[11.5px] font-medium text-[#5C5B55] dark:text-[#A3A29B] hover:text-[#111110] dark:hover:text-[#F3F2EE] bg-[#FFFFFF] dark:bg-[#232320] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{t('prefs.resetLibrary')}</span>
                </button>
              )}
            </div>
          </div>

          {/* 3. Interface Language (Community Decoupled) */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr] gap-3">
            <label className="block space-y-1">
              <span className="text-[12px] font-medium text-[#111110] dark:text-[#E7E6E2]">
                {t('prefs.uiLangLabel')}
              </span>
              <select
                value={locale}
                onChange={(e) => setLocale(e.target.value as LocaleCode)}
                className="w-full h-8 px-2.5 text-[12px] bg-[#F7F7F5] dark:bg-[#141412] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg text-[#111110] dark:text-[#F3F2EE]"
              >
                {availableLocales.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.nativeName} ({item.label})
                  </option>
                ))}
              </select>
              <span className="block text-[11px] text-[#8A8982]">{t('prefs.uiLangHint')}</span>
            </label>

            <label className="block space-y-1">
              <span className="text-[12px] font-medium text-[#111110] dark:text-[#E7E6E2]">
                {t('prefs.audioLangLabel')}
              </span>
              <input
                type="text"
                value={draft.defaultLanguage}
                onChange={(e) => setDraft({ ...draft, defaultLanguage: e.target.value })}
                placeholder="es"
                className="w-full h-8 px-2.5 text-[12px] font-mono bg-[#F7F7F5] dark:bg-[#141412] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg text-[#111110] dark:text-[#F3F2EE]"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-[12px] font-medium text-[#111110] dark:text-[#E7E6E2]">
              {t('prefs.presetLabel')}
            </span>
            <select
              value={draft.defaultPreset}
              onChange={(e) =>
                setDraft({ ...draft, defaultPreset: e.target.value as OpusPreset })
              }
              className="w-full h-8 px-2.5 text-[12px] bg-[#F7F7F5] dark:bg-[#141412] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg text-[#111110] dark:text-[#F3F2EE]"
            >
              {OPUS_PRESETS.map((p) => (
                <option key={p.value} value={p.value}>
                  {locale === 'en' ? p.labelEn : p.label}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-[12.5px] text-[#111110] dark:text-[#E7E6E2]">
                {t('prefs.openAfterExport')}
              </span>
              <input
                type="checkbox"
                checked={draft.openFolderAfterExport}
                onChange={(e) =>
                  setDraft({ ...draft, openFolderAfterExport: e.target.checked })
                }
                className="w-4 h-4 rounded border-[#D6D4CC] text-[#1D4ED8]"
              />
            </label>

            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-[12.5px] text-[#111110] dark:text-[#E7E6E2]">
                {t('prefs.preventOverwrite')}
              </span>
              <input
                type="checkbox"
                checked={draft.preventOverwrite}
                onChange={(e) => setDraft({ ...draft, preventOverwrite: e.target.checked })}
                className="w-4 h-4 rounded border-[#D6D4CC] text-[#1D4ED8]"
              />
            </label>
          </div>
        </div>

        <div className="px-5 py-3 bg-[#F7F7F5] dark:bg-[#151513] border-t border-[#E6E5E0] dark:border-[#2B2B27] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 text-[12px] font-medium text-[#5C5B55] dark:text-[#A3A29B] hover:text-[#111110] dark:hover:text-[#F3F2EE] rounded-lg"
          >
            {t('prefs.cancel')}
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="h-8 px-4 text-[12px] font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
          >
            {t('prefs.save')}
          </button>
        </div>
      </div>
    </div>
  );
}
