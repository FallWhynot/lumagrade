import type { ColorGradingState } from '../contracts/grading.types';
import type { ParsedLut3D } from '../contracts/lut.types';
import { evaluateColorBakePointCpu } from './CubeExporter';

export const THUMBNAIL_WIDTH = 96;
export const THUMBNAIL_HEIGHT = 60;

function toHexByte(v01: number): string {
  const b = Math.round(Math.min(1, Math.max(0, v01)) * 255);
  return b.toString(16).padStart(2, '0');
}

/**
 * Computes 3 deterministic color swatches (Shadow, Foliage Midtone, Sky Highlight)
 * representing the exact tonal transform of a Preset or 3D LUT when no image canvas is active.
 */
export function computeGradingSignatureSwatches(
  grading: ColorGradingState,
  lut: ParsedLut3D | null,
): [string, string, string] {
  const s = evaluateColorBakePointCpu(0.14, 0.17, 0.22, grading, lut);
  const m = evaluateColorBakePointCpu(0.34, 0.52, 0.31, grading, lut);
  const h = evaluateColorBakePointCpu(0.58, 0.76, 0.92, grading, lut);

  return [
    `#${toHexByte(s[0])}${toHexByte(s[1])}${toHexByte(s[2])}`,
    `#${toHexByte(m[0])}${toHexByte(m[1])}${toHexByte(m[2])}`,
    `#${toHexByte(h[0])}${toHexByte(h[1])}${toHexByte(h[2])}`,
  ];
}

export function extractThumbnailSourcePixels(
  source: CanvasImageSource,
  width = THUMBNAIL_WIDTH,
  height = THUMBNAIL_HEIGHT,
): Uint8ClampedArray | null {
  if (
    typeof document === 'undefined' ||
    (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent))
  ) {
    return null;
  }

  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(source, 0, 0, width, height);
    return ctx.getImageData(0, 0, width, height).data;
  } catch {
    return null;
  }
}

export function renderGradedThumbnailDataUrl(
  baseRgba: Uint8ClampedArray,
  width: number,
  height: number,
  grading: ColorGradingState,
  lut: ParsedLut3D | null,
): string | null {
  if (
    typeof document === 'undefined' ||
    (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent))
  ) {
    return null;
  }

  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const out = ctx.createImageData(width, height);
    const dst = out.data;

    for (let i = 0; i < baseRgba.length; i += 4) {
      const r = (baseRgba[i] ?? 0) / 255;
      const g = (baseRgba[i + 1] ?? 0) / 255;
      const b = (baseRgba[i + 2] ?? 0) / 255;
      const [nr, ng, nb] = evaluateColorBakePointCpu(r, g, b, grading, lut);
      dst[i] = Math.round(nr * 255);
      dst[i + 1] = Math.round(ng * 255);
      dst[i + 2] = Math.round(nb * 255);
      dst[i + 3] = 255;
    }

    ctx.putImageData(out, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.84);
  } catch {
    return null;
  }
}
