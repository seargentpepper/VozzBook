import { useRef } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  FileUp,
  FolderOpen,
  HardDrive,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { EngineInfo, ProjectData } from '../types/vozzbook';
import { formatMsToTime } from '../utils/time';

interface EmptyWorkspaceProps {
  ingestText: string;
  onIngestTextChange: (value: string) => void;
  onPasteJson: () => void;
  onImportOrderFile: (content: string, fileName: string) => void;
  onCopyGeminiTemplate: () => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  ingestError: string | null;
  projects: ProjectData[];
  onOpenProject: (id: string) => void;
  onRequestDeleteProject: (project: ProjectData) => void;
  onOpenCacheFolder: () => void;
  resolvedCacheDir: string;
  engines: EngineInfo[];
  onOpenEnginesModal: () => void;
}

export function EmptyWorkspace({
  ingestText,
  onIngestTextChange,
  onPasteJson,
  onImportOrderFile,
  onCopyGeminiTemplate,
  onAnalyze,
  isAnalyzing,
  ingestError,
  projects,
  onOpenProject,
  onRequestDeleteProject,
  onOpenCacheFolder,
  resolvedCacheDir,
  engines,
  onOpenEnginesModal,
}: EmptyWorkspaceProps) {
  const { t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const missingEngines = engines.filter((e) => !e.available);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportOrderFile(reader.result, file.name);
      }
    };
    reader.readAsText(file, 'utf-8');
    event.target.value = '';
  };

  return (
    <div className="flex-1 overflow-y-auto px-6 py-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Engine Warning Banner */}
        {missingEngines.length > 0 && (
          <div className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl bg-[#FFFBEB] dark:bg-[#2A2110] border border-[#FDE68A] dark:border-[#78350F]">
            <div className="flex items-center gap-3 min-w-0">
              <AlertTriangle className="w-4 h-4 text-[#B45309] dark:text-[#FBBF24] shrink-0" />
              <div className="text-[12.5px] text-[#78350F] dark:text-[#FDE68A]">
                <span className="font-semibold">{t('empty.enginesMissingPrefix')}</span>{' '}
                {missingEngines.map((e) => e.name).join(', ')}. {t('empty.enginesMissingSuffix')}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenEnginesModal}
              className="h-7 px-3 shrink-0 text-[12px] font-medium text-[#78350F] dark:text-[#FDE68A] bg-[#FEF3C7] dark:bg-[#452A0D] hover:bg-[#FDE68A] dark:hover:bg-[#5B3711] border border-[#F59E0B]/40 rounded-lg transition-colors"
            >
              {t('empty.configureEngines')}
            </button>
          </div>
        )}

        {/* Main Ingest Card */}
        <div className="bg-[#FFFFFF] dark:bg-[#191917] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-2xl p-6 shadow-2xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <h1 className="text-[18px] font-semibold tracking-tight text-[#111110] dark:text-[#F3F2EE]">
                {t('empty.title')}
              </h1>
              <p className="text-[13px] text-[#5C5B55] dark:text-[#A3A29B] mt-1">
                {t('empty.subtitle')}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <textarea
              rows={5}
              value={ingestText}
              onChange={(e) => onIngestTextChange(e.target.value)}
              placeholder={t('empty.textareaPlaceholder')}
              aria-label={t('empty.title')}
              className="w-full p-3.5 text-[12.5px] font-mono leading-relaxed bg-[#F7F7F5] dark:bg-[#141412] border border-[#E6E5E0] dark:border-[#32322D] rounded-xl text-[#111110] dark:text-[#F3F2EE] placeholder:text-[#8A8982] dark:placeholder:text-[#787770] focus:outline-none focus:bg-[#FFFFFF] dark:focus:bg-[#191917] focus:border-[#1D4ED8] dark:focus:border-[#3B82F6] transition-colors resize-y"
            />

            {ingestError && (
              <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-[#FEF2F2] dark:bg-[#2C1515] border border-[#FECACA] dark:border-[#7F1D1D] text-[12px] text-[#B91C1C] dark:text-[#FCA5A5]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{ingestError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onCopyGeminiTemplate}
                  className="h-8 px-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#1D4ED8] dark:text-[#60A5FA] bg-[#EFF6FF] dark:bg-[#1E3A8A]/30 hover:bg-[#DBEAFE] dark:hover:bg-[#1E3A8A]/50 border border-[#BFDBFE] dark:border-[#1D4ED8]/50 rounded-lg transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t('empty.copyGemini')}</span>
                </button>
                <button
                  type="button"
                  onClick={onPasteJson}
                  className="h-8 px-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#111110] dark:text-[#E7E6E2] bg-[#FFFFFF] dark:bg-[#232320] hover:bg-[#F1F0EC] dark:hover:bg-[#2B2B27] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg transition-colors"
                >
                  <ClipboardPaste className="w-3.5 h-3.5 text-[#5C5B55] dark:text-[#A3A29B]" />
                  <span>{t('empty.pasteClipboard')}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.txt,.md,application/json,text/plain,text/markdown"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title={t('empty.importOrderFile')}
                  className="h-8 px-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#111110] dark:text-[#E7E6E2] bg-[#FFFFFF] dark:bg-[#232320] hover:bg-[#F1F0EC] dark:hover:bg-[#2B2B27] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg transition-colors"
                >
                  <FileUp className="w-3.5 h-3.5 text-[#5C5B55] dark:text-[#A3A29B]" />
                  <span>{t('empty.importOrderFile')}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onAnalyze}
                disabled={isAnalyzing}
                className="h-8 px-4 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] disabled:opacity-60 rounded-lg shadow-2xs transition-colors"
              >
                <span>{isAnalyzing ? t('empty.analyzing') : t('empty.analyzeOpen')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Recent Cached Projects */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-[#5C5B55] dark:text-[#A3A29B]" />
              <h2 className="text-[13px] font-semibold text-[#111110] dark:text-[#F3F2EE]">
                {t('empty.libraryTitle', { count: projects.length })}
              </h2>
            </div>

            <button
              type="button"
              onClick={onOpenCacheFolder}
              className="h-7 px-2.5 inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#5C5B55] dark:text-[#A3A29B] hover:text-[#111110] dark:hover:text-[#F3F2EE] bg-[#FFFFFF] dark:bg-[#191917] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-lg transition-colors max-w-[380px]"
            >
              <FolderOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono text-[11px] truncate">
                {resolvedCacheDir || '%LOCALAPPDATA%\\VozzBookStudio\\cache'}
              </span>
            </button>
          </div>

          {projects.length === 0 ? (
            <div className="bg-[#FFFFFF] dark:bg-[#191917] border border-dashed border-[#D6D4CC] dark:border-[#34342E] rounded-xl p-8 text-center">
              <p className="text-[13px] font-medium text-[#5C5B55] dark:text-[#A3A29B]">
                {t('empty.noProjects')}
              </p>
              <p className="text-[12px] text-[#8A8982] mt-1">
                {t('empty.noProjectsHint')}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {projects.map((proj) => (
                <div
                  key={proj.id}
                  className="group bg-[#FFFFFF] dark:bg-[#191917] border border-[#E6E5E0] dark:border-[#2B2B27] hover:border-[#C5C3BA] dark:hover:border-[#42423B] rounded-xl p-4 flex items-start justify-between gap-3 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProject(proj.id)}
                    className="flex-1 min-w-0 text-left space-y-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[13.5px] font-semibold text-[#111110] dark:text-[#F3F2EE] group-hover:text-[#1D4ED8] dark:group-hover:text-[#60A5FA] truncate transition-colors">
                        {proj.title}
                      </span>
                    </div>
                    <div className="text-[12px] text-[#5C5B55] dark:text-[#A3A29B] truncate">
                      {proj.author || t('empty.unknownAuthor')}
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 pt-1 text-[11px] text-[#8A8982]">
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Clock className="w-3 h-3" />
                        {formatMsToTime(proj.durationMs)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full font-medium ${
                          proj.cachedRaw
                            ? 'bg-[#F0FDF4] text-[#15803D] dark:bg-[#14532D]/30 dark:text-[#4ADE80]'
                            : 'bg-[#F1F0EC] text-[#5C5B55] dark:bg-[#262623] dark:text-[#A3A29B]'
                        }`}
                      >
                        {proj.cachedRaw ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{t('empty.cachedRawReady')}</span>
                          </>
                        ) : (
                          <span>{t('empty.metadataOnly')}</span>
                        )}
                      </span>
                      <span className="truncate">{proj.updatedAt}</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRequestDeleteProject(proj)}
                    title={t('empty.deleteProjectTitle')}
                    className="p-1.5 text-[#8A8982] hover:text-[#B91C1C] dark:hover:text-[#FCA5A5] hover:bg-[#FEF2F2] dark:hover:bg-[#2C1515] rounded-lg transition-colors shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
