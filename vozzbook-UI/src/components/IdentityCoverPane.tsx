import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ImagePlus,
  Move,
  RotateCcw,
  ZoomIn,
} from 'lucide-react';
import type { CoverConfig, ProjectData } from '../types/vozzbook';
import { computeTimeBalance, formatCutDuration, formatMsToTime } from '../utils/time';
import { CoverArtwork } from './CoverArtwork';

interface IdentityCoverPaneProps {
  project: ProjectData;
  onUpdateMetadata: (patch: Partial<Pick<ProjectData, 'title' | 'author' | 'language'>>) => void;
  onUpdateCover: (patch: Partial<CoverConfig>) => void;
  onImageUploadError: (message: string) => void;
}

export function IdentityCoverPane({
  project,
  onUpdateMetadata,
  onUpdateCover,
  onImageUploadError,
}: IdentityCoverPaneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; offsetX: number; offsetY: number } | null>(
    null,
  );

  const balance = computeTimeBalance(project.durationMs, project.skipSegments);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (project.cover.loadError) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      offsetX: project.cover.offsetX,
      offsetY: project.cover.offsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    const nextX = Math.max(-45, Math.min(45, dragStartRef.current.offsetX + dx * 0.25));
    const nextY = Math.max(-45, Math.min(45, dragStartRef.current.offsetY + dy * 0.25));
    onUpdateCover({ offsetX: Math.round(nextX), offsetY: Math.round(nextY) });
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onUpdateCover({ loadError: true });
      onImageUploadError(
        'Formato de imagen no compatible. Selecciona PNG, JPG o WebP, o restaura la miniatura de YouTube.',
      );
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateCover({
          sourceType: 'custom_file',
          customDataUrl: reader.result,
          zoom: 1.0,
          offsetX: 0,
          offsetY: 0,
          loadError: false,
        });
      }
    };
    reader.onerror = () => {
      onUpdateCover({ loadError: true });
      onImageUploadError('No se pudo leer el archivo de imagen local.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRestoreThumbnail = () => {
    onUpdateCover({
      sourceType: 'youtube_preset',
      customDataUrl: undefined,
      zoom: 1.15,
      offsetX: 0,
      offsetY: 0,
      loadError: false,
    });
  };

  return (
    <aside
      data-zone="studio-identity"
      className="w-full lg:w-[348px] xl:w-[372px] shrink-0 bg-[#FFFFFF] dark:bg-[#1C1C1A] border-b lg:border-b-0 lg:border-r border-[#E6E5E0] dark:border-[#2B2B27] overflow-y-auto p-5 flex flex-col gap-5"
    >
      {/* Section Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-[13px] font-semibold text-[#181816] dark:text-[#F3F3F0]">
          Identidad y portada
        </h2>
        <span className="font-mono tabular-nums text-[11px] text-[#8A8982]">
          1000 × 1000 px
        </span>
      </div>

      {/* 1:1 Interactive Cover Frame (REQ-011) */}
      <div className="space-y-3">
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          role="region"
          aria-label="Marco interactivo de portada cuadrada 1:1. Arrastra para encuadrar."
          className={`relative aspect-square w-full rounded-[10px] overflow-hidden border border-[#E6E5E0] dark:border-[#2B2B27] bg-[#181816] select-none touch-none group ${
            project.cover.loadError
              ? 'cursor-default'
              : dragging
                ? 'cursor-grabbing'
                : 'cursor-grab'
          }`}
        >
          {project.cover.loadError ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#F7F7F5] dark:bg-[#141413] gap-3">
              <AlertTriangle
                className="w-6 h-6 text-[#B45309] dark:text-[#FBBF24]"
                strokeWidth={1.5}
              />
              <div className="space-y-1">
                <p className="text-[13px] font-medium text-[#181816] dark:text-[#F3F3F0]">
                  Imagen local dañada o inválida
                </p>
                <p className="text-[12px] text-[#5C5B56] dark:text-[#A8A7A0]">
                  Puedes restaurar la miniatura original de YouTube o elegir otro archivo.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRestoreThumbnail}
                className="h-8 px-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#181816] dark:text-[#F3F3F0] bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Restaurar miniatura</span>
              </button>
            </div>
          ) : (
            <>
              <div
                className="w-full h-full flex items-center justify-center transition-transform duration-75 ease-out"
                style={{
                  transform: `translate(${project.cover.offsetX}%, ${project.cover.offsetY}%) scale(${project.cover.zoom})`,
                }}
              >
                {project.cover.sourceType === 'custom_file' && project.cover.customDataUrl ? (
                  <img
                    src={project.cover.customDataUrl}
                    alt={`Portada personalizada de ${project.title}`}
                    referrerPolicy="no-referrer"
                    onError={() => onUpdateCover({ loadError: true })}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                ) : (
                  <div className="w-[177.78%] h-full shrink-0">
                    <CoverArtwork presetId={project.cover.presetId} title={project.title} />
                  </div>
                )}
              </div>

              {/* Rule-of-thirds crop guide shown while dragging or hovering */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 transition-opacity duration-150 ${
                  dragging ? 'opacity-90' : 'opacity-0 group-hover:opacity-45'
                }`}
              >
                <div className="absolute inset-x-0 top-1/3 h-px bg-white/40" />
                <div className="absolute inset-x-0 top-2/3 h-px bg-white/40" />
                <div className="absolute inset-y-0 left-1/3 w-px bg-white/40" />
                <div className="absolute inset-y-0 left-2/3 w-px bg-white/40" />
              </div>

              {/* Quiet bottom scrim affordance */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-3 py-2 flex items-center justify-between text-[11px] text-white/90">
                <span className="inline-flex items-center gap-1.5">
                  <Move className="w-3 h-3" strokeWidth={1.5} />
                  <span>Arrastra para encuadrar</span>
                </span>
                <span className="font-mono tabular-nums text-white/80">
                  {project.cover.zoom.toFixed(2)}×
                </span>
              </div>
            </>
          )}
        </div>

        {/* Zoom + Replace Image Controls */}
        <div className="flex items-center gap-3">
          <div className="flex-1 flex items-center gap-2 min-w-0">
            <ZoomIn className="w-3.5 h-3.5 text-[#8A8982] shrink-0" strokeWidth={1.5} />
            <input
              type="range"
              min={1}
              max={2.4}
              step={0.05}
              value={project.cover.zoom}
              onChange={(e) => onUpdateCover({ zoom: Number(e.target.value) })}
              aria-label="Nivel de zoom de la portada"
              className="studio-slider flex-1 min-w-0"
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-8 px-2.5 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#181816] dark:text-[#F3F3F0] bg-[#F7F7F5] dark:bg-[#232320] hover:bg-[#ECEBE6] dark:hover:bg-[#2B2B27] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] transition-colors whitespace-nowrap shrink-0"
          >
            <ImagePlus className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Cambiar imagen</span>
          </button>

          {(project.cover.sourceType === 'custom_file' ||
            project.cover.offsetX !== 0 ||
            project.cover.offsetY !== 0 ||
            project.cover.zoom !== 1.15) && (
            <button
              type="button"
              onClick={handleRestoreThumbnail}
              title="Restaurar encuadre y miniatura original"
              aria-label="Restaurar encuadre y miniatura original"
              className="h-8 w-8 inline-flex items-center justify-center text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] rounded-[8px] transition-colors shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>

      {/* Metadata Fields */}
      <div className="space-y-3 pt-1 border-t border-[#E6E5E0] dark:border-[#2B2B27]">
        <div className="space-y-1">
          <label
            htmlFor="project-title-input"
            className="block text-[12px] font-medium text-[#5C5B56] dark:text-[#A8A7A0]"
          >
            Título
          </label>
          <input
            id="project-title-input"
            type="text"
            value={project.title}
            onChange={(e) => onUpdateMetadata({ title: e.target.value })}
            className="w-full h-9 px-3 text-[13px] font-medium bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] focus:outline-none focus:border-[#1D4ED8] dark:focus:border-[#3B82F6] transition-colors"
          />
        </div>

        <div className="grid grid-cols-[1fr_84px] gap-2.5">
          <div className="space-y-1 min-w-0">
            <label
              htmlFor="project-author-input"
              className="block text-[12px] font-medium text-[#5C5B56] dark:text-[#A8A7A0]"
            >
              Autor / Canal
            </label>
            <input
              id="project-author-input"
              type="text"
              value={project.author}
              onChange={(e) => onUpdateMetadata({ author: e.target.value })}
              className="w-full h-9 px-3 text-[13px] bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] focus:outline-none focus:border-[#1D4ED8] dark:focus:border-[#3B82F6] transition-colors"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="project-lang-select"
              className="block text-[12px] font-medium text-[#5C5B56] dark:text-[#A8A7A0]"
            >
              Idioma
            </label>
            <select
              id="project-lang-select"
              value={project.language}
              onChange={(e) => onUpdateMetadata({ language: e.target.value })}
              className="w-full h-9 px-2.5 text-[13px] font-mono bg-[#F7F7F5] dark:bg-[#141413] text-[#181816] dark:text-[#F3F3F0] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] focus:outline-none focus:border-[#1D4ED8] dark:focus:border-[#3B82F6] transition-colors"
            >
              <option value="es">es</option>
              <option value="en">en</option>
              <option value="pt">pt</option>
              <option value="fr">fr</option>
              <option value="de">de</option>
            </select>
          </div>
        </div>
      </div>

      {/* Time Balance Block — Rich Moment paired with 1:1 Cover */}
      <div
        data-zone="time-balance"
        className="mt-auto rounded-[10px] bg-[#F7F7F5] dark:bg-[#141413] border border-[#E6E5E0] dark:border-[#2B2B27] p-3.5 space-y-2.5"
      >
        <div className="flex items-center justify-between text-[12.5px]">
          <span className="text-[#5C5B56] dark:text-[#A8A7A0]">Original</span>
          <span className="font-mono tabular-nums text-[#181816] dark:text-[#F3F3F0]">
            {formatMsToTime(project.durationMs)}
          </span>
        </div>

        <div className="flex items-center justify-between text-[12.5px]">
          <span className="text-[#5C5B56] dark:text-[#A8A7A0]">
            Cortes ({balance.activeCount})
          </span>
          <span
            className={`font-mono tabular-nums ${
              balance.totalCutMs > 0
                ? 'text-[#B45309] dark:text-[#FBBF24] font-medium'
                : 'text-[#8A8982]'
            }`}
          >
            {balance.totalCutMs > 0 ? formatCutDuration(balance.totalCutMs) : '00:00'}
          </span>
        </div>

        {/* Compact proportional timeline strip showing cut regions */}
        <div
          aria-hidden="true"
          className="relative h-1.5 w-full rounded-full bg-[#E6E5E0] dark:bg-[#2B2B27] overflow-hidden"
        >
          <div className="absolute inset-0 bg-[#1D4ED8]/25 dark:bg-[#3B82F6]/30" />
          {project.durationMs > 0 &&
            balance.mergedIntervals.map((interval, idx) => {
              const leftPct = (interval.startMs / project.durationMs) * 100;
              const widthPct = Math.max(
                1.5,
                ((interval.endMs - interval.startMs) / project.durationMs) * 100,
              );
              return (
                <div
                  key={`${interval.startMs}-${idx}`}
                  className="absolute top-0 bottom-0 bg-[#B45309] dark:bg-[#FBBF24]"
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                />
              );
            })}
        </div>

        <div className="pt-2 border-t border-[#E6E5E0] dark:border-[#2B2B27] flex items-center justify-between">
          <span className="text-[13px] font-semibold text-[#181816] dark:text-[#F3F3F0]">
            Final baked
          </span>
          <span className="font-mono tabular-nums text-[15px] font-semibold text-[#181816] dark:text-[#F3F3F0]">
            {formatMsToTime(balance.finalBakedMs)}
          </span>
        </div>
      </div>
    </aside>
  );
}
