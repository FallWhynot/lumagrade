import type { ParsedLut3D } from '../contracts/lut.types';

function detect3dlMaxScale(maxObserved: number): number {
  if (maxObserved <= 1.0001) return 1;
  if (maxObserved <= 255) return 255;
  if (maxObserved <= 1023) return 1023;
  if (maxObserved <= 4095) return 4095;
  return 65535;
}

export function parse3dl(text: string, fallbackName = 'Imported 3DL LUT'): ParsedLut3D {
  const lines = text.split(/\r?\n/);
  const triplets: Array<[number, number, number]> = [];
  let maxObserved = 0;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]?.trim() ?? '';
    if (!raw || raw.startsWith('#')) {
      continue;
    }

    const tokens = raw.split(/\s+/);
    // Skip shaper LUT / mesh definition lines (> 3 tokens) and header keywords like 3DMESH / Mesh.
    if (tokens.length !== 3) {
      continue;
    }

    const r = Number(tokens[0]);
    const g = Number(tokens[1]);
    const b = Number(tokens[2]);
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
      continue;
    }

    maxObserved = Math.max(maxObserved, r, g, b);
    triplets.push([r, g, b]);
  }

  if (triplets.length < 8) {
    throw new Error('File .3dl tidak berisi tabel warna 3D yang valid.');
  }

  const size = Math.round(Math.cbrt(triplets.length));
  if (size * size * size !== triplets.length) {
    throw new Error(
      `Jumlah entri .3dl (${triplets.length}) bukan kubus sempurna (misal 17³=4913 atau 33³=35937).`,
    );
  }

  const scale = detect3dlMaxScale(maxObserved);
  const bitLabel =
    scale === 1 ? 'Float' : scale === 255 ? '8-bit' : scale === 1023 ? '10-bit' : scale === 4095 ? '12-bit' : '16-bit';

  const bytes = new Uint8Array(size * size * size * 3);

  // Remap .3dl axis order (B fastest, G middle, R slowest) -> WebGL order (R fastest, G middle, B slowest).
  let srcIdx = 0;
  for (let rIdx = 0; rIdx < size; rIdx++) {
    for (let gIdx = 0; gIdx < size; gIdx++) {
      for (let bIdx = 0; bIdx < size; bIdx++) {
        const [rv, gv, bv] = triplets[srcIdx++]!;
        const dstOffset = (bIdx * size * size + gIdx * size + rIdx) * 3;
        bytes[dstOffset] = Math.round(Math.min(1, Math.max(0, rv / scale)) * 255);
        bytes[dstOffset + 1] = Math.round(Math.min(1, Math.max(0, gv / scale)) * 255);
        bytes[dstOffset + 2] = Math.round(Math.min(1, Math.max(0, bv / scale)) * 255);
      }
    }
  }

  return {
    id: `3dl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: fallbackName.replace(/\.3dl$/i, ''),
    size,
    bytes,
    format: '3dl',
    formatLabel: `.3DL ${bitLabel} (${size}³)`,
  };
}
