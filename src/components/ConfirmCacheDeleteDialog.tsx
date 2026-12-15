import { AlertTriangle, Trash2, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { ProjectData } from '../types/vozzbook';

interface ConfirmCacheDeleteDialogProps {
  target: ProjectData | 'all' | null;
  resolvedCacheDir: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmCacheDeleteDialog({
  target,
  resolvedCacheDir,
  onCancel,
  onConfirm,
}: ConfirmCacheDeleteDialogProps) {
  const { t } = useI18n();
  if (!target) return null;

  const isAll = target === 'all';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/35 dark:bg-black/60 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="w-full max-w-[440px] bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[10px] shadow-xl overflow-hidden">
        <div className="p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 text-[#B91C1C] dark:text-[#F87171]">
              <AlertTriangle className="w-5 h-5 shrink-0" strokeWidth={1.6} />
              <h2
                id="confirm-delete-title"
                className="text-[15px] font-semibold text-[#181816] dark:text-[#F3F3F0]"
              >
                {isAll ? t('confirm.clearAllTitle') : t('confirm.deleteOneTitle')}
              </h2>
            </div>
            <button
              type="button"
              onClick={onCancel}
              aria-label={t('confirm.cancel')}
              className="h-7 w-7 inline-flex items-center justify-center text-[#8A8982] hover:text-[#181816] dark:hover:text-[#F3F3F0] rounded-[6px]"
            >
              <X className="w-4 h-4" strokeWidth={1.6} />
            </button>
          </div>

          <p className="text-[13px] leading-[1.55] text-[#5C5B56] dark:text-[#A8A7A0]">
            {isAll
              ? t('confirm.clearAllBody')
              : t('confirm.deleteOneBody', { title: target.title })}
          </p>

          <p className="font-mono text-[11px] text-[#8A8982] bg-[#F7F7F5] dark:bg-[#141413] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] px-3 py-2 truncate">
            {resolvedCacheDir || '%LOCALAPPDATA%\\VozzBookStudio\\cache'}
          </p>
        </div>

        <div className="px-5 py-3 bg-[#F7F7F5] dark:bg-[#141413] border-t border-[#E6E5E0] dark:border-[#2B2B27] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-8 px-3.5 text-[12.5px] font-medium text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0] rounded-[8px] transition-colors"
          >
            {t('confirm.cancel')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-8 px-3.5 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-[8px] transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>{isAll ? t('confirm.confirmClearAll') : t('confirm.confirmDeleteOne')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
