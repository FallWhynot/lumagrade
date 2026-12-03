import { useEffect, useId, useRef, useState } from 'react';
import {
  Columns2,
  Copy,
  FolderOpen,
  ImagePlus,
  Maximize2,
  Minus,
  MoreVertical,
  Mountain,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { PixelReadout } from '../contracts/grading.types';
import { HistogramSampler } from '../engine/HistogramSampler';
import { PROCEDURAL_SCENES, type ProceduralSceneId } from '../engine/proceduralSample';
import type { WebGL2Renderer } from '../engine/WebGL2Renderer';
import { isLutOrPresetFilename } from '../parsers';
import { useGradingStore } from '../store/useGradingStore';
import { CanvasLeftRuler, CanvasTopRuler } from './CanvasRulers';

export interface CanvasViewportProps {
  canvasRef: React.RefObject<HTMLCanvasElement>;
  rendererRef: React.RefObject<WebGL2Renderer | null>;
  samplerRef?: React.RefObject<HistogramSampler | null>;
  originalPreviewUrl?: string | null;
  onOpenPhotoFile: (file: File) => void;
  onOpenLutOrPresetFile: (file: File) => void;
  onLoadProceduralSample: (sceneId?: ProceduralSceneId) => void;
}

export function CanvasViewport({
  canvasRef,
  rendererRef,
  samplerRef: externalSamplerRef,
  originalPreviewUrl = null,
  onOpenPhotoFile,
  onOpenLutOrPresetFile,
  onLoadProceduralSample,
}: CanvasViewportProps) {
  const zoomSliderId = useId();
  const emptyFileInputRef = useRef<HTMLInputElement | null>(null);
  const stageWrapperRef = useRef<HTMLDivElement | null>(null);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const localSamplerRef = useRef<HistogramSampler | null>(null);
  const activeSamplerRef = externalSamplerRef ?? localSamplerRef;

  const [dragActive, setDragActive] = useState(false);
  const [draggingDivider, setDraggingDivider] = useState(false);
  const [contextMenuOpen, setContextMenuOpen] = useState(false);
  const [panning, setPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, originX: 0, originY: 0 });
  const [pixelReadout, setPixelReadout] = useState<PixelReadout | null>(null);
  const [cursorYCoord, setCursorYCoord] = useState<number | null>(null);
  const [cursorNormY, setCursorNormY] = useState<number | null>(null);

  const grading = useGradingStore((s) => s.grading);
  const activeLut = useGradingStore((s) => s.activeLut);
  const projectTitle = useGradingStore((s) => s.projectTitle);
  const imageMeta = useGradingStore((s) => s.imageMeta);
  const imageStatus = useGradingStore((s) => s.imageStatus);
  const imageError = useGradingStore((s) => s.imageError);
  const compareMode = useGradingStore((s) => s.compareMode);
  const splitEnabled = useGradingStore((s) => s.splitEnabled);
  const splitPos = useGradingStore((s) => s.splitPos);
  const showOriginal = useGradingStore((s) => s.showOriginal);
  const showHighlightClip = useGradingStore((s) => s.showHighlightClip);
  const showShadowClip = useGradingStore((s) => s.showShadowClip);
  const zoomLevel = useGradingStore((s) => s.zoomLevel);
  const panOffset = useGradingStore((s) => s.panOffset);
  const surroundMatte = useGradingStore((s) => s.surroundMatte);
  const renderTimeMs = useGradingStore((s) => s.renderTimeMs);

  const setSplitEnabled = useGradingStore((s) => s.setSplitEnabled);
  const setSplitPos = useGradingStore((s) => s.setSplitPos);
  const setZoomLevel = useGradingStore((s) => s.setZoomLevel);
  const setPanOffset = useGradingStore((s) => s.setPanOffset);
  const setSurroundMatte = useGradingStore((s) => s.setSurroundMatte);
  const setImageEmpty = useGradingStore((s) => s.setImageEmpty);
  const resetAll = useGradingStore((s) => s.resetAll);
  const saveCustomPreset = useGradingStore((s) => s.saveCustomPreset);
  const toggleZenMode = useGradingStore((s) => s.toggleZenMode);
  const setRenderMetrics = useGradingStore((s) => s.setRenderMetrics);
  const pushToast = useGradingStore((s) => s.pushToast);

  if (!activeSamplerRef.current && typeof document !== 'undefined') {
    (activeSamplerRef as React.MutableRefObject<HistogramSampler | null>).current =
      new HistogramSampler();
  }

  // Schedule WebGL2 render + throttled 160x90 RGB/Luma histogram sampling
  useEffect(() => {
    if (imageStatus !== 'ready') return;
    let rafId = 0;
    rafId = requestAnimationFrame(() => {
      const renderer = rendererRef.current;
      const canvas = canvasRef.current;
      if (!renderer || !canvas) return;

      const ms = renderer.renderFrame({
        grading,
        lut: activeLut,
        splitEnabled: compareMode === 'split' || splitEnabled,
        splitPos,
        showOriginal,
        showHighlightClip,
        showShadowClip,
      });
      const hist = activeSamplerRef.current?.sampleFromSourceCanvas(canvas) ?? undefined;
      setRenderMetrics(ms, hist);
    });
    return () => cancelAnimationFrame(rafId);
  }, [
    imageStatus,
    imageMeta,
    grading,
    activeLut,
    compareMode,
    splitEnabled,
    splitPos,
    showOriginal,
    showHighlightClip,
    showShadowClip,
    rendererRef,
    canvasRef,
    activeSamplerRef,
    setRenderMetrics,
  ]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    if (isLutOrPresetFilename(file.name)) {
      onOpenLutOrPresetFile(file);
      return;
    }
    onOpenPhotoFile(file);
  };

  const updateSplitFromPointer = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    setSplitPos((clientX - rect.left) / rect.width);
  };

  useEffect(() => {
    if (!draggingDivider) return;
    const onMove = (ev: PointerEvent) => updateSplitFromPointer(ev.clientX);
    const onUp = () => setDraggingDivider(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  });

  useEffect(() => {
    if (!panning) return;
    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - panStartRef.current.x;
      const dy = ev.clientY - panStartRef.current.y;
      setPanOffset({
        x: panStartRef.current.originX + dx,
        y: panStartRef.current.originY + dy,
      });
    };
    const onUp = () => setPanning(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [panning, setPanOffset]);

  // Dismiss floating context menu on outside click or Escape key
  useEffect(() => {
    if (!contextMenuOpen) return;
    const onPointerDown = (ev: PointerEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(ev.target as Node)) {
        setContextMenuOpen(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setContextMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [contextMenuOpen]);

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;
    setCursorYCoord(Math.round(normY * (imageMeta?.naturalHeight ?? 1000)));
    setCursorNormY(normY);
    const sample = activeSamplerRef.current?.readNormalizedPixel(normX, normY) ?? null;
    setPixelReadout(sample);
  };

  const handleFullScreen = async () => {
    const el = stageWrapperRef.current;
    if (typeof document !== 'undefined' && document.fullscreenEnabled && el) {
      try {
        if (!document.fullscreenElement) {
          await el.requestFullscreen();
          return;
        }
        await document.exitFullscreen();
        return;
      } catch {
        // Fallback to Zen sidebar toggle if browser blocks Fullscreen API
      }
    }
    toggleZenMode();
  };

  const formattedFilename = (() => {
    if (!imageMeta) return 'Alpine_01 (png)';
    const dot = imageMeta.name.lastIndexOf('.');
    if (dot === -1) return `${imageMeta.name} (png)`;
    const stem = imageMeta.name.slice(0, dot);
    const ext = imageMeta.name.slice(dot + 1).toLowerCase();
    return `${stem} (${ext})`;
  })();

  const zoomPercent = Math.round(zoomLevel * 100);
  const isSplitActive = compareMode === 'split' || splitEnabled;
  const isSideBySide = compareMode === 'side-by-side';

  return (
    <main
      id="main-workspace"
      ref={stageWrapperRef}
      className="flex min-w-0 flex-1 flex-col bg-studio-surface"
      onDragOver={(e) => {
        e.preventDefault();
        if (!dragActive) setDragActive(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragActive(false);
      }}
      onDrop={handleDrop}
    >
      {/* Top Horizontal Coordinate Ruler */}
      <CanvasTopRuler naturalWidth={imageMeta?.naturalWidth} zoomLevel={zoomLevel} />

      <div className="flex min-h-0 flex-1">
        {/* Left Vertical Coordinate Ruler */}
        <CanvasLeftRuler
          naturalHeight={imageMeta?.naturalHeight}
          zoomLevel={zoomLevel}
          cursorY={cursorYCoord}
          cursorNormY={cursorNormY}
        />

        {/* Artboard Stage Column */}
        <div
          onWheel={(e) => {
            if (imageStatus !== 'ready' || (!e.ctrlKey && !e.metaKey)) return;
            e.preventDefault();
            const step = e.deltaY < 0 ? 0.1 : -0.1;
            setZoomLevel(zoomLevel + step);
          }}
          className={`relative flex min-w-0 flex-1 flex-col justify-between px-4 pt-3 transition-colors sm:px-8 sm:pt-4 ${
            surroundMatte === 'gray'
              ? 'bg-[#777777]'
              : surroundMatte === 'dark'
                ? 'bg-[#14171E]'
                : 'bg-studio-surface'
          } ${dragActive ? 'ring-2 ring-inset ring-studio-orange bg-studio-orange/5' : ''}`}
        >
          {/* Artboard Inner Frame */}
          <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center">
            {/* Filename, Surround Matte Switcher & Three-Dots Floating Context Menu Row */}
            {imageStatus === 'ready' && (
              <div className="relative mb-2 flex w-full items-center justify-between gap-2">
                <span
                  className={`truncate text-[12.5px] font-medium ${
                    surroundMatte === 'paper' ? 'text-studio-faint' : 'text-white/85'
                  }`}
                >
                  {formattedFilename}
                </span>

                <div className="flex items-center gap-2">
                  {/* 3-Option Surround Matte Switcher for Color Grading Accuracy */}
                  <div
                    role="group"
                    aria-label="Pilih latar surround kanvas"
                    className="flex items-center gap-1 rounded-full border border-studio-border bg-studio-surface/90 px-1.5 py-0.5 shadow-sm"
                  >
                    {(
                      [
                        { id: 'paper', label: 'Paper', swatch: 'bg-[#FFFFFF] border-[#CBD5E1]' },
                        { id: 'gray', label: '18% Gray', swatch: 'bg-[#777777] border-[#525252]' },
                        { id: 'dark', label: 'Dark', swatch: 'bg-[#14171E] border-[#334155]' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={surroundMatte === opt.id}
                        aria-label={`Surround matte ${opt.label}`}
                        title={`Latar kanvas: ${opt.label}`}
                        onClick={() => setSurroundMatte(opt.id)}
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full transition-all ${
                          surroundMatte === opt.id
                            ? 'ring-2 ring-studio-orange ring-offset-1 ring-offset-studio-surface'
                            : 'opacity-75 hover:opacity-100'
                        }`}
                      >
                        <span className={`h-3.5 w-3.5 rounded-full border ${opt.swatch}`} />
                      </button>
                    ))}
                  </div>

                  <div ref={contextMenuRef} className="relative">
                    <button
                      type="button"
                      aria-haspopup="menu"
                      aria-label="Menu opsi gambar"
                      aria-expanded={contextMenuOpen}
                      onClick={() => setContextMenuOpen(!contextMenuOpen)}
                      className={`studio-btn inline-flex h-8 w-8 items-center justify-center rounded-lg ${
                        surroundMatte === 'paper'
                          ? 'text-studio-muted hover:bg-studio-pill hover:text-studio-ink'
                          : 'text-white/85 hover:bg-white/15 hover:text-white'
                      }`}
                    >
                      <MoreVertical className="h-4 w-4" aria-hidden="true" />
                    </button>

                    {contextMenuOpen && (
                      <div
                        role="menu"
                        aria-label="Opsi gambar aktif"
                        className="absolute right-0 top-9 z-30 w-48 rounded-[16px] border border-studio-border bg-studio-surface p-1.5 shadow-[0_14px_34px_rgba(15,23,42,0.14)]"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setContextMenuOpen(false);
                            void saveCustomPreset(`${projectTitle} Copy`).then((saved) => {
                              pushToast({
                                tone: 'success',
                                title: `Disimpan sebagai "${saved.name}"`,
                              });
                            });
                          }}
                          className="flex min-h-10 w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-[12.5px] font-medium text-studio-ink hover:bg-studio-subtle"
                        >
                          <Copy className="h-3.5 w-3.5 text-studio-muted" aria-hidden="true" />
                          <span>Duplicate preset</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          aria-label="Reset seluruh parameter warna"
                          onClick={() => {
                            setContextMenuOpen(false);
                            resetAll();
                            pushToast({
                              tone: 'info',
                              title: 'Seluruh parameter direset ke netral',
                            });
                          }}
                          className="flex min-h-10 w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-[12.5px] font-medium text-studio-ink hover:bg-studio-subtle"
                        >
                          <RotateCcw className="h-3.5 w-3.5 text-studio-muted" aria-hidden="true" />
                          <span>Reset settings</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setContextMenuOpen(false);
                            setImageEmpty();
                          }}
                          className="flex min-h-10 w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-[12.5px] font-medium text-[#E5484D] hover:bg-[#E5484D]/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Close image</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* WebGL2 Photo Frame (Single / Split Wipe / Side-by-Side) */}
            <div
              className={`relative flex w-full items-center justify-center overflow-hidden ${
                imageStatus === 'ready' ? 'flex' : 'hidden'
              } ${isSideBySide ? 'grid grid-cols-1 gap-3 md:grid-cols-2' : ''}`}
            >
              {imageStatus === 'ready' && isSideBySide && originalPreviewUrl && (
                <div className="relative flex items-center justify-center overflow-hidden bg-studio-subtle">
                  <img
                    src={originalPreviewUrl}
                    alt={`Foto asli sebelum grading: ${imageMeta?.name ?? ''}`}
                    width={imageMeta?.proxyWidth ?? 800}
                    height={imageMeta?.proxyHeight ?? 500}
                    className="max-h-[42dvh] max-w-full object-contain lg:max-h-[calc(100vh-19rem)]"
                  />
                  <span className="pointer-events-none absolute left-3 top-3 rounded-md bg-studio-surface/90 px-2.5 py-1 text-[11px] font-semibold text-studio-ink shadow-sm">
                    Original
                  </span>
                </div>
              )}

              <div
                style={{
                  transform:
                    zoomLevel !== 1
                      ? `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomLevel})`
                      : undefined,
                  transformOrigin: 'center center',
                }}
                onPointerDown={(e) => {
                  if (zoomLevel <= 1 || draggingDivider) return;
                  if ((e.target as HTMLElement).closest('button')) return;
                  setPanning(true);
                  panStartRef.current = {
                    x: e.clientX,
                    y: e.clientY,
                    originX: panOffset.x,
                    originY: panOffset.y,
                  };
                }}
                className={`relative inline-flex max-w-full items-center justify-center ${
                  zoomLevel > 1 ? (panning ? 'cursor-grabbing' : 'cursor-grab') : ''
                }`}
              >
                <canvas
                  ref={canvasRef}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerLeave={() => {
                    setPixelReadout(null);
                    setCursorYCoord(null);
                    setCursorNormY(null);
                  }}
                  aria-label={
                    imageMeta
                      ? `Pratinjau WebGL2 untuk ${imageMeta.name}`
                      : 'Kanvas pratinjau warna WebGL2'
                  }
                  className={`max-w-full object-contain ${
                    isSideBySide
                      ? 'max-h-[40dvh] lg:max-h-[calc(100dvh-20rem)]'
                      : 'max-h-[46dvh] lg:max-h-[calc(100dvh-19.5rem)]'
                  }`}
                />

                {/* Split Wipe Draggable Line */}
                {imageStatus === 'ready' && isSplitActive && !isSideBySide && !showOriginal && (
                  <div
                    style={{ left: `${splitPos * 100}%` }}
                    className="pointer-events-none absolute inset-y-0 -translate-x-1/2"
                  >
                    <div className="h-full w-0.5 bg-studio-orange shadow-sm" />
                    <button
                      type="button"
                      aria-label="Geser pemisah perbandingan sebelum dan sesudah"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDraggingDivider(true);
                      }}
                      className="studio-btn pointer-events-auto absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-studio-orange bg-studio-surface text-studio-orange shadow-lg"
                    >
                      <Columns2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {/* Cyan Floating Live Pixel / GPU Badge (inspired by cyan pill in reference) */}
                {imageStatus === 'ready' && pixelReadout && (
                  <div className="pointer-events-none absolute bottom-3 right-3 rounded-full border border-[#5AD8E6] bg-[#8BEBF7] px-3 py-1 font-mono text-[11px] font-semibold text-[#10343B] shadow-md">
                    RGB {pixelReadout.r},{pixelReadout.g},{pixelReadout.b} · L{' '}
                    {pixelReadout.lumaPercent}%
                  </div>
                )}

                {imageStatus === 'ready' && showOriginal && (
                  <div className="pointer-events-none absolute left-3 top-3 rounded-lg bg-studio-surface/95 px-3 py-1 text-xs font-semibold text-studio-orange shadow-md">
                    Original (Before)
                  </div>
                )}
              </div>
            </div>

            {/* Quick-Start Scene Selector when user closes image or in headless empty mode */}
            {imageStatus === 'empty' && (
              <div className="my-4 w-full max-w-2xl rounded-2xl border border-studio-border bg-studio-subtle p-6 shadow-sm">
                <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-studio-orange/15 text-studio-orange">
                      <ImagePlus className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-studio-ink">
                        Pilih Foto atau Skena Lanskap
                      </h2>
                      <p className="mt-0.5 text-xs leading-relaxed text-studio-muted">
                        Tarik foto (PNG, JPEG, WebP) atau file LUT (.cube, .3dl, .png, .xmp, .look)
                        ke kanvas ini. Semua diproses 100% lokal di GPU WebGL2.
                      </p>
                    </div>
                  </div>

                  <input
                    ref={emptyFileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/avif"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) onOpenPhotoFile(file);
                      e.target.value = '';
                    }}
                  />

                  <button
                    type="button"
                    onClick={() => emptyFileInputRef.current?.click()}
                    className="studio-btn inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-studio-orange px-4 text-xs font-bold uppercase tracking-wide text-white shadow-[0_6px_16px_rgba(242,107,39,0.28)] hover:bg-studio-orangeHover"
                  >
                    <FolderOpen className="h-4 w-4" aria-hidden="true" />
                    <span>Buka Foto</span>
                  </button>
                </div>

                <div className="mt-5 border-t border-studio-border pt-4">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-medium text-studio-muted">
                      <Mountain className="h-3.5 w-3.5 text-studio-orange" aria-hidden="true" />
                      <span>Skena lanskap siap uji:</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onLoadProceduralSample('alpine-sunset')}
                      className="text-xs font-semibold text-studio-orange hover:underline"
                    >
                      Muat Lanskap Uji Prosedural
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {PROCEDURAL_SCENES.map((scene) => (
                      <button
                        key={scene.id}
                        type="button"
                        onClick={() => onLoadProceduralSample(scene.id)}
                        className="studio-btn overflow-hidden rounded-xl border border-studio-border bg-studio-surface text-left hover:border-studio-orange"
                      >
                        <span
                          aria-hidden="true"
                          style={{ background: scene.previewGradient }}
                          className="block h-14 w-full"
                        />
                        <span className="block p-2.5">
                          <span className="block text-xs font-semibold text-studio-ink">
                            {scene.title}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-studio-muted">
                            {scene.subtitle}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {imageStatus === 'loading' && (
              <div
                role="status"
                className="my-6 rounded-2xl border border-studio-border bg-studio-subtle px-6 py-5 text-center"
              >
                <p className="text-sm font-semibold text-studio-ink">
                  Menyiapkan kanvas WebGL2...
                </p>
              </div>
            )}

            {imageStatus === 'error' && (
              <div
                role="alert"
                className="my-6 max-w-md rounded-2xl border border-[#E5484D] bg-studio-subtle p-6 text-center"
              >
                <p className="text-sm font-semibold text-[#E5484D]">Gagal Memuat Gambar</p>
                <p className="mt-1 text-xs text-studio-muted">{imageError}</p>
              </div>
            )}

            {/* Two Outlined Action Pill Buttons Centered Below Image */}
            {imageStatus === 'ready' && (
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  aria-pressed={isSplitActive}
                  onClick={() => setSplitEnabled(!isSplitActive)}
                  className={`studio-btn inline-flex min-h-10 items-center gap-2 rounded-[10px] border px-4 py-1.5 text-[12px] font-semibold ${
                    isSplitActive
                      ? 'border-studio-orange bg-studio-orange/10 text-studio-orange'
                      : 'border-studio-borderStrong bg-studio-surface text-studio-ink hover:bg-studio-subtle'
                  }`}
                >
                  <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Split Wipe</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleFullScreen()}
                  className="studio-btn inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-studio-borderStrong bg-studio-surface px-4 py-1.5 text-[11.5px] font-bold uppercase tracking-[0.04em] text-studio-ink hover:bg-studio-subtle"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>FULL SCREEN</span>
                </button>
              </div>
            )}
          </div>

          {/* Bottom Rounded Tactile Zoom Dock with -, Fit, + Controls */}
          <div className="mx-auto mt-2 w-full max-w-[380px] rounded-t-[22px] border-x border-t border-studio-border bg-studio-topbar px-5 pb-2 pt-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={zoomSliderId} className="text-[12px] font-semibold text-studio-ink">
                Zoom
              </label>
              <div className="flex items-center gap-1.5">
                {imageStatus === 'ready' && (
                  <span className="font-mono text-[10px] text-studio-faint">
                    {renderTimeMs.toFixed(1)}ms
                  </span>
                )}
                <button
                  type="button"
                  aria-label="Perkecil zoom"
                  onClick={() => setZoomLevel(zoomLevel - 0.15)}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-studio-pill text-studio-ink hover:bg-studio-borderStrong/40"
                >
                  <Minus className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Reset zoom ke 100% Fit"
                  title="Kembali ke 100% Fit"
                  onClick={() => setZoomLevel(1)}
                  className="rounded-[6px] bg-studio-pill px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-studio-ink hover:text-studio-orange"
                >
                  {zoomPercent}%
                </button>
                <button
                  type="button"
                  aria-label="Perbesar zoom"
                  onClick={() => setZoomLevel(zoomLevel + 0.15)}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-studio-pill text-studio-ink hover:bg-studio-borderStrong/40"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>

            <input
              id={zoomSliderId}
              type="range"
              min={25}
              max={250}
              step={5}
              value={zoomPercent}
              aria-valuetext={`${zoomPercent}%`}
              title="Klik ganda untuk kembali ke 100% Fit"
              onDoubleClick={() => setZoomLevel(1)}
              onChange={(e) => setZoomLevel(Number(e.target.value) / 100)}
              style={
                {
                  '--attr-min': 25,
                  '--attr-max': 250,
                  '--control-value': zoomPercent,
                } as React.CSSProperties
              }
              className="tactile-slider"
            />
          </div>
        </div>
      </div>
    </main>
  );
}
