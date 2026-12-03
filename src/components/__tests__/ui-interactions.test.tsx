import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { DEFAULT_GRADING_STATE } from '../../contracts/grading.types';
import { computeGradingSignatureSwatches } from '../../engine/ThumbnailPreviewGenerator';
import { parseRgbaToLut3D } from '../../parsers/parsePngLut';
import { useGradingStore } from '../../store/useGradingStore';

describe('Tactile Studio Reference UI Controls, Rotary Dial & Inspector', () => {
  beforeEach(() => {
    useGradingStore.getState().resetAll();
    useGradingStore.setState({
      studioTheme: 'light',
      activeTool: 'lut',
      surroundMatte: 'paper',
      leftSidebarOpen: true,
      rightSidebarOpen: true,
      presetFilter: 'all',
      scopeChannel: 'rgb',
      showHighlightClip: false,
      showShadowClip: false,
      compareMode: 'single',
      splitEnabled: false,
      imageMeta: null,
      imageStatus: 'empty',
    });
    useGradingStore.temporal.getState().clear();
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => 'blob:lumagrade-test');
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:lumagrade-test');
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    } else {
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    }
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  it('guards disabled LUT dial, coalesces drag Undo, and operates Reset Semua / Simpan Preset', async () => {
    await act(async () => {
      render(<App />);
    });

    // Empty state displays honest Dimensions readout & disables Reset Semua
    expect(screen.getAllByText('Belum ada foto').length).toBeGreaterThanOrEqual(1);
    const resetAllBtn = screen.getByRole('button', { name: /^Reset Semua$/i });
    expect(resetAllBtn).toBeDisabled();

    // Without an active LUT, Intensitas 3D LUT dial is disabled
    const lutDial = screen.getByRole('slider', { name: /Intensitas 3D LUT/i });
    expect(lutDial).toHaveAttribute('aria-disabled', 'true');
    fireEvent.keyDown(lutDial, { key: 'ArrowLeft' });
    expect(useGradingStore.getState().grading.lutIntensity).toBe(100);

    // Activate Eterna LUT thumbnail -> dial becomes active
    fireEvent.click(screen.getByRole('button', { name: 'Eterna' }));
    expect(lutDial).not.toHaveAttribute('aria-disabled', 'true');
    act(() => {
      useGradingStore.temporal.getState().clear();
    });

    // Drag dial across multiple pointerMove events -> coalesced into 1 Undo step
    vi.spyOn(lutDial, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 168,
      height: 168,
      right: 168,
      bottom: 168,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    const dispatchPointer = (type: string, clientX: number, clientY: number) => {
      const ev = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY });
      fireEvent(lutDial, ev);
    };
    dispatchPointer('pointerdown', 84, 10);
    dispatchPointer('pointermove', 40, 30);
    dispatchPointer('pointermove', 20, 84);
    dispatchPointer('pointerup', 20, 84);
    expect(useGradingStore.getState().grading.lutIntensity).toBeLessThan(100);
    expect(useGradingStore.temporal.getState().pastStates.length).toBe(1);

    fireEvent.doubleClick(lutDial);
    expect(useGradingStore.getState().grading.lutIntensity).toBe(100);

    // Switch to Tone & Exposure via Left Tool Rail
    fireEvent.click(screen.getByRole('button', { name: /Eksposur & Nada Dasar/i }));
    const expSlider = screen.getByLabelText('Eksposur') as HTMLInputElement;
    fireEvent.change(expSlider, { target: { value: '1.25' } });
    expect(useGradingStore.getState().grading.exposure).toBe(1.25);

    // Double-click resets Exposure back to 0.00 EV
    fireEvent.doubleClick(expSlider);
    expect(useGradingStore.getState().grading.exposure).toBe(0);

    // Undo restores 1.25 EV
    const undoBtn = screen.getByRole('button', { name: /Urungkan perubahan terakhir/i });
    fireEvent.click(undoBtn);
    expect(useGradingStore.getState().grading.exposure).toBe(1.25);

    // Simpan Preset persists current look as custom preset
    fireEvent.click(screen.getByRole('button', { name: /^Simpan Preset$/i }));
    await waitFor(() => {
      expect(useGradingStore.getState().customPresets.length).toBeGreaterThan(0);
    });

    // Reset Semua is enabled and resets parameters back to neutral
    expect(resetAllBtn).not.toBeDisabled();
    fireEvent.click(resetAllBtn);
    expect(useGradingStore.getState().grading.exposure).toBe(0);
    expect(useGradingStore.getState().activeLut).toBeNull();
  });

  it('validates HTTPS URL inside LutImporterModal, applies JSON contract, and exports .cube', async () => {
    await act(async () => {
      render(<App />);
    });

    fireEvent.click(screen.getByRole('button', { name: /Impor LUT \/ Preset/i }));
    const urlInput = screen.getByLabelText(/Tautan langsung ke file mentah/i);
    fireEvent.change(urlInput, { target: { value: 'http://insecure.example.com/look.cube' } });
    fireEvent.click(screen.getByRole('button', { name: /Muat URL/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/https:\/\//i);
    });

    fireEvent.click(screen.getByRole('button', { name: /Tutup dialog importer/i }));
    expect(useGradingStore.getState().lutModalOpen).toBe(false);

    // Open JSON Contract modal via Left Rail Hexagon
    fireEvent.click(
      screen.getAllByRole('button', { name: /Inspeksi kontrak JSON ColorGradingState/i })[0]!,
    );
    const jsonField = screen.getByLabelText(/Salin skema saat ini/i);
    fireEvent.change(jsonField, {
      target: { value: JSON.stringify({ exposure: 0.5, blueLum: -20 }) },
    });
    fireEvent.click(screen.getByRole('button', { name: /Terapkan JSON/i }));

    expect(useGradingStore.getState().jsonModalOpen).toBe(false);
    expect(useGradingStore.getState().grading.exposure).toBe(0.5);
    expect(useGradingStore.getState().grading.blueLum).toBe(-20);

    // Export 17^3 .cube from Download Popover
    fireEvent.click(screen.getByRole('button', { name: /Ekspor \.cube \(17³\)/i }));
    expect(useGradingStore.getState().toasts.some((t) => t.title.includes('.cube'))).toBe(true);
  });

  it('toggles theme, Surround Matte, Foto dropdown, Escape-dismissed context menu, 8x8 Grid, Wheels & Scope', async () => {
    const swatches = computeGradingSignatureSwatches(
      { ...DEFAULT_GRADING_STATE, temperature: 45, blueLum: -30 },
      null,
    );
    expect(swatches).toHaveLength(3);

    const rgba = new Uint8Array(64 * 64 * 4);
    const sqLut = parseRgbaToLut3D(rgba, 64, 64, 'hald_test.png', 'hald');

    await act(async () => {
      render(<App />);
    });

    // Open genuine Foto dropdown menu and verify procedural scenes
    fireEvent.click(screen.getByRole('button', { name: /Pilih foto atau skena uji/i }));
    expect(screen.getByRole('menuitem', { name: /Alpine Golden Hour/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Misty Pine Valley/i })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('menuitem', { name: /Alpine Golden Hour/i })).not.toBeInTheDocument();

    // Toggle Dark theme via Moon icon in Left Tool Rail
    fireEvent.click(screen.getByRole('button', { name: /Aktifkan mode gelap darkroom/i }));
    expect(useGradingStore.getState().studioTheme).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    await act(async () => {
      await useGradingStore.getState().addImportedLut(sqLut);
      useGradingStore.getState().setImageReady({
        name: 'Plastic_01.png',
        naturalWidth: 790,
        naturalHeight: 515,
        proxyWidth: 790,
        proxyHeight: 515,
      });
      useGradingStore.getState().setRenderMetrics(1.0, {
        r: new Array(64).fill(10),
        g: new Array(64).fill(12),
        b: new Array(64).fill(14),
        luma: new Array(64).fill(12),
        maxBin: 20,
        clippingPercent: 1.2,
        shadowClippingPercent: 0.4,
      });
    });

    // Verify Dimensions pill & filename match active image
    expect(screen.getByText('790 x 515')).toBeInTheDocument();
    expect(screen.getByText('Plastic_01 (png)')).toBeInTheDocument();

    // Switch Surround Matte to 18% Gray
    fireEvent.click(screen.getByRole('button', { name: /Surround matte 18% Gray/i }));
    expect(useGradingStore.getState().surroundMatte).toBe('gray');

    // Switch square PNG layout to 8x8 Grid
    fireEvent.click(screen.getByRole('button', { name: /8×8 Grid/i }));
    await waitFor(() => {
      expect(useGradingStore.getState().activeLut?.format).toBe('png-grid');
    });

    // Open three-dots context menu above image, verify items, then dismiss via Escape
    fireEvent.click(screen.getByRole('button', { name: /Menu opsi gambar/i }));
    expect(screen.getByRole('menuitem', { name: /Duplicate preset/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Close image/i })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('menuitem', { name: /Duplicate preset/i })).not.toBeInTheDocument();

    // Switch to Color & HSL via Left Tool Rail and adjust 2D Shadow Color Wheel
    fireEvent.click(screen.getByRole('button', { name: /Warna, HSL & Split Toning/i }));
    const shadowWheel = screen.getByRole('slider', { name: /Roda warna Bayangan/i });
    fireEvent.keyDown(shadowWheel, { key: 'ArrowUp' });
    expect(useGradingStore.getState().grading.shadowSat).toBe(4);

    // Switch to Scope via Left Tool Rail and enable Luma + Highlight Clipping Zebra
    fireEvent.click(
      screen.getByRole('button', { name: /Tampilkan RGB Histogram dan Zebra Clipping/i }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Luma' }));
    expect(useGradingStore.getState().scopeChannel).toBe('luma');
    fireEvent.click(screen.getByTitle(/zebra koral/i));
    expect(useGradingStore.getState().showHighlightClip).toBe(true);
  });

  it('browses and activates bundled catalog LUTs from modal and inspector dropdown', async () => {
    const miniCube = [
      'TITLE "slay Amber"',
      'LUT_3D_SIZE 2',
      '0 0 0',
      '1 0 0',
      '0 1 0',
      '1 1 0',
      '0 0 1',
      '1 0 1',
      '0 1 1',
      '1 1 1',
    ].join('\n');

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => new Response(miniCube, { status: 200 }));

    try {
      await act(async () => {
        render(<App />);
      });

      // Open LUT Catalog & Importer Modal
      fireEvent.click(screen.getByRole('button', { name: /Impor LUT \/ Preset/i }));
      expect(screen.getByText(/Paket Katalog LUT Siap Pakai/i)).toBeInTheDocument();
      expect(screen.getByText(/Fujifilm X-Trans 4 Camera Profiles/i)).toBeInTheDocument();

      // Apply slay Amber from catalog
      fireEvent.click(screen.getByRole('button', { name: /Terapkan LUT slay Amber/i }));
      await waitFor(() => {
        expect(useGradingStore.getState().activeLut?.id).toBe('catalog-slay-01-amber');
      });

      // Close modal and switch to CC0 Mono via Inspector dropdown
      fireEvent.click(screen.getByRole('button', { name: /Tutup dialog importer/i }));
      const lutSelect = screen.getByLabelText(/Pilih koleksi 3D LUT lainnya/i);
      fireEvent.change(lutSelect, { target: { value: 'catalog-cc0-mono' } });

      await waitFor(() => {
        expect(useGradingStore.getState().activeLut?.id).toBe('catalog-cc0-mono');
      });
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
