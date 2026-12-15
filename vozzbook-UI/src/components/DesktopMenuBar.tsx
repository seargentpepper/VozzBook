import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ClipboardPaste,
  Code2,
  Command,
  Download,
  FolderOpen,
  HardDriveDownload,
  Home,
  Info,
  Layers,
  Moon,
  Plus,
  RefreshCw,
  Scissors,
  Settings,
  Settings2,
  Sun,
  Trash2,
} from 'lucide-react';
import type { PreviewScenarioId } from './TopBar';

type MenuKey = 'archivo' | 'edicion' | 'herramientas' | 'estados' | null;

interface DesktopMenuBarProps {
  hasActiveProject: boolean;
  canExport: boolean;
  canDownloadRaw: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onGoHome: () => void;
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
  onTriggerScenario: (scenario: PreviewScenarioId) => void;
}

const SCENARIO_ITEMS: Array<{ id: PreviewScenarioId; label: string; hint: string }> = [
  { id: 'empty', label: '1. Inicio vacío + recientes', hint: 'Vista B' },
  { id: 'analyzing', label: '2. Analizando URL', hint: 'Metadatos' },
  { id: 'downloading', label: '3. Descargando caché (68%)', hint: 'Hito 1' },
  { id: 'conflict', label: '4. Conflicto temporal en rojo', hint: 'Bloqueado' },
  { id: 'error', label: '5. Error recuperable', hint: 'Alerta' },
  { id: 'exporting', label: '6. Exportación en hitos', hint: 'Procesando' },
  { id: 'completed', label: '7. Completado + Abrir carpeta', hint: 'Listo' },
  { id: 'missing_engine', label: '8. Motor ffmpeg faltante', hint: 'Alerta' },
];

