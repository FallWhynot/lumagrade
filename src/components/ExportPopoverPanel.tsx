import { useEffect, useId, useRef, useState } from 'react';
import { Box, Download, FileCode2 } from 'lucide-react';
import type { ExportOptions, ImageMetadata } from '../contracts/grading.types';
import type { CubeExportSize } from '../engine/CubeExporter';

export interface ExportPopoverPanelProps {
  popoverId: string;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  imageMeta: ImageMetadata | null;
  onExportImage: (options: ExportOptions) => Promise<void>;
  onExportCube: (size: CubeExportSize, title?: string) => void;
  onOpenJsonModal: () => void;
}

export function ExportPopoverPanel({
  popoverId,
  triggerRef,
  imageMeta,
  onExportImage,
  onExportCube,
  onOpenJsonModal,
}: ExportPopoverPanelProps) {
  const qualityId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);

  const [format, setFormat] = useState<ExportOptions['format']>('image/png');
  const [qualityPercent, setQualityPercent] = useState(92);
  const [exporting, setExporting] = useState(false);

  // Fallback coordinate tethering when CSS position-area is unsupported
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;

    const onToggle = (ev: Event) => {
      const newState = (ev as Event & { newState?: string }).newState;
      if (newState !== 'open') return;
      if (typeof CSS !== 'undefined' && CSS.supports && CSS.supports('position-area', 'block-end')) {
        return;
      }
      const trigger = triggerRef.current;
      if (!trigger) return;
      const tRect = trigger.getBoundingClientRect();
      const pWidth = Math.min(320, window.innerWidth - 16);
      const top = Math.min(window.innerHeight - 360, tRect.bottom + 8);
      const left = Math.max(8, Math.min(tRect.right - pWidth, window.innerWidth - pWidth - 8));
      panel.style.top = `${Math.max(8, top)}px`;
      panel.style.left = `${left}px`;
    };

    panel.addEventListener('toggle', onToggle);
    return () => panel.removeEventListener('toggle', onToggle);
  }, [triggerRef]);

  const closePopover = () => {
    const panel = panelRef.current;
    if (panel && typeof panel.hidePopover === 'function') {
      try {
        panel.hidePopover();
      } catch {
        // Ignore if already closed
      }
    }
  };

  const handleImageExport = async () => {
    if (!imageMeta || exporting) return;
    setExporting(true);
    try {
      const ext = format === 'image/png' ? 'png' : format === 'image/jpeg' ? 'jpg' : 'webp';
      const baseName = imageMeta.name.replace(/\.[^.]+$/, '') || 'lumagrade';
      await onExportImage({
        format,
        quality: format === 'image/png' ? 1 : qualityPercent / 100,
        filename: `${baseName}-graded.${ext}`,
      });
      closePopover();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      ref={panelRef}
      id={popoverId}
      {...({ popover: 'auto' } as Record<string, string>)}
      className="anchored-export-panel w-[min(20rem,calc(100vw-1rem))]"
    >
      <div className="space-y-4 p-4">
        {/* 1. Full-Res Image Export */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-primary">Ekspor Foto Resolusi Asli</span>
            <span className="font-mono text-[11px] tabular-nums text-ink-muted">
              {imageMeta
                ? `${imageMeta.naturalWidth}×${imageMeta.naturalHeight}px`
                : 'Belum ada foto'}
            </span>
          </div>

          <div
            role="group"
            aria-label="Pilih format ekspor gambar"
            className="grid grid-cols-3 gap-1 rounded-md border border-darkroom-hairline bg-darkroom-panel p-1"
          >
            {(
              [
                { id: 'image/png', label: 'PNG 1:1' },
                { id: 'image/jpeg', label: 'JPEG' },
                { id: 'image/webp', label: 'WebP' },
              ] as const
            ).map((opt) => {
              const active = format === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFormat(opt.id)}
                  className={`min-h-11 rounded text-xs font-medium transition-colors ${
                    active
                      ? 'bg-darkroom-elevated text-amber-bright border border-darkroom-stroke'
                      : 'text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {format !== 'image/png' && (
            <div className="space-y-0.5 pt-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor={qualityId} className="text-ink-secondary">
                  Kualitas Kompresi
                </label>
                <span className="font-mono tabular-nums text-amber-bright">{qualityPercent}%</span>
              </div>
              <input
                id={qualityId}
                type="range"
                min={60}
                max={100}
                step={2}
                value={qualityPercent}
                aria-valuetext={`${qualityPercent}%`}
                onChange={(e) => setQualityPercent(Number(e.target.value))}
                style={
                  {
                    '--attr-min': 60,
                    '--attr-max': 100,
                    '--control-value': qualityPercent,
                  } as React.CSSProperties
                }
                className="studio-slider"
              />
            </div>
          )}

          <button
            type="button"
            disabled={!imageMeta || exporting}
            onClick={() => void handleImageExport()}
            className="studio-btn flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-amber-bright bg-amber-accent px-3.5 text-xs font-semibold text-amber-ink hover:bg-amber-bright disabled:border-darkroom-hairline disabled:bg-darkroom-elevated disabled:text-ink-muted disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{exporting ? 'Merender Resolusi Penuh...' : 'Unduh Foto Hasil Grading'}</span>
          </button>
        </div>

        {/* 2. Bake 3D LUT (.cube) */}
        <div className="space-y-2 border-t border-darkroom-hairline pt-3.5">
          <span className="block text-xs font-medium text-ink-primary">
            Panggang 3D LUT Standar (.CUBE)
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                onExportCube(17, 'LumaGrade Studio 17');
                closePopover();
              }}
              className="studio-btn inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-darkroom-stroke bg-darkroom-elevated px-2.5 text-xs font-medium text-teal-bright hover:bg-darkroom-hover"
            >
              <Box className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ekspor .cube (17³)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onExportCube(33, 'LumaGrade Studio 33');
                closePopover();
              }}
              className="studio-btn inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-darkroom-stroke bg-darkroom-elevated px-2.5 text-xs font-medium text-ink-primary hover:bg-darkroom-hover"
            >
              <Box className="h-3.5 w-3.5 text-teal-bright" aria-hidden="true" />
              <span>Presisi 33³</span>
            </button>
          </div>
        </div>

        {/* 3. JSON State Contract Inspector */}
        <div className="border-t border-darkroom-hairline pt-3">
          <button
            type="button"
            aria-label="Inspeksi kontrak JSON ColorGradingState"
            onClick={() => {
              closePopover();
              onOpenJsonModal();
            }}
            className="studio-btn flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-darkroom-stroke bg-darkroom-panel px-3 text-xs font-medium text-ink-secondary hover:bg-darkroom-elevated hover:text-ink-primary"
          >
            <FileCode2 className="h-4 w-4" aria-hidden="true" />
            <span>Inspeksi & Tempel Kontrak JSON</span>
          </button>
        </div>
      </div>
    </div>
  );
}
