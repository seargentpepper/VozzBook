import { useRef, useState } from 'react';
import {
  Check,
  Clock,
  ImagePlus,
  RotateCcw,
  Scissors,
  ZoomIn,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { CoverConfig, ProjectData } from '../types/vozzbook';
import { computeTimeBalance, formatCutDuration, formatMsToTime } from '../utils/time';
import { CoverArtwork } from './CoverArtwork';

interface IdentityCoverPaneProps {
  project: ProjectData;
  onUpdateMetadata: (patch: Partial<Pick<ProjectData, 'title' | 'author' | 'language'>>) => void;
  onUpdateCover: (cover: CoverConfig) => void;
  onRestoreYoutubeCover?: () => void;
  onApplyCoverCrop?: () => void;
  isApplyingCover?: boolean;
}

export function IdentityCoverPane({
  project,
  onUpdateMetadata,
  onUpdateCover,
  onRestoreYoutubeCover,
  onApplyCoverCrop,
  isApplyingCover = false,
}: IdentityCoverPaneProps) {
  const { t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragOriginRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const timeBalance = computeTimeBalance(project.durationMs, project.skipSegments);
  const hasCoverSource =
    (Boolean(project.cover.customDataUrl) && !project.cover.loadError) || project.cachedRaw;

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateCover({
          ...project.cover,
          sourceType: 'custom_file',
          customDataUrl: reader.result,
          pendingUpload: true,
          zoom: 1,
          offsetX: 0,
          offsetY: 0,
          loadError: false,
        });
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleRestoreThumbnail = () => {
    if (onRestoreYoutubeCover) {
      onRestoreYoutubeCover();
      return;
    }
    onUpdateCover({
      sourceType: 'youtube_preset',
      presetId: project.cover.presetId ?? 'generic',
      customDataUrl: undefined,
      pendingUpload: false,
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      loadError: false,
    });
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsDragging(true);
    dragOriginRef.current = {
      x: event.clientX,
      y: event.clientY,
      ox: project.cover.offsetX,
      oy: project.cover.offsetY,
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragOriginRef.current) return;
    const dx = event.clientX - dragOriginRef.current.x;
    const dy = event.clientY - dragOriginRef.current.y;
    const nextX = Math.max(-45, Math.min(45, Math.round(dragOriginRef.current.ox + dx * 0.25)));
    const nextY = Math.max(-45, Math.min(45, Math.round(dragOriginRef.current.oy + dy * 0.25)));
    onUpdateCover({
      ...project.cover,
      offsetX: nextX,
      offsetY: nextY,
    });
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragOriginRef.current) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // ignore if pointer capture was already released
      }
    }
    dragOriginRef.current = null;
    setIsDragging(false);
  };

  return (
    <aside className="w-full lg:w-[360px] xl:w-[390px] shrink-0 bg-[#FFFFFF] dark:bg-[#191917] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-2xl p-5 flex flex-col gap-5">
      {/* 1:1 Cover Preview & Crop */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8982]">
            {t('cover.sectionTitle')}
          </span>
          <span className="text-[11px] font-mono text-[#8A8982] tabular-nums">
            {project.cover.zoom.toFixed(2)}×
          </span>
        </div>

        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          title={t('cover.dragHint')}
          className={`relative aspect-square w-full overflow-hidden rounded-xl bg-[#111110] border border-[#E6E5E0] dark:border-[#32322D] select-none touch-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <div
            className="w-full h-full flex items-center justify-center transition-transform duration-75"
            style={{
              transform: `translate(${project.cover.offsetX}%, ${project.cover.offsetY}%) scale(${project.cover.zoom})`,
            }}
          >
            {project.cover.customDataUrl && !project.cover.loadError ? (
              <img
                src={project.cover.customDataUrl}
                alt={project.title}
                onError={() => onUpdateCover({ ...project.cover, loadError: true })}
                className="w-full h-full object-cover pointer-events-none select-none"
              />
            ) : (
              <CoverArtwork presetId={project.cover.presetId} title={project.title} />
            )}
          </div>

          {/* Subtle safe-crop hairline overlay */}
          <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/15 rounded-xl" />
          <div className="pointer-events-none absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/55 backdrop-blur-xs text-[10px] font-medium text-white/90">
            {t('cover.dragHint')}
          </div>
        </div>

        {/* Zoom Slider */}
        <div className="flex items-center gap-2.5">
          <ZoomIn className="w-3.5 h-3.5 text-[#8A8982] shrink-0" />
          <input
            type="range"
            min={1}
            max={2.4}
            step={0.05}
            value={project.cover.zoom}
            onChange={(e) =>
              onUpdateCover({
                ...project.cover,
                zoom: Number(e.target.value),
              })
            }
            aria-label={t('cover.sectionTitle')}
            className="studio-slider flex-1"
          />
          <button
            type="button"
            onClick={() =>
              onUpdateCover({
                ...project.cover,
                zoom: 1,
                offsetX: 0,
                offsetY: 0,
              })
            }
            title={t('cover.center')}
            className="h-6 px-2 text-[11px] font-medium text-[#5C5B55] dark:text-[#A3A29B] hover:text-[#111110] dark:hover:text-[#F3F2EE] rounded-md hover:bg-[#F1F0EC] dark:hover:bg-[#262623] transition-colors"
          >
            {t('cover.center')}
          </button>
        </div>

        {/* Cover Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 h-8 px-2.5 inline-flex items-center justify-center gap-1.5 text-[12px] font-medium text-[#111110] dark:text-[#E7E6E2] bg-[#F7F7F5] dark:bg-[#232320] hover:bg-[#F1F0EC] dark:hover:bg-[#2B2B27] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg transition-colors"
          >
            <ImagePlus className="w-3.5 h-3.5 text-[#5C5B55] dark:text-[#A3A29B]" />
            <span>{t('cover.localImage')}</span>
          </button>

          {project.cover.sourceType === 'custom_file' && project.cover.pendingUpload && (
            <button
              type="button"
              onClick={handleRestoreThumbnail}
              title={t('cover.restoreThumb')}
              className="h-8 px-2.5 inline-flex items-center gap-1 text-[12px] font-medium text-[#5C5B55] dark:text-[#A3A29B] hover:text-[#111110] dark:hover:text-[#F3F2EE] bg-[#FFFFFF] dark:bg-[#232320] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('cover.restoreThumb')}</span>
            </button>
          )}

          {onApplyCoverCrop && (
            <button
              type="button"
              onClick={onApplyCoverCrop}
              disabled={isApplyingCover || !hasCoverSource}
              title={!hasCoverSource ? t('cover.applyCropHintDisabled') : t('cover.applyCropHint')}
              className="h-8 px-2.5 inline-flex items-center gap-1 text-[12px] font-medium text-[#1D4ED8] dark:text-[#60A5FA] bg-[#EFF6FF] dark:bg-[#1E3A8A]/30 hover:bg-[#DBEAFE] dark:hover:bg-[#1E3A8A]/50 border border-[#BFDBFE] dark:border-[#1D4ED8]/50 disabled:opacity-50 rounded-lg transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isApplyingCover ? t('cover.savingCrop') : t('cover.applyCrop')}</span>
            </button>
          )}
        </div>
      </div>

      <hr className="border-[#E6E5E0] dark:border-[#2B2B27]" />

      {/* Metadata Form */}
      <div className="space-y-3">
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#8A8982]">
          {t('cover.metadataTitle')}
        </span>

        <label className="block space-y-1">
          <span className="text-[11.5px] font-medium text-[#5C5B55] dark:text-[#A3A29B]">
            {t('cover.titleLabel')}
          </span>
          <input
            type="text"
            value={project.title}
            onChange={(e) => onUpdateMetadata({ title: e.target.value })}
            placeholder={t('cover.titlePlaceholder')}
            className="w-full h-8 px-2.5 text-[12.5px] bg-[#F7F7F5] dark:bg-[#141412] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg text-[#111110] dark:text-[#F3F2EE] focus:outline-none focus:bg-[#FFFFFF] dark:focus:bg-[#191917] focus:border-[#1D4ED8] dark:focus:border-[#3B82F6] transition-colors"
          />
        </label>

        <div className="grid grid-cols-[1fr_92px] gap-2.5">
          <label className="block space-y-1">
            <span className="text-[11.5px] font-medium text-[#5C5B55] dark:text-[#A3A29B]">
              {t('cover.authorLabel')}
            </span>
            <input
              type="text"
              value={project.author}
              onChange={(e) => onUpdateMetadata({ author: e.target.value })}
              placeholder={t('cover.authorPlaceholder')}
              className="w-full h-8 px-2.5 text-[12.5px] bg-[#F7F7F5] dark:bg-[#141412] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg text-[#111110] dark:text-[#F3F2EE] focus:outline-none focus:bg-[#FFFFFF] dark:focus:bg-[#191917] focus:border-[#1D4ED8] dark:focus:border-[#3B82F6] transition-colors"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11.5px] font-medium text-[#5C5B55] dark:text-[#A3A29B]">
              {t('cover.languageLabel')}
            </span>
            <input
              type="text"
              value={project.language}
              onChange={(e) => onUpdateMetadata({ language: e.target.value })}
              placeholder="es"
              className="w-full h-8 px-2.5 text-[12.5px] font-mono bg-[#F7F7F5] dark:bg-[#141412] border border-[#E6E5E0] dark:border-[#32322D] rounded-lg text-[#111110] dark:text-[#F3F2EE] focus:outline-none focus:bg-[#FFFFFF] dark:focus:bg-[#191917] focus:border-[#1D4ED8] dark:focus:border-[#3B82F6] transition-colors"
            />
          </label>
        </div>
      </div>

      {/* Time Balance Strip */}
      <div className="mt-auto rounded-xl bg-[#F7F7F5] dark:bg-[#141412] border border-[#E6E5E0] dark:border-[#2B2B27] p-3.5 space-y-2">
        <div className="flex items-center justify-between text-[11.5px]">
          <span className="inline-flex items-center gap-1.5 text-[#5C5B55] dark:text-[#A3A29B]">
            <Clock className="w-3.5 h-3.5" />
            {t('cover.originalDuration')}
          </span>
          <span className="font-mono font-medium tabular-nums text-[#111110] dark:text-[#F3F2EE]">
            {formatMsToTime(project.durationMs)}
          </span>
        </div>

        <div className="flex items-center justify-between text-[11.5px]">
          <span className="inline-flex items-center gap-1.5 text-[#5C5B55] dark:text-[#A3A29B]">
            <Scissors className="w-3.5 h-3.5" />
            {t('cover.activeCuts', { count: timeBalance.activeCount })}
          </span>
          <span className="font-mono font-medium tabular-nums text-[#B45309] dark:text-[#FBBF24]">
            {timeBalance.totalCutMs > 0 ? formatCutDuration(timeBalance.totalCutMs) : '00:00'}
          </span>
        </div>

        <div className="pt-2 border-t border-[#E6E5E0] dark:border-[#2B2B27] flex items-center justify-between text-[12px]">
          <span className="font-semibold text-[#111110] dark:text-[#F3F2EE]">
            {t('cover.finalDuration')}
          </span>
          <span className="font-mono font-semibold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
            {formatMsToTime(timeBalance.finalBakedMs)}
          </span>
        </div>
      </div>
    </aside>
  );
}
