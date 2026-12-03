import type { ParsedLut3D } from '../contracts/lut.types';

function clampByte(val: number): number {
  const clamped = Math.min(1, Math.max(0, val));
  return Math.round(clamped * 255);
}

function sCurve(x: number, strength: number): number {
  const centered = x - 0.5;
  const curved = 0.5 + centered * (1 + strength * (1 - 4 * centered * centered));
  return Math.min(1, Math.max(0, curved));
}

function generateProceduralLut17(
  id: string,
  name: string,
  transform: (r: number, g: number, b: number) => [number, number, number],
): ParsedLut3D {
  const size = 17;
  const bytes = new Uint8Array(size * size * size * 3);
  let ptr = 0;

  for (let bIdx = 0; bIdx < size; bIdx++) {
    const b = bIdx / (size - 1);
    for (let gIdx = 0; gIdx < size; gIdx++) {
      const g = gIdx / (size - 1);
      for (let rIdx = 0; rIdx < size; rIdx++) {
        const r = rIdx / (size - 1);
        const [nr, ng, nb] = transform(r, g, b);
        bytes[ptr++] = clampByte(nr);
        bytes[ptr++] = clampByte(ng);
        bytes[ptr++] = clampByte(nb);
      }
    }
  }

  return {
    id,
    name,
    size,
    bytes,
    format: 'builtin',
    formatLabel: 'Built-in 17³',
  };
}

export function createIdentityLut3D(size = 17): ParsedLut3D {
  const bytes = new Uint8Array(size * size * size * 3);
  let ptr = 0;
  for (let b = 0; b < size; b++) {
    for (let g = 0; g < size; g++) {
      for (let r = 0; r < size; r++) {
        bytes[ptr++] = Math.round((r / (size - 1)) * 255);
        bytes[ptr++] = Math.round((g / (size - 1)) * 255);
        bytes[ptr++] = Math.round((b / (size - 1)) * 255);
      }
    }
  }
  return {
    id: `identity-${size}`,
    name: `Identity ${size}³`,
    size,
    bytes,
    format: 'builtin',
    formatLabel: `${size}³ Identity`,
  };
}

export const BUILTIN_FILM_LUTS: ParsedLut3D[] = [
  generateProceduralLut17('lut-eterna-cinema', 'Eterna Soft Cinema', (r, g, b) => {
    // Soft highlight shoulder + subtle teal-jade shadow tint
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const shadowMask = Math.pow(1 - luma, 2.0);
    const hiMask = Math.pow(luma, 1.8);
    let nr = 0.03 + r * 0.92 - hiMask * 0.03;
    let ng = 0.035 + g * 0.92 + shadowMask * 0.025;
    let nb = 0.045 + b * 0.91 + shadowMask * 0.04 - hiMask * 0.02;
    const newLuma = 0.2126 * nr + 0.7152 * ng + 0.0722 * nb;
    nr = newLuma + (nr - newLuma) * 0.88;
    ng = newLuma + (ng - newLuma) * 0.9;
    nb = newLuma + (nb - newLuma) * 0.92;
    return [nr, ng, nb];
  }),
  generateProceduralLut17('lut-warm-gold-200', 'Warm Gold 200', (r, g, b) => {
    const cr = sCurve(r, 0.22);
    const cg = sCurve(g, 0.18);
    const cb = sCurve(b, 0.14);
    const luma = 0.2126 * cr + 0.7152 * cg + 0.0722 * cb;
    const midMask = 4 * luma * (1 - luma);
    const shadowMask = Math.pow(1 - luma, 2.2);
    const nr = cr + midMask * 0.045 + luma * 0.02;
    const ng = cg + midMask * 0.022;
    const nb = cb - midMask * 0.03 + shadowMask * 0.035;
    return [nr, ng, nb];
  }),
  generateProceduralLut17('lut-ektar-landscape', 'Ektar Landscape 100', (r, g, b) => {
    const cr = sCurve(r, 0.34);
    const cg = sCurve(g, 0.3);
    const cb = sCurve(b, 0.32);
    const luma = 0.2126 * cr + 0.7152 * cg + 0.0722 * cb;
    // Boost chroma while deepening sky blue luminance slightly
    const blueDominance = Math.max(0, cb - Math.max(cr, cg));
    let nr = luma + (cr - luma) * 1.18 - blueDominance * 0.06;
    let ng = luma + (cg - luma) * 1.12 - blueDominance * 0.04;
    let nb = luma + (cb - luma) * 1.16 - blueDominance * 0.08;
    return [nr, ng, nb];
  }),
  generateProceduralLut17('lut-silver-bypass', 'Silver Bleach Bypass', (r, g, b) => {
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const silver = sCurve(luma, 0.48);
    // Blend 55% high-contrast silver channel with 45% desaturated RGB + cool steel shadows
    const shadowMask = Math.pow(1 - luma, 2.0);
    const nr = r * 0.45 + silver * 0.55 - shadowMask * 0.015;
    const ng = g * 0.45 + silver * 0.55;
    const nb = b * 0.45 + silver * 0.55 + shadowMask * 0.03;
    return [nr, ng, nb];
  }),
];
