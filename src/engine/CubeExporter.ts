import type { ColorGradingState } from '../contracts/grading.types';
import type { ParsedLut3D } from '../contracts/lut.types';
import { createIdentityLut3D } from '../presets/builtinLuts';
import { createGradingProgram } from './WebGL2Renderer';

export type CubeExportSize = 17 | 33;

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function rgbToHslCpu(r: number, g: number, b: number): [number, number, number] {
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const l = (maxC + minC) * 0.5;
  const d = maxC - minC;
  if (d < 1e-5) return [0, 0, l];
  const s = l > 0.5 ? d / Math.max(2 - maxC - minC, 1e-5) : d / Math.max(maxC + minC, 1e-5);
  let h = 0;
  if (maxC === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (maxC === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function hueToRgbCpu(p: number, q: number, tInput: number): number {
  let t = tInput;
  if (t < 0) t += 1;
  if (t > 1) t -= 1;
  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 0.5) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
  return p;
}

function hslToRgbCpu(hDeg: number, sIn: number, lIn: number): [number, number, number] {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const s = clamp01(sIn);
  const l = clamp01(lIn);
  if (s < 1e-5) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    hueToRgbCpu(p, q, h + 1 / 3),
    hueToRgbCpu(p, q, h),
    hueToRgbCpu(p, q, h - 1 / 3),
  ];
}

function smoothstepCpu(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function hueDistCpu(h1: number, h2: number): number {
  return Math.abs((((h1 - h2 + 540) % 360) + 360) % 360 - 180);
}

function sampleLut3DTrilinear(lut: ParsedLut3D, r: number, g: number, b: number): [number, number, number] {
  const n = lut.size;
  const fx = clamp01(r) * (n - 1);
  const fy = clamp01(g) * (n - 1);
  const fz = clamp01(b) * (n - 1);

  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const z0 = Math.floor(fz);
  const x1 = Math.min(n - 1, x0 + 1);
  const y1 = Math.min(n - 1, y0 + 1);
  const z1 = Math.min(n - 1, z0 + 1);

  const tx = fx - x0;
  const ty = fy - y0;
  const tz = fz - z0;

  const read = (x: number, y: number, z: number, c: number): number =>
    (lut.bytes[(z * n * n + y * n + x) * 3 + c] ?? 0) / 255;

  const out: [number, number, number] = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const c000 = read(x0, y0, z0, c);
    const c100 = read(x1, y0, z0, c);
    const c010 = read(x0, y1, z0, c);
    const c110 = read(x1, y1, z0, c);
    const c001 = read(x0, y0, z1, c);
    const c101 = read(x1, y0, z1, c);
    const c011 = read(x0, y1, z1, c);
    const c111 = read(x1, y1, z1, c);

    const c00 = c000 + (c100 - c000) * tx;
    const c10 = c010 + (c110 - c010) * tx;
    const c01 = c001 + (c101 - c001) * tx;
    const c11 = c011 + (c111 - c011) * tx;

    const c0 = c00 + (c10 - c00) * ty;
    const c1 = c01 + (c11 - c01) * ty;
    out[c] = c0 + (c1 - c0) * tz;
  }
  return out;
}

/**
 * Evaluates the non-spatial color pipeline (identical to grading.frag.glsl with u_lutBake = 1.0).
 * Used as fallback when WebGL2 is unavailable in headless unit test environments.
 */
export function evaluateColorBakePointCpu(
  rIn: number,
  gIn: number,
  bIn: number,
  state: ColorGradingState,
  lut: ParsedLut3D | null,
): [number, number, number] {
  const expScale = Math.pow(2, state.exposure);
  let r = clamp01(Math.pow(Math.pow(clamp01(rIn), 2.2) * expScale, 1 / 2.2));
  let g = clamp01(Math.pow(Math.pow(clamp01(gIn), 2.2) * expScale, 1 / 2.2));
  let b = clamp01(Math.pow(Math.pow(clamp01(bIn), 2.2) * expScale, 1 / 2.2));

  const temp = state.temperature / 100;
  const tint = state.tint / 100;
  r = clamp01(r + temp * 0.14 + tint * 0.05);
  g = clamp01(g - tint * 0.1);
  b = clamp01(b - temp * 0.14 - tint * 0.05);

  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const shadowMask = Math.pow(clamp01(1 - luma), 2.2);
  const highlightMask = Math.pow(clamp01(luma), 2.2);
  const shadows = state.shadows / 100;
  const highlights = state.highlights / 100;
  r = clamp01(r + shadows * 0.32 * shadowMask * (1 - r * 0.45) + highlights * 0.32 * highlightMask);
  g = clamp01(g + shadows * 0.32 * shadowMask * (1 - g * 0.45) + highlights * 0.32 * highlightMask);
  b = clamp01(b + shadows * 0.32 * shadowMask * (1 - b * 0.45) + highlights * 0.32 * highlightMask);

  const cf = 1 + (state.contrast / 100) * 0.65;
  r = clamp01((r - 0.5) * cf + 0.5);
  g = clamp01((g - 0.5) * cf + 0.5);
  b = clamp01((b - 0.5) * cf + 0.5);

  const blueLum = state.blueLum / 100;
  const greenHue = state.greenHue / 100;
  const greenSat = state.greenSat / 100;
  if (Math.abs(blueLum) > 0.001 || Math.abs(greenHue) > 0.001 || Math.abs(greenSat) > 0.001) {
    let [h, s, l] = rgbToHslCpu(r, g, b);
    const gate = smoothstepCpu(0.05, 0.22, s);
    const blueW = (1 - smoothstepCpu(18, 58, hueDistCpu(h, 210))) * gate;
    l = clamp01(l + blueLum * 0.28 * blueW);

    const greenW = (1 - smoothstepCpu(22, 66, hueDistCpu(h, 108))) * gate;
    h = (h + greenHue * 42 * greenW + 360) % 360;
    s = clamp01(s * (1 + greenSat * 0.78 * greenW));
    [r, g, b] = hslToRgbCpu(h, s, l);
  }

  const shSat = state.shadowSat / 100;
  const hiSat = state.highlightSat / 100;
  if (shSat > 0.001 || hiSat > 0.001) {
    const stLuma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const liftW = (1 - smoothstepCpu(0, 0.65, stLuma)) * shSat;
    const gainW = smoothstepCpu(0.35, 1, stLuma) * hiSat;
    const shTone = hslToRgbCpu(state.shadowHue, 0.85, 0.5);
    const hiTone = hslToRgbCpu(state.highlightHue, 0.85, 0.5);
    r = clamp01(r + (shTone[0] - 0.5) * liftW * 0.34 + (hiTone[0] - 0.5) * gainW * 0.34);
    g = clamp01(g + (shTone[1] - 0.5) * liftW * 0.34 + (hiTone[1] - 0.5) * gainW * 0.34);
    b = clamp01(b + (shTone[2] - 0.5) * liftW * 0.34 + (hiTone[2] - 0.5) * gainW * 0.34);
  }

  const vibrance = state.vibrance / 100;
  const saturation = state.saturation / 100;
  if (Math.abs(vibrance) > 0.001 || Math.abs(saturation) > 0.001) {
    const vLuma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const curSat = Math.max(r, g, b) - Math.min(r, g, b);
    const vibFactor = Math.max(0, 1 + vibrance * (1 - curSat * 0.85));
    r = vLuma + (r - vLuma) * vibFactor;
    g = vLuma + (g - vLuma) * vibFactor;
    b = vLuma + (b - vLuma) * vibFactor;

    const sLuma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const satFactor = Math.max(0, 1 + saturation);
    r = clamp01(sLuma + (r - sLuma) * satFactor);
    g = clamp01(sLuma + (g - sLuma) * satFactor);
    b = clamp01(sLuma + (b - sLuma) * satFactor);
  }

  const lutIntensity = state.lutIntensity / 100;
  if (lut && lutIntensity > 0.0001) {
    const [lr, lg, lb] = sampleLut3DTrilinear(lut, r, g, b);
    r = clamp01(r + (lr - r) * lutIntensity);
    g = clamp01(g + (lg - g) * lutIntensity);
    b = clamp01(b + (lb - b) * lutIntensity);
  }

  const fade = state.fade / 100;
  if (fade > 0.0001) {
    const lift = fade * 0.16;
    r = clamp01(r * (1 - lift * 0.65) + lift * Math.pow(1 - r, 1.6));
    g = clamp01(g * (1 - lift * 0.65) + lift * Math.pow(1 - g, 1.6));
    b = clamp01(b * (1 - lift * 0.65) + lift * Math.pow(1 - b, 1.6));
  }

  return [r, g, b];
}

function buildIdentityLatticeRgba(size: CubeExportSize): Uint8Array {
  const width = size * size;
  const height = size;
  const rgba = new Uint8Array(width * height * 4);

  for (let bIdx = 0; bIdx < size; bIdx++) {
    const bByte = Math.round((bIdx / (size - 1)) * 255);
    for (let gIdx = 0; gIdx < size; gIdx++) {
      const gByte = Math.round((gIdx / (size - 1)) * 255);
      for (let rIdx = 0; rIdx < size; rIdx++) {
        const rByte = Math.round((rIdx / (size - 1)) * 255);
        const x = bIdx * size + rIdx;
        const y = gIdx;
        const offset = (y * width + x) * 4;
        rgba[offset] = rByte;
        rgba[offset + 1] = gByte;
        rgba[offset + 2] = bByte;
        rgba[offset + 3] = 255;
      }
    }
  }
  return rgba;
}

function bakeLatticeWithWebGL2(
  gl: WebGL2RenderingContext,
  size: CubeExportSize,
  state: ColorGradingState,
  lut: ParsedLut3D | null,
): Uint8Array {
  const width = size * size;
  const height = size;
  const latticeRgba = buildIdentityLatticeRgba(size);

  const program = createGradingProgram(gl);
  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  const latticeTex = gl.createTexture();
  const lutTex = gl.createTexture();
  const fboTex = gl.createTexture();
  const fbo = gl.createFramebuffer();

  if (!vao || !vbo || !latticeTex || !lutTex || !fboTex || !fbo) {
    throw new Error('Gagal mengalokasikan framebuffer ekspor .cube di WebGL2.');
  }

  try {
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const posLoc = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    // Use NEAREST filtering on identity lattice so adjacent blue slices never bleed across r=N-1 -> r=0 boundaries.
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, latticeTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, latticeRgba);

    const activeLut = lut ?? createIdentityLut3D(17);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_3D, lutTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage3D(
      gl.TEXTURE_3D,
      0,
      gl.RGB8,
      activeLut.size,
      activeLut.size,
      activeLut.size,
      0,
      gl.RGB,
      gl.UNSIGNED_BYTE,
      activeLut.bytes,
    );

    gl.bindTexture(gl.TEXTURE_2D, fboTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);

    gl.viewport(0, 0, width, height);
    gl.useProgram(program);

    const set1f = (name: string, val: number) => {
      gl.uniform1f(gl.getUniformLocation(program, name), val);
    };

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, latticeTex);
    gl.uniform1i(gl.getUniformLocation(program, 'u_image'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_3D, lutTex);
    gl.uniform1i(gl.getUniformLocation(program, 'u_lut'), 1);

    // Render with u_flipY = 1.0 and flip Y back when reading via gl.readPixels so row orientation matches standard WebGL canvas.
    set1f('u_flipY', 1.0);
    set1f('u_hasLut', lut ? 1.0 : 0.0);
    set1f('u_lutSize', activeLut.size);
    set1f('u_lutIntensity', state.lutIntensity / 100);
    set1f('u_showOriginal', 0.0);
    set1f('u_splitEnabled', 0.0);
    set1f('u_splitPos', 0.5);
    set1f('u_lutBake', 1.0);

    set1f('u_exposure', state.exposure);
    set1f('u_contrast', state.contrast / 100);
    set1f('u_highlights', state.highlights / 100);
    set1f('u_shadows', state.shadows / 100);
    set1f('u_temperature', state.temperature / 100);
    set1f('u_tint', state.tint / 100);
    set1f('u_vibrance', state.vibrance / 100);
    set1f('u_saturation', state.saturation / 100);
    set1f('u_shadowHue', state.shadowHue);
    set1f('u_shadowSat', state.shadowSat / 100);
    set1f('u_highlightHue', state.highlightHue);
    set1f('u_highlightSat', state.highlightSat / 100);
    set1f('u_blueLum', state.blueLum / 100);
    set1f('u_greenHue', state.greenHue / 100);
    set1f('u_greenSat', state.greenSat / 100);
    set1f('u_fade', state.fade / 100);
    set1f('u_vignette', 0.0);
    set1f('u_grain', 0.0);
    set1f('u_seed', 0.0);

    gl.drawArrays(gl.TRIANGLES, 0, 6);

    const rawRead = new Uint8Array(width * height * 4);
    gl.pixelStorei(gl.PACK_ALIGNMENT, 1);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rawRead);

    // Flip WebGL bottom-up readPixels rows into standard top-down gIdx order (0 .. size-1).
    const orderedRgb = new Uint8Array(size * size * size * 3);
    let dst = 0;
    for (let bIdx = 0; bIdx < size; bIdx++) {
      for (let gIdx = 0; gIdx < size; gIdx++) {
        const readY = height - 1 - gIdx;
        for (let rIdx = 0; rIdx < size; rIdx++) {
          const x = bIdx * size + rIdx;
          const src = (readY * width + x) * 4;
          orderedRgb[dst++] = rawRead[src] ?? 0;
          orderedRgb[dst++] = rawRead[src + 1] ?? 0;
          orderedRgb[dst++] = rawRead[src + 2] ?? 0;
        }
      }
    }

    return orderedRgb;
  } finally {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fbo);
    gl.deleteTexture(fboTex);
    gl.deleteTexture(latticeTex);
    gl.deleteTexture(lutTex);
    gl.deleteBuffer(vbo);
    gl.deleteVertexArray(vao);
    gl.deleteProgram(program);
  }
}

