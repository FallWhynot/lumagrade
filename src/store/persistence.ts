import { get, set } from 'idb-keyval';
import type { ColorGradingState, GradingPreset } from '../contracts/grading.types';
import type { ParsedLut3D } from '../contracts/lut.types';

const KEY_CUSTOM_PRESETS = 'lumagrade:custom-presets:v1';
const KEY_CUSTOM_LUTS = 'lumagrade:custom-luts:v1';
const KEY_LAST_SESSION = 'lumagrade:last-session:v1';

export interface PersistedSession {
  grading: ColorGradingState;
  activePresetId: string | null;
  activeLutId: string | null;
}

const memoryFallback = new Map<string, unknown>();

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

async function safeGet<T>(key: string): Promise<T | undefined> {
  if (!hasIndexedDb()) {
    return memoryFallback.get(key) as T | undefined;
  }
  try {
    return await get<T>(key);
  } catch {
    return memoryFallback.get(key) as T | undefined;
  }
}

async function safeSet<T>(key: string, value: T): Promise<void> {
  memoryFallback.set(key, value);
  if (!hasIndexedDb()) {
    return;
  }
  try {
    await set(key, value);
  } catch {
    // Keep in-memory fallback when browser blocks storage in private/restricted mode.
  }
}

export async function loadCustomPresets(): Promise<GradingPreset[]> {
  const stored = await safeGet<GradingPreset[]>(KEY_CUSTOM_PRESETS);
  return Array.isArray(stored) ? stored : [];
}

export async function saveCustomPresets(presets: GradingPreset[]): Promise<void> {
  await safeSet(KEY_CUSTOM_PRESETS, presets);
}

export async function loadCustomLuts(): Promise<ParsedLut3D[]> {
  const stored = await safeGet<ParsedLut3D[]>(KEY_CUSTOM_LUTS);
  if (!Array.isArray(stored)) {
    return [];
  }
  return stored.map((lut) => ({
    ...lut,
    bytes: lut.bytes instanceof Uint8Array ? lut.bytes : new Uint8Array(lut.bytes),
    squarePngRgba: lut.squarePngRgba
      ? lut.squarePngRgba instanceof Uint8Array
        ? lut.squarePngRgba
        : new Uint8Array(lut.squarePngRgba)
      : undefined,
  }));
}

export async function saveCustomLuts(luts: ParsedLut3D[]): Promise<void> {
  await safeSet(KEY_CUSTOM_LUTS, luts);
}

export async function loadLastSession(): Promise<PersistedSession | undefined> {
  return safeGet<PersistedSession>(KEY_LAST_SESSION);
}

export async function saveLastSession(session: PersistedSession): Promise<void> {
  await safeSet(KEY_LAST_SESSION, session);
}
