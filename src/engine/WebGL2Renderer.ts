import vertShaderSource from './shaders/grading.vert.glsl';
import fragShaderSource from './shaders/grading.frag.glsl';
import type { ColorGradingState, ExportOptions } from '../contracts/grading.types';
import type { ParsedLut3D } from '../contracts/lut.types';
import { createIdentityLut3D } from '../presets/builtinLuts';

export const PROXY_MAX_DIMENSION = 1600;

export interface RenderFrameParams {
  grading: ColorGradingState;
  lut: ParsedLut3D | null;
  splitEnabled: boolean;
  splitPos: number;
  showOriginal: boolean;
  showHighlightClip?: boolean;
  showShadowClip?: boolean;
  lutBake?: boolean;
  flipY?: boolean;
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error('Gagal mengalokasikan objek shader WebGL2.');
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? 'Unknown GLSL compile error';
    gl.deleteShader(shader);
    throw new Error(`Kompilasi shader gagal: ${log}`);
  }
  return shader;
}

export function createGradingProgram(gl: WebGL2RenderingContext): WebGLProgram {
  const vert = compileShader(gl, gl.VERTEX_SHADER, vertShaderSource);
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, fragShaderSource);
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    throw new Error('Gagal membuat program WebGL2.');
  }
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  gl.deleteShader(vert);
  gl.deleteShader(frag);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) ?? 'Unknown GLSL link error';
    gl.deleteProgram(program);
    throw new Error(`Linking program WebGL2 gagal: ${log}`);
  }
  return program;
}

export function computeProxyDimensions(
  naturalWidth: number,
  naturalHeight: number,
  maxDimension = PROXY_MAX_DIMENSION,
): { width: number; height: number } {
  const longest = Math.max(naturalWidth, naturalHeight);
  if (longest <= maxDimension) {
    return { width: naturalWidth, height: naturalHeight };
  }
  const ratio = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(naturalWidth * ratio)),
    height: Math.max(1, Math.round(naturalHeight * ratio)),
  };
}

