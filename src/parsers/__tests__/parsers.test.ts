import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_GRADING_STATE } from '../../contracts/grading.types';
import { exportGradingToCubeString } from '../../engine/CubeExporter';
import { computeHistogramFromRgba } from '../../engine/HistogramSampler';
import { computeProxyDimensions } from '../../engine/WebGL2Renderer';
import { fetchRemoteLut } from '../fetchRemoteLut';
import {
  isLutOrPresetFilename,
  isPngLutFilename,
  parseJsonGradingPreset,
  parseUniversalTextOrBlob,
} from '../index';
import { parse3dl } from '../parse3dl';
import { parseCube } from '../parseCube';
import { parseLook } from '../parseLook';
import { parseRgbaToLut3D, reparseSquarePngLut } from '../parsePngLut';
import { parseXmp } from '../parseXmp';

describe('Universal LUT & Preset Parsers', () => {
  it('parses 3D .cube with DOMAIN_MIN and DOMAIN_MAX normalization', () => {
    const lines: string[] = [
      '# Sample 2x2x2 cube',
      'TITLE "Warm Sunset"',
      'LUT_3D_SIZE 2',
      'DOMAIN_MIN 0.0 0.0 0.0',
      'DOMAIN_MAX 2.0 2.0 2.0',
    ];
    for (let b = 0; b < 2; b++) {
      for (let g = 0; g < 2; g++) {
        for (let r = 0; r < 2; r++) {
          lines.push(`${r * 2} ${g * 2} ${b * 2}`);
        }
      }
    }

    const lut = parseCube(lines.join('\n'), 'sunset.cube');
    expect(lut.name).toBe('Warm Sunset');
    expect(lut.size).toBe(2);
    expect(lut.format).toBe('cube-3d');
    expect(lut.bytes.length).toBe(2 * 2 * 2 * 3);
    // (r=1, g=0, b=0) is index 1 -> bytes[3..5] = [255, 0, 0]
    expect(Array.from(lut.bytes.slice(3, 6))).toEqual([255, 0, 0]);
    // (r=0, g=0, b=1) is index 4 -> bytes[12..14] = [0, 0, 255]
    expect(Array.from(lut.bytes.slice(12, 15))).toEqual([0, 0, 255]);
  });

  it('promotes 1D .cube curve into a 17^3 3D LUT cube', () => {
    const text = [
      'TITLE "Invert Curve 1D"',
      'LUT_1D_SIZE 3',
      '1.0 0.0 0.5',
      '0.5 0.5 0.5',
      '0.0 1.0 0.5',
    ].join('\n');

    const lut = parseCube(text, 'curve1d.cube');
    expect(lut.format).toBe('cube-1d');
    expect(lut.size).toBe(17);
    expect(lut.bytes.length).toBe(17 * 17 * 17 * 3);
    // At (r=0, g=0, b=0) -> R inverted to 255, G=0, B=128
    expect(lut.bytes[0]).toBe(255);
    expect(lut.bytes[1]).toBe(0);
    expect(lut.bytes[2]).toBe(128);
    // At (r=16, g=16, b=16) -> last triplet -> R=0, G=255, B=128
    const lastOffset = (17 * 17 * 17 - 1) * 3;
    expect(lut.bytes[lastOffset]).toBe(0);
    expect(lut.bytes[lastOffset + 1]).toBe(255);
    expect(lut.bytes[lastOffset + 2]).toBe(128);
  });

  it('parses 12-bit .3dl while skipping shaper header and remapping B-fastest to R-fastest', () => {
    const lines: string[] = [
      '# Autodesk Lustre 3DL',
      '3DMESH',
      'Mesh 0 12',
      '0 1024 2048 3072 4095',
    ];
    // 2x2x2 in .3dl order: R slowest, G middle, B fastest
    for (let r = 0; r < 2; r++) {
      for (let g = 0; g < 2; g++) {
        for (let b = 0; b < 2; b++) {
          lines.push(`${r * 4095} ${g * 4095} ${b * 4095}`);
        }
      }
    }

    const lut = parse3dl(lines.join('\n'), 'kodak2383.3dl');
    expect(lut.size).toBe(2);
    expect(lut.format).toBe('3dl');
    expect(lut.formatLabel).toContain('12-bit');

    // In WebGL order (R fastest, G middle, B slowest):
    // index 1 is (r=1, g=0, b=0) -> [255, 0, 0]
    expect(Array.from(lut.bytes.slice(3, 6))).toEqual([255, 0, 0]);
    // index 4 is (r=0, g=0, b=1) -> [0, 0, 255]
    expect(Array.from(lut.bytes.slice(12, 15))).toEqual([0, 0, 255]);
  });

  it('parses 256x16 horizontal strip PNG RGBA data into 16^3 LUT', () => {
    const size = 16;
    const width = 256;
    const height = 16;
    const rgba = new Uint8Array(width * height * 4);

    for (let b = 0; b < size; b++) {
      for (let g = 0; g < size; g++) {
        for (let r = 0; r < size; r++) {
          const x = b * size + r;
          const y = g;
          const idx = (y * width + x) * 4;
          rgba[idx] = r * 17;
          rgba[idx + 1] = g * 17;
          rgba[idx + 2] = b * 17;
          rgba[idx + 3] = 255;
        }
      }
    }

    const lut = parseRgbaToLut3D(rgba, width, height, 'obs_lut.png');
    expect(lut.format).toBe('png-strip');
    expect(lut.size).toBe(16);
    expect(lut.isSquarePng).toBe(false);
    // Check (r=15, g=0, b=0)
    expect(Array.from(lut.bytes.slice(15 * 3, 15 * 3 + 3))).toEqual([255, 0, 0]);
    // Check (r=0, g=0, b=15)
    const blueCorner = 15 * 16 * 16 * 3;
    expect(Array.from(lut.bytes.slice(blueCorner, blueCorner + 3))).toEqual([0, 0, 255]);
  });

  it('parses 64x64 square PNG as HaldCLUT by default and toggles cleanly to 4x4 Grid', () => {
    const width = 64;
    const height = 64;
    const cubeSize = 16;
    const tiles = 4;
    const rgba = new Uint8Array(width * height * 4);

    // Populate using 4x4 Tile Grid coordinates
    for (let b = 0; b < cubeSize; b++) {
      const tx = b % tiles;
      const ty = Math.floor(b / tiles);
      for (let g = 0; g < cubeSize; g++) {
        for (let r = 0; r < cubeSize; r++) {
          const x = tx * cubeSize + r;
          const y = ty * cubeSize + g;
          const off = (y * width + x) * 4;
          rgba[off] = r * 17;
          rgba[off + 1] = g * 17;
          rgba[off + 2] = b * 17;
          rgba[off + 3] = 255;
        }
      }
    }

    const asHald = parseRgbaToLut3D(rgba, width, height, 'hald_square.png', 'hald');
    expect(asHald.isSquarePng).toBe(true);
    expect(asHald.format).toBe('png-hald');

    const asGrid = reparseSquarePngLut(asHald, 'grid');
    expect(asGrid.format).toBe('png-grid');
    expect(asGrid.id).toBe(asHald.id);
    // Under grid mode, (r=0, g=0, b=1) must decode to [0, 0, 17]
    const b1Offset = 1 * cubeSize * cubeSize * 3;
    expect(Array.from(asGrid.bytes.slice(b1Offset, b1Offset + 3))).toEqual([0, 0, 17]);
  });

  it('parses Adobe Lightroom .xmp attributes and tags into ColorGradingState', () => {
    const xmp = `
      <x:xmpmeta xmlns:x="adobe:ns:meta/">
        <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
          <rdf:Description
            xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/"
            crs:Exposure2012="+0.65"
            crs:Contrast2012="24"
            crs:Highlights2012="-55"
            crs:Shadows2012="32"
            crs:IncrementalTemperature="18"
            crs:IncrementalTint="-5"
            crs:Vibrance="20"
            crs:Saturation="-6"
            crs:SplitToningShadowHue="212"
            crs:SplitToningShadowSaturation="15"
            crs:SplitToningHighlightHue="40"
            crs:SplitToningHighlightSaturation="22"
            crs:LuminanceAdjustmentBlue="-28"
            crs:HueAdjustmentGreen="-35"
            crs:SaturationAdjustmentGreen="12"
            crs:GrainAmount="14"
            crs:PostCropVignetteAmount="-26">
            <crs:Name><rdf:Alt><rdf:li xml:lang="x-default">Dolomites Dawn</rdf:li></rdf:Alt></crs:Name>
          </rdf:Description>
        </rdf:RDF>
      </x:xmpmeta>
    `;

    const result = parseXmp(xmp, 'dolomites.xmp');
    expect(result.name).toBe('Dolomites Dawn');
    expect(result.matchedFields).toBeGreaterThanOrEqual(15);
    expect(result.values.exposure).toBe(0.65);
    expect(result.values.highlights).toBe(-55);
    expect(result.values.vignette).toBe(26);
    expect(result.values.blueLum).toBe(-28);
    expect(result.values.greenHue).toBe(-35);
  });

  it('parses Adobe .look XML LUT blocks and rejects binary .look cleanly', () => {
    const rows: string[] = [];
    for (let b = 0; b < 2; b++) {
      for (let g = 0; g < 2; g++) {
        for (let r = 0; r < 2; r++) {
          rows.push(`${r}.0 ${g}.0 ${b}.0`);
        }
      }
    }
    const validLook = `<Look><Name>Cinema Teal</Name><LUT size="2">\n${rows.join('\n')}\n</LUT></Look>`;
    const parsed = parseLook(validLook, 'cinema.look');
    expect(parsed.format).toBe('look');
    expect(parsed.name).toBe('Cinema Teal');
    expect(parsed.size).toBe(2);

    expect(() => parseLook('BIN\u0000ENCRYPTED', 'bad.look')).toThrow(/\.cube/i);
  });

  it('parses LumaGrade JSON contracts and validates remote HTTPS URL + CORS errors', async () => {
    const json = JSON.stringify({
      name: 'Bromo Sunrise',
      grading: { ...DEFAULT_GRADING_STATE, exposure: 0.4, blueLum: -25 },
    });
    const parsedJson = parseJsonGradingPreset(json);
    expect(parsedJson.name).toBe('Bromo Sunrise');
    expect(parsedJson.values.exposure).toBe(0.4);
    expect(parsedJson.values.blueLum).toBe(-25);

    await expect(fetchRemoteLut('http://insecure.example.com/test.cube')).rejects.toThrow(/https:\/\//i);

    const corsFailFetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(
      fetchRemoteLut('https://cdn.example.com/film.cube', corsFailFetch),
    ).rejects.toThrow(/CORS/i);

    const cubeBody = [
      'TITLE "Remote Cube"',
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

    const okFetch = vi.fn().mockResolvedValue(
      new Response(cubeBody, {
        status: 200,
        headers: { 'content-type': 'text/plain' },
      }),
    );

    const remoteRes = await fetchRemoteLut('https://raw.githubusercontent.com/demo/film.cube', okFetch);
    expect(remoteRes.kind).toBe('lut');
    if (remoteRes.kind === 'lut') {
      expect(remoteRes.lut.name).toBe('Remote Cube');
      expect(remoteRes.lut.size).toBe(2);
    }

    const sniffed = await parseUniversalTextOrBlob({
      kind: 'text',
      text: cubeBody,
      filename: 'download-without-ext',
    });
    expect(sniffed.kind).toBe('lut');
  });

  it('exports 17^3 .cube round-trip while ignoring spatial vignette and grain', () => {
    const stateA = {
      ...DEFAULT_GRADING_STATE,
      exposure: 0.35,
      contrast: 20,
      temperature: 15,
      vignette: 0,
      grain: 0,
    };
    const stateWithSpatial = {
      ...stateA,
      vignette: 85,
      grain: 90,
    };

    const cubeA = exportGradingToCubeString(stateA, null, { size: 17, title: 'Alpine Grade' });
    const cubeB = exportGradingToCubeString(stateWithSpatial, null, {
      size: 17,
      title: 'Alpine Grade',
    });

    // Vignette and grain must be automatically disabled during .cube baking
    expect(cubeA).toBe(cubeB);

    const reparsed = parseCube(cubeA, 'alpine.cube');
    expect(reparsed.name).toBe('Alpine Grade');
    expect(reparsed.size).toBe(17);
    expect(reparsed.bytes.length).toBe(17 * 17 * 17 * 3);
  });

  it('detects LUT filenames and computes RGB histogram + proxy dimensions accurately', () => {
    expect(isPngLutFilename('fuji_hald_64.png')).toBe(true);
    expect(isPngLutFilename('mountain_sunset.png')).toBe(false);
    expect(isLutOrPresetFilename('grade.3dl')).toBe(true);
    expect(isLutOrPresetFilename('portrait.jpg')).toBe(false);

    const proxy = computeProxyDimensions(6000, 4000, 1600);
    expect(proxy).toEqual({ width: 1600, height: 1067 });

    const rgba = new Uint8Array([
      255, 255, 255, 255, // clipped highlight
      253, 120, 40, 255,  // clipped red channel >= 252
      20, 40, 60, 255,    // normal shadow
      80, 120, 160, 255,  // normal midtone
    ]);
    const hist = computeHistogramFromRgba(rgba);
    expect(hist.r.length).toBe(64);
    expect(hist.clippingPercent).toBe(50);
  });
});
