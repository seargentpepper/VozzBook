import { useEffect } from 'react';
import { BookOpen, Copy, ExternalLink, Headphones, Terminal, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface AboutDialogProps {
  open: boolean;
  resolvedCacheDir: string;
  onClose: () => void;
  onCopyVersionInfo: () => void;
  onCopyGeminiTemplate: () => void;
  onOpenGithub: () => void;
}

export function AboutDialog({
  open,
  resolvedCacheDir,
  onClose,
  onCopyVersionInfo,
  onCopyGeminiTemplate,
  onOpenGithub,
}: AboutDialogProps) {
  const { t } = useI18n();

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
      aria-labelledby="about-dialog-title"
      data-zone="about-dialog"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/35 dark:bg-black/60 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[520px] bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[12px] shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6E5E0] dark:border-[#2B2B27] flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[10px] bg-[#1D4ED8]/10 dark:bg-[#3B82F6]/15 border border-[#1D4ED8]/20 flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5 text-[#1D4ED8] dark:text-[#60A5FA]" strokeWidth={1.6} />
            </div>
            <div>
              <h2
                id="about-dialog-title"
                className="text-[16px] font-bold tracking-[-0.02em] text-[#181816] dark:text-[#F3F3F0]"
              >
                {t('about.title')}
              </h2>
              <p className="font-mono tabular-nums text-[12px] text-[#8A8982]">
                {t('brand.tagline')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('engines.close')}
            className="h-8 w-8 inline-flex items-center justify-center text-[#8A8982] hover:text-[#181816] dark:hover:text-[#F3F3F0] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] rounded-[8px] transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-[13px] leading-[1.55] text-[#5C5B56] dark:text-[#A8A7A0]">
            {t('about.subtitle')}
          </p>

          <div className="border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[10px] divide-y divide-[#E6E5E0] dark:divide-[#2B2B27] text-[12.5px]">
            <div className="px-3.5 py-2.5 flex items-start gap-3">
              <BookOpen className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA] shrink-0 mt-0.5" strokeWidth={1.5} />
              <div className="min-w-0 space-y-0.5">
                <p className="font-semibold text-[#181816] dark:text-[#F3F3F0]">
                  {t('about.highlightsTitle')}
                </p>
                <p className="text-[12px] text-[#5C5B56] dark:text-[#A8A7A0]">{t('about.highlight1')}</p>
                <p className="text-[12px] text-[#5C5B56] dark:text-[#A8A7A0]">{t('about.highlight2')}</p>
                <p className="text-[12px] text-[#5C5B56] dark:text-[#A8A7A0]">{t('about.highlight3')}</p>
              </div>
            </div>

            <div className="px-3.5 py-2.5 flex items-center gap-3">
              <Terminal className="w-4 h-4 text-[#8A8982] shrink-0" strokeWidth={1.5} />
              <div className="min-w-0">
                <p className="font-medium text-[#181816] dark:text-[#F3F3F0]">
                  vozzbook-cli · {t('topbar.cache')}
                </p>
                <p className="font-mono text-[11px] text-[#8A8982] truncate">
                  {resolvedCacheDir || '%LOCALAPPDATA%\\VozzBookStudio\\cache'}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenGithub}
            className="w-full h-9 px-3.5 inline-flex items-center justify-center gap-2 text-[12.5px] font-semibold text-[#FFFFFF] bg-[#181816] hover:bg-[#2A2A27] dark:bg-[#F3F2EE] dark:text-[#111110] dark:hover:bg-[#E2E1DC] rounded-[8px] transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{t('about.githubBtn')}</span>
          </button>
        </div>

        <div className="px-5 py-3 bg-[#F7F7F5] dark:bg-[#141413] border-t border-[#E6E5E0] dark:border-[#2B2B27] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onCopyVersionInfo}
              className="h-8 px-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0] hover:bg-[#ECEBE6] dark:hover:bg-[#262622] rounded-[8px] transition-colors"
            >
              <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>{t('about.copyVersion')}</span>
            </button>
            <button
              type="button"
              onClick={onCopyGeminiTemplate}
              className="h-8 px-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 rounded-[8px] transition-colors"
            >
              <span>{t('about.copyGemini')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 text-[12.5px] font-medium text-[#181816] dark:text-[#F3F3F0] bg-[#FFFFFF] dark:bg-[#1C1C1A] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] transition-colors"
          >
            {t('engines.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