export function exportGradingToCubeString(
  state: ColorGradingState,
  lut: ParsedLut3D | null,
  options?: {
    size?: CubeExportSize;
    title?: string;
    gl?: WebGL2RenderingContext | null;
  },
): string {
  const size: CubeExportSize = options?.size ?? 17;
  const safeTitle = (options?.title ?? 'LumaGrade Studio Look')
    .replace(/["\r\n]/g, '')
    .trim() || 'LumaGrade Studio Look';

  let glContext = options?.gl ?? null;
  let tempCanvas: HTMLCanvasElement | null = null;

  if (
    !glContext &&
    typeof document !== 'undefined' &&
    !(typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent))
  ) {
    try {
      tempCanvas = document.createElement('canvas');
      tempCanvas.width = size * size;
      tempCanvas.height = size;
      glContext = tempCanvas.getContext('webgl2');
    } catch {
      glContext = null;
    }
  }

  const lines: string[] = [
    '# Generated by LumaGrade Studio (WebGL2 Local-First Color Engine)',
    `TITLE "${safeTitle}"`,
    `LUT_3D_SIZE ${size}`,
    'DOMAIN_MIN 0.0 0.0 0.0',
    'DOMAIN_MAX 1.0 1.0 1.0',
    '',
  ];

  try {
    if (glContext) {
      const rgbBytes = bakeLatticeWithWebGL2(glContext, size, state, lut);
      for (let i = 0; i < rgbBytes.length; i += 3) {
        const rf = ((rgbBytes[i] ?? 0) / 255).toFixed(6);
        const gf = ((rgbBytes[i + 1] ?? 0) / 255).toFixed(6);
        const bf = ((rgbBytes[i + 2] ?? 0) / 255).toFixed(6);
        lines.push(`${rf} ${gf} ${bf}`);
      }
    } else {
      for (let bIdx = 0; bIdx < size; bIdx++) {
        const b = bIdx / (size - 1);
        for (let gIdx = 0; gIdx < size; gIdx++) {
          const g = gIdx / (size - 1);
          for (let rIdx = 0; rIdx < size; rIdx++) {
            const r = rIdx / (size - 1);
            const [nr, ng, nb] = evaluateColorBakePointCpu(r, g, b, state, lut);
            lines.push(`${nr.toFixed(6)} ${ng.toFixed(6)} ${nb.toFixed(6)}`);
          }
        }
      }
    }
  } finally {
    if (tempCanvas && glContext) {
      glContext.getExtension('WEBGL_lose_context')?.loseContext();
    }
  }

  return `${lines.join('\n')}\n`;
}
