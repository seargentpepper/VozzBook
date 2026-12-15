import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  CornerDownRight,
  LayoutList,
  ListTree,
  Plus,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { SKIP_ACTIONS, SKIP_CATEGORIES } from '../lib/constants';
import type {
  ChapterItem,
  OrderJsonPayload,
  ProjectData,
  SkipAction,
  SkipCategory,
  SkipSegmentItem,
  SubchapterItem,
  ValidationIssue,
} from '../types/vozzbook';
import {
  formatCutDuration,
  formatMsToTime,
  parseTimeToMs,
  projectToOrderJson,
} from '../utils/time';

export type WorkspaceTab = 'chapters' | 'skips' | 'json';

interface ChaptersSkipEditorProps {
  project: ProjectData;
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  chaptersViewMode: 'list' | 'timeline';
  onChaptersViewModeChange: (mode: 'list' | 'timeline') => void;
  validationIssues: ValidationIssue[];
  onUpdateChapters: (chapters: ChapterItem[]) => void;
  onUpdateSkipSegments: (segments: SkipSegmentItem[]) => void;
  onApplyOrderJson: (payload: OrderJsonPayload) => void;
  onCopyGeminiTemplate: () => void;
}

export function ChaptersSkipEditor({
  project,
  activeTab,
  onTabChange,
  chaptersViewMode,
  onChaptersViewModeChange,
  validationIssues,
  onUpdateChapters,
  onUpdateSkipSegments,
  onApplyOrderJson,
  onCopyGeminiTemplate,
}: ChaptersSkipEditorProps) {
  const { t } = useI18n();
  const [jsonDraft, setJsonDraft] = useState(() => projectToOrderJson(project));
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [jsonCopied, setJsonCopied] = useState(false);

  const chapterIssuesCount = validationIssues.filter(
    (i) => i.target === 'chapter' || i.target === 'subchapter',
  ).length;
  const skipIssuesCount = validationIssues.filter((i) => i.target === 'skip').length;
  const activeSkipsCount = project.skipSegments.filter((s) => s.enabled).length;

  useEffect(() => {
    if (activeTab === 'json') {
      setJsonDraft(projectToOrderJson(project));
      setJsonError(null);
    }
  }, [activeTab, project]);

  const getIssue = (itemId: string) => validationIssues.find((i) => i.itemId === itemId);

  const handleToggleCollapse = (chapterId: string) => {
    onUpdateChapters(
      project.chapters.map((ch) =>
        ch.id === chapterId ? { ...ch, collapsed: !ch.collapsed } : ch,
      ),
    );
  };

  const handleUpdateChapter = (chapterId: string, patch: Partial<ChapterItem>) => {
    onUpdateChapters(
      project.chapters.map((ch) => (ch.id === chapterId ? { ...ch, ...patch } : ch)),
    );
  };

  const handleAddChapter = () => {
    const last = project.chapters[project.chapters.length - 1];
    const lastMs = last ? (parseTimeToMs(last.startTime) ?? 0) : -300000;
    const nextMs = Math.min(project.durationMs, Math.max(0, lastMs + 300000));
    const nextChapter: ChapterItem = {
      id: `ch-${Date.now()}`,
      startTime: project.chapters.length === 0 ? '00:00:00' : formatMsToTime(nextMs),
      title: `Capítulo ${project.chapters.length + 1}`,
      subchapters: [],
    };
    onUpdateChapters([...project.chapters, nextChapter]);
  };

  const handleDeleteChapter = (chapterId: string) => {
    onUpdateChapters(project.chapters.filter((ch) => ch.id !== chapterId));
  };

  const handleAddSubchapter = (chapterId: string) => {
    onUpdateChapters(
      project.chapters.map((ch) => {
        if (ch.id !== chapterId) return ch;
        const baseMs = parseTimeToMs(ch.startTime) ?? 0;
        const lastSub = ch.subchapters[ch.subchapters.length - 1];
        const lastSubMs = lastSub ? (parseTimeToMs(lastSub.startTime) ?? baseMs) : baseMs;
        const nextSubMs = Math.min(project.durationMs, lastSubMs + 60000);
        const newSub: SubchapterItem = {
          id: `sub-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          startTime: formatMsToTime(nextSubMs),
          title: `Sección ${ch.subchapters.length + 1}`,
        };
        return {
          ...ch,
          collapsed: false,
          subchapters: [...ch.subchapters, newSub],
        };
      }),
    );
  };

  const handleUpdateSubchapter = (
    chapterId: string,
    subId: string,
    patch: Partial<SubchapterItem>,
  ) => {
    onUpdateChapters(
      project.chapters.map((ch) => {
        if (ch.id !== chapterId) return ch;
        return {
          ...ch,
          subchapters: ch.subchapters.map((sub) => (sub.id === subId ? { ...sub, ...patch } : sub)),
        };
      }),
    );
  };

  const handleDeleteSubchapter = (chapterId: string, subId: string) => {
    onUpdateChapters(
      project.chapters.map((ch) =>
        ch.id === chapterId
          ? { ...ch, subchapters: ch.subchapters.filter((s) => s.id !== subId) }
          : ch,
      ),
    );
  };

  const handleAddSkip = () => {
    const seg: SkipSegmentItem = {
      id: `sk-${Date.now()}`,
      enabled: true,
      startTime: '00:00:00',
      endTime: formatMsToTime(Math.min(project.durationMs, 20000)),
      category: 'sponsor',
      action: 'SKIP',
      reason: 'Segmento de omisión',
    };
    onUpdateSkipSegments([...project.skipSegments, seg]);
  };

  const handleUpdateSkip = (skipId: string, patch: Partial<SkipSegmentItem>) => {
    onUpdateSkipSegments(
      project.skipSegments.map((seg) => (seg.id === skipId ? { ...seg, ...patch } : seg)),
    );
  };

  const handleDeleteSkip = (skipId: string) => {
    onUpdateSkipSegments(project.skipSegments.filter((seg) => seg.id !== skipId));
  };

  const handleApplyJson = () => {
    try {
      const parsed = JSON.parse(jsonDraft) as Partial<OrderJsonPayload>;
      if (parsed.order_version !== '1.0' || !parsed.source_url) {
        setJsonError(t('editor.jsonInvalidOrder'));
        return;
      }
      onApplyOrderJson({
        order_version: '1.0',
        source_url: parsed.source_url,
        media: parsed.media ?? parsed.metadata,
        chapters: Array.isArray(parsed.chapters) ? parsed.chapters : [],
        skip_segments: Array.isArray(parsed.skip_segments) ? parsed.skip_segments : [],
      });
      setJsonError(null);
    } catch {
      setJsonError(t('editor.jsonSyntaxError'));
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonDraft);
      setJsonCopied(true);
      setTimeout(() => setJsonCopied(false), 1800);
    } catch {
      setJsonError('No se pudo acceder al portapapeles.');
    }
  };

  return (
    <section className="flex-1 min-w-0 bg-[#FFFFFF] dark:bg-[#191917] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-2xl flex flex-col overflow-hidden">
      {/* Header Tabs */}
      <div className="px-5 py-3 border-b border-[#E6E5E0] dark:border-[#2B2B27] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-[#F1F0EC] dark:bg-[#232320] p-1 rounded-xl">
          <button
            type="button"
            onClick={() => onTabChange('chapters')}
            className={`h-7 px-3 inline-flex items-center gap-1.5 text-[12px] font-medium rounded-lg transition-colors ${
              activeTab === 'chapters'
                ? 'bg-[#FFFFFF] dark:bg-[#191917] text-[#111110] dark:text-[#F3F2EE] shadow-2xs'
                : 'text-[#5C5B55] dark:text-[#A3A29B] hover:text-[#111110] dark:hover:text-[#F3F2EE]'
            }`}
          >
            <ListTree className="w-3.5 h-3.5" />
            <span>{t('editor.chaptersTab', { count: project.chapters.length })}</span>
            {chapterIssuesCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-[#FEE2E2] text-[#B91C1C] dark:bg-[#7F1D1D]/50 dark:text-[#FCA5A5]">
                {chapterIssuesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onTabChange('skips')}
            className={`h-7 px-3 inline-flex items-center gap-1.5 text-[12px] font-medium rounded-lg transition-colors ${
              activeTab === 'skips'
                ? 'bg-[#FFFFFF] dark:bg-[#191917] text-[#111110] dark:text-[#F3F2EE] shadow-2xs'
                : 'text-[#5C5B55] dark:text-[#A3A29B] hover:text-[#111110] dark:hover:text-[#F3F2EE]'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>
              {t('editor.skipsTab', {
                active: activeSkipsCount,
                total: project.skipSegments.length,
              })}
            </span>
            {skipIssuesCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-[#FEE2E2] text-[#B91C1C] dark:bg-[#7F1D1D]/50 dark:text-[#FCA5A5]">
                {skipIssuesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onTabChange('json')}
            className={`h-7 px-3 inline-flex items-center gap-1.5 text-[12px] font-medium rounded-lg transition-colors ${
              activeTab === 'json'
                ? 'bg-[#FFFFFF] dark:bg-[#191917] text-[#111110] dark:text-[#F3F2EE] shadow-2xs'
                : 'text-[#5C5B55] dark:text-[#A3A29B] hover:text-[#111110] dark:hover:text-[#F3F2EE]'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>{t('editor.jsonTab')}</span>
          </button>
        </div>

        {/* Context Toolbar */}
        {activeTab === 'chapters' && (
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-[#F1F0EC] dark:bg-[#232320] p-0.5 rounded-lg border border-[#E6E5E0] dark:border-[#32322D]">
              <button
                type="button"
                onClick={() => onChaptersViewModeChange('list')}
                className={`h-6 px-2 inline-flex items-center gap-1 text-[11px] font-medium rounded-md transition-colors ${
                  chaptersViewMode === 'list'
                    ? 'bg-[#FFFFFF] dark:bg-[#191917] text-[#111110] dark:text-[#F3F2EE] shadow-2xs'
                    : 'text-[#8A8982]'
                }`}
              >
                <LayoutList className="w-3 h-3" />
                <span>{t('editor.listView')}</span>
              </button>
              <button
                type="button"
                onClick={() => onChaptersViewModeChange('timeline')}
                className={`h-6 px-2 inline-flex items-center gap-1 text-[11px] font-medium rounded-md transition-colors ${
                  chaptersViewMode === 'timeline'
                    ? 'bg-[#FFFFFF] dark:bg-[#191917] text-[#111110] dark:text-[#F3F2EE] shadow-2xs'
                    : 'text-[#8A8982]'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>{t('editor.timelineView')}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddChapter}
              className="h-7 px-2.5 inline-flex items-center gap-1 text-[12px] font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('editor.addChapter')}</span>
            </button>
          </div>
        )}

        {activeTab === 'skips' && (
          <button
            type="button"
            onClick={handleAddSkip}
            className="h-7 px-2.5 inline-flex items-center gap-1 text-[12px] font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] rounded-lg transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('editor.addSkip')}</span>
          </button>
        )}

        {activeTab === 'json' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCopyGeminiTemplate}
              className="h-7 px-2.5 inline-flex items-center gap-1 text-[11.5px] font-medium text-[#1D4ED8] dark:text-[#60A5FA] bg-[#EFF6FF] dark:bg-[#1E3A8A]/30 border border-[#BFDBFE] dark:border-[#1D4ED8]/50 rounded-lg transition-colors"
            >
              <Sparkles className="w-3 h-3" />
              <span>{t('topbar.geminiBtn')}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyJson}
              className="h-7 px-2.5 inline-flex items-center gap-1 text-[11.5px] font-medium text-[#111110] dark:text-[#E7E6E2] bg-[#F7F7F5] dark:bg-[#232320] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg transition-colors"
            >
              {jsonCopied ? <Check className="w-3 h-3 text-[#15803D]" /> : <Copy className="w-3 h-3" />}
              <span>{jsonCopied ? t('editor.copied') : t('editor.copyJson')}</span>
            </button>
            <button
              type="button"
              onClick={handleApplyJson}
              className="h-7 px-2.5 inline-flex items-center gap-1 text-[11.5px] font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
            >
              <span>{t('editor.applyChanges')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5">
        {activeTab === 'chapters' && (
          <div className="space-y-4">
            {/* Proportional Timeline Strip */}
            {chaptersViewMode === 'timeline' && project.durationMs > 0 && (
              <div className="p-4 rounded-xl bg-[#F7F7F5] dark:bg-[#141412] border border-[#E6E5E0] dark:border-[#2B2B27] space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-[#8A8982]">
                  <span>{t('editor.timelineHintLeft', { end: formatMsToTime(project.durationMs) })}</span>
                  <span>{t('editor.timelineHintRight')}</span>
                </div>
                <div className="relative h-9 w-full rounded-lg bg-[#FFFFFF] dark:bg-[#1E1E1C] border border-[#E6E5E0] dark:border-[#32322D] overflow-hidden">
                  {project.chapters.map((ch) => {
                    const ms = parseTimeToMs(ch.startTime);
                    if (ms === null || ms > project.durationMs) return null;
                    const leftPct = (ms / project.durationMs) * 100;
                    return (
                      <div
                        key={ch.id}
                        style={{ left: `${leftPct}%` }}
                        title={`${ch.startTime} — ${ch.title}`}
                        className="absolute top-0 bottom-0 w-0.5 bg-[#1D4ED8] dark:bg-[#60A5FA]"
                      />
                    );
                  })}
                  {project.skipSegments
                    .filter((s) => s.enabled)
                    .map((seg) => {
                      const startMs = parseTimeToMs(seg.startTime);
                      const endMs = parseTimeToMs(seg.endTime);
                      if (startMs === null || endMs === null || endMs <= startMs) return null;
                      const leftPct = Math.max(0, (startMs / project.durationMs) * 100);
                      const widthPct = Math.max(
                        0.6,
                        ((Math.min(endMs, project.durationMs) - startMs) / project.durationMs) * 100,
                      );
                      return (
                        <div
                          key={seg.id}
                          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                          title={`Omisión ${seg.category}: ${seg.startTime} - ${seg.endTime}`}
                          className="absolute top-1 bottom-1 rounded-xs bg-[#F59E0B]/45 border border-[#D97706]/60"
                        />
                      );
                    })}
                </div>
              </div>
            )}

            {project.chapters.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D6D4CC] dark:border-[#34342E] p-8 text-center space-y-2">
                <p className="text-[13px] font-medium text-[#5C5B55] dark:text-[#A3A29B]">
                  {t('editor.noChapters')}
                </p>
                <p className="text-[12px] text-[#8A8982]">
                  {t('editor.noChaptersHint')}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {project.chapters.map((chapter, idx) => {
                  const issue = getIssue(chapter.id);
                  return (
                    <div
                      key={chapter.id}
                      className={`rounded-xl border transition-colors ${
                        issue
                          ? 'bg-[#FEF2F2]/60 dark:bg-[#2C1515]/40 border-[#FECACA] dark:border-[#7F1D1D]'
                          : 'bg-[#F7F7F5]/60 dark:bg-[#141412]/70 border-[#E6E5E0] dark:border-[#2B2B27]'
                      }`}
                    >
                      <div className="px-3 py-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleCollapse(chapter.id)}
                          aria-label={chapter.collapsed ? 'Expandir capítulo' : 'Contraer capítulo'}
                          className="p-1 text-[#8A8982] hover:text-[#111110] dark:hover:text-[#F3F2EE] rounded-md"
                        >
                          {chapter.collapsed ? (
                            <ChevronRight className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <span className="w-6 text-[11px] font-mono text-[#8A8982] tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>

                        <input
                          type="text"
                          value={chapter.startTime}
                          onChange={(e) =>
                            handleUpdateChapter(chapter.id, { startTime: e.target.value })
                          }
                          aria-label="Inicio del capítulo"
                          className="w-[86px] h-7 px-2 text-[12px] font-mono tabular-nums bg-[#FFFFFF] dark:bg-[#1E1E1C] border border-[#E6E5E0] dark:border-[#32322D] rounded-md text-[#111110] dark:text-[#F3F2EE] focus:outline-none focus:border-[#1D4ED8]"
                        />

                        <input
                          type="text"
                          value={chapter.title}
                          onChange={(e) =>
                            handleUpdateChapter(chapter.id, { title: e.target.value })
                          }
                          placeholder="Título del capítulo"
                          aria-label="Título del capítulo"
                          className="flex-1 min-w-0 h-7 px-2.5 text-[12.5px] font-medium bg-[#FFFFFF] dark:bg-[#1E1E1C] border border-[#E6E5E0] dark:border-[#32322D] rounded-md text-[#111110] dark:text-[#F3F2EE] focus:outline-none focus:border-[#1D4ED8]"
                        />

                        <button
                          type="button"
                          onClick={() => handleAddSubchapter(chapter.id)}
                          title="Añadir subcapítulo"
                          className="h-7 px-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#5C5B55] dark:text-[#A3A29B] hover:text-[#111110] dark:hover:text-[#F3F2EE] hover:bg-[#E6E5E0]/60 dark:hover:bg-[#2B2B27] rounded-md transition-colors"
                        >
                          <Plus className="w-3 h-3" />
                          <span className="hidden sm:inline">{t('editor.subBtn')}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteChapter(chapter.id)}
                          title="Eliminar capítulo"
                          className="p-1.5 text-[#8A8982] hover:text-[#B91C1C] dark:hover:text-[#FCA5A5] rounded-md transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {issue && (
                        <div className="px-4 pb-2.5 flex items-center justify-between gap-2 text-[11.5px] text-[#B91C1C] dark:text-[#FCA5A5]">
                          <span className="inline-flex items-center gap-1.5">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            {issue.message}
                          </span>
                          {issue.suggestedTime && (
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateChapter(chapter.id, { startTime: issue.suggestedTime })
                              }
                              className="px-2 py-0.5 rounded-md bg-[#FEE2E2] dark:bg-[#7F1D1D]/60 font-mono text-[11px] hover:underline"
                            >
                              Ajustar a {issue.suggestedTime}
                            </button>
                          )}
                        </div>
                      )}

                      {!chapter.collapsed && chapter.subchapters.length > 0 && (
                        <div className="pl-11 pr-3 pb-3 space-y-1.5">
                          {chapter.subchapters.map((sub) => {
                            const subIssue = getIssue(sub.id);
                            return (
                              <div key={sub.id} className="space-y-1">
                                <div className="flex items-center gap-2">
                                  <CornerDownRight className="w-3.5 h-3.5 text-[#8A8982] shrink-0" />
                                  <input
                                    type="text"
                                    value={sub.startTime}
                                    onChange={(e) =>
                                      handleUpdateSubchapter(chapter.id, sub.id, {
                                        startTime: e.target.value,
                                      })
                                    }
                                    aria-label="Inicio del subcapítulo"
                                    className="w-[82px] h-6.5 px-2 text-[11.5px] font-mono tabular-nums bg-[#FFFFFF] dark:bg-[#1E1E1C] border border-[#E6E5E0] dark:border-[#32322D] rounded-md text-[#111110] dark:text-[#F3F2EE] focus:outline-none focus:border-[#1D4ED8]"
                                  />
                                  <input
                                    type="text"
                                    value={sub.title}
                                    onChange={(e) =>
                                      handleUpdateSubchapter(chapter.id, sub.id, {
                                        title: e.target.value,
                                      })
                                    }
                                    placeholder="Subcapítulo"
                                    aria-label="Título del subcapítulo"
                                    className="flex-1 min-w-0 h-6.5 px-2 text-[12px] bg-[#FFFFFF] dark:bg-[#1E1E1C] border border-[#E6E5E0] dark:border-[#32322D] rounded-md text-[#111110] dark:text-[#F3F2EE] focus:outline-none focus:border-[#1D4ED8]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSubchapter(chapter.id, sub.id)}
                                    title="Eliminar subcapítulo"
                                    className="p-1 text-[#8A8982] hover:text-[#B91C1C] dark:hover:text-[#FCA5A5] rounded-md"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                                {subIssue && (
                                  <div className="pl-5 flex items-center justify-between gap-2 text-[11px] text-[#B91C1C] dark:text-[#FCA5A5]">
                                    <span>{subIssue.message}</span>
                                    {subIssue.suggestedTime && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleUpdateSubchapter(chapter.id, sub.id, {
                                            startTime: subIssue.suggestedTime,
                                          })
                                        }
                                        className="font-mono hover:underline"
                                      >
                                        Ajustar a {subIssue.suggestedTime}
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
        )}

        {activeTab === 'skips' && (
          <div className="space-y-2.5">
            {project.skipSegments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D6D4CC] dark:border-[#34342E] p-8 text-center space-y-2">
                <p className="text-[13px] font-medium text-[#5C5B55] dark:text-[#A3A29B]">
                  {t('editor.noSkips')}
                </p>
                <p className="text-[12px] text-[#8A8982]">
                  {t('editor.noSkipsHint')}
                </p>
              </div>
            ) : (
              project.skipSegments.map((seg) => {
                const issue = getIssue(seg.id);
                const startMs = parseTimeToMs(seg.startTime);
                const endMs = parseTimeToMs(seg.endTime);
                const deltaMs =
                  startMs !== null && endMs !== null && endMs > startMs ? endMs - startMs : 0;

                return (
                  <div
                    key={seg.id}
                    className={`rounded-xl border p-3 space-y-2 transition-colors ${
                      issue
                        ? 'bg-[#FEF2F2]/60 dark:bg-[#2C1515]/40 border-[#FECACA] dark:border-[#7F1D1D]'
                        : seg.enabled
                          ? 'bg-[#FFFBEB]/50 dark:bg-[#261F0E]/40 border-[#FDE68A] dark:border-[#78350F]'
                          : 'bg-[#F7F7F5]/60 dark:bg-[#141412]/70 border-[#E6E5E0] dark:border-[#2B2B27] opacity-75'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="checkbox"
                        checked={seg.enabled}
                        onChange={(e) => handleUpdateSkip(seg.id, { enabled: e.target.checked })}
                        aria-label="Activar recorte"
                        className="w-4 h-4 rounded border-[#D6D4CC] text-[#1D4ED8] focus:ring-[#1D4ED8]"
                      />

                      <input
                        type="text"
                        value={seg.startTime}
                        onChange={(e) => handleUpdateSkip(seg.id, { startTime: e.target.value })}
                        aria-label="Inicio del segmento"
                        className="w-[82px] h-7 px-2 text-[12px] font-mono tabular-nums bg-[#FFFFFF] dark:bg-[#1E1E1C] border border-[#E6E5E0] dark:border-[#32322D] rounded-md text-[#111110] dark:text-[#F3F2EE]"
                      />
                      <span className="text-[11px] text-[#8A8982]">→</span>
                      <input
                        type="text"
                        value={seg.endTime}
                        onChange={(e) => handleUpdateSkip(seg.id, { endTime: e.target.value })}
                        aria-label="Fin del segmento"
                        className="w-[82px] h-7 px-2 text-[12px] font-mono tabular-nums bg-[#FFFFFF] dark:bg-[#1E1E1C] border border-[#E6E5E0] dark:border-[#32322D] rounded-md text-[#111110] dark:text-[#F3F2EE]"
                      />

                      <select
                        value={seg.category}
                        onChange={(e) =>
                          handleUpdateSkip(seg.id, { category: e.target.value as SkipCategory })
                        }
                        aria-label="Categoría"
                        className="h-7 px-2 text-[11.5px] font-mono bg-[#FFFFFF] dark:bg-[#1E1E1C] border border-[#E6E5E0] dark:border-[#32322D] rounded-md text-[#111110] dark:text-[#F3F2EE]"
                      >
                        {SKIP_CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>

                      <select
                        value={seg.action}
                        onChange={(e) =>
                          handleUpdateSkip(seg.id, { action: e.target.value as SkipAction })
                        }
                        aria-label="Acción por defecto"
                        className="h-7 px-2 text-[11.5px] font-mono bg-[#FFFFFF] dark:bg-[#1E1E1C] border border-[#E6E5E0] dark:border-[#32322D] rounded-md text-[#111110] dark:text-[#F3F2EE]"
                      >
                        {SKIP_ACTIONS.map((a) => (
                          <option key={a.value} value={a.value}>
                            {a.label}
                          </option>
                        ))}
                      </select>

                      <span className="ml-auto font-mono text-[11px] font-medium text-[#B45309] dark:text-[#FBBF24] tabular-nums">
                        {deltaMs > 0 ? formatCutDuration(deltaMs) : '00:00'}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleDeleteSkip(seg.id)}
                        title="Eliminar segmento"
                        className="p-1 text-[#8A8982] hover:text-[#B91C1C] dark:hover:text-[#FCA5A5] rounded-md"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <input
                      type="text"
                      value={seg.reason}
                      onChange={(e) => handleUpdateSkip(seg.id, { reason: e.target.value })}
                      placeholder={t('editor.skipReasonPlaceholder')}
                      aria-label={t('editor.skipReasonPlaceholder')}
                      className="w-full h-7 px-2.5 text-[12px] bg-[#FFFFFF] dark:bg-[#1E1E1C] border border-[#E6E5E0] dark:border-[#32322D] rounded-md text-[#111110] dark:text-[#F3F2EE] focus:outline-none focus:border-[#1D4ED8]"
                    />

                    {issue && (
                      <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#B91C1C] dark:text-[#FCA5A5]">
                        <span>{issue.message}</span>
                        {issue.suggestedTime && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateSkip(seg.id, { endTime: issue.suggestedTime })
                            }
                            className="font-mono hover:underline"
                          >
                            Ajustar fin a {issue.suggestedTime}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'json' && (
          <div className="h-full flex flex-col gap-3">
            {jsonError && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#FEF2F2] dark:bg-[#2C1515] border border-[#FECACA] dark:border-[#7F1D1D] text-[12px] text-[#B91C1C] dark:text-[#FCA5A5]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{jsonError}</span>
              </div>
            )}
            <textarea
              value={jsonDraft}
              onChange={(e) => setJsonDraft(e.target.value)}
              spellCheck={false}
              aria-label="Editor JSON Orden v1.0"
              className="flex-1 min-h-[340px] w-full p-4 font-mono text-[12px] leading-relaxed bg-[#F7F7F5] dark:bg-[#141412] border border-[#E6E5E0] dark:border-[#32322D] rounded-xl text-[#111110] dark:text-[#F3F2EE] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
        )}
      </div>
    </section>
  );
}
