import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AboutDialog } from './components/AboutDialog';
import { ChaptersSkipEditor, type WorkspaceTab } from './components/ChaptersSkipEditor';
import { CommandPalette } from './components/CommandPalette';
import { ConfirmCacheDeleteDialog } from './components/ConfirmCacheDeleteDialog';
import { DesktopMenuBar } from './components/DesktopMenuBar';
import { EmptyWorkspace } from './components/EmptyWorkspace';
import { EnginesDialog } from './components/EnginesDialog';
import { ExportBar } from './components/ExportBar';
import { IdentityCoverPane } from './components/IdentityCoverPane';
import { PreferencesDialog, type StudioPreferences } from './components/PreferencesDialog';
import { TopBar } from './components/TopBar';
import { useI18n } from './i18n/I18nContext';
import { formatIpcError, ipcClient, IpcFailure, isTauriRuntime } from './ipc/client';
import { INITIAL_MISSING_ENGINES } from './lib/constants';
import { buildGeminiPrompt } from './lib/geminiTemplate';
import {
  mapCoverConfigToCropRect,
  mapEngineHealthReport,
  mapProjectDocumentToUi,
  mapRecentSummaryToUi,
  mapUiProjectToDraft,
} from './lib/mappers';
import type {
  ChapterItem,
  CoverConfig,
  EngineInfo,
  OpusPreset,
  OrderJsonPayload,
  PipelinePhase,
  PipelineState,
  ProjectData,
  SkipSegmentItem,
} from './types/vozzbook';
import {
  formatMsToTime,
  joinOutputPath,
  parseIngestInput,
  slugifyFilename,
  splitOutputPath,
  validateProjectTiming,
} from './utils/time';

const THEME_STORAGE_KEY = 'vozzbook-studio-theme';
const PREFS_STORAGE_KEY = 'vozzbook-studio-prefs-v1';

const GITHUB_REPO_URL = 'https://github.com/seargentpepper/VozzBook';

const DEFAULT_PREFERENCES: StudioPreferences = {
  defaultOutputDir: '',
  customCacheDir: null,
  defaultPreset: 'enriched_64k_mono',
  defaultLanguage: 'es',
  openFolderAfterExport: true,
  preventOverwrite: true,
};

function loadInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (stored === 'dark' || stored === 'light') return stored;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function loadInitialPreferences(): StudioPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<StudioPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function normalizeExportStage(stage: string): PipelinePhase {
  switch (stage) {
    case 'cover':
    case 'recalculating':
    case 'encoding':
    case 'muxing':
    case 'verifying':
    case 'completed':
      return stage;
    default:
      return 'encoding';
  }
}

