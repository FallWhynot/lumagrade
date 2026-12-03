import { useEffect, useId, useRef, useState } from 'react';
import { useStore } from 'zustand';
import {
  ChevronDown,
  CopyPlus,
  Download,
  Eye,
  FolderOpen,
  Mountain,
  Plus,
  Redo2,
  SquarePen,
  Undo2,
} from 'lucide-react';
import type { ExportOptions } from '../contracts/grading.types';
import type { CubeExportSize } from '../engine/CubeExporter';
import { PROCEDURAL_SCENES, type ProceduralSceneId } from '../engine/proceduralSample';
import { useGradingStore } from '../store/useGradingStore';
import { ExportPopoverPanel } from './ExportPopoverPanel';

export interface TopToolbarProps {
  onOpenPhotoFile: (file: File) => void;
  onLoadProceduralSample: (sceneId?: ProceduralSceneId) => void;
  onExportImage: (options: ExportOptions) => Promise<void>;
  onExportCube: (size: CubeExportSize, title?: string) => void;
}

export function TopToolbar({
  onOpenPhotoFile,
  onLoadProceduralSample,
  onExportImage,
  onExportCube,
}: TopToolbarProps) {
  const fileInputId = useId();
  const exportPopoverId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const exportTriggerRef = useRef<HTMLButtonElement | null>(null);
  const photoMenuRef = useRef<HTMLDivElement | null>(null);

  const [editingTitle, setEditingTitle] = useState(false);
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);

  const projectTitle = useGradingStore((s) => s.projectTitle);
  const imageMeta = useGradingStore((s) => s.imageMeta);
  const imageStatus = useGradingStore((s) => s.imageStatus);
  const compareMode = useGradingStore((s) => s.compareMode);
  const showOriginal = useGradingStore((s) => s.showOriginal);

  const setProjectTitle = useGradingStore((s) => s.setProjectTitle);
  const setCompareMode = useGradingStore((s) => s.setCompareMode);
  const setShowOriginal = useGradingStore((s) => s.setShowOriginal);
  const setLutModalOpen = useGradingStore((s) => s.setLutModalOpen);
  const setJsonModalOpen = useGradingStore((s) => s.setJsonModalOpen);

  const pastCount = useStore(useGradingStore.temporal, (state) => state.pastStates.length);
  const futureCount = useStore(useGradingStore.temporal, (state) => state.futureStates.length);

  // Dismiss photo/scene dropdown on outside click or Escape
  useEffect(() => {
    if (!photoMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (photoMenuRef.current && !photoMenuRef.current.contains(e.target as Node)) {
        setPhotoMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPhotoMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [photoMenuOpen]);

  return (
    <header className="w-full select-none bg-studio-surface">
      <input
        ref={fileInputRef}
        id={fileInputId}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/avif"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onOpenPhotoFile(file);
          e.target.value = '';
        }}
      />

      {/* Row 1: Studio Window Tab Strip */}
      <div className="flex items-center justify-between border-b border-studio-border bg-studio-topbar px-3 pt-2 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          {/* Studio Traffic Dots */}
          <div aria-hidden="true" className="mr-2 hidden items-center gap-1.5 sm:flex">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ED6A5E]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#F4BF4F]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#61C554]" />
          </div>

          {/* Active Document Tab */}
          <div className="-mb-px flex max-w-[14rem] items-center gap-2 rounded-t-[12px] border-x border-t border-studio-border bg-studio-surface px-4 py-2 text-[12.5px] font-semibold text-studio-ink">
            <span className="truncate">{projectTitle}</span>
          </div>

          {/* Side-by-Side Compare & Open New Photo Tab Buttons */}
          <button
            type="button"
            aria-pressed={compareMode === 'side-by-side'}
            aria-label="Sandingkan foto asli dan hasil grading"
            title="Sandingkan Asli vs Hasil Grading"
            onClick={() =>
              setCompareMode(compareMode === 'side-by-side' ? 'single' : 'side-by-side')
            }
            className={`studio-btn mb-1 inline-flex h-8 w-8 items-center justify-center rounded-lg ${
              compareMode === 'side-by-side'
                ? 'bg-studio-orange/15 text-studio-orange'
                : 'text-studio-muted hover:bg-studio-pill hover:text-studio-ink'
            }`}
          >
            <CopyPlus className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label="Buka Foto"
            title="Buka foto baru dari perangkat"
            onClick={() => fileInputRef.current?.click()}
            className="studio-btn mb-1 inline-flex h-8 w-8 items-center justify-center rounded-lg text-studio-muted hover:bg-studio-pill hover:text-studio-ink"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Top-Right Universal LUT Importer Pill with Orange Notification Dot */}
        <div className="mb-1.5 flex items-center gap-2">
          <button
            type="button"
            aria-label="Impor LUT / Preset"
            onClick={() => setLutModalOpen(true)}
            className="studio-btn relative inline-flex min-h-9 items-center gap-1.5 rounded-[10px] border border-studio-borderStrong bg-studio-surface px-3.5 py-1.5 text-[12px] font-semibold text-studio-ink shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:bg-studio-subtle"
          >
            <span>Impor LUT / Preset</span>
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-studio-orange"
            />
          </button>
        </div>
      </div>

      {/* Row 2: Dimensions, Hold-to-Compare Original, Undo/Redo, Editable Title, Photo/Scene Menu & DOWNLOAD */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-studio-border bg-studio-surface px-3 py-2.5 sm:px-5">
        {/* Left: Dimensions Readout + Hold-to-Compare Original + Undo/Redo */}
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="hidden text-[12.5px] font-medium text-studio-muted md:inline">
            Dimensions
          </span>
          <span className="inline-flex min-h-9 items-center rounded-[10px] border border-studio-border bg-studio-subtle px-3 font-mono text-[12.5px] font-semibold tabular-nums text-studio-ink">
            {imageMeta
              ? `${imageMeta.naturalWidth} x ${imageMeta.naturalHeight}`
              : 'Belum ada foto'}
          </span>

          <button
            type="button"
            disabled={imageStatus !== 'ready'}
            aria-pressed={showOriginal}
            title="Tahan tombol ini atau tekan Space untuk melihat foto asli"
            onPointerDown={() => {
              if (imageStatus === 'ready') setShowOriginal(true);
            }}
            onPointerUp={() => setShowOriginal(false)}
            onPointerLeave={() => setShowOriginal(false)}
            onPointerCancel={() => setShowOriginal(false)}
            onKeyDown={(e) => {
              if (imageStatus === 'ready' && (e.key === ' ' || e.key === 'Enter')) {
                e.preventDefault();
                setShowOriginal(true);
              }
            }}
            onKeyUp={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                setShowOriginal(false);
              }
            }}
            className={`studio-btn inline-flex min-h-9 items-center gap-2 rounded-[10px] border px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.04em] disabled:opacity-40 ${
              showOriginal
                ? 'border-studio-orange bg-studio-orange/10 text-studio-orange'
                : 'border-studio-borderStrong bg-studio-surface text-studio-ink hover:bg-studio-subtle'
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ASLI (SPACE)</span>
          </button>

          <div className="flex items-center gap-1" role="group" aria-label="Riwayat perubahan">
            <button
              type="button"
              aria-disabled={pastCount === 0 ? 'true' : undefined}
              onClick={() => {
                if (pastCount === 0) return;
                useGradingStore.temporal.getState().undo();
              }}
              aria-label="Urungkan perubahan terakhir (Ctrl+Z)"
              title="Urungkan (Ctrl+Z)"
              className={`studio-btn inline-flex h-9 w-9 items-center justify-center rounded-[9px] border border-studio-border bg-studio-subtle text-studio-ink ${
                pastCount === 0 ? 'opacity-35' : 'hover:border-studio-borderStrong'
              }`}
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-disabled={futureCount === 0 ? 'true' : undefined}
              onClick={() => {
                if (futureCount === 0) return;
                useGradingStore.temporal.getState().redo();
              }}
              aria-label="Ulangi perubahan (Ctrl+Y)"
              title="Ulangi (Ctrl+Y)"
              className={`studio-btn inline-flex h-9 w-9 items-center justify-center rounded-[9px] border border-studio-border bg-studio-subtle text-studio-ink ${
                futureCount === 0 ? 'opacity-35' : 'hover:border-studio-borderStrong'
              }`}
            >
              <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Center: Editable Project Title with Pencil Icon */}
        <div className="hidden items-center gap-2 lg:flex">
          {editingTitle ? (
            <input
              type="text"
              autoFocus
              aria-label="Nama proyek atau preset"
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              onBlur={() => setEditingTitle(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === 'Escape') {
                  setEditingTitle(false);
                }
              }}
              className="h-8 rounded-lg border border-studio-orange bg-studio-subtle px-2.5 text-[14px] font-medium text-studio-ink"
            />
          ) : (
            <h1 className="text-[15px] font-medium tracking-[-0.01em] text-studio-muted">
              {projectTitle || 'LumaGrade Studio'}
            </h1>
          )}
          <button
            type="button"
            aria-label="Ubah nama proyek"
            title="Ubah nama proyek"
            onClick={() => setEditingTitle(!editingTitle)}
            className="studio-btn inline-flex h-8 w-8 items-center justify-center rounded-lg text-studio-muted hover:bg-studio-pill hover:text-studio-ink"
          >
            <SquarePen className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Right: Genuine Photo & Sample Scene Switcher Dropdown + DOWNLOAD Popover Trigger */}
        <div className="flex items-center gap-2">
          <div ref={photoMenuRef} className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={photoMenuOpen}
              aria-label="Pilih foto atau skena uji"
              onClick={() => setPhotoMenuOpen((prev) => !prev)}
              className="studio-btn inline-flex min-h-10 items-center gap-1.5 rounded-[11px] border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-ink hover:bg-studio-subtle"
            >
              <span>Foto</span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-studio-muted transition-transform ${
                  photoMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {photoMenuOpen && (
              <div
                role="menu"
                aria-label="Menu sumber foto dan skena uji"
                className="absolute right-0 top-11 z-40 w-60 rounded-[16px] border border-studio-borderStrong bg-studio-surface p-1.5 shadow-[0_14px_34px_rgba(15,23,42,0.16)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setPhotoMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="flex min-h-10 w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-xs font-semibold text-studio-ink hover:bg-studio-subtle"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-studio-orange" aria-hidden="true" />
                  <span>Buka Foto dari Perangkat...</span>
                </button>

                <div className="my-1 border-t border-studio-border" />
                <span className="block px-3 py-1 text-[10.5px] font-semibold uppercase tracking-wide text-studio-faint">
                  Skena Lanskap Uji
                </span>

                {PROCEDURAL_SCENES.map((scene) => (
                  <button
                    key={scene.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setPhotoMenuOpen(false);
                      onLoadProceduralSample(scene.id);
                    }}
                    className={`flex min-h-10 w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-xs font-medium hover:bg-studio-subtle ${
                      imageMeta?.sceneId === scene.id
                        ? 'text-studio-orange font-semibold'
                        : 'text-studio-ink'
                    }`}
                  >
                    <Mountain className="h-3.5 w-3.5 shrink-0 text-studio-muted" aria-hidden="true" />
                    <span className="truncate">{scene.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            ref={exportTriggerRef}
            type="button"
            {...({ popovertarget: exportPopoverId } as Record<string, string>)}
            className="studio-btn inline-flex min-h-10 items-center gap-2 rounded-[11px] border border-studio-borderStrong bg-studio-subtle px-4 py-2 text-[11.5px] font-bold uppercase tracking-[0.04em] text-studio-ink hover:bg-studio-pill"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>DOWNLOAD</span>
          </button>
        </div>
      </div>

      <ExportPopoverPanel
        popoverId={exportPopoverId}
        triggerRef={exportTriggerRef}
        imageMeta={imageMeta}
        onExportImage={onExportImage}
        onExportCube={onExportCube}
        onOpenJsonModal={() => setJsonModalOpen(true)}
      />
    </header>
  );
}
