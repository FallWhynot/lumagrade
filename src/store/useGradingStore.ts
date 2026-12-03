import { create } from 'zustand';
import { temporal } from 'zundo';
import {
  DEFAULT_GRADING_STATE,
  clampGradingValue,
  sanitizeGradingState,
  type ColorGradingState,
  type GradingPreset,
  type HistogramBins,
  type ImageMetadata,
  type ToastItem,
} from '../contracts/grading.types';
import type { ParsedLut3D } from '../contracts/lut.types';
import { BUILTIN_FILM_LUTS } from '../presets/builtinLuts';
import {
  loadCustomLuts,
  loadCustomPresets,
  loadLastSession,
  saveCustomLuts,
  saveCustomPresets,
  saveLastSession,
} from './persistence';

export type ActiveInspectorTab = 'basic' | 'color' | 'finishing';
export type StudioToolId = 'tone' | 'presets' | 'hsl' | 'lut' | 'scope';
export type StudioThemeMode = 'light' | 'dark';
export type CompareViewMode = 'single' | 'split' | 'side-by-side';
export type SurroundMatteMode = 'dark' | 'gray' | 'paper';
export type ScopeChannelMode = 'rgb' | 'luma' | 'r' | 'g' | 'b';
export type PresetFilterCategory = 'all' | 'landscape' | 'film' | 'monochrome' | 'custom';

export interface GradingStoreState {
  // Tracked in Undo/Redo history (up to 50 steps)
  grading: ColorGradingState;
  activePresetId: string | null;
  activeLut: ParsedLut3D | null;

  // Library & persistence state
  customPresets: GradingPreset[];
  customLuts: ParsedLut3D[];
  hydrated: boolean;

  // Studio Shell & Viewport UI state
  studioTheme: StudioThemeMode;
  activeTool: StudioToolId;
  projectTitle: string;
  imageMeta: ImageMetadata | null;
  imageStatus: 'empty' | 'loading' | 'ready' | 'error';
  imageError: string | null;
  compareMode: CompareViewMode;
  splitEnabled: boolean;
  splitPos: number;
  showOriginal: boolean;
  zoomLevel: number;
  panOffset: { x: number; y: number };
  surroundMatte: SurroundMatteMode;
  leftSidebarOpen: boolean;
  rightSidebarOpen: boolean;
  scopeChannel: ScopeChannelMode;
  showHighlightClip: boolean;
  showShadowClip: boolean;
  presetFilter: PresetFilterCategory;
  renderTimeMs: number;
  histogram: HistogramBins | null;
  activeTab: ActiveInspectorTab;
  lutModalOpen: boolean;
  jsonModalOpen: boolean;
  toasts: ToastItem[];

  // Grading actions
  setParam: <K extends keyof ColorGradingState>(key: K, value: number) => void;
  resetParam: <K extends keyof ColorGradingState>(key: K) => void;
  resetGroup: (keys: Array<keyof ColorGradingState>) => void;
  applyPreset: (preset: GradingPreset) => void;
  applyGradingValues: (values: Partial<ColorGradingState>, presetId?: string | null) => void;
  resetAll: () => void;

  // LUT & Custom Preset actions
  setActiveLut: (lut: ParsedLut3D | null) => void;
  addImportedLut: (lut: ParsedLut3D) => Promise<void>;
  updateActiveLutData: (lut: ParsedLut3D) => Promise<void>;
  removeCustomLut: (id: string) => Promise<void>;
  saveCustomPreset: (name: string, description?: string) => Promise<GradingPreset>;
  removeCustomPreset: (id: string) => Promise<void>;
  hydrateFromStorage: () => Promise<void>;

