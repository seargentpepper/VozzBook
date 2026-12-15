import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Toaster, toast } from 'sonner';
import { AboutDialog } from './components/AboutDialog';
import {
  ChaptersSkipEditor,
  type ChaptersViewMode,
  type StudioTab,
} from './components/ChaptersSkipEditor';
import { CommandPalette } from './components/CommandPalette';
import { ConfirmCacheDeleteDialog } from './components/ConfirmCacheDeleteDialog';
import { DesktopMenuBar } from './components/DesktopMenuBar';
import { EmptyWorkspace } from './components/EmptyWorkspace';
import { EnginesDialog } from './components/EnginesDialog';
import { ExportBar } from './components/ExportBar';
import { IdentityCoverPane } from './components/IdentityCoverPane';
import {
  PreferencesDialog,
  type AppPreferences,
} from './components/PreferencesDialog';
import { TopBar, type PreviewScenarioId } from './components/TopBar';
import {
  DEFAULT_ENGINES,
  INITIAL_PROJECTS,
  SAMPLE_ORDER_JSON_TEXT,
} from './data/mockProjects';
import type {
  ChapterItem,
  CoverConfig,
  EngineInfo,
  EngineName,
  OpusPreset,
  OrderJsonPayload,
  PipelineState,
  ProjectData,
  SkipSegmentItem,
} from './types/vozzbook';
import {
  formatMsToTime,
  parseIngestInput,
  slugifyFilename,
  validateProjectTiming,
} from './utils/time';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [projects, setProjects] = useState<ProjectData[]>(INITIAL_PROJECTS);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(INITIAL_PROJECTS[0].id);

  // Studio UI states
  const [activeTab, setActiveTab] = useState<StudioTab>('chapters');
  const [chaptersViewMode, setChaptersViewMode] = useState<ChaptersViewMode>('tree');
  const [opusPreset, setOpusPreset] = useState<OpusPreset>('64k_mono');

  // Preferences state
  const [preferences, setPreferences] = useState<AppPreferences>({
    defaultOutputDir: 'C:\\Audiolibros\\',
    preventOverwrite: true,
    openFolderAfterExport: false,
    defaultLanguage: 'es',
  });

  // Ingest bar state
  const [ingestText, setIngestText] = useState('');
  const [ingestError, setIngestError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // External multimedia engines state (REQ-001..003)
  const [engines, setEngines] = useState<EngineInfo[]>(DEFAULT_ENGINES);
  const [customEnginesPath, setCustomEnginesPath] = useState('');
  const [enginesModalOpen, setEnginesModalOpen] = useState(false);
  const [isRescanning, setIsRescanning] = useState(false);

  // Command palette & dialogs
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [preferencesModalOpen, setPreferencesModalOpen] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectData | 'all' | null>(null);

  // Export & download pipeline state
  const [pipeline, setPipeline] = useState<PipelineState>({
    phase: 'idle',
    downloadPercent: 0,
  });

  const timersRef = useRef<number[]>([]);

  const clearPipelineTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearPipelineTimers();
  }, [clearPipelineTimers]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId],
  );

  const validationIssues = useMemo(() => {
    if (!activeProject) return [];
    return validateProjectTiming(
      activeProject.durationMs,
      activeProject.chapters,
      activeProject.skipSegments,
    );
  }, [activeProject]);

  const updateActiveProject = useCallback(
    (updater: (prev: ProjectData) => ProjectData) => {
      if (!activeProjectId) return;
      setProjects((prev) =>
        prev.map((proj) => (proj.id === activeProjectId ? updater(proj) : proj)),
      );
    },
    [activeProjectId],
  );

  // Metadata & Cover handlers
  const handleUpdateMetadata = (
    patch: Partial<Pick<ProjectData, 'title' | 'author' | 'language'>>,
  ) => {
    updateActiveProject((proj) => {
      const nextTitle = patch.title ?? proj.title;
      const baseDir = preferences.defaultOutputDir.endsWith('\\')
        ? preferences.defaultOutputDir
        : `${preferences.defaultOutputDir}\\`;
      return {
        ...proj,
        ...patch,
        outputPath:
          patch.title !== undefined
            ? `${baseDir}${slugifyFilename(nextTitle)}.mka`
            : proj.outputPath,
      };
    });
  };

  const handleUpdateCover = (patch: Partial<CoverConfig>) => {
    updateActiveProject((proj) => ({
      ...proj,
      cover: { ...proj.cover, ...patch },
    }));
  };

  // Chapters & Subchapters handlers
  const handleAddChapter = () => {
    if (!activeProject) return;
    setActiveTab('chapters');
    setChaptersViewMode('tree');
    const lastChapter = activeProject.chapters[activeProject.chapters.length - 1];
    const defaultStart = lastChapter ? lastChapter.startTime : '00:00:00';
    const newChapter: ChapterItem = {
      id: `ch-${Date.now()}`,
      startTime: defaultStart,
      title: 'Nuevo capítulo',
      subchapters: [],
    };
    updateActiveProject((proj) => ({
      ...proj,
      chapters: [...proj.chapters, newChapter],
    }));
    toast.message('Capítulo añadido al final del árbol.');
  };

  const handleUpdateChapter = (chapterId: string, patch: Partial<ChapterItem>) => {
    updateActiveProject((proj) => ({
      ...proj,
      chapters: proj.chapters.map((ch) => (ch.id === chapterId ? { ...ch, ...patch } : ch)),
    }));
  };

  const handleDeleteChapter = (chapterId: string) => {
    updateActiveProject((proj) => ({
      ...proj,
      chapters: proj.chapters.filter((ch) => ch.id !== chapterId),
    }));
  };

  const handleAddSubchapter = (chapterId: string) => {
    updateActiveProject((proj) => ({
      ...proj,
      chapters: proj.chapters.map((ch) => {
        if (ch.id !== chapterId) return ch;
        const lastStart =
          ch.subchapters.length > 0
            ? ch.subchapters[ch.subchapters.length - 1].startTime
            : ch.startTime;
        return {
          ...ch,
          collapsed: false,
          subchapters: [
            ...ch.subchapters,
            {
              id: `sub-${Date.now()}`,
              startTime: lastStart,
              title: 'Nuevo subcapítulo',
            },
          ],
        };
      }),
    }));
  };

  const handleUpdateSubchapter = (
    chapterId: string,
    subId: string,
    patch: { startTime?: string; title?: string },
  ) => {
    updateActiveProject((proj) => ({
      ...proj,
      chapters: proj.chapters.map((ch) => {
        if (ch.id !== chapterId) return ch;
        return {
          ...ch,
          subchapters: ch.subchapters.map((sub) =>
            sub.id === subId ? { ...sub, ...patch } : sub,
          ),
        };
      }),
    }));
  };

  const handleDeleteSubchapter = (chapterId: string, subId: string) => {
    updateActiveProject((proj) => ({
      ...proj,
      chapters: proj.chapters.map((ch) => {
        if (ch.id !== chapterId) return ch;
        return {
          ...ch,
          subchapters: ch.subchapters.filter((sub) => sub.id !== subId),
        };
      }),
    }));
  };

  // Skip Segments handlers (REQ-010)
  const handleAddSkipSegment = () => {
    if (!activeProject) return;
    setActiveTab('skips');
    const newSkip: SkipSegmentItem = {
      id: `sk-${Date.now()}`,
      enabled: true,
      startTime: '00:00:00',
      endTime: '00:00:15',
      category: 'sponsor',
      action: 'SKIP',
      reason: 'Mención comercial o bloque a omitir',
    };
    updateActiveProject((proj) => ({
      ...proj,
      skipSegments: [...proj.skipSegments, newSkip],
    }));
    toast.message('Segmento de omisión añadido.');
  };

  const handleUpdateSkipSegment = (segId: string, patch: Partial<SkipSegmentItem>) => {
    updateActiveProject((proj) => ({
      ...proj,
      skipSegments: proj.skipSegments.map((seg) =>
        seg.id === segId ? { ...seg, ...patch } : seg,
      ),
    }));
  };

  const handleDeleteSkipSegment = (segId: string) => {
    updateActiveProject((proj) => ({
      ...proj,
      skipSegments: proj.skipSegments.filter((seg) => seg.id !== segId),
    }));
  };

  const handleApplyRawOrderJson = (payload: OrderJsonPayload) => {
    updateActiveProject((proj) => ({
      ...proj,
      sourceUrl: payload.source_url || proj.sourceUrl,
      title: payload.metadata?.title || proj.title,
      author: payload.metadata?.author || proj.author,
      language: payload.metadata?.language || proj.language,
      chapters: payload.chapters.map((ch, idx) => ({
        id: ch.id || `ch-json-${idx + 1}`,
        startTime: ch.start,
        title: ch.title,
        subchapters: (ch.subchapters || []).map((sub, sIdx) => ({
          id: sub.id || `sub-json-${idx + 1}-${sIdx + 1}`,
          startTime: sub.start,
          title: sub.title,
        })),
      })),
      skipSegments: payload.skip_segments.map((seg, idx) => ({
        id: seg.id || `sk-json-${idx + 1}`,
        enabled: seg.enabled ?? true,
        startTime: seg.start,
        endTime: seg.end,
        category: seg.category,
        action: seg.action,
        reason: seg.reason,
      })),
    }));
    toast.success('Estructura actualizada desde el editor JSON.');
  };

  // Clipboard paste & ingest analyze (REQ-004, REQ-005)
  const handlePasteJson = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const clip = await navigator.clipboard.readText();
        if (clip.trim()) {
          setIngestText(clip);
          setIngestError(null);
          toast.message('Contenido pegado desde el portapapeles.');
          return;
        }
      }
    } catch {
      // Clipboard blocked in iframe: fall back cleanly to sample order
    }
    setIngestText(SAMPLE_ORDER_JSON_TEXT);
    setIngestError(null);
    toast.message('Orden JSON de muestra insertada lista para analizar.');
  };

  const handleAnalyze = () => {
    const ytDlpOk = engines.find((e) => e.name === 'yt-dlp')?.available ?? false;
    if (!ytDlpOk) {
      toast.error('Falta yt-dlp. Abre Motores para verificar la ruta.');
      setEnginesModalOpen(true);
      return;
    }

    const result = parseIngestInput(ingestText);
    if (result.kind === 'error') {
      setIngestError(result.message);
      toast.error(result.message);
      return;
    }

    setIngestError(null);
    setIsAnalyzing(true);
    clearPipelineTimers();
    setPipeline({ phase: 'analyzing', downloadPercent: 0 });

    const baseDir = preferences.defaultOutputDir.endsWith('\\')
      ? preferences.defaultOutputDir
      : `${preferences.defaultOutputDir}\\`;

    const timer = window.setTimeout(() => {
      setIsAnalyzing(false);
      setPipeline({ phase: 'idle', downloadPercent: 0 });

      if (result.kind === 'url') {
        if (result.hadPlaylistParam) {
          toast.info('Parámetro de playlist aislado: se procesará únicamente el video individual.');
        }
        const newId = `proj-${Date.now()}`;
        const newProject: ProjectData = {
          id: newId,
          orderVersion: '1.0',
          sourceUrl: result.cleanUrl,
          title: 'Ensayo Documental — Historia de la Biblioteca de Alejandría',
          author: 'Archivo Histórico Audiovisual',
          language: preferences.defaultLanguage,
          durationMs: (32 * 60 + 18) * 1000,
          cachedRaw: false,
          cacheSizeMb: 0,
          updatedAt: 'Ahora mismo',
          outputPath: `${baseDir}historia-biblioteca-alejandria.mka`,
          cover: {
            sourceType: 'youtube_preset',
            presetId: 'generic',
            zoom: 1.0,
            offsetX: 0,
            offsetY: 0,
          },
          chapters: [
            {
              id: `ch-${newId}-1`,
              startTime: '00:00:00',
              title: 'Introducción y fundación ptolemaica',
              subchapters: [],
            },
            {
              id: `ch-${newId}-2`,
              startTime: '00:11:40',
              title: 'Catalogación de rollos y el Pinakes de Calímaco',
              subchapters: [],
            },
            {
              id: `ch-${newId}-3`,
              startTime: '00:24:05',
              title: 'Declive gradual y legado manuscrito',
              subchapters: [],
            },
          ],
          skipSegments: [],
        };
        setProjects((prev) => [newProject, ...prev]);
        setActiveProjectId(newId);
        setIngestText('');
        toast.success('Metadatos y miniatura cargados desde YouTube.');
      } else {
        const order = result.order;
        const newId = `proj-${Date.now()}`;
        const title = order.metadata?.title || 'Audiolibro importado desde Orden JSON';
        const newProject: ProjectData = {
          id: newId,
          orderVersion: '1.0',
          sourceUrl: order.source_url,
          title,
          author: order.metadata?.author || 'Canal de YouTube',
          language: order.metadata?.language || preferences.defaultLanguage,
          durationMs: (19 * 60 + 4) * 1000,
          cachedRaw: false,
          cacheSizeMb: 0,
          updatedAt: 'Ahora mismo',
          outputPath: `${baseDir}${slugifyFilename(title)}.mka`,
          cover: {
            sourceType: 'youtube_preset',
            presetId: 'hermes',
            zoom: 1.15,
            offsetX: 0,
            offsetY: 0,
          },
          chapters: order.chapters.map((ch, idx) => ({
            id: ch.id || `ch-${newId}-${idx + 1}`,
            startTime: ch.start,
            title: ch.title,
            subchapters: (ch.subchapters || []).map((sub, sIdx) => ({
              id: sub.id || `sub-${newId}-${idx + 1}-${sIdx + 1}`,
              startTime: sub.start,
              title: sub.title,
            })),
          })),
          skipSegments: order.skip_segments.map((seg, idx) => ({
            id: seg.id || `sk-${newId}-${idx + 1}`,
            enabled: seg.enabled ?? true,
            startTime: seg.start,
            endTime: seg.end,
            category: seg.category,
            action: seg.action,
            reason: seg.reason,
          })),
        };
        setProjects((prev) => [newProject, ...prev]);
        setActiveProjectId(newId);
        setIngestText('');
        toast.success('Orden JSON importada y validada contra la duración real.');
      }
    }, 1050);

    timersRef.current.push(timer);
  };

  // Download raw cache & Export .mka pipeline (REQ-012..015)
  const handleDownloadRawCache = () => {
    if (!activeProject) return;
    clearPipelineTimers();
    setPipeline({ phase: 'downloading', downloadPercent: 14 });

    const steps = [38, 68, 92, 100];
    steps.forEach((pct, index) => {
      const t = window.setTimeout(() => {
        if (pct < 100) {
          setPipeline({ phase: 'downloading', downloadPercent: pct });
        } else {
          updateActiveProject((proj) => ({
            ...proj,
            cachedRaw: true,
            cacheSizeMb: Number((proj.durationMs / 62000).toFixed(1)),
          }));
          setPipeline({ phase: 'idle', downloadPercent: 100 });
          toast.success('Audio raw guardado en caché local. Ya puedes exportar sin descargar de nuevo.');
        }
      }, (index + 1) * 420);
      timersRef.current.push(t);
    });
  };

  const handleExportMka = useCallback(() => {
    if (!activeProject) return;
    if (validationIssues.length > 0) {
      toast.error('Corrige los conflictos temporales en rojo antes de exportar.');
      return;
    }

    clearPipelineTimers();
    const needsDownload = !activeProject.cachedRaw;

    if (needsDownload) {
      setPipeline({ phase: 'downloading', downloadPercent: 22 });
      timersRef.current.push(
        window.setTimeout(() => setPipeline({ phase: 'downloading', downloadPercent: 68 }), 450),
        window.setTimeout(() => {
          updateActiveProject((proj) => ({
            ...proj,
            cachedRaw: true,
            cacheSizeMb: Number((proj.durationMs / 62000).toFixed(1)),
          }));
          setPipeline({ phase: 'cover', downloadPercent: 100 });
        }, 950),
        window.setTimeout(() => setPipeline({ phase: 'recalculating', downloadPercent: 100 }), 1500),
        window.setTimeout(() => setPipeline({ phase: 'packaging', downloadPercent: 100 }), 2050),
        window.setTimeout(() => {
          setPipeline({
            phase: 'completed',
            downloadPercent: 100,
            lastExportedPath: activeProject.outputPath,
          });
          toast.success(`Exportación completada: ${activeProject.outputPath}`);
        }, 2650),
      );
    } else {
      setPipeline({ phase: 'cover', downloadPercent: 100 });
      timersRef.current.push(
        window.setTimeout(() => setPipeline({ phase: 'recalculating', downloadPercent: 100 }), 550),
        window.setTimeout(() => setPipeline({ phase: 'packaging', downloadPercent: 100 }), 1100),
        window.setTimeout(() => {
          setPipeline({
            phase: 'completed',
            downloadPercent: 100,
            lastExportedPath: activeProject.outputPath,
          });
          toast.success(`Exportación completada sin redescargar: ${activeProject.outputPath}`);
        }, 1700),
      );
    }
  }, [activeProject, clearPipelineTimers, updateActiveProject, validationIssues.length]);

  const canExport =
    Boolean(activeProject) &&
    validationIssues.length === 0 &&
    (engines.find((e) => e.name === 'ffmpeg')?.available ?? false) &&
    (engines.find((e) => e.name === 'ffprobe')?.available ?? false) &&
    ((activeProject?.cachedRaw ?? false) ||
      (engines.find((e) => e.name === 'yt-dlp')?.available ?? false));

  const canDownloadRaw =
    Boolean(activeProject) &&
    !(activeProject?.cachedRaw ?? true) &&
    (engines.find((e) => e.name === 'yt-dlp')?.available ?? false);

  // Global keyboard shortcuts (Ctrl+K, Ctrl+,, Ctrl+E)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        setPreferencesModalOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') {
        if (canExport) {
          e.preventDefault();
          handleExportMka();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canExport, handleExportMka]);

  // Engines panel actions
  const handleRescanEngines = () => {
    setIsRescanning(true);
    window.setTimeout(() => {
      setIsRescanning(false);
      const originLabel = customEnginesPath.trim() ? 'ruta personalizada' : 'carpeta engines/';
      const originType = customEnginesPath.trim() ? 'custom' : 'engines_dir';
      setEngines(
        DEFAULT_ENGINES.map((e) => ({
          ...e,
          available: true,
          origin: originType,
          pathLabel: originLabel,
        })),
      );
      toast.success('Motores verificados: yt-dlp, ffmpeg y ffprobe están listos.');
    }, 650);
  };

  const handleToggleMockEngine = (name: EngineName) => {
    setEngines((prev) =>
      prev.map((eng) => {
        if (eng.name !== name) return eng;
        const nextAvail = !eng.available;
        return {
          ...eng,
          available: nextAvail,
          version: nextAvail ? (name === 'yt-dlp' ? 'v2026.03.17' : 'v7.1.1') : null,
          origin: nextAvail ? 'engines_dir' : 'missing',
          pathLabel: nextAvail ? 'carpeta engines/' : 'No encontrado',
        };
      }),
    );
  };

  // Cache deletion handlers
  const handleConfirmDeleteCache = () => {
    if (!deleteTarget) return;
    if (deleteTarget === 'all') {
      setProjects([]);
      setActiveProjectId(null);
      toast.success('Caché local vaciada. Los archivos .mka exportados permanecen intactos.');
    } else {
      const removedId = deleteTarget.id;
      setProjects((prev) => prev.filter((p) => p.id !== removedId));
      if (activeProjectId === removedId) {
        setActiveProjectId(null);
      }
      toast.success(`"${deleteTarget.title}" eliminado de la caché local.`);
    }
    setDeleteTarget(null);
  };

  // Jump to first validation issue
  const handleJumpToFirstIssue = () => {
    const first = validationIssues[0];
    if (!first) return;
    if (first.target === 'skip') {
      setActiveTab('skips');
    } else {
      setActiveTab('chapters');
      setChaptersViewMode('tree');
    }
    toast.warning(first.message);
  };

  // Instant UI Preview Scenarios
  const handleTriggerScenario = (scenario: PreviewScenarioId) => {
    clearPipelineTimers();
    setIsAnalyzing(false);
    setIngestError(null);

    if (scenario === 'empty') {
      setEngines(DEFAULT_ENGINES);
      setActiveProjectId(null);
      setPipeline({ phase: 'idle', downloadPercent: 0 });
      toast.message('Estado 1: Vista inicial vacía + proyectos recientes.');
      return;
    }

    const ensureHermes = (withConflict: boolean, cachedRaw: boolean) => {
      const base = INITIAL_PROJECTS[0];
      const nextHermes: ProjectData = {
        ...base,
        cachedRaw,
        chapters: withConflict
          ? base.chapters
          : base.chapters.filter((ch) => ch.id !== 'ch-06'),
      };
      setProjects((prev) => {
        const others = prev.filter((p) => p.id !== base.id);
        return [nextHermes, ...others];
      });
      setActiveProjectId(base.id);
    };

    if (scenario === 'analyzing') {
      setEngines(DEFAULT_ENGINES);
      setActiveProjectId(null);
      setIngestText('https://www.youtube.com/watch?v=h3rm3sTr1sm');
      setIsAnalyzing(true);
      setPipeline({ phase: 'analyzing', downloadPercent: 0 });
      toast.message('Estado 2: Analizando URL y obteniendo metadatos.');
      return;
    }

    if (scenario === 'downloading') {
      setEngines(DEFAULT_ENGINES);
      ensureHermes(false, false);
      setActiveTab('chapters');
      setPipeline({ phase: 'downloading', downloadPercent: 68 });
      toast.message('Estado 3: Descargando audio raw en caché (68%).');
      return;
    }

    if (scenario === 'conflict') {
      setEngines(DEFAULT_ENGINES);
      ensureHermes(true, true);
      setActiveTab('chapters');
      setChaptersViewMode('tree');
      setPipeline({ phase: 'idle', downloadPercent: 0 });
      toast.warning('Estado 4: Capítulo 00:25:00 excede 00:19:04 — Exportación bloqueada.');
      return;
    }

    if (scenario === 'error') {
      setEngines(DEFAULT_ENGINES);
      ensureHermes(false, true);
      setPipeline({
        phase: 'error',
        downloadPercent: 0,
        errorMessage:
          'No se pudo acceder al video de YouTube (privado o sin conexión). Verifica el enlace e inténtalo de nuevo.',
      });
      toast.error('Error recuperable: video privado o sin conexión de red.');
      return;
    }

    if (scenario === 'exporting') {
      setEngines(DEFAULT_ENGINES);
      ensureHermes(false, true);
      setActiveTab('skips');
      setPipeline({ phase: 'recalculating', downloadPercent: 100 });
      toast.message('Estado 6: Exportando .mka baked (Recalculando esquema de capítulos).');
      return;
    }

    if (scenario === 'completed') {
      setEngines(DEFAULT_ENGINES);
      ensureHermes(false, true);
      setPipeline({
        phase: 'completed',
        downloadPercent: 100,
        lastExportedPath: 'C:\\Audiolibros\\hermes-trismegisto.mka',
      });
      toast.success('Estado 7: Exportación .mka completada. Lista para abrir carpeta.');
      return;
    }

    if (scenario === 'missing_engine') {
      ensureHermes(false, true);
      setEngines(
        DEFAULT_ENGINES.map((e) =>
          e.name === 'ffmpeg'
            ? { ...e, available: false, version: null, origin: 'missing', pathLabel: 'No encontrado' }
            : e,
        ),
      );
      setPipeline({ phase: 'idle', downloadPercent: 0 });
      setEnginesModalOpen(true);
      toast.warning('Motor faltante: ffmpeg no detectado. Exportación deshabilitada.');
    }
  };

  const handleGoHome = () => {
    clearPipelineTimers();
    setIsAnalyzing(false);
    setPipeline({ phase: 'idle', downloadPercent: 0 });
    setActiveProjectId(null);
  };

  return (
    <div
      data-app="vozzbook-suite"
      className="h-screen w-full flex flex-col overflow-hidden bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0]"
    >
      {/*
        Contrato UI para notificaciones de escritorio (macOS, Windows, Linux):
        - Nunca deben ser permanentes (auto-cierre en 4500 ms).
        - Siempre deben permitir cierre manual mediante botón X (closeButton) o gesto dismiss.
      */}
      <div
        role="region"
        aria-label="Notificaciones temporales descartables"
        data-toast-policy="non-permanent-dismissible"
        data-toast-close-button="required"
        data-toast-platforms="macos,windows,linux"
        data-toast-auto-dismiss-ms="4500"
      >
        <Toaster
          position="bottom-right"
          offset={{ bottom: 92, right: 16 }}
          theme={theme}
          closeButton
          duration={4500}
          toastOptions={{
            className: 'vozzbook-toast',
            style: {
              borderRadius: '10px',
              fontFamily: 'Plus Jakarta Sans, sans-serif',
              fontSize: '13px',
            },
          }}
        />
      </div>

      {/* Native Desktop Menu Bar (Archivo, Edición, Herramientas, Preferencias, Acerca de) */}
      <DesktopMenuBar
        hasActiveProject={Boolean(activeProject)}
        canExport={canExport}
        canDownloadRaw={canDownloadRaw}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onGoHome={handleGoHome}
        onPasteJson={handlePasteJson}
        onDownloadRaw={handleDownloadRawCache}
        onExportMka={handleExportMka}
        onOpenCacheFolder={() =>
          toast.info('Abriendo carpeta de caché: %LOCALAPPDATA%\\VozzBookSuite\\cache')
        }
        onOpenOutputFolder={() =>
          toast.info(
            `Abriendo carpeta de destino: ${activeProject?.outputPath || preferences.defaultOutputDir}`,
          )
        }
        onAddChapter={handleAddChapter}
        onAddSkipSegment={handleAddSkipSegment}
        onToggleChaptersViewMode={() => {
          setActiveTab('chapters');
          setChaptersViewMode((prev) => (prev === 'tree' ? 'json' : 'tree'));
        }}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onOpenEnginesModal={() => setEnginesModalOpen(true)}
        onRescanEngines={handleRescanEngines}
        onOpenEnginesFolder={() =>
          toast.info('Abriendo carpeta local de motores: %LOCALAPPDATA%\\VozzBookSuite\\engines\\')
        }
        onClearAllCache={() => setDeleteTarget('all')}
        onOpenPreferences={() => setPreferencesModalOpen(true)}
        onOpenAbout={() => setAboutModalOpen(true)}
        onTriggerScenario={handleTriggerScenario}
      />

      {/* Zone 1: Top Ingest & Status Bar */}
      <TopBar
        hasActiveProject={Boolean(activeProject)}
        ingestText={ingestText}
        onIngestTextChange={(v) => {
          setIngestText(v);
          if (ingestError) setIngestError(null);
        }}
        onPasteJson={handlePasteJson}
        onAnalyze={handleAnalyze}
        isAnalyzing={isAnalyzing}
        projects={projects}
        activeProjectId={activeProjectId}
        onSelectProject={(id) => {
          clearPipelineTimers();
          setIsAnalyzing(false);
          setPipeline({ phase: 'idle', downloadPercent: 0 });
          setActiveProjectId(id);
        }}
        onGoHome={handleGoHome}
        onOpenCacheFolder={() =>
          toast.info('Abriendo carpeta de caché: %LOCALAPPDATA%\\VozzBookSuite\\cache')
        }
        engines={engines}
        onOpenEnginesModal={() => setEnginesModalOpen(true)}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
      />

      {/* Zone 2 & Zone 3 */}
      {activeProject ? (
        <>
          <main
            data-zone="studio-split"
            className="flex-1 min-h-0 flex flex-col lg:flex-row items-stretch overflow-y-auto lg:overflow-hidden"
          >
            <IdentityCoverPane
              project={activeProject}
              onUpdateMetadata={handleUpdateMetadata}
              onUpdateCover={handleUpdateCover}
              onImageUploadError={(msg) => toast.error(msg)}
            />

            <ChaptersSkipEditor
              project={activeProject}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              viewMode={chaptersViewMode}
              onViewModeChange={setChaptersViewMode}
              validationIssues={validationIssues}
              onAddChapter={handleAddChapter}
              onUpdateChapter={handleUpdateChapter}
              onDeleteChapter={handleDeleteChapter}
              onAddSubchapter={handleAddSubchapter}
              onUpdateSubchapter={handleUpdateSubchapter}
              onDeleteSubchapter={handleDeleteSubchapter}
              onAddSkipSegment={handleAddSkipSegment}
              onUpdateSkipSegment={handleUpdateSkipSegment}
              onDeleteSkipSegment={handleDeleteSkipSegment}
              onApplyRawOrderJson={handleApplyRawOrderJson}
            />
          </main>

          <ExportBar
            project={activeProject}
            preset={opusPreset}
            onPresetChange={setOpusPreset}
            onOutputPathChange={(outputPath) =>
              updateActiveProject((proj) => ({ ...proj, outputPath }))
            }
            onBrowseOutputPath={() => {
              const suffix = formatMsToTime(Date.now() % 60000).replace(/:/g, '');
              const baseDir = preferences.defaultOutputDir.endsWith('\\')
                ? preferences.defaultOutputDir
                : `${preferences.defaultOutputDir}\\`;
              const nextPath = `${baseDir}${slugifyFilename(activeProject.title)}-${suffix.slice(-2)}.mka`;
              updateActiveProject((proj) => ({ ...proj, outputPath: nextPath }));
              toast.info(`Destino actualizado: ${nextPath}`);
            }}
            engines={engines}
            validationIssues={validationIssues}
            pipeline={pipeline}
            onDownloadRawCache={handleDownloadRawCache}
            onExportMka={handleExportMka}
            onOpenOutputFolder={() =>
              toast.info(`Abriendo carpeta de destino para ${activeProject.outputPath}`)
            }
            onJumpToFirstIssue={handleJumpToFirstIssue}
            onOpenEnginesModal={() => setEnginesModalOpen(true)}
          />
        </>
      ) : (
        <EmptyWorkspace
          ingestText={ingestText}
          onIngestTextChange={(v) => {
            setIngestText(v);
            if (ingestError) setIngestError(null);
          }}
          ingestError={ingestError}
          onPasteClipboard={handlePasteJson}
          onLoadSampleJson={() => {
            setIngestText(SAMPLE_ORDER_JSON_TEXT);
            setIngestError(null);
          }}
          onAnalyze={handleAnalyze}
          isAnalyzing={isAnalyzing}
          projects={projects}
          onOpenProject={(id) => {
            clearPipelineTimers();
            setIsAnalyzing(false);
            setPipeline({ phase: 'idle', downloadPercent: 0 });
            setActiveProjectId(id);
          }}
          onRequestDeleteProject={(proj) => setDeleteTarget(proj)}
          onOpenCacheFolder={() =>
            toast.info('Abriendo carpeta de caché: %LOCALAPPDATA%\\VozzBookSuite\\cache')
          }
          onClearAllCache={() => setDeleteTarget('all')}
          engines={engines}
          onOpenEnginesModal={() => setEnginesModalOpen(true)}
        />
      )}

      {/* Vista C: External Multimedia Engines Dialog */}
      <EnginesDialog
        open={enginesModalOpen}
        onClose={() => setEnginesModalOpen(false)}
        engines={engines}
        customPath={customEnginesPath}
        onCustomPathChange={setCustomEnginesPath}
        onBrowseCustomPath={() => {
          setCustomEnginesPath('C:\\MisMotores\\bin\\');
          toast.info('Ruta personalizada seleccionada: C:\\MisMotores\\bin\\');
        }}
        onOpenEnginesFolder={() =>
          toast.info('Abriendo carpeta local de motores: %LOCALAPPDATA%\\VozzBookSuite\\engines\\')
        }
        onRescan={handleRescanEngines}
        isRescanning={isRescanning}
        onToggleMockAvailability={handleToggleMockEngine}
      />

      {/* Preferences Dialog */}
      <PreferencesDialog
        open={preferencesModalOpen}
        onClose={() => setPreferencesModalOpen(false)}
        theme={theme}
        onThemeChange={setTheme}
        defaultPreset={opusPreset}
        onDefaultPresetChange={setOpusPreset}
        preferences={preferences}
        onUpdatePreferences={(patch) => setPreferences((prev) => ({ ...prev, ...patch }))}
        onBrowseDefaultOutputDir={() => {
          setPreferences((prev) => ({ ...prev, defaultOutputDir: 'D:\\Biblioteca\\Audiolibros\\' }));
          toast.info('Carpeta predeterminada actualizada: D:\\Biblioteca\\Audiolibros\\');
        }}
        onOpenCacheFolder={() =>
          toast.info('Abriendo carpeta de caché: %LOCALAPPDATA%\\VozzBookSuite\\cache')
        }
        onRequestClearCache={() => setDeleteTarget('all')}
        onOpenEnginesModal={() => setEnginesModalOpen(true)}
      />

      {/* About Dialog */}
      <AboutDialog
        open={aboutModalOpen}
        onClose={() => setAboutModalOpen(false)}
        onOpenLinkMock={(label, url) => toast.info(`${label} (${url}) — enlace de maqueta`)}
        onCopyVersionInfo={() => {
          const info = `VozzBook Suite 1.0.0 | yt-dlp ${engines[0]?.version ?? 'N/A'} | ffmpeg ${engines[1]?.version ?? 'N/A'}`;
          navigator.clipboard?.writeText(info).catch(() => {});
          toast.success('Datos de versión copiados al portapapeles.');
        }}
      />

      {/* Ctrl+K Command Palette (cmdk) */}
      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        hasActiveProject={Boolean(activeProject)}
        canExport={canExport}
        theme={theme}
        onPasteJson={handlePasteJson}
        onAnalyze={handleAnalyze}
        onAddChapter={handleAddChapter}
        onAddSkipSegment={handleAddSkipSegment}
        onOpenEnginesModal={() => setEnginesModalOpen(true)}
        onOpenEnginesFolder={() =>
          toast.info('Abriendo carpeta local de motores: %LOCALAPPDATA%\\VozzBookSuite\\engines\\')
        }
        onRescanEngines={handleRescanEngines}
        onOpenCacheFolder={() =>
          toast.info('Abriendo carpeta de caché: %LOCALAPPDATA%\\VozzBookSuite\\cache')
        }
        onExportMka={handleExportMka}
        onGoHome={handleGoHome}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onOpenPreferences={() => setPreferencesModalOpen(true)}
        onOpenAbout={() => setAboutModalOpen(true)}
      />

      {/* Safe Raw Cache Deletion Confirmation */}
      <ConfirmCacheDeleteDialog
        target={deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteCache}
      />
    </div>
  );
}
