import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  CornerDownRight,
  ListTree,
  Plus,
  Scissors,
  Wrench,
  X,
} from 'lucide-react';
import { SKIP_ACTIONS, SKIP_CATEGORIES } from '../data/mockProjects';
import type {
  ChapterItem,
  OrderJsonPayload,
  ProjectData,
  SkipAction,
  SkipCategory,
  SkipSegmentItem,
  ValidationIssue,
} from '../types/vozzbook';
import {
  computeTimeBalance,
  formatCutDuration,
  formatMsToTime,
  parseTimeToMs,
  projectToOrderJson,
} from '../utils/time';

export type StudioTab = 'chapters' | 'skips';
export type ChaptersViewMode = 'tree' | 'json';

interface ChaptersSkipEditorProps {
  project: ProjectData;
  activeTab: StudioTab;
  onTabChange: (tab: StudioTab) => void;
  viewMode: ChaptersViewMode;
  onViewModeChange: (mode: ChaptersViewMode) => void;
  validationIssues: ValidationIssue[];
  onAddChapter: () => void;
  onUpdateChapter: (chapterId: string, patch: Partial<ChapterItem>) => void;
  onDeleteChapter: (chapterId: string) => void;
  onAddSubchapter: (chapterId: string) => void;
  onUpdateSubchapter: (
    chapterId: string,
    subId: string,
    patch: { startTime?: string; title?: string },
  ) => void;
  onDeleteSubchapter: (chapterId: string, subId: string) => void;
  onAddSkipSegment: () => void;
  onUpdateSkipSegment: (segId: string, patch: Partial<SkipSegmentItem>) => void;
  onDeleteSkipSegment: (segId: string) => void;
  onApplyRawOrderJson: (payload: OrderJsonPayload) => void;
}

