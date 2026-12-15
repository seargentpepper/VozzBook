import { useEffect } from 'react';
import {
  FolderOpen,
  FolderSearch,
  Moon,
  Settings2,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { OPUS_PRESETS } from '../data/mockProjects';
import type { OpusPreset } from '../types/vozzbook';

export interface AppPreferences {
  defaultOutputDir: string;
  preventOverwrite: boolean;
  openFolderAfterExport: boolean;
  defaultLanguage: string;
}

interface PreferencesDialogProps {
  open: boolean;
  onClose: () => void;
  theme: 'light' | 'dark';
  onThemeChange: (theme: 'light' | 'dark') => void;
  defaultPreset: OpusPreset;
  onDefaultPresetChange: (preset: OpusPreset) => void;
  preferences: AppPreferences;
  onUpdatePreferences: (patch: Partial<AppPreferences>) => void;
  onBrowseDefaultOutputDir: () => void;
  onOpenCacheFolder: () => void;
  onRequestClearCache: () => void;
  onOpenEnginesModal: () => void;
}

export function PreferencesDialog({
  open,
  onClose,
  theme,
  onThemeChange,
  defaultPreset,
  onDefaultPresetChange,
  preferences,
  onUpdatePreferences,
  onBrowseDefaultOutputDir,
  onOpenCacheFolder,
  onRequestClearCache,
  onOpenEnginesModal,
}: PreferencesDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="preferences-dialog-title"
      data-zone="preferences-dialog"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/35 dark:bg-black/60 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[560px] bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[10px] shadow-xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E6E5E0] dark:border-[#2B2B27] flex items-center justify-between gap-4">
          <div>
            <h2
              id="preferences-dialog-title"
              className="text-[15px] font-semibold text-[#181816] dark:text-[#F3F3F0]"
            >
              Preferencias
            </h2>
            <p className="text-[12px] text-[#8A8982] mt-0.5">
              Ajustes generales de apariencia, exportación y almacenamiento local.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar preferencias"
            className="h-8 w-8 inline-flex items-center justify-center text-[#8A8982] hover:text-[#181816] dark:hover:text-[#F3F3F0] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] rounded-[8px] transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 max-h-[72vh] overflow-y-auto">
          {/* Apariencia */}
          <section className="space-y-3">
            <h3 className="text-[12.5px] font-semibold text-[#181816] dark:text-[#F3F3F0]">
              Apariencia e idioma
            </h3>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[13px] text-[#5C5B56] dark:text-[#A8A7A0]">
                Tema de la interfaz
              </span>
              <div className="inline-flex items-center p-0.5 bg-[#ECEBE6] dark:bg-[#232320] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px]">
                <button
                  type="button"
                  onClick={() => onThemeChange('light')}
                  className={`h-7 px-3 inline-flex items-center gap-1.5 text-[12px] font-medium rounded-[6px] transition-colors ${
                    theme === 'light'
                      ? 'bg-[#FFFFFF] text-[#181816] shadow-xs'
                      : 'text-[#5C5B56] dark:text-[#A8A7A0]'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Claro</span>
                </button>
                <button
                  type="button"
                  onClick={() => onThemeChange('dark')}
                  className={`h-7 px-3 inline-flex items-center gap-1.5 text-[12px] font-medium rounded-[6px] transition-colors ${
                    theme === 'dark'
                      ? 'bg-[#1C1C1A] text-[#F3F3F0] shadow-xs'
                      : 'text-[#5C5B56] dark:text-[#A8A7A0]'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Oscuro</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label
                htmlFor="pref-default-lang"
                className="text-[13px] text-[#5C5B56] dark:text-[#A8A7A0]"
              >
                Idioma predeterminado en metadatos
              </label>
              <select
                id="pref-default-lang"
                value={preferences.defaultLanguage}
                onChange={(e) => onUpdatePreferences({ defaultLanguage: e.target.value })}
                className="h-8 px-2.5 text-[12.5px] bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] focus:outline-none focus:border-[#1D4ED8]"
              >
                <option value="es">Español (es)</option>
                <option value="en">Inglés (en)</option>
                <option value="pt">Portugués (pt)</option>
                <option value="fr">Francés (fr)</option>
              </select>
            </div>
          </section>

          <hr className="border-[#E6E5E0] dark:border-[#2B2B27]" />

          {/* Exportación */}
          <section className="space-y-3.5">
            <h3 className="text-[12.5px] font-semibold text-[#181816] dark:text-[#F3F3F0]">
              Exportación predeterminada
            </h3>

            <div className="space-y-1.5">
              <label
                htmlFor="pref-opus-preset"
                className="block text-[12.5px] text-[#5C5B56] dark:text-[#A8A7A0]"
              >
                Calidad de audio Opus al crear nuevos proyectos
              </label>
              <select
                id="pref-opus-preset"
                value={defaultPreset}
                onChange={(e) => onDefaultPresetChange(e.target.value as OpusPreset)}
                className="w-full h-9 px-3 text-[13px] bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] focus:outline-none focus:border-[#1D4ED8]"
              >
                {OPUS_PRESETS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pref-output-dir"
                className="block text-[12.5px] text-[#5C5B56] dark:text-[#A8A7A0]"
              >
                Carpeta de salida para audiolibros .mka
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="pref-output-dir"
                  type="text"
                  value={preferences.defaultOutputDir}
                  onChange={(e) => onUpdatePreferences({ defaultOutputDir: e.target.value })}
                  className="flex-1 h-9 px-3 font-mono text-[12.5px] bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] focus:outline-none focus:border-[#1D4ED8]"
                />
                <button
                  type="button"
                  onClick={onBrowseDefaultOutputDir}
                  className="h-9 px-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#181816] dark:text-[#F3F3F0] bg-[#F7F7F5] dark:bg-[#232320] hover:bg-[#ECEBE6] dark:hover:bg-[#2B2B27] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] transition-colors whitespace-nowrap shrink-0"
                >
                  <FolderSearch className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Examinar…</span>
                </button>
              </div>
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer pt-0.5">
              <input
                type="checkbox"
                checked={preferences.preventOverwrite}
                onChange={(e) => onUpdatePreferences({ preventOverwrite: e.target.checked })}
                className="mt-0.5 w-4 h-4 accent-[#1D4ED8] rounded-[4px] cursor-pointer"
              />
              <span className="text-[12.5px] text-[#5C5B56] dark:text-[#A8A7A0]">
                Evitar sobrescritura silenciosa (añade un número automático si el archivo ya existe).
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.openFolderAfterExport}
                onChange={(e) =>
                  onUpdatePreferences({ openFolderAfterExport: e.target.checked })
                }
                className="mt-0.5 w-4 h-4 accent-[#1D4ED8] rounded-[4px] cursor-pointer"
              />
              <span className="text-[12.5px] text-[#5C5B56] dark:text-[#A8A7A0]">
                Abrir la carpeta de destino automáticamente al finalizar la exportación.
              </span>
            </label>
          </section>

          <hr className="border-[#E6E5E0] dark:border-[#2B2B27]" />

          {/* Caché y motores */}
          <section className="space-y-3">
            <h3 className="text-[12.5px] font-semibold text-[#181816] dark:text-[#F3F3F0]">
              Almacenamiento y motores
            </h3>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13px] text-[#181816] dark:text-[#F3F3F0]">Caché temporal raw</p>
                <p className="font-mono text-[11.5px] text-[#8A8982] truncate">
                  %LOCALAPPDATA%\VozzBookSuite\cache
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onOpenCacheFolder}
                  className="h-8 px-2.5 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#181816] dark:text-[#F3F3F0] bg-[#F7F7F5] dark:bg-[#232320] hover:bg-[#ECEBE6] dark:hover:bg-[#2B2B27] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] transition-colors"
                >
                  <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Abrir</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestClearCache();
                  }}
                  className="h-8 px-2.5 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#B91C1C] dark:text-[#F87171] hover:bg-[#B91C1C]/[0.08] border border-[#B91C1C]/30 rounded-[8px] transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Vaciar</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenEnginesModal();
              }}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-[12.5px] font-medium text-[#181816] dark:text-[#F3F3F0] bg-[#F7F7F5] dark:bg-[#141413] hover:bg-[#ECEBE6] dark:hover:bg-[#232320] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-[#8A8982]" strokeWidth={1.5} />
                <span>Gestionar motores de audio y descarga (yt-dlp, ffmpeg, ffprobe)</span>
              </span>
              <span className="text-[12px] text-[#1D4ED8] dark:text-[#60A5FA]">Abrir →</span>
            </button>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#F7F7F5] dark:bg-[#141413] border-t border-[#E6E5E0] dark:border-[#2B2B27] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 text-[12.5px] font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-[8px] transition-colors"
          >
            Guardar y cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