export function App() {
  const tauriAvailable = isTauriRuntime();
  const { locale, t } = useI18n();

  const [theme, setTheme] = useState<'light' | 'dark'>(loadInitialTheme);
  const [preferences, setPreferences] = useState<StudioPreferences>(loadInitialPreferences);
  const [opusPreset, setOpusPreset] = useState<OpusPreset>(() => loadInitialPreferences().defaultPreset);
  const [resolvedCacheDir, setResolvedCacheDir] = useState<string>(
    '%LOCALAPPDATA%\\VozzBookStudio\\cache',
  );

  const [engines, setEngines] = useState<EngineInfo[]>(INITIAL_MISSING_ENGINES);
  const [resolvedEnginesDir, setResolvedEnginesDir] = useState<string>('engines/');
  const [customEnginePath, setCustomEnginePath] = useState<string>('');
  const [isRescanningEngines, setIsRescanningEngines] = useState(false);
  const [isDownloadingEngines, setIsDownloadingEngines] = useState(false);

  const [projects, setProjects] = useState<ProjectData[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('chapters');
  const [chaptersViewMode, setChaptersViewMode] = useState<'list' | 'timeline'>('list');

  const [ingestText, setIngestText] = useState('');
  const [ingestError, setIngestError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [pipeline, setPipeline] = useState<PipelineState>({
    phase: 'idle',
    downloadPercent: 0,
  });
  const [overwriteConfirmPath, setOverwriteConfirmPath] = useState<string | null>(null);
  const [isApplyingCover, setIsApplyingCover] = useState(false);

  // Dialogs & transient UI
  const [enginesModalOpen, setEnginesModalOpen] = useState(false);
  const [preferencesModalOpen, setPreferencesModalOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectData | 'all' | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const draftSaveTimerRef = useRef<number | null>(null);
  const skipNextDraftSaveRef = useRef(false);
  const coverDirtyRef = useRef(false);
  const activeProjectIdRef = useRef<string | null>(null);

  useEffect(() => {
    activeProjectIdRef.current = activeProjectId;
  }, [activeProjectId]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3400);
  }, []);

  // Theme class sync
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Persist UI preferences in localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // ignore storage errors
    }
  }, [preferences]);

  // Global Ctrl/Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Initial hydration from Rust backend + Tauri event subscriptions
  useEffect(() => {
    if (!tauriAvailable) return;

    let disposed = false;
    let unlistenDownload: (() => void) | null = null;
    let unlistenExport: (() => void) | null = null;

    const hydrate = async () => {
      try {
        const [report, cfg, storage, recent] = await Promise.all([
          ipcClient.checkEngines(),
          ipcClient.getAppConfig(),
          ipcClient.getStorageInfo(),
          ipcClient.listRecentProjects(),
        ]);

        if (disposed) return;

        setEngines(mapEngineHealthReport(report));
        setResolvedEnginesDir(report.resolved_engines_dir);
        setCustomEnginePath(cfg.custom_engine_dir ?? '');
        setResolvedCacheDir(storage.resolved_cache_dir);

        const effectiveOutputDir = storage.default_output_dir;
        setPreferences((prev) => ({
          ...prev,
          defaultOutputDir: effectiveOutputDir,
          customCacheDir: cfg.custom_cache_dir ?? null,
          defaultPreset: cfg.default_preset,
        }));
        setOpusPreset(cfg.default_preset);
        setProjects(recent.map((r) => mapRecentSummaryToUi(r, effectiveOutputDir)));
      } catch (err) {
        if (!disposed) {
          showToast(formatIpcError(err));
        }
      }
    };

    void hydrate();

    ipcClient
      .listenDownloadProgress((payload) => {
        if (disposed) return;
        const pct = typeof payload.percent === 'number' ? Math.round(payload.percent) : 0;
        setPipeline((prev) => {
          if (activeProjectIdRef.current && payload.project_id !== activeProjectIdRef.current) {
            return prev;
          }
          return {
            ...prev,
            phase: 'downloading',
            downloadPercent: pct,
            statusMessage: `Descargando audio raw (${payload.stage || 'youtube'})… ${pct}%`,
          };
        });
      })
      .then((unlisten) => {
        if (disposed) {
          unlisten();
        } else {
          unlistenDownload = unlisten;
        }
      })
      .catch(() => {
        // ignore if event listener unavailable
      });

    ipcClient
      .listenExportProgress((payload) => {
        if (disposed) return;
        if (activeProjectIdRef.current && payload.project_id !== activeProjectIdRef.current) {
          return;
        }
        setPipeline((prev) => ({
          ...prev,
          phase: normalizeExportStage(payload.stage),
          exportPercent: Math.round(payload.percent),
          statusMessage: payload.message || prev.statusMessage,
        }));
      })
      .then((unlisten) => {
        if (disposed) {
          unlisten();
        } else {
          unlistenExport = unlisten;
        }
      })
      .catch(() => {
        // ignore
      });

    return () => {
      disposed = true;
      unlistenDownload?.();
      unlistenExport?.();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (draftSaveTimerRef.current !== null) {
        window.clearTimeout(draftSaveTimerRef.current);
      }
    };
    // Run once on mount when running inside Tauri
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tauriAvailable]);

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

  const enginesReady = useMemo(() => engines.every((e) => e.available), [engines]);

  // Debounced auto-save draft to Rust (`proyecto.json`) whenever editable fields change
  const draftSignature = useMemo(() => {
    if (!activeProject || !activeProject.hydrated) return null;
    return JSON.stringify({
      id: activeProject.id,
      title: activeProject.title,
      author: activeProject.author,
      language: activeProject.language,
      chapters: activeProject.chapters,
      skipSegments: activeProject.skipSegments,
    });
  }, [activeProject]);

  useEffect(() => {
    if (!tauriAvailable || !activeProject || !activeProject.hydrated || !draftSignature) {
      return;
    }
    if (skipNextDraftSaveRef.current) {
      skipNextDraftSaveRef.current = false;
      return;
    }

    if (draftSaveTimerRef.current !== null) {
      window.clearTimeout(draftSaveTimerRef.current);
    }

    const projectSnapshot = activeProject;
    draftSaveTimerRef.current = window.setTimeout(async () => {
      try {
        await ipcClient.saveProjectDraft(
          projectSnapshot.id,
          mapUiProjectToDraft(projectSnapshot),
        );
      } catch {
        // Validation errors during live typing are already surfaced inline; ignore transient draft errors
      }
    }, 650);

    return () => {
      if (draftSaveTimerRef.current !== null) {
        window.clearTimeout(draftSaveTimerRef.current);
      }
    };
  }, [tauriAvailable, draftSignature, activeProject]);

  const updateActiveProject = useCallback(
    (updater: (prev: ProjectData) => ProjectData) => {
      if (!activeProjectId) return;
      setProjects((prev) => prev.map((p) => (p.id === activeProjectId ? updater(p) : p)));
    },
    [activeProjectId],
  );

  // Actions
  const handleCopyGeminiTemplate = async () => {
    const candidate = ingestText.trim() || activeProject?.sourceUrl || undefined;
    const prompt = buildGeminiPrompt(candidate, locale);
    try {
      await navigator.clipboard.writeText(prompt);
      showToast(t('toast.geminiCopied'));
    } catch {
      showToast('No se pudo copiar al portapapeles.');
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        showToast(t('toast.clipboardEmpty'));
        return;
      }
      setIngestText(text);
      setIngestError(null);
      showToast(t('toast.pasted'));
    } catch {
      showToast('Permiso de portapapeles denegado. Usa Ctrl+V en el cuadro de texto.');
    }
  };

  const handleImportOrderFile = async (content: string, fileName: string) => {
    setIngestText(content);
    setIngestError(null);

    if (tauriAvailable) {
      try {
        const preview = await ipcClient.parseOrderJson(content);
        showToast(
          `Orden "${fileName}" válida (${preview.chapters_count} cap., ${preview.skip_segments_count} omisiones). Pulsa Analizar para abrir.`,
        );
        return;
      } catch (err) {
        setIngestError(formatIpcError(err));
        return;
      }
    }

    const parsed = parseIngestInput(content);
    if (parsed.kind === 'error') {
      setIngestError(parsed.message);
    } else {
      showToast(`Archivo "${fileName}" cargado. Pulsa Analizar para abrir.`);
    }
  };

  const handleDownloadEngines = async () => {
    if (!/Windows/i.test(navigator.userAgent)) {
      showToast(t('engines.windowsOnly'));
      return;
    }
    if (!tauriAvailable) {
      showToast(t('engines.requiresTauri'));
      return;
    }
    setIsDownloadingEngines(true);
    try {
      // force = true ensures previously installed binaries are overwritten with the latest verified release
      const report = await ipcClient.downloadEngines(true);
      setEngines(mapEngineHealthReport(report));
      setResolvedEnginesDir(report.resolved_engines_dir);
      showToast(t('toast.enginesUpdated'));
    } catch (err) {
      showToast(formatIpcError(err));
    } finally {
      setIsDownloadingEngines(false);
    }
  };

  const handleAnalyze = async () => {
    const trimmed = ingestText.trim();
    if (!trimmed) {
      setIngestError('Pega una URL de YouTube o una Orden JSON (order_version 1.0) para analizar.');
      return;
    }

    if (!tauriAvailable) {
      const check = parseIngestInput(trimmed);
      if (check.kind === 'error') {
        setIngestError(check.message);
        return;
      }
      setIngestError(
        'Modo vista previa web: ejecuta "npm run tauri dev" para analizar y descargar con el backend Rust.',
      );
      return;
    }

    setIsAnalyzing(true);
    setIngestError(null);

    try {
      const doc = await ipcClient.analyzeYoutubeSource({ raw_input: trimmed });
      const coverDataUrl = await ipcClient.getProjectCoverDataUrl(doc.project_id).catch(() => null);
      const mapped = mapProjectDocumentToUi(doc, preferences.defaultOutputDir, coverDataUrl);

      skipNextDraftSaveRef.current = true;
      coverDirtyRef.current = false;
      setProjects((prev) => [mapped, ...prev.filter((p) => p.id !== mapped.id)]);
      setActiveProjectId(mapped.id);
      setActiveTab('chapters');
      setPipeline({ phase: 'idle', downloadPercent: 0 });
      setOverwriteConfirmPath(null);
      setIngestText('');
      showToast(`Proyecto cargado: ${mapped.title}`);
    } catch (err) {
      setIngestError(formatIpcError(err));
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSelectProject = async (id: string) => {
    const existing = projects.find((p) => p.id === id);
    if (!existing) return;

    setOverwriteConfirmPath(null);
    setPipeline({ phase: 'idle', downloadPercent: 0 });

    if (existing.hydrated || !tauriAvailable) {
      setActiveProjectId(id);
      return;
    }

    try {
      const [doc, coverDataUrl] = await Promise.all([
        ipcClient.loadCachedProject(id),
        ipcClient.getProjectCoverDataUrl(id).catch(() => null),
      ]);
      const hydrated = mapProjectDocumentToUi(doc, preferences.defaultOutputDir, coverDataUrl);
      skipNextDraftSaveRef.current = true;
      coverDirtyRef.current = false;
      setProjects((prev) => prev.map((p) => (p.id === id ? hydrated : p)));
      setActiveProjectId(id);
    } catch (err) {
      showToast(formatIpcError(err));
    }
  };

  const handleApplyCoverCrop = async () => {
    if (!activeProject) return;
    if (!tauriAvailable) {
      showToast('Vista previa: el recorte 1000×1000 px requiere ejecutar la app Tauri.');
      return;
    }

    setIsApplyingCover(true);
    try {
      const source =
        activeProject.cover.pendingUpload && activeProject.cover.customDataUrl
          ? { kind: 'custom_base64' as const, data_url: activeProject.cover.customDataUrl }
          : { kind: 'cached_thumbnail' as const };
      await ipcClient.processCoverImage(
        activeProject.id,
        source,
        mapCoverConfigToCropRect(activeProject.cover),
      );
      const refreshedUrl = await ipcClient
        .getProjectCoverDataUrl(activeProject.id)
        .catch(() => activeProject.cover.customDataUrl ?? null);
      coverDirtyRef.current = false;
      updateActiveProject((prev) => ({
        ...prev,
        cover: {
          ...prev.cover,
          pendingUpload: false,
          customDataUrl: refreshedUrl ?? prev.cover.customDataUrl,
        },
      }));
      showToast('Portada 1:1 recortada y guardada en caché.');
    } catch (err) {
      showToast(formatIpcError(err));
    } finally {
      setIsApplyingCover(false);
    }
  };

  const handleRestoreYoutubeCover = async () => {
    if (!activeProject) return;
    const resetCover: CoverConfig = {
      sourceType: 'youtube_preset',
      presetId: 'generic',
      customDataUrl: undefined,
      pendingUpload: false,
      zoom: 1.15,
      offsetX: 0,
      offsetY: 0,
      loadError: false,
    };
    updateActiveProject((prev) => ({ ...prev, cover: resetCover }));
    coverDirtyRef.current = false;

    if (!tauriAvailable) return;
    try {
      await ipcClient.processCoverImage(
        activeProject.id,
        { kind: 'cached_thumbnail' },
        { x: null, y: null, size: null },
      );
      const url = await ipcClient.getProjectCoverDataUrl(activeProject.id).catch(() => null);
      updateActiveProject((prev) => ({
        ...prev,
        cover: { ...resetCover, customDataUrl: url ?? undefined },
      }));
      showToast('Miniatura original restaurada.');
    } catch (err) {
      showToast(formatIpcError(err));
    }
  };

  const handleDownloadRawCache = async () => {
    if (!activeProject) return;
    if (!tauriAvailable) {
      showToast('Descarga de audio raw disponible únicamente dentro de Tauri.');
      return;
    }

    setPipeline({
      phase: 'downloading',
      downloadPercent: 0,
      statusMessage: 'Iniciando descarga de audio base (raw)…',
    });

    try {
      const updatedDoc = await ipcClient.downloadProjectMedia(activeProject.id);
      const coverUrl = await ipcClient
        .getProjectCoverDataUrl(activeProject.id)
        .catch(() => activeProject.cover.customDataUrl ?? null);
      const mapped = mapProjectDocumentToUi(updatedDoc, preferences.defaultOutputDir, coverUrl);

      skipNextDraftSaveRef.current = true;
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id
            ? {
                ...p,
                cachedRaw: mapped.cachedRaw,
                updatedAt: mapped.updatedAt,
                cover: {
                  ...p.cover,
                  customDataUrl: coverUrl ?? p.cover.customDataUrl,
                },
              }
            : p,
        ),
      );
      setPipeline({ phase: 'idle', downloadPercent: 100 });
      showToast('Audio raw y miniatura guardados en caché local.');
    } catch (err) {
      const msg = formatIpcError(err);
      setPipeline({ phase: 'error', downloadPercent: 0, errorMessage: msg });
      showToast(msg);
    }
  };

  const handleExportMka = async (forceOverwrite = false) => {
    if (!activeProject) return;

    if (validationIssues.length > 0) {
      showToast('Corrige los errores de tiempo antes de exportar.');
      return;
    }
    if (!enginesReady) {
      setEnginesModalOpen(true);
      return;
    }
    if (!tauriAvailable) {
      showToast('La exportación .mka requiere ejecutar VozzBook Studio en Tauri.');
      return;
    }

    setOverwriteConfirmPath(null);

    try {
      // 1. Flush current draft
      setPipeline({
        phase: 'recalculating',
        downloadPercent: activeProject.cachedRaw ? 100 : 0,
        exportPercent: 10,
        statusMessage: 'Guardando y validando estructura del proyecto…',
      });
      await ipcClient.saveProjectDraft(activeProject.id, mapUiProjectToDraft(activeProject));

      // 2. Ensure raw audio & thumbnail exist before cover/export
      let isRawCached = activeProject.cachedRaw;
      if (!isRawCached) {
        setPipeline({
          phase: 'downloading',
          downloadPercent: 0,
          statusMessage: 'Descargando audio raw desde YouTube…',
        });
        await ipcClient.downloadProjectMedia(activeProject.id);
        isRawCached = true;
        updateActiveProject((prev) => ({ ...prev, cachedRaw: true }));
      }

      // 3. Apply pending or edited 1:1 cover
      if (activeProject.cover.pendingUpload || coverDirtyRef.current) {
        setPipeline({
          phase: 'cover',
          downloadPercent: 100,
          exportPercent: 60,
          statusMessage: 'Recortando portada 1:1 (1000×1000 px)…',
        });
        const source =
          activeProject.cover.pendingUpload && activeProject.cover.customDataUrl
            ? { kind: 'custom_base64' as const, data_url: activeProject.cover.customDataUrl }
            : { kind: 'cached_thumbnail' as const };
        await ipcClient.processCoverImage(
          activeProject.id,
          source,
          mapCoverConfigToCropRect(activeProject.cover),
        );
        coverDirtyRef.current = false;
        updateActiveProject((prev) => ({
          ...prev,
          cover: { ...prev.cover, pendingUpload: false },
        }));
      }

      // 4. Export .mka baked
      const { outputDir, fileName } = splitOutputPath(activeProject.outputPath);
      setPipeline({
        phase: 'encoding',
        downloadPercent: 100,
        exportPercent: 75,
        statusMessage: 'Codificando audiolibro Opus y empaquetando .mka…',
      });

      const result = await ipcClient.exportMkaBaked({
        project_id: activeProject.id,
        output_dir: outputDir,
        file_name: fileName,
        preset: opusPreset,
        overwrite_confirmed: forceOverwrite || !preferences.preventOverwrite,
      });

      setPipeline({
        phase: 'completed',
        downloadPercent: 100,
        exportPercent: 100,
        statusMessage: `Exportado (${formatMsToTime(result.final_duration_ms)})`,
        lastExportedPath: result.output_path,
      });

      if (preferences.openFolderAfterExport) {
        await ipcClient.openFolderInExplorer(outputDir).catch(() => undefined);
      }
    } catch (err) {
      if (err instanceof IpcFailure && err.code === 'DESTINATION_EXISTS') {
        setOverwriteConfirmPath(activeProject.outputPath);
        setPipeline({ phase: 'idle', downloadPercent: activeProject.cachedRaw ? 100 : 0 });
        return;
      }
      const msg = formatIpcError(err);
      setPipeline({ phase: 'error', downloadPercent: 0, errorMessage: msg });
      showToast(msg);
    }
  };

  const handleApplyOrderJson = (payload: OrderJsonPayload) => {
    if (!activeProject) return;
    const nextTitle = payload.media?.title ?? payload.metadata?.title ?? activeProject.title;
    const nextAuthor = payload.media?.author ?? payload.metadata?.author ?? activeProject.author;
    const nextLanguage =
      payload.media?.language ?? payload.metadata?.language ?? activeProject.language;

    const nextChapters: ChapterItem[] = payload.chapters.map((ch, idx) => ({
      id: ch.id || `ch-json-${idx}-${Date.now()}`,
      startTime: ch.start,
      title: ch.title,
      subchapters: (ch.subchapters ?? []).map((sub, sIdx) => ({
        id: sub.id || `sub-json-${idx}-${sIdx}-${Date.now()}`,
        startTime: sub.start,
        title: sub.title,
      })),
    }));

    const nextSkips: SkipSegmentItem[] = payload.skip_segments.map((seg, idx) => ({
      id: seg.id || `sk-json-${idx}-${Date.now()}`,
      enabled: seg.enabled ?? true,
      startTime: seg.start,
      endTime: seg.end,
      category: seg.category,
      action: seg.default_action ?? seg.action ?? 'SKIP',
      reason: seg.reason,
    }));

    const { outputDir } = splitOutputPath(activeProject.outputPath);
    updateActiveProject((prev) => ({
      ...prev,
      sourceUrl: payload.source_url,
      title: nextTitle,
      author: nextAuthor,
      language: nextLanguage,
      outputPath: joinOutputPath(outputDir, slugifyFilename(nextTitle)),
      chapters: nextChapters,
      skipSegments: nextSkips,
    }));

    setActiveTab('chapters');
    showToast('Orden JSON aplicada al proyecto.');
  };

  const handleRescanEngines = async () => {
    if (!tauriAvailable) {
      showToast('Detección de motores requiere ejecutar en Tauri.');
      return;
    }
    setIsRescanningEngines(true);
    try {
      const report = await ipcClient.checkEngines();
      setEngines(mapEngineHealthReport(report));
      setResolvedEnginesDir(report.resolved_engines_dir);
      showToast('Motores re-escaneados.');
    } catch (err) {
      showToast(formatIpcError(err));
    } finally {
      setIsRescanningEngines(false);
    }
  };

  const handleApplyCustomEnginePath = async () => {
    if (!tauriAvailable) return;
    setIsRescanningEngines(true);
    try {
      const cleaned = customEnginePath.trim() || null;
      const report = await ipcClient.setCustomEngineDir(cleaned);
      setEngines(mapEngineHealthReport(report));
      setResolvedEnginesDir(report.resolved_engines_dir);
      showToast(
        cleaned
          ? 'Ruta personalizada aplicada y motores re-escaneados.'
          : 'Ruta personalizada limpiada; usando engines/ o PATH.',
      );
    } catch (err) {
      showToast(formatIpcError(err));
    } finally {
      setIsRescanningEngines(false);
    }
  };

  const handleOpenCacheFolder = async () => {
    if (!tauriAvailable) {
      showToast('La apertura de carpetas locales funciona dentro de Tauri.');
      return;
    }
    try {
      await ipcClient.openCacheFolder();
    } catch (err) {
      showToast(formatIpcError(err));
    }
  };

  const handleOpenEnginesFolder = async () => {
    if (!tauriAvailable) {
      showToast('La apertura de carpetas locales funciona dentro de Tauri.');
      return;
    }
    try {
      await ipcClient.openEnginesFolder();
    } catch (err) {
      showToast(formatIpcError(err));
    }
  };

  const handleOpenOutputFolder = async () => {
    if (!activeProject || !tauriAvailable) return;
    try {
      const { outputDir } = splitOutputPath(activeProject.outputPath);
      await ipcClient.openFolderInExplorer(outputDir);
    } catch (err) {
      showToast(formatIpcError(err));
    }
  };

  const handlePickFolder = async (
    title: string,
    initialDir?: string | null,
  ): Promise<string | null> => {
    if (!tauriAvailable) {
      showToast(t('preview.banner'));
      return null;
    }
    try {
      return await ipcClient.pickFolder(title, initialDir ?? null);
    } catch (err) {
      showToast(formatIpcError(err));
      return null;
    }
  };

  const handlePickExportFolderForProject = async () => {
    if (!activeProject) return;
    const { outputDir, fileName } = splitOutputPath(activeProject.outputPath);
    const picked = await handlePickFolder(t('prefs.exportSection'), outputDir);
    if (!picked) return;

    updateActiveProject((prev) => ({
      ...prev,
      outputPath: joinOutputPath(picked, fileName),
    }));
    const nextPrefs = { ...preferences, defaultOutputDir: picked };
    setPreferences(nextPrefs);

    if (tauriAvailable) {
      try {
        await ipcClient.saveAppConfig({
          custom_engine_dir: customEnginePath.trim() || null,
          last_output_dir: picked,
          custom_cache_dir: nextPrefs.customCacheDir,
          default_preset: opusPreset,
        });
        showToast(t('toast.exportDirUpdated'));
      } catch (err) {
        showToast(formatIpcError(err));
      }
    }
  };

  const handleOpenDirectory = async (dir: string) => {
    if (!tauriAvailable) {
      showToast(t('preview.banner'));
      return;
    }
    try {
      await ipcClient.openFolderInExplorer(dir);
    } catch (err) {
      showToast(formatIpcError(err));
    }
  };

  const handleOpenGithub = async () => {
    if (!tauriAvailable) {
      window.open(GITHUB_REPO_URL, '_blank', 'noopener,noreferrer');
      return;
    }
    try {
      await ipcClient.openExternalUrl(GITHUB_REPO_URL);
    } catch (err) {
      showToast(formatIpcError(err));
    }
  };

  const handleConfirmDeleteCache = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);

    if (!tauriAvailable) {
      if (target === 'all') {
        setProjects([]);
        setActiveProjectId(null);
      } else {
        setProjects((prev) => prev.filter((p) => p.id !== target.id));
        if (activeProjectId === target.id) setActiveProjectId(null);
      }
      return;
    }

    try {
      if (target === 'all') {
        await ipcClient.clearAllCache();
        setProjects([]);
        setActiveProjectId(null);
        showToast('Caché local vaciada.');
      } else {
        await ipcClient.deleteCachedProject(target.id);
        setProjects((prev) => prev.filter((p) => p.id !== target.id));
        if (activeProjectId === target.id) setActiveProjectId(null);
        showToast(`Proyecto "${target.title}" eliminado de la caché.`);
      }
    } catch (err) {
      showToast(formatIpcError(err));
    }
  };

  const handleSavePreferences = async (next: StudioPreferences) => {
    const cacheDirChanged =
      (next.customCacheDir ?? null) !== (preferences.customCacheDir ?? null);
    setPreferences(next);
    setOpusPreset(next.defaultPreset);

    if (tauriAvailable) {
      try {
        const cleanedOutputDir = next.defaultOutputDir.trim() || null;
        await ipcClient.saveAppConfig({
          custom_engine_dir: customEnginePath.trim() || null,
          last_output_dir: cleanedOutputDir,
          custom_cache_dir: next.customCacheDir?.trim() || null,
          default_preset: next.defaultPreset,
        });
        const storage = await ipcClient.getStorageInfo();
        setResolvedCacheDir(storage.resolved_cache_dir);
        if (cacheDirChanged) {
          const recent = await ipcClient.listRecentProjects();
          setProjects(recent.map((r) => mapRecentSummaryToUi(r, storage.default_output_dir)));
          setActiveProjectId(null);
          showToast(t('toast.libraryDirUpdated'));
          return;
        }
      } catch (err) {
        showToast(formatIpcError(err));
      }
    }
    showToast(t('toast.prefsSaved'));
  };

  const handleAddChapterQuick = () => {
    if (!activeProject) return;
    setActiveTab('chapters');
    const nextChapter: ChapterItem = {
      id: `ch-quick-${Date.now()}`,
      startTime: '00:00:00',
      title: `Capítulo ${activeProject.chapters.length + 1}`,
      subchapters: [],
    };
    updateActiveProject((prev) => ({
      ...prev,
      chapters: [...prev.chapters, nextChapter],
    }));
  };

  const handleAddSkipQuick = () => {
    if (!activeProject) return;
    setActiveTab('skips');
    const nextSkip: SkipSegmentItem = {
      id: `sk-quick-${Date.now()}`,
      enabled: true,
      startTime: '00:00:00',
      endTime: formatMsToTime(Math.min(activeProject.durationMs, 20000)),
      category: 'sponsor',
      action: 'SKIP',
      reason: 'Segmento de omisión',
    };
    updateActiveProject((prev) => ({
      ...prev,
      skipSegments: [...prev.skipSegments, nextSkip],
    }));
  };

  const canExport = Boolean(activeProject) && validationIssues.length === 0 && enginesReady;

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#F7F7F5] dark:bg-[#121210] text-[#111110] dark:text-[#F3F2EE] transition-colors">
      <DesktopMenuBar
        hasActiveProject={Boolean(activeProject)}
        canExport={canExport}
        canDownloadRaw={Boolean(activeProject) && enginesReady}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onGoHome={() => {
          setActiveProjectId(null);
          setOverwriteConfirmPath(null);
        }}
        onCopyGeminiTemplate={handleCopyGeminiTemplate}
        onPasteJson={handlePasteFromClipboard}
        onDownloadRaw={handleDownloadRawCache}
        onExportMka={() => handleExportMka(false)}
        onOpenCacheFolder={handleOpenCacheFolder}
        onOpenOutputFolder={handleOpenOutputFolder}
        onAddChapter={handleAddChapterQuick}
        onAddSkipSegment={handleAddSkipQuick}
        onToggleChaptersViewMode={() =>
          setChaptersViewMode((m) => (m === 'list' ? 'timeline' : 'list'))
        }
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onOpenEnginesModal={() => setEnginesModalOpen(true)}
        onRescanEngines={handleRescanEngines}
        onOpenEnginesFolder={handleOpenEnginesFolder}
        onClearAllCache={() => setDeleteTarget('all')}
        onOpenPreferences={() => setPreferencesModalOpen(true)}
        onOpenAbout={() => setAboutModalOpen(true)}
      />

      <TopBar
        hasActiveProject={Boolean(activeProject)}
        ingestText={ingestText}
        onIngestTextChange={(v) => {
          setIngestText(v);
          if (ingestError) setIngestError(null);
        }}
        onPasteJson={handlePasteFromClipboard}
        onCopyGeminiTemplate={handleCopyGeminiTemplate}
        onAnalyze={handleAnalyze}
        isAnalyzing={isAnalyzing}
        projects={projects}
        activeProjectId={activeProjectId}
        onSelectProject={handleSelectProject}
        onGoHome={() => {
          setActiveProjectId(null);
          setOverwriteConfirmPath(null);
        }}
        onOpenCacheFolder={handleOpenCacheFolder}
        engines={engines}
        onOpenEnginesModal={() => setEnginesModalOpen(true)}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
      />

      {!tauriAvailable && (
        <div className="shrink-0 px-4 py-1.5 bg-[#EFF6FF] dark:bg-[#1E3A8A]/35 border-b border-[#BFDBFE] dark:border-[#1D4ED8]/40 text-center text-[11.5px] text-[#1E40AF] dark:text-[#93C5FD]">
          {t('preview.banner')}
        </div>
      )}

      {!activeProject ? (
        <EmptyWorkspace
          ingestText={ingestText}
          onIngestTextChange={(v) => {
            setIngestText(v);
            if (ingestError) setIngestError(null);
          }}
          onPasteJson={handlePasteFromClipboard}
          onImportOrderFile={handleImportOrderFile}
          onCopyGeminiTemplate={handleCopyGeminiTemplate}
          onAnalyze={handleAnalyze}
          isAnalyzing={isAnalyzing}
          ingestError={ingestError}
          projects={projects}
          onOpenProject={handleSelectProject}
          onRequestDeleteProject={(proj) => setDeleteTarget(proj)}
          onOpenCacheFolder={handleOpenCacheFolder}
          resolvedCacheDir={resolvedCacheDir}
          engines={engines}
          onOpenEnginesModal={() => setEnginesModalOpen(true)}
        />
      ) : (
        <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 max-w-[1440px] w-full mx-auto p-5 flex flex-col lg:flex-row gap-5 overflow-hidden">
            <IdentityCoverPane
              project={activeProject}
              onUpdateMetadata={(patch) =>
                updateActiveProject((prev) => ({
                  ...prev,
                  ...patch,
                }))
              }
              onUpdateCover={(nextCover) => {
                coverDirtyRef.current = true;
                updateActiveProject((prev) => ({ ...prev, cover: nextCover }));
              }}
              onRestoreYoutubeCover={handleRestoreYoutubeCover}
              onApplyCoverCrop={handleApplyCoverCrop}
              isApplyingCover={isApplyingCover}
            />

            <ChaptersSkipEditor
              project={activeProject}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              chaptersViewMode={chaptersViewMode}
              onChaptersViewModeChange={setChaptersViewMode}
              validationIssues={validationIssues}
              onUpdateChapters={(chapters) =>
                updateActiveProject((prev) => ({ ...prev, chapters }))
              }
              onUpdateSkipSegments={(skipSegments) =>
                updateActiveProject((prev) => ({ ...prev, skipSegments }))
              }
              onApplyOrderJson={handleApplyOrderJson}
              onCopyGeminiTemplate={handleCopyGeminiTemplate}
            />
          </div>

          <ExportBar
            project={activeProject}
            opusPreset={opusPreset}
            onOpusPresetChange={setOpusPreset}
            onOutputPathChange={(outputPath) =>
              updateActiveProject((prev) => ({ ...prev, outputPath }))
            }
            onPickExportFolder={handlePickExportFolderForProject}
            onDownloadRawCache={handleDownloadRawCache}
            onExportMka={handleExportMka}
            pipeline={pipeline}
            validationCount={validationIssues.length}
            enginesReady={enginesReady}
            onOpenEnginesModal={() => setEnginesModalOpen(true)}
            onOpenOutputFolder={handleOpenOutputFolder}
            overwriteConfirmPath={overwriteConfirmPath}
            onCancelOverwrite={() => setOverwriteConfirmPath(null)}
          />
        </main>
      )}

      {/* Dialogs */}
      <EnginesDialog
        open={enginesModalOpen}
        onClose={() => setEnginesModalOpen(false)}
        engines={engines}
        resolvedEnginesDir={resolvedEnginesDir}
        customPath={customEnginePath}
        onCustomPathChange={setCustomEnginePath}
        onApplyCustomPath={handleApplyCustomEnginePath}
        onOpenEnginesFolder={handleOpenEnginesFolder}
        onRescan={handleRescanEngines}
        isRescanning={isRescanningEngines}
        onDownloadEngines={handleDownloadEngines}
        isDownloadingEngines={isDownloadingEngines}
      />

      <PreferencesDialog
        open={preferencesModalOpen}
        preferences={preferences}
        resolvedCacheDir={resolvedCacheDir}
        onSave={handleSavePreferences}
        onClose={() => setPreferencesModalOpen(false)}
        onPickFolder={handlePickFolder}
        onOpenExportFolder={handleOpenDirectory}
        onOpenCacheFolder={handleOpenCacheFolder}
      />

      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        hasActiveProject={Boolean(activeProject)}
        canExport={canExport}
        theme={theme}
        onCopyGeminiTemplate={handleCopyGeminiTemplate}
        onPasteJson={handlePasteFromClipboard}
        onAnalyze={handleAnalyze}
        onAddChapter={handleAddChapterQuick}
        onAddSkipSegment={handleAddSkipQuick}
        onOpenEnginesModal={() => setEnginesModalOpen(true)}
        onOpenEnginesFolder={handleOpenEnginesFolder}
        onRescanEngines={handleRescanEngines}
        onOpenCacheFolder={handleOpenCacheFolder}
        onExportMka={() => handleExportMka(false)}
        onGoHome={() => {
          setActiveProjectId(null);
          setOverwriteConfirmPath(null);
        }}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onOpenPreferences={() => setPreferencesModalOpen(true)}
        onOpenAbout={() => setAboutModalOpen(true)}
      />

      <AboutDialog
        open={aboutModalOpen}
        resolvedCacheDir={resolvedCacheDir}
        onClose={() => setAboutModalOpen(false)}
        onCopyVersionInfo={async () => {
          const info = engines
            .map((e) => `${e.name}: ${e.available ? `${e.version ?? 'OK'} (${e.origin})` : 'no detectado'}`)
            .join('\n');
          try {
            await navigator.clipboard.writeText(
              `VozzBook Suite v0.2.0\nEsquema MKA: v1.0\n${info}`,
            );
            showToast('Información de versión copiada.');
          } catch {
            showToast('No se pudo copiar al portapapeles.');
          }
        }}
        onCopyGeminiTemplate={handleCopyGeminiTemplate}
        onOpenGithub={handleOpenGithub}
      />

      <ConfirmCacheDeleteDialog
        target={deleteTarget}
        resolvedCacheDir={resolvedCacheDir}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteCache}
      />

      {/* Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 right-5 z-50 px-3.5 py-2 rounded-xl bg-[#181816] dark:bg-[#F3F2EE] text-[#FFFFFF] dark:text-[#111110] text-[12px] font-medium shadow-lg border border-black/10 dark:border-white/10"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default App;