export class WebGL2Renderer {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private vbo: WebGLBuffer;
  private imageTexture: WebGLTexture;
  private lutTexture: WebGLTexture;
  private uploadedLutId: string | null = null;
  private uploadedLutFormat: string | null = null;
  private uploadedLutSize = 17;
  private uniformLocs = new Map<string, WebGLUniformLocation | null>();
  private hasImage = false;
  private fullResSource: TexImageSource | null = null;
  private originalPreviewDataUrl: string | null = null;
  private naturalWidth = 0;
  private naturalHeight = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });

    if (!gl) {
      throw new Error('Browser ini tidak mendukung WebGL2 yang diperlukan LumaGrade Studio.');
    }

    this.gl = gl;
    this.program = createGradingProgram(gl);

    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    const imageTex = gl.createTexture();
    const lutTex = gl.createTexture();

    if (!vao || !vbo || !imageTex || !lutTex) {
      throw new Error('Gagal menyiapkan buffer tekstur GPU.');
    }

    this.vao = vao;
    this.vbo = vbo;
    this.imageTexture = imageTex;
    this.lutTexture = lutTex;

    this.setupQuadGeometry();
    this.setupDefaultTextures();
  }

  private setupQuadGeometry(): void {
    const { gl, program, vao, vbo } = this;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    const quadVerts = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
    gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  private setupDefaultTextures(): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.imageTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const fallbackLut = createIdentityLut3D(17);
    this.uploadLut3D(fallbackLut);
    this.uploadedLutId = null;
  }

  private getUniform(name: string): WebGLUniformLocation | null {
    if (!this.uniformLocs.has(name)) {
      this.uniformLocs.set(name, this.gl.getUniformLocation(this.program, name));
    }
    return this.uniformLocs.get(name) ?? null;
  }

  uploadImageSource(
    source: HTMLImageElement | HTMLCanvasElement | ImageBitmap,
    naturalWidth: number,
    naturalHeight: number,
  ): { proxyWidth: number; proxyHeight: number } {
    const { gl } = this;
    this.fullResSource = source;
    this.naturalWidth = naturalWidth;
    this.naturalHeight = naturalHeight;

    const proxy = computeProxyDimensions(naturalWidth, naturalHeight, PROXY_MAX_DIMENSION);
    const proxyCanvas = document.createElement('canvas');
    proxyCanvas.width = proxy.width;
    proxyCanvas.height = proxy.height;
    const ctx = proxyCanvas.getContext('2d');

    let uploadTarget: TexImageSource = source;
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, 0, 0, proxy.width, proxy.height);
      uploadTarget = proxyCanvas;
      try {
        this.originalPreviewDataUrl = proxyCanvas.toDataURL('image/jpeg', 0.88);
      } catch {
        this.originalPreviewDataUrl = null;
      }
    }

    this.canvas.width = proxy.width;
    this.canvas.height = proxy.height;

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.imageTexture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, uploadTarget);
    this.hasImage = true;

    return { proxyWidth: proxy.width, proxyHeight: proxy.height };
  }

  getOriginalPreviewDataUrl(): string | null {
    return this.originalPreviewDataUrl;
  }

  getFullResSource(): TexImageSource | null {
    return this.fullResSource;
  }

  uploadLut3D(lut: ParsedLut3D): void {
    const { gl } = this;
    const expectedLength = lut.size * lut.size * lut.size * 3;
    if (lut.bytes.length !== expectedLength) {
      throw new Error(
        `Ukuran byte 3D LUT tidak valid (${lut.bytes.length}, diharapkan ${expectedLength}).`,
      );
    }

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_3D, this.lutTexture);
    // Required for odd-sized 3D LUT cubes (17^3, 33^3, 65^3) whose row byte stride N*3 is not divisible by 4.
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
      lut.size,
      lut.size,
      lut.size,
      0,
      gl.RGB,
      gl.UNSIGNED_BYTE,
      lut.bytes,
    );

    this.uploadedLutId = lut.id;
    this.uploadedLutFormat = lut.format;
    this.uploadedLutSize = lut.size;
  }

  renderFrame(params: RenderFrameParams): number {
    if (!this.hasImage) {
      return 0;
    }

    const t0 = performance.now();
    const { gl } = this;

    if (
      params.lut &&
      (params.lut.id !== this.uploadedLutId || params.lut.format !== this.uploadedLutFormat)
    ) {
      this.uploadLut3D(params.lut);
    }

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.imageTexture);
    gl.uniform1i(this.getUniform('u_image'), 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_3D, this.lutTexture);
    gl.uniform1i(this.getUniform('u_lut'), 1);

    this.applyGradingUniforms(gl, this.program, params);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);

    return Math.round((performance.now() - t0) * 100) / 100;
  }

  private applyGradingUniforms(
    gl: WebGL2RenderingContext,
    program: WebGLProgram,
    params: RenderFrameParams,
  ): void {
    const set1f = (name: string, val: number) => {
      const loc =
        gl === this.gl
          ? this.getUniform(name)
          : gl.getUniformLocation(program, name);
      gl.uniform1f(loc, val);
    };

    const g = params.grading;
    const lutSize = params.lut ? params.lut.size : this.uploadedLutSize;

    set1f('u_flipY', params.flipY === false ? 0.0 : 1.0);
    set1f('u_hasLut', params.lut ? 1.0 : 0.0);
    set1f('u_lutSize', lutSize);
    set1f('u_lutIntensity', g.lutIntensity / 100);

    set1f('u_showOriginal', params.showOriginal ? 1.0 : 0.0);
    set1f('u_splitEnabled', params.splitEnabled ? 1.0 : 0.0);
    set1f('u_splitPos', params.splitPos);
    set1f('u_lutBake', params.lutBake ? 1.0 : 0.0);
    set1f('u_showHighlightClip', params.showHighlightClip ? 1.0 : 0.0);
    set1f('u_showShadowClip', params.showShadowClip ? 1.0 : 0.0);

    set1f('u_exposure', g.exposure);
    set1f('u_contrast', g.contrast / 100);
    set1f('u_highlights', g.highlights / 100);
    set1f('u_shadows', g.shadows / 100);

    set1f('u_temperature', g.temperature / 100);
    set1f('u_tint', g.tint / 100);
    set1f('u_vibrance', g.vibrance / 100);
    set1f('u_saturation', g.saturation / 100);

    set1f('u_shadowHue', g.shadowHue);
    set1f('u_shadowSat', g.shadowSat / 100);
    set1f('u_highlightHue', g.highlightHue);
    set1f('u_highlightSat', g.highlightSat / 100);

    set1f('u_blueLum', g.blueLum / 100);
    set1f('u_greenHue', g.greenHue / 100);
    set1f('u_greenSat', g.greenSat / 100);

    set1f('u_fade', g.fade / 100);
    set1f('u_vignette', g.vignette / 100);
    set1f('u_grain', g.grain / 100);
    set1f('u_seed', 17.31);
  }

  async exportFullResolution(
    grading: ColorGradingState,
    lut: ParsedLut3D | null,
    options: ExportOptions,
  ): Promise<Blob> {
    if (!this.fullResSource || this.naturalWidth <= 0 || this.naturalHeight <= 0) {
      throw new Error('Belum ada foto aktif untuk diekspor.');
    }

    const offscreen = document.createElement('canvas');
    offscreen.width = this.naturalWidth;
    offscreen.height = this.naturalHeight;

    const gl = offscreen.getContext('webgl2', {
      alpha: options.format !== 'image/jpeg',
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
    });

    if (!gl) {
      throw new Error('Gagal menginisialisasi konteks WebGL2 ekspor resolusi penuh.');
    }

    const maxTexSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    if (this.naturalWidth > maxTexSize || this.naturalHeight > maxTexSize) {
      const clamped = computeProxyDimensions(this.naturalWidth, this.naturalHeight, maxTexSize);
      offscreen.width = clamped.width;
      offscreen.height = clamped.height;
    }

    const program = createGradingProgram(gl);
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    const imgTex = gl.createTexture();
    const lutTex = gl.createTexture();

    if (!vao || !vbo || !imgTex || !lutTex) {
      throw new Error('Alokasi memori GPU untuk ekspor gagal.');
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

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, imgTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.fullResSource);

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

      gl.viewport(0, 0, offscreen.width, offscreen.height);
      gl.useProgram(program);
      gl.uniform1i(gl.getUniformLocation(program, 'u_image'), 0);
      gl.uniform1i(gl.getUniformLocation(program, 'u_lut'), 1);

      this.applyGradingUniforms(gl, program, {
        grading,
        lut,
        splitEnabled: false,
        splitPos: 0.5,
        showOriginal: false,
        showHighlightClip: false,
        showShadowClip: false,
        lutBake: false,
        flipY: true,
      });

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.finish();

      const blob = await new Promise<Blob>((resolve, reject) => {
        offscreen.toBlob(
          (result) => {
            if (result) resolve(result);
            else reject(new Error('Konversi kanvas ekspor ke Blob gagal.'));
          },
          options.format,
          options.quality,
        );
      });

      return blob;
    } finally {
      gl.deleteTexture(imgTex);
      gl.deleteTexture(lutTex);
      gl.deleteBuffer(vbo);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  }

  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  getContext(): WebGL2RenderingContext {
    return this.gl;
  }

  dispose(): void {
    const { gl } = this;
    gl.deleteTexture(this.imageTexture);
    gl.deleteTexture(this.lutTexture);
    gl.deleteBuffer(this.vbo);
    gl.deleteVertexArray(this.vao);
    gl.deleteProgram(this.program);
  }
}
