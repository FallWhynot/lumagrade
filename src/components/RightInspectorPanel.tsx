import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Folder, Grid2x2, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { DEFAULT_GRADING_STATE, type ColorGradingState, type HistogramBins } from '../contracts/grading.types';
import type { ParsedLut3D } from '../contracts/lut.types';
import {
  THUMBNAIL_HEIGHT,
  THUMBNAIL_WIDTH,
  computeGradingSignatureSwatches,
  renderGradedThumbnailDataUrl,
} from '../engine/ThumbnailPreviewGenerator';
import { reparseSquarePngLut } from '../parsers/parsePngLut';
import { BUILTIN_FILM_LUTS } from '../presets/builtinLuts';
import { CATALOG_LUT_IDS, CATALOG_LUT_PACK, loadCatalogLut } from '../presets/lutCatalog';
import { BUILTIN_LANDSCAPE_PRESETS } from '../presets/landscapePresets';
import {
  useGradingStore,
  type PresetFilterCategory,
  type ScopeChannelMode,
  type StudioToolId,
} from '../store/useGradingStore';
import { ColorWheelControl } from './ColorWheelControl';
import { RotaryDialControl } from './RotaryDialControl';
import { TactileSlider } from './TactileSlider';

function ThumbBox({
  thumbUrl,
  grading,
  lut,
}: {
  thumbUrl?: string;
  grading: ColorGradingState;
  lut: ParsedLut3D | null;
}) {
  const swatches = useMemo(() => computeGradingSignatureSwatches(grading, lut), [grading, lut]);

  if (thumbUrl) {
    return (
      <img
        src={thumbUrl}
        alt=""
        width={80}
        height={60}
        className="h-[58px] w-full rounded-[13px] object-cover shadow-sm"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="grid h-[58px] w-full grid-cols-3 overflow-hidden rounded-[13px] shadow-sm"
    >
      <span style={{ backgroundColor: swatches[0] }} />
      <span style={{ backgroundColor: swatches[1] }} />
      <span style={{ backgroundColor: swatches[2] }} />
    </span>
  );
}

function buildHistogramPath(bins: number[], maxBin: number, width: number, height: number): string {
  if (bins.length === 0) return '';
  const safeMax = Math.max(1, maxBin);
  const points: string[] = [`M 0 ${height}`];
  for (let i = 0; i < bins.length; i++) {
    const x = (i / (bins.length - 1)) * width;
    const norm = Math.min(1, (bins[i] ?? 0) / safeMax);
    const y = height - norm * (height - 5);
    points.push(`L ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  points.push(`L ${width} ${height} Z`);
  return points.join(' ');
}

function ScopePanel({
  histogram,
  hasImage,
}: {
  histogram: HistogramBins | null;
  hasImage: boolean;
}) {
  const scopeChannel = useGradingStore((s) => s.scopeChannel);
  const showHighlightClip = useGradingStore((s) => s.showHighlightClip);
  const showShadowClip = useGradingStore((s) => s.showShadowClip);
  const setScopeChannel = useGradingStore((s) => s.setScopeChannel);
  const setShowHighlightClip = useGradingStore((s) => s.setShowHighlightClip);
  const setShowShadowClip = useGradingStore((s) => s.setShowShadowClip);

  const modes: Array<{ id: ScopeChannelMode; label: string }> = [
    { id: 'rgb', label: 'RGB' },
    { id: 'luma', label: 'Luma' },
    { id: 'r', label: 'R' },
    { id: 'g', label: 'G' },
    { id: 'b', label: 'B' },
  ];

  const w = 264;
  const h = 96;
  const hiClip = histogram?.clippingPercent ?? 0;
  const shClip = histogram?.shadowClippingPercent ?? 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-studio-ink">Live Waveform Scope</span>
        <div role="group" aria-label="Mode kanal histogram" className="flex gap-1">
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={scopeChannel === m.id}
              onClick={() => setScopeChannel(m.id)}
              className={`min-h-7 rounded-md px-2 font-mono text-[11px] font-semibold ${
                scopeChannel === m.id
                  ? 'bg-studio-orange text-white'
                  : 'bg-studio-pill text-studio-muted hover:text-studio-ink'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {!hasImage || !histogram ? (
        <div className="flex h-24 items-center justify-center rounded-2xl border border-studio-border bg-studio-surface p-3 text-center text-xs text-studio-muted">
          Muat foto atau skena lanskap untuk membaca kurva RGB dan indikator zebra clipping.
        </div>
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-studio-border bg-[#12151C] p-2">
            <svg
              viewBox={`0 0 ${w} ${h}`}
              width={w}
              height={h}
              role="img"
              aria-label={`Grafik histogram ${scopeChannel.toUpperCase()}`}
              className="block h-24 w-full"
            >
              <line x1={66} y1={0} x2={66} y2={h} stroke="#232938" strokeWidth={1} />
              <line x1={132} y1={0} x2={132} y2={h} stroke="#232938" strokeWidth={1} />
              <line x1={198} y1={0} x2={198} y2={h} stroke="#232938" strokeWidth={1} />

              {(scopeChannel === 'rgb' || scopeChannel === 'r') && (
                <path
                  d={buildHistogramPath(histogram.r, histogram.maxBin, w, h)}
                  fill="rgba(248, 113, 113, 0.4)"
                  stroke="#F87171"
                  strokeWidth={1.3}
                />
              )}
              {(scopeChannel === 'rgb' || scopeChannel === 'g') && (
                <path
                  d={buildHistogramPath(histogram.g, histogram.maxBin, w, h)}
                  fill="rgba(74, 222, 128, 0.36)"
                  stroke="#4ADE80"
                  strokeWidth={1.3}
                />
              )}
              {(scopeChannel === 'rgb' || scopeChannel === 'b') && (
                <path
                  d={buildHistogramPath(histogram.b, histogram.maxBin, w, h)}
                  fill="rgba(56, 189, 248, 0.42)"
                  stroke="#38BDF8"
                  strokeWidth={1.3}
                />
              )}
              {scopeChannel === 'luma' && (
                <path
                  d={buildHistogramPath(histogram.luma ?? histogram.g, histogram.maxBin, w, h)}
                  fill="rgba(241, 245, 249, 0.38)"
                  stroke="#F8FAFC"
                  strokeWidth={1.4}
                />
              )}
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={showShadowClip}
              title="Tampilkan zebra biru untuk bayangan klip"
              onClick={() => setShowShadowClip(!showShadowClip)}
              className={`studio-btn flex min-h-10 items-center justify-between rounded-xl border px-3 font-mono text-[11px] font-semibold ${
                showShadowClip
                  ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#0284C7] dark:text-[#7DD3FC]'
                  : 'border-studio-border bg-studio-surface text-studio-muted'
              }`}
            >
              <span>Bayangan</span>
              <span>{shClip.toFixed(1)}%</span>
            </button>

            <button
              type="button"
              aria-pressed={showHighlightClip}
              title="Tampilkan zebra koral untuk highlight langit klip di kanvas"
              onClick={() => setShowHighlightClip(!showHighlightClip)}
              className={`studio-btn flex min-h-10 items-center justify-between rounded-xl border px-3 font-mono text-[11px] font-semibold ${
                showHighlightClip
                  ? 'border-studio-orange bg-studio-orange/15 text-studio-orange'
                  : 'border-studio-border bg-studio-surface text-studio-muted'
              }`}
            >
              <span className="inline-flex items-center gap-1">
                {hiClip >= 0.5 && <AlertTriangle className="h-3 w-3" aria-hidden="true" />}
                <span>Klip</span>
              </span>
              <span>{hiClip.toFixed(1)}%</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

const FILTER_PILLS: Array<{ id: PresetFilterCategory; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'landscape', label: 'Lanskap' },
  { id: 'film', label: 'Film' },
  { id: 'monochrome', label: 'B&W' },
  { id: 'custom', label: 'Kustom' },
];

export interface RightInspectorPanelProps {
  thumbnailBasePixels?: Uint8ClampedArray | null;
}

export function RightInspectorPanel({ thumbnailBasePixels = null }: RightInspectorPanelProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const dialDragPausedRef = useRef(false);
  const [thumbMap, setThumbMap] = useState<Record<string, string>>({});
  const [customNameDraft, setCustomNameDraft] = useState('');
  const [loadingCatalogLut, setLoadingCatalogLut] = useState(false);

  const grading = useGradingStore((s) => s.grading);
  const activeTool = useGradingStore((s) => s.activeTool);
  const activePresetId = useGradingStore((s) => s.activePresetId);
  const activeLut = useGradingStore((s) => s.activeLut);
  const projectTitle = useGradingStore((s) => s.projectTitle);
  const customPresets = useGradingStore((s) => s.customPresets);
  const customLuts = useGradingStore((s) => s.customLuts);
  const presetFilter = useGradingStore((s) => s.presetFilter);
  const histogram = useGradingStore((s) => s.histogram);
  const imageStatus = useGradingStore((s) => s.imageStatus);

  const setActiveTool = useGradingStore((s) => s.setActiveTool);
  const setParam = useGradingStore((s) => s.setParam);
  const resetParam = useGradingStore((s) => s.resetParam);
  const resetGroup = useGradingStore((s) => s.resetGroup);
  const resetAll = useGradingStore((s) => s.resetAll);
  const applyPreset = useGradingStore((s) => s.applyPreset);
  const setActiveLut = useGradingStore((s) => s.setActiveLut);
  const addImportedLut = useGradingStore((s) => s.addImportedLut);
  const updateActiveLutData = useGradingStore((s) => s.updateActiveLutData);
  const removeCustomLut = useGradingStore((s) => s.removeCustomLut);
  const saveCustomPreset = useGradingStore((s) => s.saveCustomPreset);
  const removeCustomPreset = useGradingStore((s) => s.removeCustomPreset);
  const setPresetFilter = useGradingStore((s) => s.setPresetFilter);
  const setLutModalOpen = useGradingStore((s) => s.setLutModalOpen);
  const pushToast = useGradingStore((s) => s.pushToast);

  useEffect(() => {
    if (!thumbnailBasePixels) {
      setThumbMap({});
      return;
    }

    let cancelled = false;
    const jobs: Array<{ key: string; state: ColorGradingState; lut: ParsedLut3D | null }> = [
      { key: 'orig', state: DEFAULT_GRADING_STATE, lut: null },
      ...BUILTIN_FILM_LUTS.map((lut) => ({ key: lut.id, state: DEFAULT_GRADING_STATE, lut })),
      ...customLuts.map((lut) => ({ key: lut.id, state: DEFAULT_GRADING_STATE, lut })),
      ...BUILTIN_LANDSCAPE_PRESETS.map((p) => ({ key: p.id, state: p.values, lut: null })),
      ...customPresets.map((p) => ({ key: p.id, state: p.values, lut: null })),
    ];

    let idx = 0;
    const acc: Record<string, string> = {};
    const runBatch = () => {
      if (cancelled) return;
      const limit = Math.min(jobs.length, idx + 4);
      while (idx < limit) {
        const j = jobs[idx++]!;
        const url = renderGradedThumbnailDataUrl(
          thumbnailBasePixels,
          THUMBNAIL_WIDTH,
          THUMBNAIL_HEIGHT,
          j.state,
          j.lut,
        );
        if (url) acc[j.key] = url;
      }
      setThumbMap({ ...acc });
      if (idx < jobs.length) setTimeout(runBatch, 10);
    };

    const timer = setTimeout(runBatch, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [thumbnailBasePixels, customLuts, customPresets]);

  const inspectorTabs: Array<{ id: StudioToolId; label: string; breadcrumb: string }> = [
    { id: 'lut', label: 'LUT', breadcrumb: 'LUT & Film settings' },
    { id: 'tone', label: 'Dasar', breadcrumb: 'Tone & Exposure' },
    { id: 'hsl', label: 'Warna & HSL', breadcrumb: 'Color & HSL' },
    { id: 'presets', label: 'Preset', breadcrumb: 'Landscape Presets' },
    { id: 'scope', label: 'Scope', breadcrumb: 'RGB Scope' },
  ];

  const currentBreadcrumb =
    inspectorTabs.find((t) => t.id === activeTool)?.breadcrumb ?? 'LUT & Film settings';

  const allLuts = useMemo(() => [...customLuts, ...BUILTIN_FILM_LUTS], [customLuts]);
  const userImportedLuts = useMemo(
    () => customLuts.filter((lut) => !CATALOG_LUT_IDS.has(lut.id)),
    [customLuts],
  );
  const slayCatalogLuts = useMemo(
    () => CATALOG_LUT_PACK.filter((entry) => entry.pack === 'slay'),
    [],
  );
  const cc0CatalogLuts = useMemo(
    () => CATALOG_LUT_PACK.filter((entry) => entry.pack === 'cc0'),
    [],
  );

  const handleSelectLutOption = async (lutId: string) => {
    if (!lutId) {
      setActiveLut(null);
      return;
    }

    const loaded = allLuts.find((l) => l.id === lutId);
    if (loaded) {
      setActiveLut(loaded);
      return;
    }

    const catalogEntry = CATALOG_LUT_PACK.find((entry) => entry.id === lutId);
    if (!catalogEntry) return;

    setLoadingCatalogLut(true);
    try {
      const parsed = await loadCatalogLut(catalogEntry);
      await addImportedLut(parsed);
      pushToast({
        tone: 'success',
        title: `3D LUT "${parsed.name}" aktif`,
        detail: `${parsed.formatLabel} dimuat ke tekstur 3D GPU.`,
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: `Gagal memuat ${catalogEntry.name}`,
        detail: err instanceof Error ? err.message : 'Periksa koneksi atau coba impor file manual.',
      });
    } finally {
      setLoadingCatalogLut(false);
    }
  };
  const allPresets = useMemo(
    () => [...customPresets, ...BUILTIN_LANDSCAPE_PRESETS],
    [customPresets],
  );
  const visiblePresets = useMemo(
    () => (presetFilter === 'all' ? allPresets : allPresets.filter((p) => p.category === presetFilter)),
    [allPresets, presetFilter],
  );

  const handleToggleSquarePngLayout = async (mode: 'hald' | 'grid') => {
    if (!activeLut || !activeLut.isSquarePng) return;
    try {
      const updated = reparseSquarePngLut(activeLut, mode);
      await updateActiveLutData(updated);
      pushToast({
        tone: 'info',
        title: `Interpretasi PNG diubah ke ${mode === 'hald' ? 'HaldCLUT' : '8×8 Grid'}`,
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Gagal mengganti tata letak PNG LUT',
        detail: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const isNeutralState = useMemo(() => {
    if (activeLut !== null) return false;
    const keys = Object.keys(DEFAULT_GRADING_STATE) as Array<keyof ColorGradingState>;
    return keys.every((k) => grading[k] === DEFAULT_GRADING_STATE[k]);
  }, [activeLut, grading]);

  const handleDialParamChange = (key: 'lutIntensity' | 'exposure', nextValue: number) => {
    setParam(key, nextValue);
    if (dialDragPausedRef.current && useGradingStore.temporal.getState().isTracking) {
      useGradingStore.temporal.getState().pause();
    }
  };

  const handleDialDragStart = () => {
    dialDragPausedRef.current = true;
  };

  const handleDialDragEnd = () => {
    if (dialDragPausedRef.current) {
      dialDragPausedRef.current = false;
      useGradingStore.temporal.getState().resume();
    }
  };

  const handleSavePresetAction = async () => {
    const baseName = customNameDraft.trim() || `${projectTitle} Look`;
    const existingNames = new Set(customPresets.map((p) => p.name.toLowerCase()));
    let targetName = baseName;
    let suffix = 2;
    while (existingNames.has(targetName.toLowerCase())) {
      targetName = `${baseName} (${suffix++})`;
    }
    const created = await saveCustomPreset(targetName);
    setCustomNameDraft('');
    pushToast({
      tone: 'success',
      title: `Preset "${created.name}" disimpan`,
      detail: 'Tersimpan offline di IndexedDB perangkat Anda.',
    });
  };

  return (
    <aside
      aria-label="Inspektor pengaturan warna"
      className="flex w-full shrink-0 flex-col justify-between border-t border-studio-border bg-studio-subtle/50 lg:h-full lg:min-h-0 lg:w-[340px] lg:border-l lg:border-t-0"
    >
      {/* Top Breadcrumb Header (exact match to [Folder] Distort / Glass settings) */}
      <div>
        <div className="flex items-center justify-between border-b border-studio-border bg-studio-surface px-5 py-3">
          <div className="flex items-center gap-2 text-[13px]">
            <Folder className="h-4 w-4 text-studio-ink" strokeWidth={1.8} aria-hidden="true" />
            <span className="text-studio-muted">Grading/</span>
            <h2 className="font-bold text-studio-ink">{currentBreadcrumb}</h2>
          </div>
        </div>

        {/* Compact Accessible Inspector Mode Tablist (shown on mobile/tablet; desktop uses LeftToolRail) */}
        <div
          role="tablist"
          aria-label="Kategori kontrol color grading"
          className="flex items-center justify-between gap-1 border-b border-studio-border bg-studio-surface px-3 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:hidden"
        >
          {inspectorTabs.map((t, idx) => {
            const selected = activeTool === t.id;
            return (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTool(t.id)}
                onKeyDown={(e) => {
                  let next = idx;
                  if (e.key === 'ArrowRight') next = (idx + 1) % inspectorTabs.length;
                  else if (e.key === 'ArrowLeft')
                    next = (idx - 1 + inspectorTabs.length) % inspectorTabs.length;
                  else return;
                  e.preventDefault();
                  const item = inspectorTabs[next];
                  if (item) {
                    setActiveTool(item.id);
                    tabRefs.current[next]?.focus();
                  }
                }}
                className={`min-h-7 flex-1 rounded-lg px-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  selected
                    ? 'bg-studio-orange text-white shadow-sm'
                    : 'text-studio-muted hover:bg-studio-pill hover:text-studio-ink'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="studio-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-3">
        {/* ==================== MODE 1: LUT & FILM SETTINGS (Default Reference View) ==================== */}
        {activeTool === 'lut' && (
          <>
            {/* Stable 3-Column Quick Preview Strip (Eterna / Warm / Original) */}
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  {
                    key: BUILTIN_FILM_LUTS[0]?.id ?? 'lut-0',
                    label: 'Eterna',
                    lut: BUILTIN_FILM_LUTS[0] ?? null,
                  },
                  {
                    key: BUILTIN_FILM_LUTS[1]?.id ?? 'lut-1',
                    label: 'Warm',
                    lut: BUILTIN_FILM_LUTS[1] ?? null,
                  },
                  {
                    key: 'orig',
                    label: 'Original',
                    lut: null,
                  },
                ] as const
              ).map((card) => {
                const selected = (activeLut?.id ?? null) === (card.lut?.id ?? null);
                return (
                  <button
                    key={card.key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setActiveLut(card.lut)}
                    className="group flex flex-col items-center gap-1.5 text-center"
                  >
                    <div
                      className={`w-full rounded-[15px] p-0.5 transition-all ${
                        selected
                          ? 'ring-2 ring-studio-orange shadow-md'
                          : 'opacity-85 hover:opacity-100'
                      }`}
                    >
                      <ThumbBox
                        thumbUrl={thumbMap[card.key]}
                        grading={DEFAULT_GRADING_STATE}
                        lut={card.lut}
                      />
                    </div>
                    <span
                      className={`max-w-full truncate text-[11.5px] font-semibold ${
                        selected ? 'text-studio-orange' : 'text-studio-ink'
                      }`}
                    >
                      {card.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active LUT Status Pill when a Catalog or Custom LUT is active */}
            {activeLut &&
              activeLut.id !== BUILTIN_FILM_LUTS[0]?.id &&
              activeLut.id !== BUILTIN_FILM_LUTS[1]?.id && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-studio-orange/40 bg-studio-orange/10 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <span className="block truncate text-[11px] font-bold text-studio-ink">
                      {activeLut.name}
                    </span>
                    <span className="block font-mono text-[10px] text-studio-muted">
                      {activeLut.formatLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Lepas 3D LUT aktif"
                    onClick={() => setActiveLut(null)}
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-studio-muted hover:bg-studio-surface hover:text-studio-ink"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

            {/* Compact Additional LUT Selector Row */}
            <div className="flex items-center gap-1.5">
              <label htmlFor="extra-lut-select" className="sr-only">
                Pilih koleksi 3D LUT lainnya
              </label>
              <select
                id="extra-lut-select"
                disabled={loadingCatalogLut}
                value={activeLut?.id ?? ''}
                onChange={(e) => {
                  void handleSelectLutOption(e.target.value);
                }}
                className="min-h-8 min-w-0 flex-1 rounded-lg border border-studio-border bg-studio-surface px-2.5 text-[11px] font-medium text-studio-ink disabled:opacity-60"
              >
                <option value="">
                  {loadingCatalogLut ? 'Memuat 3D LUT katalog...' : 'Original (Tanpa 3D LUT)'}
                </option>
                <optgroup label="Built-in Studio (17³)">
                  {BUILTIN_FILM_LUTS.map((lut) => (
                    <option key={lut.id} value={lut.id}>
                      {lut.name} ({lut.size}³)
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Paket slaycamera (33³ · CC BY 4.0)">
                  {slayCatalogLuts.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name} ({entry.cubeSize}³)
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Paket CC0 Studio (17³ · CC0 1.0)">
                  {cc0CatalogLuts.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name} ({entry.cubeSize}³)
                    </option>
                  ))}
                </optgroup>
                {userImportedLuts.length > 0 && (
                  <optgroup label="LUT Kustom Anda">
                    {userImportedLuts.map((lut) => (
                      <option key={lut.id} value={lut.id}>
                        {lut.name} ({lut.size}³)
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>

              {activeLut &&
                activeLut.format !== 'builtin' &&
                !CATALOG_LUT_IDS.has(activeLut.id) && (
                  <button
                    type="button"
                    aria-label={`Hapus LUT ${activeLut.name}`}
                    onClick={() => void removeCustomLut(activeLut.id)}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-surface text-studio-muted hover:text-[#E5484D]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}

              <button
                type="button"
                onClick={() => setLutModalOpen(true)}
                className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border border-dashed border-studio-borderStrong bg-studio-surface px-2.5 text-[11px] font-semibold text-studio-muted hover:border-studio-orange hover:text-studio-orange"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>Katalog</span>
              </button>
            </div>

            {/* Square PNG HaldCLUT vs 8x8 Grid Switcher */}
            {activeLut?.isSquarePng && (
              <div className="rounded-xl border border-studio-borderStrong bg-studio-surface p-2.5">
                <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-studio-ink">
                  <Grid2x2 className="h-3.5 w-3.5 text-studio-orange" aria-hidden="true" />
                  <span>Tata Letak PNG Persegi</span>
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    aria-pressed={activeLut.format === 'png-hald'}
                    onClick={() => void handleToggleSquarePngLayout('hald')}
                    className={`min-h-9 rounded-lg border text-xs font-semibold ${
                      activeLut.format === 'png-hald'
                        ? 'border-studio-orange bg-studio-orange text-white'
                        : 'border-studio-border bg-studio-subtle text-studio-muted'
                    }`}
                  >
                    HaldCLUT
                  </button>
                  <button
                    type="button"
                    aria-pressed={activeLut.format === 'png-grid'}
                    onClick={() => void handleToggleSquarePngLayout('grid')}
                    className={`min-h-9 rounded-lg border text-xs font-semibold ${
                      activeLut.format === 'png-grid'
                        ? 'border-studio-orange bg-studio-orange text-white'
                        : 'border-studio-border bg-studio-subtle text-studio-muted'
                    }`}
                  >
                    8×8 Grid
                  </button>
                </div>
              </div>
            )}

            {/* Giant Tactile Rotary Dial for LUT Intensity (0%..100%) */}
            <RotaryDialControl
              label="Intensitas 3D LUT"
              value={grading.lutIntensity}
              min={0}
              max={100}
              step={1}
              minLabel="0%"
              maxLabel="100%"
              disabled={!activeLut}
              disabledHint="Pilih LUT"
              formatValue={(v) => `${Math.round(v)}%`}
              onChange={(v) => handleDialParamChange('lutIntensity', v)}
              onReset={() => resetParam('lutIntensity')}
              onDragStart={handleDialDragStart}
              onDragEnd={handleDialDragEnd}
            />

            {/* 3 Color-Coded Tactile Capsule Sliders matching Distortion / Scaling / Smoothness */}
            <div className="space-y-2 pt-0.5">
              <TactileSlider paramKey="fade" label="Matte Fade" accent="orange" />
              <TactileSlider paramKey="vignette" label="Vignette Optik" accent="sky" />
              <TactileSlider paramKey="grain" label="Butir Film Organik" accent="indigo" />
            </div>
          </>
        )}

        {/* ==================== MODE 2: TONE & EXPOSURE (Dasar) ==================== */}
        {activeTool === 'tone' && (
          <>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-studio-muted">
                Eksposur & Pemulihan Nada
              </span>
              <button
                type="button"
                aria-label="Reset grup Eksposur & Pemulihan Nada"
                onClick={() =>
                  resetGroup([
                    'exposure',
                    'contrast',
                    'highlights',
                    'shadows',
                    'temperature',
                    'tint',
                    'vibrance',
                    'saturation',
                  ])
                }
                className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-studio-muted hover:bg-studio-pill hover:text-studio-ink"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Reset Grup</span>
              </button>
            </div>

            <RotaryDialControl
              label="Dial Eksposur Utama"
              value={grading.exposure}
              min={-2}
              max={2}
              step={0.05}
              minLabel="-2 EV"
              maxLabel="+2 EV"
              formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(2)} EV`}
              onChange={(v) => handleDialParamChange('exposure', v)}
              onReset={() => resetParam('exposure')}
              onDragStart={handleDialDragStart}
              onDragEnd={handleDialDragEnd}
            />

            <div className="space-y-3">
              <TactileSlider paramKey="exposure" label="Eksposur" accent="orange" unit=" EV" />
              <TactileSlider paramKey="contrast" label="Kontras" accent="sky" />
              <TactileSlider paramKey="highlights" label="Highlight Langit" accent="indigo" />
              <TactileSlider paramKey="shadows" label="Bayangan Lembah" accent="teal" />
              <TactileSlider paramKey="temperature" label="Temperatur" accent="orange" />
              <TactileSlider paramKey="tint" label="Tint" accent="sky" />
              <TactileSlider paramKey="vibrance" label="Vibrance" accent="indigo" />
              <TactileSlider paramKey="saturation" label="Saturasi" accent="teal" />
            </div>
          </>
        )}

        {/* ==================== MODE 3: COLOR, HSL & SPLIT TONING ==================== */}
        {activeTool === 'hsl' && (
          <div className="space-y-4">
            <div className="space-y-3">
              <span className="block text-xs font-semibold text-studio-muted">
                HSL Selektif Lanskap
              </span>
              <TactileSlider paramKey="blueLum" label="Luminansi Biru Langit" accent="sky" />
              <TactileSlider paramKey="greenHue" label="Hue Vegetasi" accent="teal" />
              <TactileSlider paramKey="greenSat" label="Saturasi Daun" accent="orange" />
            </div>

            <div className="space-y-2.5 border-t border-studio-border pt-3.5">
              <span className="block text-xs font-semibold text-studio-muted">
                Split Toning (2D Color Wheels)
              </span>
              <div className="grid grid-cols-2 gap-2">
                <ColorWheelControl
                  label="Bayangan"
                  hue={grading.shadowHue}
                  saturation={grading.shadowSat}
                  defaultHue={DEFAULT_GRADING_STATE.shadowHue}
                  onChange={(h, s) => {
                    setParam('shadowHue', h);
                    setParam('shadowSat', s);
                  }}
                  onReset={() => resetGroup(['shadowHue', 'shadowSat'])}
                />
                <ColorWheelControl
                  label="Highlight"
                  hue={grading.highlightHue}
                  saturation={grading.highlightSat}
                  defaultHue={DEFAULT_GRADING_STATE.highlightHue}
                  onChange={(h, s) => {
                    setParam('highlightHue', h);
                    setParam('highlightSat', s);
                  }}
                  onReset={() => resetGroup(['highlightHue', 'highlightSat'])}
                />
              </div>
            </div>
          </div>
        )}

        {/* ==================== MODE 4: PRESETS FILMSTRIP GALLERY ==================== */}
        {activeTool === 'presets' && (
          <div className="space-y-3.5">
            <div role="group" aria-label="Filter kategori preset" className="flex flex-wrap gap-1">
              {FILTER_PILLS.map((pill) => {
                const active = presetFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPresetFilter(pill.id)}
                    className={`min-h-8 rounded-lg px-2.5 text-[11px] font-semibold ${
                      active
                        ? 'bg-studio-orange text-white'
                        : 'bg-studio-pill text-studio-muted hover:text-studio-ink'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {visiblePresets.map((preset) => {
                const selected = activePresetId === preset.id;
                return (
                  <div
                    key={preset.id}
                    className={`relative rounded-[16px] border bg-studio-surface p-2 transition-all ${
                      selected
                        ? 'border-studio-orange ring-1 ring-studio-orange'
                        : 'border-studio-border hover:border-studio-borderStrong'
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => applyPreset(preset)}
                      className="w-full text-left"
                    >
                      <ThumbBox
                        thumbUrl={thumbMap[preset.id]}
                        grading={preset.values}
                        lut={null}
                      />
                      <span className="mt-1.5 block truncate text-xs font-semibold text-studio-ink">
                        {preset.name}
                      </span>
                      <span className="block truncate text-[10.5px] text-studio-muted">
                        {preset.category}
                      </span>
                    </button>

                    {preset.category === 'custom' && (
                      <button
                        type="button"
                        aria-label={`Hapus preset ${preset.name}`}
                        onClick={() => void removeCustomPreset(preset.id)}
                        className="absolute right-3 top-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-studio-surface/90 text-studio-muted hover:text-[#E5484D]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-1">
              <label
                htmlFor="custom-preset-name-input"
                className="mb-1 block text-[11px] font-medium text-studio-muted"
              >
                Nama preset baru (opsional sebelum klik SAVE):
              </label>
              <input
                id="custom-preset-name-input"
                type="text"
                value={customNameDraft}
                onChange={(e) => setCustomNameDraft(e.target.value)}
                placeholder="Mis. Senja Rinjani"
                className="min-h-10 w-full rounded-xl border border-studio-borderStrong bg-studio-surface px-3 text-xs text-studio-ink placeholder:text-studio-faint"
              />
            </div>
          </div>
        )}

        {/* ==================== MODE 5: RGB HISTOGRAM & CLIPPING SCOPE ==================== */}
        {activeTool === 'scope' && (
          <ScopePanel histogram={histogram} hasImage={imageStatus === 'ready'} />
        )}
      </div>

      {/* Pinned Bottom Action Row: Honest Reset Semua + Simpan Preset */}
      <div className="grid grid-cols-2 gap-3 border-t border-studio-border bg-studio-surface px-5 py-3.5">
        <button
          type="button"
          disabled={isNeutralState}
          onClick={() => {
            resetAll();
            pushToast({
              tone: 'info',
              title: 'Pengaturan dikembalikan ke netral',
              detail: 'Tekan Ctrl+Z kapan saja untuk mengurungkan reset.',
            });
          }}
          className="studio-btn min-h-11 rounded-[14px] border border-studio-borderStrong bg-studio-surface text-[11.5px] font-bold tracking-[0.02em] text-studio-ink hover:bg-studio-subtle disabled:opacity-40"
        >
          Reset Semua
        </button>

        <button
          type="button"
          onClick={() => void handleSavePresetAction()}
          className="studio-btn min-h-11 rounded-[14px] bg-studio-orange text-[11.5px] font-bold tracking-[0.02em] text-white shadow-[0_8px_18px_rgba(242,107,39,0.34)] hover:bg-studio-orangeHover"
        >
          Simpan Preset
        </button>
      </div>
    </aside>
  );
}
