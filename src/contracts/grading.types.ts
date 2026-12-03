export interface ColorGradingState {
  // 1. Primary Exposure & Tone
  exposure: number;       // -2.00 .. +2.00 EV (step 0.05)
  contrast: number;       // -100 .. +100
  highlights: number;     // -100 .. +100 (soft-shoulder sky recovery)
  shadows: number;        // -100 .. +100 (valley shadow lift)

  // 2. White Balance & Intensity
  temperature: number;    // -100 .. +100
  tint: number;           // -100 .. +100
  vibrance: number;       // -100 .. +100
  saturation: number;     // -100 .. +100

  // 3. Split Toning (Lift / Gain)
  shadowHue: number;      // 0 .. 360 derajat (default: 205 teal)
  shadowSat: number;      // 0 .. 100
  highlightHue: number;   // 0 .. 360 derajat (default: 38 amber)
  highlightSat: number;   // 0 .. 100

  // 4. Selective Landscape HSL
  blueLum: number;        // -100 .. +100 (gelapkan/terangkan biru langit)
  greenHue: number;       // -100 .. +100 (geser vegetasi ke moody/autumn)
  greenSat: number;       // -100 .. +100 (kontrol kejenuhan daun)

  // 5. Film Finishing
  fade: number;           // 0 .. 100 (matte toe lift)
  vignette: number;       // 0 .. 100
  grain: number;          // 0 .. 100

  // 6. 3D LUT Blending
  lutIntensity: number;   // 0 .. 100 (%)
}

export interface GradingPreset {
  id: string;
  name: string;
  description: string;
  category: 'landscape' | 'film' | 'monochrome' | 'custom';
  values: ColorGradingState;
}

export interface ExportOptions {
  format: 'image/png' | 'image/jpeg' | 'image/webp';
  quality: number;        // 0.1 .. 1.0 (untuk JPEG/WebP)
  filename: string;
}

export interface HistogramBins {
  r: number[];
  g: number[];
  b: number[];
  luma: number[];
  maxBin: number;
  clippingPercent: number;
  shadowClippingPercent: number;
}

export interface PixelReadout {
  r: number;
  g: number;
  b: number;
  lumaPercent: number;
  xPercent: number;
  yPercent: number;
}

export interface ImageMetadata {
  name: string;
  naturalWidth: number;
  naturalHeight: number;
  proxyWidth: number;
  proxyHeight: number;
  isProceduralSample?: boolean;
  sceneId?: string;
}

export interface ToastItem {
  id: string;
  tone: 'info' | 'success' | 'warning' | 'error';
  title: string;
  detail?: string;
}

export const DEFAULT_GRADING_STATE: ColorGradingState = {
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  temperature: 0,
  tint: 0,
  vibrance: 0,
  saturation: 0,
  shadowHue: 205,
  shadowSat: 0,
  highlightHue: 38,
  highlightSat: 0,
  blueLum: 0,
  greenHue: 0,
  greenSat: 0,
  fade: 0,
  vignette: 0,
  grain: 0,
  lutIntensity: 100,
};

export const GRADING_RANGES: Record<
  keyof ColorGradingState,
  { min: number; max: number; step: number }
> = {
  exposure: { min: -2, max: 2, step: 0.05 },
  contrast: { min: -100, max: 100, step: 1 },
  highlights: { min: -100, max: 100, step: 1 },
  shadows: { min: -100, max: 100, step: 1 },
  temperature: { min: -100, max: 100, step: 1 },
  tint: { min: -100, max: 100, step: 1 },
  vibrance: { min: -100, max: 100, step: 1 },
  saturation: { min: -100, max: 100, step: 1 },
  shadowHue: { min: 0, max: 360, step: 1 },
  shadowSat: { min: 0, max: 100, step: 1 },
  highlightHue: { min: 0, max: 360, step: 1 },
  highlightSat: { min: 0, max: 100, step: 1 },
  blueLum: { min: -100, max: 100, step: 1 },
  greenHue: { min: -100, max: 100, step: 1 },
  greenSat: { min: -100, max: 100, step: 1 },
  fade: { min: 0, max: 100, step: 1 },
  vignette: { min: 0, max: 100, step: 1 },
  grain: { min: 0, max: 100, step: 1 },
  lutIntensity: { min: 0, max: 100, step: 1 },
};

export function clampGradingValue<K extends keyof ColorGradingState>(
  key: K,
  rawValue: number,
): number {
  const range = GRADING_RANGES[key];
  if (!Number.isFinite(rawValue)) {
    return DEFAULT_GRADING_STATE[key];
  }
  const clamped = Math.min(range.max, Math.max(range.min, rawValue));
  if (key === 'exposure') {
    return Math.round(clamped * 100) / 100;
  }
  return Math.round(clamped);
}

export function sanitizeGradingState(
  partial: Partial<Record<keyof ColorGradingState, unknown>>,
  base: ColorGradingState = DEFAULT_GRADING_STATE,
): ColorGradingState {
  const next: ColorGradingState = { ...base };
  (Object.keys(DEFAULT_GRADING_STATE) as Array<keyof ColorGradingState>).forEach((key) => {
    const candidate = partial[key];
    if (typeof candidate === 'number' && Number.isFinite(candidate)) {
      next[key] = clampGradingValue(key, candidate);
    }
  });
  return next;
}
