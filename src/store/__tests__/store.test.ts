import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_GRADING_STATE } from '../../contracts/grading.types';
import { BUILTIN_FILM_LUTS } from '../../presets/builtinLuts';
import { BUILTIN_LANDSCAPE_PRESETS } from '../../presets/landscapePresets';
import { useGradingStore } from '../useGradingStore';

describe('Grading Store, Undo/Redo & Built-in Presets', () => {
  beforeEach(() => {
    useGradingStore.getState().resetAll();
    useGradingStore.temporal.getState().clear();
  });

  it('ships >= 6 built-in presets and 4 procedural 17^3 Film LUTs matching contract', () => {
    expect(BUILTIN_LANDSCAPE_PRESETS.length).toBeGreaterThanOrEqual(6);
    expect(BUILTIN_FILM_LUTS.length).toBe(4);

    for (const lut of BUILTIN_FILM_LUTS) {
      expect(lut.size).toBe(17);
      expect(lut.bytes.length).toBe(17 * 17 * 17 * 3);
      expect(lut.format).toBe('builtin');
    }
  });

  it('clamps parameters, supports single-parameter reset, and tracks Undo/Redo via Zundo', () => {
    const store = useGradingStore.getState();
    store.setParam('exposure', 4.5); // Clamped to +2.0
    expect(useGradingStore.getState().grading.exposure).toBe(2);

    store.setParam('contrast', 35);
    expect(useGradingStore.getState().grading.contrast).toBe(35);

    // Undo reverts contrast back to 0 while keeping exposure at 2
    useGradingStore.temporal.getState().undo();
    expect(useGradingStore.getState().grading.contrast).toBe(0);
    expect(useGradingStore.getState().grading.exposure).toBe(2);

    // Redo restores contrast to 35
    useGradingStore.temporal.getState().redo();
    expect(useGradingStore.getState().grading.contrast).toBe(35);

    // Reset single parameter on slider double-click
    useGradingStore.getState().resetParam('exposure');
    expect(useGradingStore.getState().grading.exposure).toBe(DEFAULT_GRADING_STATE.exposure);
  });

  it('saves and removes custom presets with IndexedDB fallback persistence', async () => {
    useGradingStore.getState().setParam('blueLum', -30);
    const saved = await useGradingStore.getState().saveCustomPreset('Langit Bromo');
    expect(saved.name).toBe('Langit Bromo');
    expect(saved.values.blueLum).toBe(-30);
    expect(useGradingStore.getState().customPresets.some((p) => p.id === saved.id)).toBe(true);

    await useGradingStore.getState().removeCustomPreset(saved.id);
    expect(useGradingStore.getState().customPresets.some((p) => p.id === saved.id)).toBe(false);
  });
});
