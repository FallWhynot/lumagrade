import type { ParsedLut3D } from '../contracts/lut.types';

function clampByteNormalized(value: number, minVal: number, maxVal: number): number {
  const span = maxVal - minVal;
  const norm = Math.abs(span) < 1e-8 ? 0 : (value - minVal) / span;
  return Math.round(Math.min(1, Math.max(0, norm)) * 255);
}

function sample1DCurve(curve: Float32Array, t: number): number {
  const n = curve.length;
  if (n === 0) return t;
  if (n === 1) return curve[0] ?? t;
  const pos = Math.min(1, Math.max(0, t)) * (n - 1);
  const i0 = Math.floor(pos);
  const i1 = Math.min(n - 1, i0 + 1);
  const frac = pos - i0;
  return (curve[i0] ?? 0) + ((curve[i1] ?? 0) - (curve[i0] ?? 0)) * frac;
}

export function parseCube(text: string, fallbackName = 'Imported Cube LUT'): ParsedLut3D {
  const lines = text.split(/\r?\n/);
  let title = '';
  let size3D: number | null = null;
  let size1D: number | null = null;
  let domainMin: [number, number, number] = [0, 0, 0];
  let domainMax: [number, number, number] = [1, 1, 1];

  const triplets: Array<[number, number, number]> = [];

  for (let idx = 0; idx < lines.length; idx++) {
    const raw = lines[idx]?.trim() ?? '';
    if (!raw || raw.startsWith('#')) {
      continue;
    }

    const upper = raw.toUpperCase();
    if (upper.startsWith('TITLE')) {
      const match = raw.match(/TITLE\s+"?([^"]*)"?/i);
      if (match?.[1]) {
        title = match[1].trim();
      }
      continue;
    }

    if (upper.startsWith('LUT_3D_SIZE')) {
      const parts = raw.split(/\s+/);
      const parsed = Number(parts[1]);
      if (!Number.isInteger(parsed) || parsed < 2 || parsed > 129) {
        throw new Error(`Ukuran LUT_3D_SIZE tidak valid: "${parts[1] ?? ''}".`);
      }
      size3D = parsed;
      continue;
    }

    if (upper.startsWith('LUT_1D_SIZE')) {
      const parts = raw.split(/\s+/);
      const parsed = Number(parts[1]);
      if (!Number.isInteger(parsed) || parsed < 2 || parsed > 65536) {
        throw new Error(`Ukuran LUT_1D_SIZE tidak valid: "${parts[1] ?? ''}".`);
      }
      size1D = parsed;
      continue;
    }

    if (upper.startsWith('DOMAIN_MIN')) {
      const parts = raw.split(/\s+/).slice(1).map(Number);
      if (parts.length >= 3 && parts.every(Number.isFinite)) {
        domainMin = [parts[0]!, parts[1]!, parts[2]!];
      }
      continue;
    }

    if (upper.startsWith('DOMAIN_MAX')) {
      const parts = raw.split(/\s+/).slice(1).map(Number);
      if (parts.length >= 3 && parts.every(Number.isFinite)) {
        domainMax = [parts[0]!, parts[1]!, parts[2]!];
      }
      continue;
    }

    if (
      upper.startsWith('LUT_1D_INPUT_RANGE') ||
      upper.startsWith('LUT_3D_INPUT_RANGE')
    ) {
      const parts = raw.split(/\s+/).slice(1).map(Number);
      if (parts.length >= 2 && parts.every(Number.isFinite)) {
        domainMin = [parts[0]!, parts[0]!, parts[0]!];
        domainMax = [parts[1]!, parts[1]!, parts[1]!];
      }
      continue;
    }

    const nums = raw.split(/\s+/).map(Number);
    if (nums.length >= 3 && Number.isFinite(nums[0]) && Number.isFinite(nums[1]) && Number.isFinite(nums[2])) {
      triplets.push([nums[0]!, nums[1]!, nums[2]!]);
    }
  }

  const name = title || fallbackName.replace(/\.cube$/i, '');

  if (size1D !== null && size3D === null) {
    if (triplets.length < size1D) {
      throw new Error(
        `Data 1D .cube tidak lengkap: ditemukan ${triplets.length} baris dari ${size1D} yang dibutuhkan.`,
      );
    }

    const rCurve = new Float32Array(size1D);
    const gCurve = new Float32Array(size1D);
    const bCurve = new Float32Array(size1D);

    for (let i = 0; i < size1D; i++) {
      const row = triplets[i]!;
      rCurve[i] = (row[0] - domainMin[0]) / Math.max(1e-8, domainMax[0] - domainMin[0]);
      gCurve[i] = (row[1] - domainMin[1]) / Math.max(1e-8, domainMax[1] - domainMin[1]);
      bCurve[i] = (row[2] - domainMin[2]) / Math.max(1e-8, domainMax[2] - domainMin[2]);
    }

    const promotedSize = 17;
    const bytes = new Uint8Array(promotedSize * promotedSize * promotedSize * 3);
    let ptr = 0;
    for (let b = 0; b < promotedSize; b++) {
      const bf = b / (promotedSize - 1);
      const bVal = clampByteNormalized(sample1DCurve(bCurve, bf), 0, 1);
      for (let g = 0; g < promotedSize; g++) {
        const gf = g / (promotedSize - 1);
        const gVal = clampByteNormalized(sample1DCurve(gCurve, gf), 0, 1);
        for (let r = 0; r < promotedSize; r++) {
          const rf = r / (promotedSize - 1);
          const rVal = clampByteNormalized(sample1DCurve(rCurve, rf), 0, 1);
          bytes[ptr++] = rVal;
          bytes[ptr++] = gVal;
          bytes[ptr++] = bVal;
        }
      }
    }

    return {
      id: `cube1d-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      size: promotedSize,
      bytes,
      format: 'cube-1d',
      formatLabel: `1D->3D .CUBE (${size1D}->17³)`,
    };
  }

  const inferredSize = size3D ?? Math.round(Math.cbrt(triplets.length));
  const expectedCount = inferredSize * inferredSize * inferredSize;
  if (inferredSize < 2 || triplets.length < expectedCount) {
    throw new Error(
      `File .cube tidak valid: ditemukan ${triplets.length} baris warna, diharapkan ${expectedCount} baris.`,
    );
  }

  const bytes = new Uint8Array(expectedCount * 3);
  let ptr = 0;
  for (let i = 0; i < expectedCount; i++) {
    const [r, g, b] = triplets[i]!;
    bytes[ptr++] = clampByteNormalized(r, domainMin[0], domainMax[0]);
    bytes[ptr++] = clampByteNormalized(g, domainMin[1], domainMax[1]);
    bytes[ptr++] = clampByteNormalized(b, domainMin[2], domainMax[2]);
  }

  return {
    id: `cube3d-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    size: inferredSize,
    bytes,
    format: 'cube-3d',
    formatLabel: `3D .CUBE (${inferredSize}³)`,
  };
}