export function DesktopMenuBar({
  hasActiveProject,
  canExport,
  canDownloadRaw,
  theme,
  onToggleTheme,
  onGoHome,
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
  onTriggerScenario,
}: DesktopMenuBarProps) {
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
      {/* Left: Classic Desktop Menu Items */}
      <div className="flex items-center gap-0.5">
        {/* Archivo */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={openMenu === 'archivo'}
            onClick={() => setOpenMenu((m) => (m === 'archivo' ? null : 'archivo'))}
            onMouseEnter={() => {
              if (openMenu && openMenu !== 'estados') setOpenMenu('archivo');
            }}
            className={menuBtnClass(openMenu === 'archivo')}
          >
            Archivo
          </button>

          {openMenu === 'archivo' && (
            <div
              role="menu"
              className="absolute left-0 top-full mt-1 w-[248px] bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] shadow-lg py-1 z-50"
            >
              <button type="button" onClick={() => run(onGoHome)} className={itemBtnClass}>
                <span className="inline-flex items-center gap-2">
                  <Home className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>Inicio / Nuevo proyecto</span>
                </span>
              </button>
              <button type="button" onClick={() => run(onPasteJson)} className={itemBtnClass}>
                <span className="inline-flex items-center gap-2">
                  <ClipboardPaste className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>Pegar Orden JSON</span>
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
                  <span>Descargar caché raw</span>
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
                  <span>Exportar .mka baked</span>
                </span>
                <span className="font-mono text-[11px] text-[#8A8982]">Ctrl+E</span>
              </button>
              <div className="my-1 border-t border-[#E6E5E0] dark:border-[#2B2B27]" />
              <button type="button" onClick={() => run(onOpenCacheFolder)} className={itemBtnClass}>
                <span className="inline-flex items-center gap-2">
                  <FolderOpen className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>Abrir carpeta de caché</span>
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
                  <span>Abrir carpeta de salida</span>
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Edición */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={openMenu === 'edicion'}
            onClick={() => setOpenMenu((m) => (m === 'edicion' ? null : 'edicion'))}
            onMouseEnter={() => {
              if (openMenu && openMenu !== 'estados') setOpenMenu('edicion');
            }}
            className={menuBtnClass(openMenu === 'edicion')}
          >
            Edición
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
                  <span>Añadir capítulo</span>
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
                  <span>Añadir segmento a omitir</span>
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
                  <span>Alternar vista Árbol / JSON</span>
                </span>
              </button>
              <div className="my-1 border-t border-[#E6E5E0] dark:border-[#2B2B27]" />
              <button type="button" onClick={() => run(onOpenCommandPalette)} className={itemBtnClass}>
                <span className="inline-flex items-center gap-2">
                  <Command className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>Paleta de comandos…</span>
                </span>
                <span className="font-mono text-[11px] text-[#8A8982]">Ctrl+K</span>
              </button>
              <button type="button" onClick={() => run(onOpenPreferences)} className={itemBtnClass}>
                <span className="inline-flex items-center gap-2">
                  <Settings className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>Preferencias…</span>
                </span>
                <span className="font-mono text-[11px] text-[#8A8982]">Ctrl+,</span>
              </button>
            </div>
          )}
        </div>

        {/* Herramientas */}
        <div className="relative">
          <button
            type="button"
            aria-expanded={openMenu === 'herramientas'}
            onClick={() => setOpenMenu((m) => (m === 'herramientas' ? null : 'herramientas'))}
            onMouseEnter={() => {
              if (openMenu && openMenu !== 'estados') setOpenMenu('herramientas');
            }}
            className={menuBtnClass(openMenu === 'herramientas')}
          >
            Herramientas
          </button>

          {openMenu === 'herramientas' && (
            <div
              role="menu"
              className="absolute left-0 top-full mt-1 w-[256px] bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] shadow-lg py-1 z-50"
            >
              <button type="button" onClick={() => run(onOpenEnginesModal)} className={itemBtnClass}>
                <span className="inline-flex items-center gap-2">
                  <Settings2 className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>Motores de audio y descarga…</span>
                </span>
              </button>
              <button type="button" onClick={() => run(onRescanEngines)} className={itemBtnClass}>
                <span className="inline-flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>Re-escanear motores</span>
                </span>
              </button>
              <button type="button" onClick={() => run(onOpenEnginesFolder)} className={itemBtnClass}>
                <span className="inline-flex items-center gap-2">
                  <FolderOpen className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
                  <span>Abrir carpeta engines/</span>
                </span>
              </button>
              <div className="my-1 border-t border-[#E6E5E0] dark:border-[#2B2B27]" />
              <button type="button" onClick={() => run(onClearAllCache)} className={itemBtnClass}>
                <span className="inline-flex items-center gap-2 text-[#B91C1C] dark:text-[#F87171]">
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Vaciar caché local…</span>
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Direct access: Preferencias & Acerca de */}
        <button
          type="button"
          data-ipc="open_preferences"
          onClick={() => run(onOpenPreferences)}
          className={menuBtnClass(false)}
        >
          <Settings className="w-3 h-3 text-[#8A8982]" strokeWidth={1.5} />
          <span>Preferencias</span>
        </button>

        <button
          type="button"
          data-ipc="open_about"
          onClick={() => run(onOpenAbout)}
          className={menuBtnClass(false)}
        >
          <Info className="w-3 h-3 text-[#8A8982]" strokeWidth={1.5} />
          <span>Acerca de</span>
        </button>
      </div>

      {/* Right: Quiet Theme Toggle + UI Preview States Menu */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="relative" data-ui-preview-only="true">
          <button
            type="button"
            onClick={() => setOpenMenu((m) => (m === 'estados' ? null : 'estados'))}
            title="Saltar a cualquiera de los estados de muestra de la maqueta"
            className={menuBtnClass(openMenu === 'estados')}
          >
            <Layers className="w-3 h-3 text-[#8A8982]" strokeWidth={1.5} />
            <span>Estados</span>
            <ChevronDown className="w-3 h-3 text-[#8A8982]" strokeWidth={1.5} />
          </button>

          {openMenu === 'estados' && (
            <div
              role="menu"
              className="absolute right-0 top-full mt-1 w-[280px] bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] shadow-lg py-1.5 z-50"
            >
              <div className="px-3 py-1 border-b border-[#E6E5E0] dark:border-[#2B2B27]">
                <p className="text-[11px] font-semibold text-[#181816] dark:text-[#F3F3F0]">
                  Simulador de estados UI
                </p>
              </div>
              <div className="py-0.5">
                {SCENARIO_ITEMS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => run(() => onTriggerScenario(item.id))}
                    className="w-full text-left px-3 py-1.5 flex items-center justify-between gap-2 text-[12px] text-[#181816] dark:text-[#F3F3F0] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] transition-colors"
                  >
                    <span className="truncate">{item.label}</span>
                    <span className="text-[11px] text-[#8A8982] shrink-0">{item.hint}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'light' ? 'Activar modo oscuro' : 'Activar modo claro'}
          title={theme === 'light' ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'}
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
