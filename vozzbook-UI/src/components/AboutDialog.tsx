import { useEffect } from 'react';
import {
  BookOpen,
  Bug,
  Copy,
  ExternalLink,
  Globe,
  Headphones,
  Mail,
  X,
} from 'lucide-react';

interface AboutDialogProps {
  open: boolean;
  onClose: () => void;
  onOpenLinkMock: (label: string, url: string) => void;
  onCopyVersionInfo: () => void;
}

const OFFICIAL_LINKS = [
  {
    id: 'website',
    label: 'Página oficial del proyecto',
    detail: 'vozzbook.suite',
    url: 'https://vozzbook.suite',
    icon: Globe,
  },
  {
    id: 'docs',
    label: 'Guía rápida y formato de Orden JSON',
    detail: 'vozzbook.suite/guia',
    url: 'https://vozzbook.suite/guia',
    icon: BookOpen,
  },
  {
    id: 'contact',
    label: 'Contactar con el desarrollador',
    detail: 'contacto@vozzbook.suite',
    url: 'mailto:contacto@vozzbook.suite',
    icon: Mail,
  },
  {
    id: 'issues',
    label: 'Reportar un problema o sugerir mejora',
    detail: 'github.com/vozzbook/vozzbook-suite/issues',
    url: 'https://github.com/vozzbook/vozzbook-suite/issues',
    icon: Bug,
  },
];

export function AboutDialog({
  open,
  onClose,
  onOpenLinkMock,
  onCopyVersionInfo,
}: AboutDialogProps) {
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
      <div className="w-full max-w-[480px] bg-[#FFFFFF] dark:bg-[#1C1C1A] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[10px] shadow-xl overflow-hidden">
        {/* Header */}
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
                VozzBook Suite
              </h2>
              <p className="font-mono tabular-nums text-[12px] text-[#8A8982]">
                Versión 1.0.0 · Desktop Suite
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Acerca de"
            className="h-8 w-8 inline-flex items-center justify-center text-[#8A8982] hover:text-[#181816] dark:hover:text-[#F3F3F0] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] rounded-[8px] transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5">
          <p className="text-[13px] leading-[1.55] text-[#5C5B56] dark:text-[#A8A7A0]">
            Mesa de trabajo de escritorio para transformar videos largos de YouTube en audiolibros{' '}
            <code className="font-mono text-[#181816] dark:text-[#F3F3F0]">.mka</code> limpios, con
            capítulos verificados, recortes físicos y portada cuadrada 1:1.
          </p>

          {/* Official Links & Developer Contact */}
          <div className="space-y-2">
            <h3 className="text-[12px] font-semibold text-[#5C5B56] dark:text-[#A8A7A0]">
              Proyecto oficial y contacto
            </h3>
            <div className="border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] divide-y divide-[#E6E5E0] dark:divide-[#2B2B27]">
              {OFFICIAL_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-ipc={`open_external_${item.id}`}
                    onClick={() => onOpenLinkMock(item.label, item.url)}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#F7F7F5] dark:hover:bg-[#232320] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 text-[#8A8982] shrink-0" strokeWidth={1.5} />
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-[#181816] dark:text-[#F3F3F0] truncate">
                          {item.label}
                        </p>
                        <p className="font-mono text-[11.5px] text-[#8A8982] truncate">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-[#8A8982] shrink-0" strokeWidth={1.5} />
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-[11.5px] text-[#8A8982] leading-[1.5]">
            Impulsado localmente por herramientas de código abierto independientes (yt-dlp, FFmpeg y
            FFprobe). Todo el procesamiento ocurre en tu equipo.
          </p>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#F7F7F5] dark:bg-[#141413] border-t border-[#E6E5E0] dark:border-[#2B2B27] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onCopyVersionInfo}
            className="h-8 px-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#5C5B56] dark:text-[#A8A7A0] hover:text-[#181816] dark:hover:text-[#F3F3F0] hover:bg-[#ECEBE6] dark:hover:bg-[#262622] rounded-[8px] transition-colors"
          >
            <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Copiar datos de versión</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 text-[12.5px] font-medium text-[#181816] dark:text-[#F3F3F0] bg-[#FFFFFF] dark:bg-[#1C1C1A] hover:bg-[#F1F0EC] dark:hover:bg-[#262622] border border-[#E6E5E0] dark:border-[#2B2B27] rounded-[8px] transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
