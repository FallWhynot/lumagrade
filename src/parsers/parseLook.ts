import type { ParsedLut3D } from '../contracts/lut.types';
import { parseCube } from './parseCube';

export function parseLook(text: string, fallbackName = 'Lumetri Look'): ParsedLut3D {
  // Detect binary / non-text .look archives immediately
  for (let i = 0; i < Math.min(text.length, 128); i++) {
    const code = text.charCodeAt(i);
    if (code === 0) {
      throw new Error(
        'File .look ini terenkripsi atau berformat biner. Silakan ekspor sebagai file standar .cube dari Adobe Premiere / Lumetri.',
      );
    }
  }

  const cleanName = fallbackName.replace(/\.look$/i, '');
  const titleMatch = text.match(/<Name>([^<]+)<\/Name>/i) ?? text.match(/title\s*=\s*"([^"]+)"/i);
  const resolvedName = titleMatch?.[1]?.trim() || cleanName;

  const lutTagMatch = text.match(/<LUT[^>]*>([\s\S]*?)<\/LUT>/i);
  if (!lutTagMatch?.[1]) {
    throw new Error(
      'Blok <LUT> teks tidak ditemukan di dalam file .look. Ekspor look sebagai .cube agar kompatibel penuh.',
    );
  }

  const lutContent = lutTagMatch[1].trim();
  const sizeAttrMatch =
    lutTagMatch[0].match(/size\s*=\s*["']?(\d+)["']?/i) ??
    text.match(/<size>\s*(\d+)\s*<\/size>/i);

  // If inner content already resembles .cube lines, delegate to parseCube
  if (lutContent.includes('LUT_3D_SIZE') || /^[-+]?\d*\.?\d+\s+[-+]?\d*\.?\d+\s+[-+]?\d*\.?\d+/m.test(lutContent)) {
    const headerPrefix =
      !lutContent.includes('LUT_3D_SIZE') && sizeAttrMatch?.[1]
        ? `TITLE "${resolvedName}"\nLUT_3D_SIZE ${sizeAttrMatch[1]}\n`
        : '';
    const parsed = parseCube(`${headerPrefix}${lutContent}`, resolvedName);
    return {
      ...parsed,
      id: `look-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: resolvedName,
      format: 'look',
      formatLabel: `Adobe .LOOK (${parsed.size}³)`,
    };
  }

  // Also support SpeedGrade JSON/quoted float array inside <LUT>["0.0", ...]</LUT>
  const floatMatches = lutContent.match(/[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?/g);
  if (floatMatches && floatMatches.length >= 24 && floatMatches.length % 3 === 0) {
    const tripletCount = floatMatches.length / 3;
    const cubeSize = sizeAttrMatch?.[1] ? Number(sizeAttrMatch[1]) : Math.round(Math.cbrt(tripletCount));
    if (cubeSize >= 2 && cubeSize * cubeSize * cubeSize === tripletCount) {
      const bytes = new Uint8Array(tripletCount * 3);
      for (let i = 0; i < floatMatches.length; i++) {
        const val = Number(floatMatches[i]);
        bytes[i] = Math.round(Math.min(1, Math.max(0, val)) * 255);
      }
      return {
        id: `look-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: resolvedName,
        size: cubeSize,
        bytes,
        format: 'look',
        formatLabel: `Adobe .LOOK (${cubeSize}³)`,
      };
    }
  }

  throw new Error(
    'Struktur <LUT> pada file .look ini memakai encoding biner proprietary. Ekspor ke format .cube dari Premiere Pro / Photoshop.',
  );
}
