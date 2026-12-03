import { useCallback, useEffect, useRef, useState } from 'react';
import type { ExportOptions } from './contracts/grading.types';
import type { UniversalImportResult } from './contracts/lut.types';
import { exportGradingToCubeString, type CubeExportSize } from './engine/CubeExporter';
import { HistogramSampler } from './engine/HistogramSampler';
import {
  PROCEDURAL_SCENES,
  createProceduralLandscapeCanvas,
  type ProceduralSceneId,
} from './engine/proceduralSample';
import { extractThumbnailSourcePixels } from './engine/ThumbnailPreviewGenerator';
import { WebGL2Renderer } from './engine/WebGL2Renderer';
import { isLutOrPresetFilename, parseUniversalFile } from './parsers';
import { useGradingStore } from './store/useGradingStore';
import { CanvasViewport } from './components/CanvasViewport';
import { JsonContractModal } from './components/JsonContractModal';
import { LeftToolRail } from './components/LeftToolRail';
import { LutImporterModal } from './components/LutImporterModal';
import { RightInspectorPanel } from './components/RightInspectorPanel';
import { ToastNotification } from './components/ToastNotification';
import { TopToolbar } from './components/TopToolbar';

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<WebGL2Renderer | null>(null);
  const samplerRef = useRef<HistogramSampler | null>(null);
  const autoLoadedRef = useRef(false);

  const [thumbnailBasePixels, setThumbnailBasePixels] = useState<Uint8ClampedArray | null>(null);
  const [originalPreviewUrl, setOriginalPreviewUrl] = useState<string | null>(null);

  const leftSidebarOpen = useGradingStore((s) => s.leftSidebarOpen);
  const rightSidebarOpen = useGradingStore((s) => s.rightSidebarOpen);
  const hydrateFromStorage = useGradingStore((s) => s.hydrateFromStorage);
  const setImageLoading = useGradingStore((s) => s.setImageLoading);
  const setImageReady = useGradingStore((s) => s.setImageReady);
  const setImageError = useGradingStore((s) => s.setImageError);
  const setRenderMetrics = useGradingStore((s) => s.setRenderMetrics);
  const addImportedLut = useGradingStore((s) => s.addImportedLut);
  const applyGradingValues = useGradingStore((s) => s.applyGradingValues);
  const setShowOriginal = useGradingStore((s) => s.setShowOriginal);
  const toggleZenMode = useGradingStore((s) => s.toggleZenMode);
  const pushToast = useGradingStore((s) => s.pushToast);

  useEffect(() => {
    void hydrateFromStorage();
  }, [hydrateFromStorage]);

  const ensureRenderer = useCallback((): WebGL2Renderer => {
    if (rendererRef.current) {
      return rendererRef.current;
    }
    const canvas = canvasRef.current;
    if (!canvas) {
      throw new Error('Elemen kanvas WebGL2 belum tersedia.');
    }
    const instance = new WebGL2Renderer(canvas);
    rendererRef.current = instance;
    if (!samplerRef.current) {
      samplerRef.current = new HistogramSampler();
    }
    return instance;
  }, []);

  useEffect(() => {
    return () => {
      rendererRef.current?.dispose();
      rendererRef.current = null;
    };
  }, []);

  const applyImportResult = useCallback(
    async (result: UniversalImportResult) => {
      if (result.kind === 'lut') {
        await addImportedLut(result.lut);
        pushToast({
          tone: 'success',
          title: `3D LUT "${result.lut.name}" aktif`,
          detail: `Format ${result.lut.formatLabel} diunggah ke tekstur 3D GPU.`,
        });
      } else {
        applyGradingValues(result.values, null);
        pushToast({
          tone: 'success',
          title: `Preset "${result.name}" diterapkan`,
          detail: `${result.matchedFields} parameter warna dimuat ke studio.`,
        });
      }
    },
    [addImportedLut, applyGradingValues, pushToast],
  );

  const handleOpenLutOrPresetFile = useCallback(
    async (file: File) => {
      try {
        const parsed = await parseUniversalFile(file);
        await applyImportResult(parsed);
      } catch (err) {
        pushToast({
          tone: 'error',
          title: `Gagal mengimpor ${file.name}`,
          detail: err instanceof Error ? err.message : 'Format LUT atau preset tidak dikenali.',
        });
      }
    },
    [applyImportResult, pushToast],
  );

  const handleOpenPhotoFile = useCallback(
    async (file: File) => {
      if (isLutOrPresetFilename(file.name)) {
        await handleOpenLutOrPresetFile(file);
        return;
      }

      setImageLoading();
      try {
        const renderer = ensureRenderer();
        const bitmap = await createImageBitmap(file);
        const { proxyWidth, proxyHeight } = renderer.uploadImageSource(
          bitmap,
          bitmap.width,
          bitmap.height,
        );
        setOriginalPreviewUrl(renderer.getOriginalPreviewDataUrl());
        setThumbnailBasePixels(extractThumbnailSourcePixels(bitmap));

        const state = useGradingStore.getState();
        const ms = renderer.renderFrame({
          grading: state.grading,
          lut: state.activeLut,
          splitEnabled: state.splitEnabled,
          splitPos: state.splitPos,
          showOriginal: state.showOriginal,
          showHighlightClip: state.showHighlightClip,
          showShadowClip: state.showShadowClip,
        });
        const hist =
          samplerRef.current?.sampleFromSourceCanvas(renderer.getCanvas(), true) ?? undefined;

        setImageReady({
          name: file.name,
          naturalWidth: bitmap.width,
          naturalHeight: bitmap.height,
          proxyWidth,
          proxyHeight,
        });
        setRenderMetrics(ms, hist);
      } catch (err) {
        setImageError(
          err instanceof Error
            ? err.message
            : 'Format gambar tidak didukung atau WebGL2 tidak tersedia.',
        );
      }
    },
    [
      ensureRenderer,
      handleOpenLutOrPresetFile,
      setImageError,
      setImageLoading,
      setImageReady,
      setRenderMetrics,
    ],
  );

  const handleLoadProceduralSample = useCallback(
    (sceneId: ProceduralSceneId = 'alpine-sunset', silent = false) => {
      setImageLoading();
      try {
        const renderer = ensureRenderer();
        const sampleCanvas = createProceduralLandscapeCanvas(1600, 1000, sceneId);
        const { proxyWidth, proxyHeight } = renderer.uploadImageSource(sampleCanvas, 1600, 1000);
        setOriginalPreviewUrl(renderer.getOriginalPreviewDataUrl());
        setThumbnailBasePixels(extractThumbnailSourcePixels(sampleCanvas));

        const state = useGradingStore.getState();
        const ms = renderer.renderFrame({
          grading: state.grading,
          lut: state.activeLut,
          splitEnabled: state.splitEnabled,
          splitPos: state.splitPos,
          showOriginal: state.showOriginal,
          showHighlightClip: state.showHighlightClip,
          showShadowClip: state.showShadowClip,
        });
        const hist =
          samplerRef.current?.sampleFromSourceCanvas(renderer.getCanvas(), true) ?? undefined;

        const sceneInfo = PROCEDURAL_SCENES.find((s) => s.id === sceneId);
        setImageReady({
          name: `${sceneId}.png`,
          naturalWidth: 1600,
          naturalHeight: 1000,
          proxyWidth,
          proxyHeight,
          isProceduralSample: true,
          sceneId,
        });
        setRenderMetrics(ms, hist);
        if (!silent) {
          pushToast({
            tone: 'info',
            title: `Skena "${sceneInfo?.title ?? 'Lanskap Uji'}" dimuat`,
          });
        }
      } catch (err) {
        setImageError(
          err instanceof Error ? err.message : 'Gagal membuat kanvas uji di WebGL2.',
        );
      }
    },
    [ensureRenderer, pushToast, setImageError, setImageLoading, setImageReady, setRenderMetrics],
  );

  // Auto-load initial procedural landscape in real WebGL2 browsers so the artboard, rulers & thumbnails are immediately live
  useEffect(() => {
    if (autoLoadedRef.current) return;
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return;
    if (useGradingStore.getState().imageStatus !== 'empty') return;
    autoLoadedRef.current = true;
    try {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (probe) {
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        handleLoadProceduralSample('alpine-sunset', true);
      }
    } catch {
      // Leave empty dropzone when WebGL2 is unavailable
    }
  }, [handleLoadProceduralSample]);

  const handleExportImage = useCallback(
    async (options: ExportOptions) => {
      try {
        const renderer = ensureRenderer();
        const { grading, activeLut } = useGradingStore.getState();
        const blob = await renderer.exportFullResolution(grading, activeLut, options);
        triggerBlobDownload(blob, options.filename);
        pushToast({
          tone: 'success',
          title: `Foto diekspor (${options.filename})`,
          detail: 'Dirender pada resolusi asli penuh menggunakan pipeline WebGL2 1:1.',
        });
      } catch (err) {
        pushToast({
          tone: 'error',
          title: 'Ekspor foto gagal',
          detail:
            err instanceof Error ? err.message : 'Terjadi kendala saat merender resolusi penuh.',
        });
      }
    },
    [ensureRenderer, pushToast],
  );

  const handleExportCube = useCallback(
    (size: CubeExportSize, title = 'LumaGrade Studio Look') => {
      try {
        const { grading, activeLut } = useGradingStore.getState();
        const gl = rendererRef.current?.getContext() ?? null;
        const cubeContent = exportGradingToCubeString(grading, activeLut, { size, title, gl });
        const slug =
          title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'lumagrade-look';
        const blob = new Blob([cubeContent], { type: 'text/plain;charset=utf-8' });
        triggerBlobDownload(blob, `${slug}-${size}.cube`);
        pushToast({
          tone: 'success',
          title: `3D LUT ${size}³ (.cube) diunduh`,
          detail: 'Siap dipakai di DaVinci Resolve, Premiere, Lightroom, dan OBS.',
        });
      } catch (err) {
        pushToast({
          tone: 'error',
          title: 'Gagal memanggang file .cube',
          detail: err instanceof Error ? err.message : 'Kesalahan pada eksportir LUT.',
        });
      }
    },
    [pushToast],
  );

  // Global shortcuts: Space (Original Peek), Ctrl+Z / Ctrl+Y (Undo/Redo), \ (Zen)
  useEffect(() => {
    const isInteractiveField = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      if (tag === 'INPUT') {
        const type = (target as HTMLInputElement).type;
        return type !== 'range';
      }
      return (
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        tag === 'BUTTON' ||
        target.isContentEditable ||
        target.closest('dialog[open]') !== null
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const state = useGradingStore.getState();
      if (state.lutModalOpen || state.jsonModalOpen) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (isInteractiveField(e.target)) return;
        e.preventDefault();
        if (e.shiftKey) {
          useGradingStore.temporal.getState().redo();
        } else {
          useGradingStore.temporal.getState().undo();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        if (isInteractiveField(e.target)) return;
        e.preventDefault();
        useGradingStore.temporal.getState().redo();
        return;
      }

      if (!isInteractiveField(e.target) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === '\\') {
          e.preventDefault();
          toggleZenMode();
          return;
        }
      }

      if (e.code === 'Space' && !isInteractiveField(e.target) && state.imageStatus === 'ready') {
        e.preventDefault();
        if (!e.repeat) {
          setShowOriginal(true);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setShowOriginal(false);
      }
    };

    const onBlur = () => {
      setShowOriginal(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [setShowOriginal, toggleZenMode]);

  return (
    <div className="flex min-h-dvh w-full flex-col bg-studio-surface font-sans text-studio-ink lg:h-dvh">
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-studio-orange focus:px-3 focus:py-2 focus:text-xs focus:font-bold focus:text-white"
      >
        Lewati ke kanvas kerja utama
      </a>

      <TopToolbar
        onOpenPhotoFile={(file) => void handleOpenPhotoFile(file)}
        onLoadProceduralSample={(sceneId) => handleLoadProceduralSample(sceneId, false)}
        onExportImage={handleExportImage}
        onExportCube={handleExportCube}
      />

      {/* 3-Zone Reference Studio Frame: Left Slim Icon Rail | Center Ruled Artboard | Right Tactile Inspector */}
      <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
        {leftSidebarOpen && <LeftToolRail />}

        <CanvasViewport
          canvasRef={canvasRef}
          rendererRef={rendererRef}
          samplerRef={samplerRef}
          originalPreviewUrl={originalPreviewUrl}
          onOpenPhotoFile={(file) => void handleOpenPhotoFile(file)}
          onOpenLutOrPresetFile={(file) => void handleOpenLutOrPresetFile(file)}
          onLoadProceduralSample={(sceneId) => handleLoadProceduralSample(sceneId, false)}
        />

        {rightSidebarOpen && <RightInspectorPanel thumbnailBasePixels={thumbnailBasePixels} />}
      </div>

      <LutImporterModal
        onApplyImportResult={applyImportResult}
        onExportCube={(size, title) => handleExportCube(size, title)}
      />
      <JsonContractModal />
      <ToastNotification />
    </div>
  );
}

export default App;