export function ChaptersSkipEditor({
  project,
  activeTab,
  onTabChange,
  viewMode,
  onViewModeChange,
  validationIssues,
  onAddChapter,
  onUpdateChapter,
  onDeleteChapter,
  onAddSubchapter,
  onUpdateSubchapter,
  onDeleteSubchapter,
  onAddSkipSegment,
  onUpdateSkipSegment,
  onDeleteSkipSegment,
  onApplyRawOrderJson,
}: ChaptersSkipEditorProps) {
  const [rawJsonText, setRawJsonText] = useState(() => projectToOrderJson(project));
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [jsonDirty, setJsonDirty] = useState(false);

  // Sync raw JSON text when switching to JSON view or when project changes externally
  useEffect(() => {
    if (!jsonDirty) {
      setRawJsonText(projectToOrderJson(project));
      setJsonError(null);
    }
  }, [project, jsonDirty]);

  const totalChapterEntries = project.chapters.reduce(
    (sum, ch) => sum + 1 + ch.subchapters.length,
    0,
  );
  const chapterIssues = validationIssues.filter(
    (i) => i.target === 'chapter' || i.target === 'subchapter',
  );
  const skipIssues = validationIssues.filter((i) => i.target === 'skip');
  const issueById = new Map(validationIssues.map((i) => [i.itemId, i]));

  const balance = computeTimeBalance(project.durationMs, project.skipSegments);

  const handleApplyJson = () => {
    try {
      let candidate = rawJsonText.trim();
      const fence = candidate.match(/```(?:json)?\s*([\s\S]*?)```/i);
      if (fence) candidate = fence[1].trim();
      const parsed = JSON.parse(candidate) as Partial<OrderJsonPayload>;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.chapters)) {
        setJsonError('El JSON debe contener un arreglo "chapters" válido.');
        return;
      }
      onApplyRawOrderJson({
        order_version: '1.0',
        source_url: parsed.source_url || project.sourceUrl,
        metadata: parsed.metadata,
        chapters: parsed.chapters,
        skip_segments: Array.isArray(parsed.skip_segments) ? parsed.skip_segments : [],
      });
      setJsonError(null);
      setJsonDirty(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sintaxis JSON incorrecta';
      setJsonError(`JSON inválido (${msg}). Tu texto se conserva intacto para corregirlo.`);
    }
  };

  return (
    <section
      data-zone="studio-editor"
      className="flex-1 min-w-0 flex flex-col bg-[#F7F7F5] dark:bg-[#141413] overflow-hidden"
    >
      {/* Top Tabs Header */}
      <div className="shrink-0 px-6 pt-3 bg-[#FFFFFF] dark:bg-[#1C1C1A] border-b border-[#E6E5E0] dark:border-[#2B2B27] flex items-center justify-between gap-4">
        <div role="tablist" aria-label="Editor de estructura del audiolibro" className="flex items-center gap-6">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'chapters'}
            onClick={() => onTabChange('chapters')}
            className={`relative pb-3 text-[13.5px] font-semibold transition-colors whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'chapters'
                ? 'text-[#181816] dark:text-[#F3F3F0]'
                : 'text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0]'
            }`}
          >
            <span>Capítulos y subcapítulos</span>
            <span className="font-mono tabular-nums text-[12px] font-normal text-[#8A8982]">
              ({totalChapterEntries})
            </span>
            {chapterIssues.length > 0 && (
              <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#B91C1C] dark:text-[#F87171]">
                <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span className="tabular-nums">{chapterIssues.length}</span>
              </span>
            )}
            {activeTab === 'chapters' && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1D4ED8] dark:bg-[#3B82F6] rounded-full" />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'skips'}
            onClick={() => onTabChange('skips')}
            className={`relative pb-3 text-[13.5px] font-semibold transition-colors whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'skips'
                ? 'text-[#181816] dark:text-[#F3F3F0]'
                : 'text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0]'
            }`}
          >
            <span>Omitir</span>
            <span className="font-mono tabular-nums text-[12px] font-normal text-[#8A8982]">
              ({project.skipSegments.length})
            </span>
            {skipIssues.length > 0 && (
              <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#B91C1C] dark:text-[#F87171]">
                <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span className="tabular-nums">{skipIssues.length}</span>
              </span>
            )}
            {activeTab === 'skips' && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1D4ED8] dark:bg-[#3B82F6] rounded-full" />
            )}
          </button>
        </div>

        {/* Context info on right of tab bar */}
        <div className="hidden sm:flex items-center gap-2 pb-2.5 text-[12px] text-[#8A8982] whitespace-nowrap">
          <span>Duración real</span>
          <span className="font-mono tabular-nums text-[#5C5B56] dark:text-[#A8A7A0]">
            {formatMsToTime(project.durationMs)}
          </span>
        </div>
      </div>

      {/* Tab Panel 1: Chapters & Subchapters */}
      {activeTab === 'chapters' && (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Toolbar */}
          <div className="shrink-0 px-6 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E5E0] dark:border-[#2B2B27] bg-[#F7F7F5] dark:bg-[#141413]">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onAddChapter}
                className="h-8 px-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#181816] dark:text-[#F3F3F0] bg-[#FFFFFF] dark:bg-[#1C1C1A] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>Añadir capítulo</span>
              </button>

              {chapterIssues.length > 0 && (
                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#B91C1C] dark:text-[#F87171]">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span>
                    {chapterIssues.length === 1
                      ? '1 fila con conflicto temporal'
                      : `${chapterIssues.length} filas con conflicto temporal`}
                  </span>
                </span>
              )}
            </div>

            {/* Segmented Switch: Árbol | JSON / Texto */}
            <div
              role="group"
              aria-label="Modo de edición de capítulos"
              className="inline-flex items-center p-0.5 bg-[#ECEBE6] dark:bg-[#232320] rounded-[8px] border border-[#E6E5E0] dark:border-[#2B2B27]"
            >
              <button
                type="button"
                onClick={() => onViewModeChange('tree')}
                className={`h-7 px-2.5 inline-flex items-center gap-1.5 text-[12px] font-medium rounded-[6px] transition-colors whitespace-nowrap ${
                  viewMode === 'tree'
                    ? 'bg-[#FFFFFF] dark:bg-[#1C1C1A] text-[#181816] dark:text-[#F3F3F0] shadow-xs'
                    : 'text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0]'
                }`}
              >
                <ListTree className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Árbol</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRawJsonText(projectToOrderJson(project));
                  setJsonDirty(false);
                  setJsonError(null);
                  onViewModeChange('json');
                }}
                className={`h-7 px-2.5 inline-flex items-center gap-1.5 text-[12px] font-medium rounded-[6px] transition-colors whitespace-nowrap ${
                  viewMode === 'json'
                    ? 'bg-[#FFFFFF] dark:bg-[#1C1C1A] text-[#181816] dark:text-[#F3F3F0] shadow-xs'
                    : 'text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0]'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>JSON / Texto</span>
              </button>
            </div>
          </div>

          {/* Tree View */}
          {viewMode === 'tree' ? (
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {project.chapters.length === 0 ? (
                <div className="bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[10px] p-10 text-center space-y-3">
                  <p className="text-[13.5px] font-medium text-[#181816] dark:text-[#F3F3F0]">
                    Aún no hay capítulos definidos
                  </p>
                  <p className="text-[12.5px] text-[#8A8982]">
                    Añade capítulos manualmente o pega una Orden JSON en la barra superior.
                  </p>
                  <button
                    type="button"
                    onClick={onAddChapter}
                    className="h-8 px-3.5 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-[8px] transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>Añadir primer capítulo</span>
                  </button>
                </div>
              ) : (
                <div className="bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[10px] divide-y divide-[#E6E5E0] dark:divide-[#2B2B27]">
                  {project.chapters.map((chapter) => {
                    const chIssue = issueById.get(chapter.id);
                    const hasSubs = chapter.subchapters.length > 0;

                    return (
                      <div key={chapter.id} data-chapter-id={chapter.id}>
                        {/* Parent chapter row */}
                        <div
                          className={`group px-3.5 py-2.5 transition-colors ${
                            chIssue
                              ? 'bg-[#B91C1C]/[0.05] dark:bg-[#F87171]/[0.09]'
                              : 'hover:bg-[#F7F7F5]/75 dark:hover:bg-[#232320]/55'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            {/* Collapse chevron */}
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateChapter(chapter.id, { collapsed: !chapter.collapsed })
                              }
                              disabled={!hasSubs}
                              aria-label={
                                chapter.collapsed ? 'Expandir subcapítulos' : 'Contraer subcapítulos'
                              }
                              className={`w-6 h-6 inline-flex items-center justify-center rounded-[6px] shrink-0 transition-colors ${
                                hasSubs
                                  ? 'text-[#5C5B56] dark:text-[#A8A7A0] hover:bg-[#ECEBE6] dark:hover:bg-[#2B2B27]'
                                  : 'text-transparent pointer-events-none'
                              }`}
                            >
                              {chapter.collapsed ? (
                                <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.6} />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.6} />
                              )}
                            </button>

                            {/* Monospace HH:MM:SS input */}
                            <input
                              type="text"
                              value={chapter.startTime}
                              onChange={(e) =>
                                onUpdateChapter(chapter.id, { startTime: e.target.value })
                              }
                              aria-label={`Inicio del capítulo ${chapter.title}`}
                              className={`w-[88px] h-8 px-2 font-mono tabular-nums text-[12.5px] rounded-[6px] border transition-colors shrink-0 focus:outline-none ${
                                chIssue
                                  ? 'border-[#B91C1C]/50 dark:border-[#F87171]/50 bg-[#FFFFFF] dark:bg-[#1C1C1A] text-[#B91C1C] dark:text-[#F87171] font-medium focus:border-[#B91C1C]'
                                  : 'border-transparent hover:border-[#E6E5E0] dark:hover:border-[#2B2B27] focus:border-[#1D4ED8] bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0]'
                              }`}
                            />

                            {/* Title inline input */}
                            <input
                              type="text"
                              value={chapter.title}
                              onChange={(e) =>
                                onUpdateChapter(chapter.id, { title: e.target.value })
                              }
                              placeholder="Título del capítulo"
                              aria-label="Título del capítulo"
                              className={`flex-1 min-w-0 h-8 px-2 text-[13.5px] font-medium rounded-[6px] border border-transparent hover:border-[#E6E5E0] dark:hover:border-[#2B2B27] focus:border-[#1D4ED8] focus:bg-[#FFFFFF] dark:focus:bg-[#141413] bg-transparent focus:outline-none transition-colors ${
                                chIssue
                                  ? 'text-[#991B1B] dark:text-[#FCA5A5]'
                                  : 'text-[#181816] dark:text-[#F3F3F0]'
                              }`}
                            />

                            {/* Row actions */}
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => onAddSubchapter(chapter.id)}
                                title="Añadir subcapítulo"
                                className="opacity-0 group-hover:opacity-100 focus:opacity-100 h-7 px-2 inline-flex items-center gap-1 text-[11.5px] font-medium text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0] hover:bg-[#ECEBE6] dark:hover:bg-[#2B2B27] rounded-[6px] transition-all whitespace-nowrap"
                              >
                                <Plus className="w-3 h-3" strokeWidth={1.6} />
                                <span className="hidden xl:inline">Subcapítulo</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => onDeleteChapter(chapter.id)}
                                aria-label={`Eliminar capítulo ${chapter.title}`}
                                title="Eliminar capítulo"
                                className="h-7 w-7 inline-flex items-center justify-center text-[#8A8982] hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-[#B91C1C]/[0.08] rounded-[6px] transition-colors"
                              >
                                <X className="w-3.5 h-3.5" strokeWidth={1.6} />
                              </button>
                            </div>
                          </div>

                          {/* Inline Validation Conflict Message (REQ-007) */}
                          {chIssue && (
                            <div className="mt-1.5 pl-8 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#B91C1C] dark:text-[#F87171]">
                              <div className="flex items-center gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                                <span>{chIssue.message}</span>
                              </div>
                              {chIssue.suggestedTime && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateChapter(chapter.id, {
                                      startTime: chIssue.suggestedTime!,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[11.5px] font-medium rounded-[6px] border border-[#B91C1C]/35 hover:bg-[#B91C1C]/10 transition-colors whitespace-nowrap"
                                >
                                  <Wrench className="w-3 h-3" strokeWidth={1.6} />
                                  <span>Ajustar a {chIssue.suggestedTime}</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Nested Subchapters */}
                        {!chapter.collapsed && hasSubs && (
                          <div className="border-t border-[#E6E5E0]/70 dark:border-[#2B2B27]/70 divide-y divide-[#E6E5E0]/60 dark:divide-[#2B2B27]/60 bg-[#F7F7F5]/45 dark:bg-[#141413]/45">
                            {chapter.subchapters.map((sub) => {
                              const subIssue = issueById.get(sub.id);
                              return (
                                <div
                                  key={sub.id}
                                  data-subchapter-id={sub.id}
                                  className={`px-3.5 py-2 pl-10 transition-colors ${
                                    subIssue
                                      ? 'bg-[#B91C1C]/[0.05] dark:bg-[#F87171]/[0.09]'
                                      : 'hover:bg-[#F1F0EC]/65 dark:hover:bg-[#232320]/60'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <CornerDownRight
                                      className="w-3.5 h-3.5 text-[#8A8982] shrink-0"
                                      strokeWidth={1.5}
                                    />
                                    <input
                                      type="text"
                                      value={sub.startTime}
                                      onChange={(e) =>
                                        onUpdateSubchapter(chapter.id, sub.id, {
                                          startTime: e.target.value,
                                        })
                                      }
                                      aria-label={`Inicio del subcapítulo ${sub.title}`}
                                      className={`w-[84px] h-7 px-2 font-mono tabular-nums text-[12px] rounded-[6px] border transition-colors shrink-0 focus:outline-none ${
                                        subIssue
                                          ? 'border-[#B91C1C]/50 bg-[#FFFFFF] dark:bg-[#1C1C1A] text-[#B91C1C] dark:text-[#F87171]'
                                          : 'border-transparent hover:border-[#E6E5E0] dark:hover:border-[#2B2B27] focus:border-[#1D4ED8] bg-[#FFFFFF] dark:bg-[#1C1C1A] text-[#5C5B56] dark:text-[#A8A7A0]'
                                      }`}
                                    />
                                    <input
                                      type="text"
                                      value={sub.title}
                                      onChange={(e) =>
                                        onUpdateSubchapter(chapter.id, sub.id, {
                                          title: e.target.value,
                                        })
                                      }
                                      placeholder="Título del subcapítulo"
                                      aria-label="Título del subcapítulo"
                                      className="flex-1 min-w-0 h-7 px-2 text-[13px] text-[#3E3D39] dark:text-[#D5D4CD] bg-transparent rounded-[6px] border border-transparent hover:border-[#E6E5E0] dark:hover:border-[#2B2B27] focus:border-[#1D4ED8] focus:bg-[#FFFFFF] dark:focus:bg-[#141413] focus:outline-none transition-colors"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => onDeleteSubchapter(chapter.id, sub.id)}
                                      aria-label={`Eliminar subcapítulo ${sub.title}`}
                                      title="Eliminar subcapítulo"
                                      className="h-7 w-7 inline-flex items-center justify-center text-[#8A8982] hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-[#B91C1C]/[0.08] rounded-[6px] transition-colors shrink-0"
                                    >
                                      <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                                    </button>
                                  </div>

                                  {subIssue && (
                                    <div className="mt-1.5 pl-6 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#B91C1C] dark:text-[#F87171]">
                                      <div className="flex items-center gap-1.5">
                                        <AlertTriangle
                                          className="w-3.5 h-3.5 shrink-0"
                                          strokeWidth={1.75}
                                        />
                                        <span>{subIssue.message}</span>
                                      </div>
                                      {subIssue.suggestedTime && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onUpdateSubchapter(chapter.id, sub.id, {
                                              startTime: subIssue.suggestedTime!,
                                            })
                                          }
                                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-[6px] border border-[#B91C1C]/35 hover:bg-[#B91C1C]/10 transition-colors"
                                        >
                                          <Wrench className="w-3 h-3" strokeWidth={1.6} />
                                          <span>Ajustar a {subIssue.suggestedTime}</span>
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* JSON / Text Raw Editor View */
            <div className="flex-1 min-h-0 flex flex-col px-6 py-4 gap-3">
              {jsonError && (
                <div
                  role="alert"
                  className="shrink-0 flex items-start gap-2.5 px-3.5 py-2.5 rounded-[8px] bg-[#B91C1C]/[0.06] dark:bg-[#F87171]/[0.10] border border-[#B91C1C]/30 text-[#B91C1C] dark:text-[#F87171] text-[12.5px]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.6} />
                  <span>{jsonError}</span>
                </div>
              )}

              <textarea
                value={rawJsonText}
                onChange={(e) => {
                  setRawJsonText(e.target.value);
                  setJsonDirty(true);
                }}
                spellCheck={false}
                aria-label="Editor JSON crudo de capítulos y segmentos a omitir"
                className="flex-1 min-h-[260px] w-full resize-none font-mono text-[12.5px] leading-[1.6] p-4 bg-[#FFFFFF] dark:bg-[#1C1C1A] text-[#181816] dark:text-[#F3F3F0] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[10px] focus:outline-none focus:border-[#1D4ED8] dark:focus:border-[#3B82F6]"
              />

              <div className="shrink-0 flex items-center justify-between gap-3">
                <span className="text-[12px] text-[#8A8982]">
                  Formato compatible con <code className="font-mono">order_version: "1.0"</code>.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRawJsonText(projectToOrderJson(project));
                      setJsonDirty(false);
                      setJsonError(null);
                    }}
                    className="h-8 px-3 text-[12px] font-medium text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0] rounded-[8px] transition-colors"
                  >
                    Restablecer
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyJson}
                    className="h-8 px-3.5 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-[8px] transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Aplicar cambios JSON</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab Panel 2: Skip Segments (REQ-010) */}
      {activeTab === 'skips' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="shrink-0 px-6 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E5E0] dark:border-[#2B2B27] bg-[#F7F7F5] dark:bg-[#141413]">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onAddSkipSegment}
                className="h-8 px-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#181816] dark:text-[#F3F3F0] bg-[#FFFFFF] dark:bg-[#1C1C1A] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>Añadir segmento a omitir</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-[12px] text-[#5C5B56] dark:text-[#A8A7A0]">
              <Scissors className="w-3.5 h-3.5 text-[#8A8982]" strokeWidth={1.5} />
              <span>
                Corte físico activo:{' '}
                <strong className="font-mono tabular-nums text-[#181816] dark:text-[#F3F3F0]">
                  {balance.totalCutMs > 0 ? formatCutDuration(balance.totalCutMs) : '00:00'}
                </strong>
              </span>
              {balance.mergedIntervals.length < balance.activeCount && (
                <span className="text-[#8A8982]">
                  · {balance.mergedIntervals.length} bloque(s) tras fusión
                </span>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
            {project.skipSegments.length === 0 ? (
              <div className="bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[10px] p-10 text-center space-y-3">
                <p className="text-[13.5px] font-medium text-[#181816] dark:text-[#F3F3F0]">
                  Sin segmentos marcados para omitir
                </p>
                <p className="text-[12.5px] text-[#8A8982]">
                  Marca bloques de autopromoción, patrocinadores o cierres para recortarlos
                  físicamente en el .mka final.
                </p>
                <button
                  type="button"
                  onClick={onAddSkipSegment}
                  className="h-8 px-3.5 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-[8px] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span>Añadir segmento</span>
                </button>
              </div>
            ) : (
              <div className="bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[10px] divide-y divide-[#E6E5E0] dark:divide-[#2B2B27]">
                {project.skipSegments.map((seg) => {
                  const issue = issueById.get(seg.id);
                  const startMs = parseTimeToMs(seg.startTime);
                  const endMs = parseTimeToMs(seg.endTime);
                  const deltaMs =
                    startMs !== null && endMs !== null && endMs > startMs ? endMs - startMs : 0;

                  return (
                    <div
                      key={seg.id}
                      data-skip-id={seg.id}
                      className={`p-4 space-y-2.5 transition-colors ${
                        issue
                          ? 'bg-[#B91C1C]/[0.05] dark:bg-[#F87171]/[0.09]'
                          : !seg.enabled
                            ? 'opacity-65'
                            : 'hover:bg-[#F7F7F5]/60 dark:hover:bg-[#232320]/45'
                      }`}
                    >
                      {/* Row 1: Checkbox + Time range + Duration + Category + Action + Delete */}
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <label className="inline-flex items-center cursor-pointer">
                            <input
                              type="checkbox"
                              checked={seg.enabled}
                              onChange={(e) =>
                                onUpdateSkipSegment(seg.id, { enabled: e.target.checked })
                              }
                              aria-label="Activar corte físico de este segmento"
                              className="w-4 h-4 rounded-[4px] accent-[#1D4ED8] cursor-pointer"
                            />
                          </label>

                          <div className="inline-flex items-center gap-1.5">
                            <input
                              type="text"
                              value={seg.startTime}
                              onChange={(e) =>
                                onUpdateSkipSegment(seg.id, { startTime: e.target.value })
                              }
                              aria-label="Inicio del segmento a omitir"
                              className="w-[86px] h-8 px-2 font-mono tabular-nums text-[12.5px] bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                            />
                            <ArrowRight
                              className="w-3.5 h-3.5 text-[#8A8982] shrink-0"
                              strokeWidth={1.5}
                            />
                            <input
                              type="text"
                              value={seg.endTime}
                              onChange={(e) =>
                                onUpdateSkipSegment(seg.id, { endTime: e.target.value })
                              }
                              aria-label="Fin del segmento a omitir"
                              className="w-[86px] h-8 px-2 font-mono tabular-nums text-[12.5px] bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                            />
                          </div>

                          <span
                            className={`font-mono tabular-nums text-[12px] font-medium ${
                              seg.enabled && deltaMs > 0
                                ? 'text-[#B45309] dark:text-[#FBBF24]'
                                : 'text-[#8A8982]'
                            }`}
                          >
                            ({deltaMs > 0 ? formatCutDuration(deltaMs) : '00:00'})
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <label className="inline-flex items-center gap-1.5 text-[12px] text-[#5C5B56] dark:text-[#A8A7A0]">
                            <span>Categoría</span>
                            <select
                              value={seg.category}
                              onChange={(e) =>
                                onUpdateSkipSegment(seg.id, {
                                  category: e.target.value as SkipCategory,
                                })
                              }
                              className="h-8 px-2 font-mono text-[12px] bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                            >
                              {SKIP_CATEGORIES.map((cat) => (
                                <option key={cat.value} value={cat.value}>
                                  {cat.label}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="inline-flex items-center gap-1.5 text-[12px] text-[#5C5B56] dark:text-[#A8A7A0]">
                            <span>Acción</span>
                            <select
                              value={seg.action}
                              onChange={(e) =>
                                onUpdateSkipSegment(seg.id, {
                                  action: e.target.value as SkipAction,
                                })
                              }
                              className="h-8 px-2 font-mono text-[12px] bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[6px] focus:outline-none focus:border-[#1D4ED8]"
                            >
                              {SKIP_ACTIONS.map((act) => (
                                <option key={act.value} value={act.value}>
                                  {act.label}
                                </option>
                              ))}
                            </select>
                          </label>

                          <button
                            type="button"
                            onClick={() => onDeleteSkipSegment(seg.id)}
                            aria-label="Eliminar segmento a omitir"
                            title="Eliminar segmento"
                            className="h-8 w-8 inline-flex items-center justify-center text-[#8A8982] hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-[#B91C1C]/[0.08] rounded-[6px] transition-colors shrink-0"
                          >
                            <X className="w-3.5 h-3.5" strokeWidth={1.6} />
                          </button>
                        </div>
                      </div>

                      {/* Row 2: Reason input */}
                      <div className="pl-6.5 flex items-center gap-2">
                        <span className="text-[12px] text-[#8A8982] shrink-0">Motivo</span>
                        <input
                          type="text"
                          value={seg.reason}
                          onChange={(e) =>
                            onUpdateSkipSegment(seg.id, { reason: e.target.value })
                          }
                          placeholder="Describe brevemente por qué se omite este bloque…"
                          className="flex-1 min-w-0 h-8 px-2.5 text-[13px] bg-transparent hover:bg-[#F7F7F5] dark:hover:bg-[#141413] focus:bg-[#F7F7F5] dark:focus:bg-[#141413] text-[#181816] dark:text-[#F3F3F0] border border-transparent hover:border-[#E6E5E0] dark:hover:border-[#2B2B27] focus:border-[#1D4ED8] rounded-[6px] focus:outline-none transition-colors"
                        />
                      </div>

                      {/* Inline error if invalid range */}
                      {issue && (
                        <div className="pl-6.5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#B91C1C] dark:text-[#F87171]">
                          <div className="flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                            <span>{issue.message}</span>
                          </div>
                          {issue.suggestedTime && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSkipSegment(seg.id, { endTime: issue.suggestedTime! })
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11.5px] font-medium rounded-[6px] border border-[#B91C1C]/35 hover:bg-[#B91C1C]/10 transition-colors"
                            >
                              <Wrench className="w-3 h-3" strokeWidth={1.6} />
                              <span>Ajustar fin a {issue.suggestedTime}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <p className="text-[12px] text-[#8A8982] px-1">
              Los bloques contiguos o solapados marcados para corte físico se fusionan
              automáticamente antes de recalcular los tiempos de capítulos en el archivo{' '}
              <code className="font-mono">.mka</code> final.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