  // UI & Viewport actions
  setStudioTheme: (theme: StudioThemeMode) => void;
  toggleStudioTheme: () => void;
  setActiveTool: (tool: StudioToolId) => void;
  setProjectTitle: (title: string) => void;
  setImageLoading: () => void;
  setImageReady: (meta: ImageMetadata) => void;
  setImageEmpty: () => void;
  setImageError: (message: string) => void;
  setCompareMode: (mode: CompareViewMode) => void;
  setSplitEnabled: (enabled: boolean) => void;
  setSplitPos: (pos: number) => void;
  setShowOriginal: (show: boolean) => void;
  setZoomLevel: (zoom: number) => void;
  setPanOffset: (offset: { x: number; y: number }) => void;
  setSurroundMatte: (matte: SurroundMatteMode) => void;
  setLeftSidebarOpen: (open: boolean) => void;
  setRightSidebarOpen: (open: boolean) => void;
  toggleZenMode: () => void;
  setScopeChannel: (channel: ScopeChannelMode) => void;
  setShowHighlightClip: (show: boolean) => void;
  setShowShadowClip: (show: boolean) => void;
  setPresetFilter: (filter: PresetFilterCategory) => void;
  setRenderMetrics: (renderTimeMs: number, histogram?: HistogramBins) => void;
  setActiveTab: (tab: ActiveInspectorTab) => void;
  setLutModalOpen: (open: boolean) => void;
  setJsonModalOpen: (open: boolean) => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

interface TrackedGradingSlice {
  grading: ColorGradingState;
  activePresetId: string | null;
  activeLut: ParsedLut3D | null;
}

function areGradingSlicesEqual(a: TrackedGradingSlice, b: TrackedGradingSlice): boolean {
  if (a.activePresetId !== b.activePresetId) return false;
  if ((a.activeLut?.id ?? null) !== (b.activeLut?.id ?? null)) return false;
  if ((a.activeLut?.format ?? null) !== (b.activeLut?.format ?? null)) return false;
  const keys = Object.keys(DEFAULT_GRADING_STATE) as Array<keyof ColorGradingState>;
  for (const key of keys) {
    if (a.grading[key] !== b.grading[key]) {
      return false;
    }
  }
  return true;
}

let sessionSaveTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleSessionPersistence(
  grading: ColorGradingState,
  activePresetId: string | null,
  activeLutId: string | null,
): void {
  if (sessionSaveTimer !== null) {
    clearTimeout(sessionSaveTimer);
  }
  sessionSaveTimer = setTimeout(() => {
    void saveLastSession({ grading, activePresetId, activeLutId });
  }, 250);
}

function syncDocumentTheme(theme: StudioThemeMode): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
}

