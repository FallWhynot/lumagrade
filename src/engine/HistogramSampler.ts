import type { HistogramBins, PixelReadout } from '../contracts/grading.types';

export const HISTOGRAM_SAMPLE_WIDTH = 160;
export const HISTOGRAM_SAMPLE_HEIGHT = 90;
export const HISTOGRAM_BIN_COUNT = 64;

export function computeHistogramFromRgba(rgba: Uint8Array | Uint8ClampedArray): HistogramBins {
  const rBins = new Array<number>(HISTOGRAM_BIN_COUNT).fill(0);
  const gBins = new Array<number>(HISTOGRAM_BIN_COUNT).fill(0);
  const bBins = new Array<number>(HISTOGRAM_BIN_COUNT).fill(0);
  const lumaBins = new Array<number>(HISTOGRAM_BIN_COUNT).fill(0);

  const totalPixels = Math.floor(rgba.length / 4);
  if (totalPixels === 0) {
    return {
      r: rBins,
      g: gBins,
      b: bBins,
      luma: lumaBins,
      maxBin: 1,
      clippingPercent: 0,
      shadowClippingPercent: 0,
    };
  }

  let clippedPixels = 0;
  let shadowClippedPixels = 0;

  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i] ?? 0;
    const g = rgba[i + 1] ?? 0;
    const b = rgba[i + 2] ?? 0;
    const y = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);

    const rIdx = r >> 2;
    const gIdx = g >> 2;
    const bIdx = b >> 2;
    const yIdx = Math.min(HISTOGRAM_BIN_COUNT - 1, y >> 2);

    rBins[rIdx] = (rBins[rIdx] ?? 0) + 1;
    gBins[gIdx] = (gBins[gIdx] ?? 0) + 1;
    bBins[bIdx] = (bBins[bIdx] ?? 0) + 1;
    lumaBins[yIdx] = (lumaBins[yIdx] ?? 0) + 1;

    if (r >= 252 || g >= 252 || b >= 252) {
      clippedPixels++;
    }
    if (r <= 3 && g <= 3 && b <= 3) {
      shadowClippedPixels++;
    }
  }

  let maxBin = 1;
  for (let b = 1; b < HISTOGRAM_BIN_COUNT - 1; b++) {
    maxBin = Math.max(maxBin, rBins[b] ?? 0, gBins[b] ?? 0, bBins[b] ?? 0, lumaBins[b] ?? 0);
  }
  if (maxBin <= 1) {
    for (let b = 0; b < HISTOGRAM_BIN_COUNT; b++) {
      maxBin = Math.max(maxBin, rBins[b] ?? 0, gBins[b] ?? 0, bBins[b] ?? 0, lumaBins[b] ?? 0);
    }
  }

  const clippingPercent = Math.round((clippedPixels / totalPixels) * 1000) / 10;
  const shadowClippingPercent = Math.round((shadowClippedPixels / totalPixels) * 1000) / 10;

  return {
    r: rBins,
    g: gBins,
    b: bBins,
    luma: lumaBins,
    maxBin,
    clippingPercent,
    shadowClippingPercent,
  };
}

export class HistogramSampler {
  private scratchCanvas: HTMLCanvasElement | null = null;
  private scratchCtx: CanvasRenderingContext2D | null = null;
  private lastImageData: ImageData | null = null;
  private lastSampleTimestamp = 0;

  constructor() {
    if (
      typeof document !== 'undefined' &&
      !(typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent))
    ) {
      const canvas = document.createElement('canvas');
      canvas.width = HISTOGRAM_SAMPLE_WIDTH;
      canvas.height = HISTOGRAM_SAMPLE_HEIGHT;
      this.scratchCanvas = canvas;
      this.scratchCtx = canvas.getContext('2d', { willReadFrequently: true });
    }
  }

  sampleFromSourceCanvas(source: HTMLCanvasElement, force = false): HistogramBins | null {
    if (!this.scratchCtx || !this.scratchCanvas || source.width === 0 || source.height === 0) {
      return null;
    }

    const now = performance.now();
    if (!force && now - this.lastSampleTimestamp < 48) {
      return null;
    }
    this.lastSampleTimestamp = now;

    this.scratchCtx.clearRect(0, 0, HISTOGRAM_SAMPLE_WIDTH, HISTOGRAM_SAMPLE_HEIGHT);
    this.scratchCtx.drawImage(source, 0, 0, HISTOGRAM_SAMPLE_WIDTH, HISTOGRAM_SAMPLE_HEIGHT);
    const imageData = this.scratchCtx.getImageData(
      0,
      0,
      HISTOGRAM_SAMPLE_WIDTH,
      HISTOGRAM_SAMPLE_HEIGHT,
    );
    this.lastImageData = imageData;
    return computeHistogramFromRgba(imageData.data);
  }

  readNormalizedPixel(normX: number, normY: number): PixelReadout | null {
    if (!this.lastImageData) return null;
    const clampedX = Math.min(0.999, Math.max(0, normX));
    const clampedY = Math.min(0.999, Math.max(0, normY));
    const sx = Math.floor(clampedX * HISTOGRAM_SAMPLE_WIDTH);
    const sy = Math.floor(clampedY * HISTOGRAM_SAMPLE_HEIGHT);
    const idx = (sy * HISTOGRAM_SAMPLE_WIDTH + sx) * 4;
    const r = this.lastImageData.data[idx] ?? 0;
    const g = this.lastImageData.data[idx + 1] ?? 0;
    const b = this.lastImageData.data[idx + 2] ?? 0;
    const lumaPercent = Math.round(((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255) * 100);
    return {
      r,
      g,
      b,
      lumaPercent,
      xPercent: Math.round(clampedX * 100),
      yPercent: Math.round(clampedY * 100),
    };
  }
}
