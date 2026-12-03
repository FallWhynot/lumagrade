import type { ColorGradingState } from './grading.types';

export type LutFormat =
  | 'cube-3d'
  | 'cube-1d'
  | '3dl'
  | 'png-hald'
  | 'png-strip'
  | 'png-grid'
  | 'look'
  | 'builtin';

export interface ParsedLut3D {
  id: string;
  name: string;
  size: number;           // Dimensi sisi kubus N (misal: 17, 32, 33, 64, 65)
  bytes: Uint8Array;      // Panjang wajib: N * N * N * 3 (Urutan: R tercepat, G tengah, B terlambat)
  format: LutFormat;
  formatLabel: string;
  isSquarePng?: boolean;  // true jika sumbernya PNG persegi (memunculkan toggle HaldCLUT vs 8x8 Grid)
  squarePngRgba?: Uint8Array;
  squarePngDim?: number;
}

export type UniversalImportResult =
  | { kind: 'lut'; lut: ParsedLut3D }
  | { kind: 'preset'; name: string; values: ColorGradingState; matchedFields: number };