export const useGradingStore = create<GradingStoreState>()(
  temporal(
    (set, get) => ({
      grading: { ...DEFAULT_GRADING_STATE },
      activePresetId: null,
      activeLut: null,

      customPresets: [],
      customLuts: [],
      hydrated: false,

      studioTheme: 'light',
      activeTool: 'lut',
      projectTitle: 'Alpine Golden Hour',
      imageMeta: null,
      imageStatus: 'empty',
      imageError: null,
      compareMode: 'single',
      splitEnabled: false,
      splitPos: 0.5,
      showOriginal: false,
      zoomLevel: 1,
      panOffset: { x: 0, y: 0 },
      surroundMatte: 'paper',
      leftSidebarOpen: true,
      rightSidebarOpen: true,
      scopeChannel: 'rgb',
      showHighlightClip: false,
      showShadowClip: false,
      presetFilter: 'all',
      renderTimeMs: 0,
      histogram: null,
      activeTab: 'finishing',
      lutModalOpen: false,
      jsonModalOpen: false,
      toasts: [],

      setParam: (key, value) => {
        const clamped = clampGradingValue(key, value);
        set((state) => {
          if (state.grading[key] === clamped) return state;
          const nextGrading = { ...state.grading, [key]: clamped };
          scheduleSessionPersistence(nextGrading, null, state.activeLut?.id ?? null);
          return {
            grading: nextGrading,
            activePresetId: null,
          };
        });
      },

      resetParam: (key) => {
        const defaultValue = DEFAULT_GRADING_STATE[key];
        set((state) => {
          if (state.grading[key] === defaultValue) return state;
          const nextGrading = { ...state.grading, [key]: defaultValue };
          scheduleSessionPersistence(nextGrading, null, state.activeLut?.id ?? null);
          return {
            grading: nextGrading,
            activePresetId: null,
          };
        });
      },

      resetGroup: (keys) => {
        set((state) => {
          let changed = false;
          const nextGrading = { ...state.grading };
          for (const k of keys) {
            if (nextGrading[k] !== DEFAULT_GRADING_STATE[k]) {
              nextGrading[k] = DEFAULT_GRADING_STATE[k];
              changed = true;
            }
          }
          if (!changed) return state;
          scheduleSessionPersistence(nextGrading, null, state.activeLut?.id ?? null);
          return {
            grading: nextGrading,
            activePresetId: null,
          };
        });
      },

      applyPreset: (preset) => {
        const sanitized = sanitizeGradingState(preset.values);
        set((state) => {
          scheduleSessionPersistence(sanitized, preset.id, state.activeLut?.id ?? null);
          return {
            grading: sanitized,
            activePresetId: preset.id,
          };
        });
      },

      applyGradingValues: (values, presetId = null) => {
        set((state) => {
          const sanitized = sanitizeGradingState(values, state.grading);
          scheduleSessionPersistence(sanitized, presetId, state.activeLut?.id ?? null);
          return {
            grading: sanitized,
            activePresetId: presetId,
          };
        });
      },

      resetAll: () => {
        const fresh = { ...DEFAULT_GRADING_STATE };
        scheduleSessionPersistence(fresh, null, null);
        set({
          grading: fresh,
          activePresetId: null,
          activeLut: null,
        });
      },

      setActiveLut: (lut) => {
        set((state) => {
          scheduleSessionPersistence(state.grading, state.activePresetId, lut?.id ?? null);
          return {
            activeLut: lut,
          };
        });
      },

      addImportedLut: async (lut) => {
        const existing = get().customLuts.filter((item) => item.id !== lut.id);
        const updated = [lut, ...existing];
        set((state) => {
          scheduleSessionPersistence(state.grading, state.activePresetId, lut.id);
          return {
            customLuts: updated,
            activeLut: lut,
          };
        });
        await saveCustomLuts(updated);
      },

      updateActiveLutData: async (lut) => {
        const updatedCustom = get().customLuts.map((item) => (item.id === lut.id ? lut : item));
        set({
          activeLut: lut,
          customLuts: updatedCustom,
        });
        await saveCustomLuts(updatedCustom);
      },

      removeCustomLut: async (id) => {
        const updated = get().customLuts.filter((item) => item.id !== id);
        set((state) => {
          const nextActive = state.activeLut?.id === id ? null : state.activeLut;
          scheduleSessionPersistence(state.grading, state.activePresetId, nextActive?.id ?? null);
          return {
            customLuts: updated,
            activeLut: nextActive,
          };
        });
        await saveCustomLuts(updated);
      },

      saveCustomPreset: async (name, description = 'Preset kustom tersimpan di perangkat') => {
        const trimmedName = name.trim() || 'Preset Kustom';
        const preset: GradingPreset = {
          id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: trimmedName,
          description: description.trim() || 'Preset kustom tersimpan di perangkat',
          category: 'custom',
          values: { ...get().grading },
        };
        const updated = [preset, ...get().customPresets];
        set((state) => {
          scheduleSessionPersistence(state.grading, preset.id, state.activeLut?.id ?? null);
          return {
            customPresets: updated,
            activePresetId: preset.id,
          };
        });
        await saveCustomPresets(updated);
        return preset;
      },

      removeCustomPreset: async (id) => {
        const updated = get().customPresets.filter((item) => item.id !== id);
        set((state) => ({
          customPresets: updated,
          activePresetId: state.activePresetId === id ? null : state.activePresetId,
        }));
        await saveCustomPresets(updated);
      },

      hydrateFromStorage: async () => {
        const [presets, luts, session] = await Promise.all([
          loadCustomPresets(),
          loadCustomLuts(),
          loadLastSession(),
        ]);

        const allLuts = [...BUILTIN_FILM_LUTS, ...luts];
        const restoredLut = session?.activeLutId
          ? allLuts.find((item) => item.id === session.activeLutId) ?? null
          : null;

        set({
          customPresets: presets,
          customLuts: luts,
          grading: session?.grading
            ? sanitizeGradingState(session.grading)
            : { ...DEFAULT_GRADING_STATE },
          activePresetId: session?.activePresetId ?? null,
          activeLut: restoredLut,
          hydrated: true,
        });
        useGradingStore.temporal.getState().clear();
      },

      setStudioTheme: (theme) => {
        syncDocumentTheme(theme);
        set({ studioTheme: theme });
      },

      toggleStudioTheme: () => {
        const next = get().studioTheme === 'light' ? 'dark' : 'light';
        syncDocumentTheme(next);
        set({ studioTheme: next });
      },

      setActiveTool: (tool) => {
        const mappedTab: ActiveInspectorTab =
          tool === 'tone' ? 'basic' : tool === 'hsl' ? 'color' : 'finishing';
        set({
          activeTool: tool,
          activeTab: mappedTab,
          rightSidebarOpen: true,
        });
      },

      setProjectTitle: (title) => {
        set({ projectTitle: title });
      },

      setImageLoading: () => {
        set({ imageStatus: 'loading', imageError: null });
      },

      setImageReady: (meta) => {
        const cleanTitle = meta.name
          .replace(/\.[^.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .replace(/\b\w/g, (ch) => ch.toUpperCase());
        set({
          imageMeta: meta,
          projectTitle: cleanTitle || 'Untitled Photo',
          imageStatus: 'ready',
          imageError: null,
          zoomLevel: 1,
          panOffset: { x: 0, y: 0 },
        });
      },

      setImageEmpty: () => {
        set({
          imageMeta: null,
          imageStatus: 'empty',
          imageError: null,
          histogram: null,
          zoomLevel: 1,
          panOffset: { x: 0, y: 0 },
        });
      },

      setImageError: (message) => {
        set({ imageStatus: 'error', imageError: message });
      },

      setCompareMode: (mode) => {
        set({
          compareMode: mode,
          splitEnabled: mode === 'split',
        });
      },

      setSplitEnabled: (enabled) => {
        set({
          splitEnabled: enabled,
          compareMode: enabled ? 'split' : 'single',
        });
      },

      setSplitPos: (pos) => {
        const clamped = Math.min(0.98, Math.max(0.02, pos));
        set({ splitPos: clamped });
      },

      setShowOriginal: (show) => {
        set({ showOriginal: show });
      },

      setZoomLevel: (zoom) => {
        const clamped = Math.min(3, Math.max(0.25, Math.round(zoom * 100) / 100));
        set((state) => ({
          zoomLevel: clamped,
          panOffset: clamped <= 1 ? { x: 0, y: 0 } : state.panOffset,
        }));
      },

      setPanOffset: (offset) => {
        set({ panOffset: offset });
      },

      setSurroundMatte: (matte) => {
        set({ surroundMatte: matte });
      },

      setLeftSidebarOpen: (open) => {
        set({ leftSidebarOpen: open });
      },

      setRightSidebarOpen: (open) => {
        set({ rightSidebarOpen: open });
      },

      toggleZenMode: () => {
        set((state) => {
          const anyOpen = state.leftSidebarOpen || state.rightSidebarOpen;
          return {
            leftSidebarOpen: !anyOpen,
            rightSidebarOpen: !anyOpen,
          };
        });
      },

      setScopeChannel: (channel) => {
        set({ scopeChannel: channel });
      },

      setShowHighlightClip: (show) => {
        set({ showHighlightClip: show });
      },

      setShowShadowClip: (show) => {
        set({ showShadowClip: show });
      },

      setPresetFilter: (filter) => {
        set({ presetFilter: filter });
      },

      setRenderMetrics: (renderTimeMs, histogram) => {
        set((state) => ({
          renderTimeMs,
          histogram: histogram ?? state.histogram,
        }));
      },

      setActiveTab: (tab) => {
        const mappedTool: StudioToolId =
          tab === 'basic' ? 'tone' : tab === 'color' ? 'hsl' : 'lut';
        set({ activeTab: tab, activeTool: mappedTool });
      },

      setLutModalOpen: (open) => {
        set({ lutModalOpen: open });
      },

      setJsonModalOpen: (open) => {
        set({ jsonModalOpen: open });
      },

      pushToast: (toast) => {
        const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        set((state) => ({
          toasts: [...state.toasts.slice(-3), { ...toast, id }],
        }));
      },

      dismissToast: (id) => {
        set((state) => ({
          toasts: state.toasts.filter((item) => item.id !== id),
        }));
      },
    }),
    {
      limit: 50,
      partialize: (state): TrackedGradingSlice => ({
        grading: state.grading,
        activePresetId: state.activePresetId,
        activeLut: state.activeLut,
      }),
      equality: areGradingSlicesEqual,
    },
  ),
);
