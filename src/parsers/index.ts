import {
  DEFAULT_GRADING_STATE,
  sanitizeGradingState,
  type ColorGradingState,
} from '../contracts/grading.types';
import type { UniversalImportResult } from '../contracts/lut.types';
import { parse3dl } from './parse3dl';
import { parseCube } from './parseCube';
import { parseLook } from './parseLook';
import { parsePngBlobToLut3D } from './parsePngLut';
import { parseXmp } from './parseXmp';

export function parseJsonGradingPreset(
  jsonText: string,
  fallbackName = 'LumaGrade JSON Preset',
): { name: string; values: ColorGradingState; matchedFields: number } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('File .json tidak valid (gagal memproses sintaks JSON).');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Isi JSON harus berupa objek ColorGradingState.');
  }

  const obj = parsed as Record<string, unknown>;
  const candidateRecord =
    (obj.grading && typeof obj.grading === 'object'
      ? (obj.grading as Record<string, unknown>)
      : obj.values && typeof obj.values === 'object'
        ? (obj.values as Record<string, unknown>)
        : obj);

  const knownKeys = Object.keys(DEFAULT_GRADING_STATE) as Array<keyof ColorGradingState>;
  let matchedFields = 0;
  for (const key of knownKeys) {
    if (typeof candidateRecord[key] === 'number' && Number.isFinite(candidateRecord[key] as number)) {
      matchedFields++;
    }
  }

  if (matchedFields === 0) {
    throw new Error('Objek JSON tidak mengandung properti ColorGradingState LumaGrade yang dikenali.');
  }

  const name =
    typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim()
      : fallbackName.replace(/\.json$/i, '');

  return {
    name,
    values: sanitizeGradingState(candidateRecord as Partial<ColorGradingState>, DEFAULT_GRADING_STATE),
    matchedFields,
  };
}

export type UniversalInputPayload =
  | { kind: 'text'; text: string; filename: string }
  | { kind: 'blob'; blob: Blob; filename: string };

export async function parseUniversalTextOrBlob(
  input: UniversalInputPayload,
): Promise<UniversalImportResult> {
  const lower = input.filename.toLowerCase();

  if (input.kind === 'blob' || lower.endsWith('.png')) {
    const blob =
      input.kind === 'blob' ? input.blob : new Blob([input.text], { type: 'image/png' });
    const lut = await parsePngBlobToLut3D(blob, input.filename);
    return { kind: 'lut', lut };
  }

  const text = input.text;

  if (lower.endsWith('.cube')) {
    return { kind: 'lut', lut: parseCube(text, input.filename) };
  }
  if (lower.endsWith('.3dl')) {
    return { kind: 'lut', lut: parse3dl(text, input.filename) };
  }
  if (lower.endsWith('.look')) {
    return { kind: 'lut', lut: parseLook(text, input.filename) };
  }
  if (lower.endsWith('.xmp')) {
    const preset = parseXmp(text, input.filename);
    return { kind: 'preset', ...preset };
  }
  if (lower.endsWith('.json')) {
    const preset = parseJsonGradingPreset(text, input.filename);
    return { kind: 'preset', ...preset };
  }

  // Content sniffing when URL or filename omits standard extension
  const trimmed = text.trim();
  if (trimmed.startsWith('{')) {
    const preset = parseJsonGradingPreset(trimmed, input.filename);
    return { kind: 'preset', ...preset };
  }
  if (trimmed.includes('crs:') || trimmed.includes('xmpmeta')) {
    const preset = parseXmp(trimmed, input.filename);
    return { kind: 'preset', ...preset };
  }
  if (trimmed.includes('<LUT')) {
    return { kind: 'lut', lut: parseLook(trimmed, input.filename) };
  }
  if (trimmed.includes('LUT_3D_SIZE') || trimmed.includes('LUT_1D_SIZE')) {
    return { kind: 'lut', lut: parseCube(trimmed, input.filename) };
  }

  // Default fallback tries .cube then .3dl
  try {
    return { kind: 'lut', lut: parseCube(trimmed, input.filename) };
  } catch {
    return { kind: 'lut', lut: parse3dl(trimmed, input.filename) };
  }
}

export async function parseUniversalFile(file: File): Promise<UniversalImportResult> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.png')) {
    return parseUniversalTextOrBlob({ kind: 'blob', blob: file, filename: file.name });
  }
  const text = await file.text();
  return parseUniversalTextOrBlob({ kind: 'text', text, filename: file.name });
}

export function isPngLutFilename(filename: string): boolean {
  const lower = filename.toLowerCase();
  return lower.endsWith('.png') && /(lut|hald|clut|strip|grid)/i.test(lower);
}

export function isLutOrPresetFilename(filename: string): boolean {
  const lower = filename.toLowerCase();
  if (
    lower.endsWith('.cube') ||
    lower.endsWith('.3dl') ||
    lower.endsWith('.xmp') ||
    lower.endsWith('.look') ||
    lower.endsWith('.json')
  ) {
    return true;
  }
  return isPngLutFilename(lower);
}

export { parseCube, parse3dl, parseLook, parseXmp, parsePngBlobToLut3D };
