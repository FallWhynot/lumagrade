import type { ParsedLut3D } from '../contracts/lut.types';

export type SquarePngLayoutMode = 'hald' | 'grid';

export function parseRgbaToLut3D(
  rgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  fallbackName = 'PNG CLUT',
  squareLayout: SquarePngLayoutMode = 'hald',
  existingId?: string,
): ParsedLut3D {
  const expectedRgba = width * height * 4;
  if (width <= 0 || height <= 0 || rgba.length < expectedRgba) {
    throw new Error('Dimensi piksel gambar PNG LUT tidak valid.');
  }

  const cleanName = fallbackName.replace(/\.(png|webp)$/i, '');

  // Case 1: Horizontal Strip (width === height * height, e.g. 256x16 = 16^3, 1024x32 = 32^3)
  if (width === height * height && height >= 2) {
    const size = height;
    const bytes = new Uint8Array(size * size * size * 3);
    for (let b = 0; b < size; b++) {
      for (let g = 0; g < size; g++) {
        for (let r = 0; r < size; r++) {
          const x = b * size + r;
          const y = g;
          const src = (y * width + x) * 4;
          const dst = (b * size * size + g * size + r) * 3;
          bytes[dst] = rgba[src] ?? 0;
          bytes[dst + 1] = rgba[src + 1] ?? 0;
          bytes[dst + 2] = rgba[src + 2] ?? 0;
        }
      }
    }

    return {
      id: existingId ?? `pngstrip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: cleanName,
      size,
      bytes,
      format: 'png-strip',
      formatLabel: `PNG Strip (${size}³)`,
      isSquarePng: false,
    };
  }

  // Also support Vertical Strip (height === width * width)
  if (height === width * width && width >= 2) {
    const size = width;
    const bytes = new Uint8Array(size * size * size * 3);
    for (let b = 0; b < size; b++) {
      for (let g = 0; g < size; g++) {
        for (let r = 0; r < size; r++) {
          const x = r;
          const y = b * size + g;
          const src = (y * width + x) * 4;
          const dst = (b * size * size + g * size + r) * 3;
          bytes[dst] = rgba[src] ?? 0;
          bytes[dst + 1] = rgba[src + 1] ?? 0;
          bytes[dst + 2] = rgba[src + 2] ?? 0;
        }
      }
    }

    return {
      id: existingId ?? `pngstrip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: cleanName,
      size,
      bytes,
      format: 'png-strip',
      formatLabel: `PNG Strip (${size}³)`,
      isSquarePng: false,
    };
  }

  // Case 2: Square PNG (HaldCLUT vs Tile Grid, e.g. 64x64 = 16^3, 512x512 = 64^3)
  if (width === height) {
    const totalPixels = width * height;
    const cubeSize = Math.round(Math.cbrt(totalPixels));
    if (cubeSize >= 4 && cubeSize * cubeSize * cubeSize === totalPixels) {
      const bytes = new Uint8Array(totalPixels * 3);
      const storedRgba = rgba instanceof Uint8Array ? rgba : new Uint8Array(rgba.buffer.slice(0));

      if (squareLayout === 'grid') {
        const tilesPerSide = Math.round(Math.sqrt(cubeSize));
        if (tilesPerSide * tilesPerSide !== cubeSize) {
          throw new Error(`Ukuran kubus ${cubeSize}³ tidak mendukung tata letak Grid persegi.`);
        }

        for (let b = 0; b < cubeSize; b++) {
          const tileX = b % tilesPerSide;
          const tileY = Math.floor(b / tilesPerSide);
          for (let g = 0; g < cubeSize; g++) {
            const y = tileY * cubeSize + g;
            for (let r = 0; r < cubeSize; r++) {
              const x = tileX * cubeSize + r;
              const src = (y * width + x) * 4;
              const dst = (b * cubeSize * cubeSize + g * cubeSize + r) * 3;
              bytes[dst] = rgba[src] ?? 0;
              bytes[dst + 1] = rgba[src + 1] ?? 0;
              bytes[dst + 2] = rgba[src + 2] ?? 0;
            }
          }
        }

        return {
          id: existingId ?? `pngsq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: cleanName,
          size: cubeSize,
          bytes,
          format: 'png-grid',
          formatLabel: `${tilesPerSide}x${tilesPerSide} Grid (${cubeSize}³)`,
          isSquarePng: true,
          squarePngRgba: storedRgba,
          squarePngDim: width,
        };
      }

      // Default HaldCLUT linear sequence: linear pixel index = b * N^2 + g * N + r
      let dst = 0;
      for (let px = 0; px < totalPixels; px++) {
        const src = px * 4;
        bytes[dst++] = rgba[src] ?? 0;
        bytes[dst++] = rgba[src + 1] ?? 0;
        bytes[dst++] = rgba[src + 2] ?? 0;
      }

      return {
        id: existingId ?? `pngsq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: cleanName,
        size: cubeSize,
        bytes,
        format: 'png-hald',
        formatLabel: `HaldCLUT (${cubeSize}³)`,
        isSquarePng: true,
        squarePngRgba: storedRgba,
        squarePngDim: width,
      };
    }
  }

  throw new Error(
    `Dimensi PNG (${width}x${height}) bukan format Strip LUT (N²xN) maupun HaldCLUT/Grid persegi (misal 256x16, 1024x32, 64x64, atau 512x512).`,
  );
}

export function reparseSquarePngLut(
  lut: ParsedLut3D,
  targetLayout: SquarePngLayoutMode,
): ParsedLut3D {
  if (!lut.isSquarePng || !lut.squarePngRgba || !lut.squarePngDim) {
    return lut;
  }
  return parseRgbaToLut3D(
    lut.squarePngRgba,
    lut.squarePngDim,
    lut.squarePngDim,
    lut.name,
    targetLayout,
    lut.id,
  );
}

export async function parsePngBlobToLut3D(
  blob: Blob,
  filename: string,
  squareLayout: SquarePngLayoutMode = 'hald',
): Promise<ParsedLut3D> {
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Gagal membuat kanvas dekoder PNG LUT.');
    }
    ctx.drawImage(bitmap, 0, 0);
    const imageData = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    return parseRgbaToLut3D(imageData.data, bitmap.width, bitmap.height, filename, squareLayout);
  } finally {
    bitmap.close();
  }
}
