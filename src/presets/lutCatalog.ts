import type { ParsedLut3D } from '../contracts/lut.types';
import { parseCube } from '../parsers/parseCube';

export type CatalogPackId = 'slay' | 'cc0';

export interface CatalogLutEntry {
  id: string;
  name: string;
  pack: CatalogPackId;
  packLabel: string;
  cubeSize: 17 | 33;
  character: string;
  sourceName: string;
  sourceUrl: string;
  license: string;
  localPath: string;
  remoteUrl: string;
}

export interface CatalogRepositoryEntry {
  id: string;
  name: string;
  formats: string[];
  collection: string;
  url: string;
}

export const CATALOG_LUT_PACK: CatalogLutEntry[] = [
  {
    id: 'catalog-slay-01-amber',
    name: 'slay Amber',
    pack: 'slay',
    packLabel: 'slaycamera (33³)',
    cubeSize: 33,
    character: 'Golden-hour hangat, kontras lembut, nuansa sunset',
    sourceName: 'slaycamera/luts',
    sourceUrl: 'https://github.com/slaycamera/luts',
    license: 'CC BY 4.0',
    localPath: '/luts/slay-01-amber.cube',
    remoteUrl: 'https://raw.githubusercontent.com/slaycamera/luts/main/luts/slay-01-amber.cube',
  },
  {
    id: 'catalog-slay-02-fade',
    name: 'slay Fade',
    pack: 'slay',
    packLabel: 'slaycamera (33³)',
    cubeSize: 33,
    character: 'Matte film fade, lifted blacks, warna teredam',
    sourceName: 'slaycamera/luts',
    sourceUrl: 'https://github.com/slaycamera/luts',
    license: 'CC BY 4.0',
    localPath: '/luts/slay-02-fade.cube',
    remoteUrl: 'https://raw.githubusercontent.com/slaycamera/luts/main/luts/slay-02-fade.cube',
  },
  {
    id: 'catalog-slay-03-neon',
    name: 'slay Neon',
    pack: 'slay',
    packLabel: 'slaycamera (33³)',
    cubeSize: 33,
    character: 'Shadow cyan, highlight magenta, cocok untuk malam/kota',
    sourceName: 'slaycamera/luts',
    sourceUrl: 'https://github.com/slaycamera/luts',
    license: 'CC BY 4.0',
    localPath: '/luts/slay-03-neon.cube',
    remoteUrl: 'https://raw.githubusercontent.com/slaycamera/luts/main/luts/slay-03-neon.cube',
  },
  {
    id: 'catalog-slay-04-film',
    name: 'slay Film',
    pack: 'slay',
    packLabel: 'slaycamera (33³)',
    cubeSize: 33,
    character: 'Filmic klasik, shadow teal, highlight hangat',
    sourceName: 'slaycamera/luts',
    sourceUrl: 'https://github.com/slaycamera/luts',
    license: 'CC BY 4.0',
    localPath: '/luts/slay-04-film.cube',
    remoteUrl: 'https://raw.githubusercontent.com/slaycamera/luts/main/luts/slay-04-film.cube',
  },
  {
    id: 'catalog-slay-05-portrait',
    name: 'slay Portrait',
    pack: 'slay',
    packLabel: 'slaycamera (33³)',
    cubeSize: 33,
    character: 'Roll-off highlight halus, tone hangat natural',
    sourceName: 'slaycamera/luts',
    sourceUrl: 'https://github.com/slaycamera/luts',
    license: 'CC BY 4.0',
    localPath: '/luts/slay-05-portrait.cube',
    remoteUrl: 'https://raw.githubusercontent.com/slaycamera/luts/main/luts/slay-05-portrait.cube',
  },
  {
    id: 'catalog-cc0-cinematic',
    name: 'CC0 Cinematic',
    pack: 'cc0',
    packLabel: 'CC0 Studio (17³)',
    cubeSize: 17,
    character: 'Shadow teal & highlight oranye dengan dorongan kontras halus',
    sourceName: 'Suemura LUTs',
    sourceUrl: 'https://github.com/Suemura/client-side-image-converter/blob/main/public/luts/CREDITS.md',
    license: 'CC0 1.0',
    localPath: '/luts/cc0-cinematic.cube',
    remoteUrl: 'https://raw.githubusercontent.com/Suemura/client-side-image-converter/main/public/luts/cinematic.cube',
  },
  {
    id: 'catalog-cc0-warm',
    name: 'CC0 Warm',
    pack: 'cc0',
    packLabel: 'CC0 Studio (17³)',
    cubeSize: 17,
    character: 'Temperatur lebih hangat dengan sedikit tambahan saturasi',
    sourceName: 'Suemura LUTs',
    sourceUrl: 'https://github.com/Suemura/client-side-image-converter/blob/main/public/luts/CREDITS.md',
    license: 'CC0 1.0',
    localPath: '/luts/cc0-warm.cube',
    remoteUrl: 'https://raw.githubusercontent.com/Suemura/client-side-image-converter/main/public/luts/warm.cube',
  },
  {
    id: 'catalog-cc0-cool',
    name: 'CC0 Cool',
    pack: 'cc0',
    packLabel: 'CC0 Studio (17³)',
    cubeSize: 17,
    character: 'Temperatur lebih dingin dan atmosferik',
    sourceName: 'Suemura LUTs',
    sourceUrl: 'https://github.com/Suemura/client-side-image-converter/blob/main/public/luts/CREDITS.md',
    license: 'CC0 1.0',
    localPath: '/luts/cc0-cool.cube',
    remoteUrl: 'https://raw.githubusercontent.com/Suemura/client-side-image-converter/main/public/luts/cool.cube',
  },
  {
    id: 'catalog-cc0-vintage',
    name: 'CC0 Vintage',
    pack: 'cc0',
    packLabel: 'CC0 Studio (17³)',
    cubeSize: 17,
    character: 'Faded blacks dengan sentuhan sepia tipis dan saturasi rendah',
    sourceName: 'Suemura LUTs',
    sourceUrl: 'https://github.com/Suemura/client-side-image-converter/blob/main/public/luts/CREDITS.md',
    license: 'CC0 1.0',
    localPath: '/luts/cc0-vintage.cube',
    remoteUrl: 'https://raw.githubusercontent.com/Suemura/client-side-image-converter/main/public/luts/vintage.cube',
  },
  {
    id: 'catalog-cc0-mono',
    name: 'CC0 Mono',
    pack: 'cc0',
    packLabel: 'CC0 Studio (17³)',
    cubeSize: 17,
    character: 'Hitam putih Rec.709 dengan kurva kontras halus',
    sourceName: 'Suemura LUTs',
    sourceUrl: 'https://github.com/Suemura/client-side-image-converter/blob/main/public/luts/CREDITS.md',
    license: 'CC0 1.0',
    localPath: '/luts/cc0-mono.cube',
    remoteUrl: 'https://raw.githubusercontent.com/Suemura/client-side-image-converter/main/public/luts/mono.cube',
  },
];

export const CATALOG_REPOSITORIES: CatalogRepositoryEntry[] = [
  {
    id: 'repo-fujifilm-xtrans4',
    name: 'Fujifilm X-Trans 4 Camera Profiles',
    formats: ['.cube', 'HaldCLUT .png'],
    collection:
      'Provia, Velvia, Astia, Classic Chrome, Pro Neg Std/Hi, Eterna, Reala Ace, Classic Neg, Nostalgic Neg, Bleach Bypass',
    url: 'https://github.com/abpy/FujifilmCameraProfiles',
  },
  {
    id: 'repo-rawtherapee-haldclut',
    name: 'RawTherapee HaldCLUT Collection',
    formats: ['HaldCLUT .png'],
    collection:
      'RawTherapee Film Simulation, PictureFX v2, Fuji XTrans III, Apple Photo 4.0, Pixelmator Pro',
    url: 'https://github.com/cedeber/hald-clut',
  },
  {
    id: 'repo-fujilab',
    name: 'FujiLab Film LUTs',
    formats: ['.3dl'],
    collection:
      '12 simulasi film Fujifilm (Provia, Velvia, Classic Chrome, Acros, dll.) dari paket open-source Fuji XTrans III',
    url: 'https://github.com/MatthewGreenberg/fujilab',
  },
  {
    id: 'repo-on1-free',
    name: 'ON1 Free LUTs for Photographers',
    formats: ['.cube'],
    collection:
      '10 paket gratis: Color & Mood, Landscape, Nature & Wildlife, Cinematic, Moody, Black & White',
    url: 'https://www.on1.com/free/luts/',
  },
  {
    id: 'repo-shutterstock-48',
    name: 'Shutterstock 48 Free Custom LUTs',
    formats: ['.cube'],
    collection: 'Koleksi 48 3D LUT gratis untuk Vintage, Cinematic, dan Standard footage/foto',
    url: 'https://www.shutterstock.com/blog/free-luts-for-log-footage',
  },
  {
    id: 'repo-presetpro',
    name: 'Presetpro Free LUT Collection',
    formats: ['.cube'],
    collection: 'Emulasi film klasik gratis: Kodachrome 64, Portra 400, Fuji Film, Fuji Portrait',
    url: 'https://www.presetpro.com/best-free-luts-color-grading-2026/',
  },
];

export const CATALOG_LUT_IDS = new Set(CATALOG_LUT_PACK.map((item) => item.id));

const catalogMemoryCache = new Map<string, ParsedLut3D>();

export function clearCatalogLutCache(): void {
  catalogMemoryCache.clear();
}

async function fetchCubeText(url: string, fetchImpl: typeof fetch): Promise<string> {
  const response = await fetchImpl(url, {
    method: 'GET',
    credentials: 'omit',
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.text();
}

export async function loadCatalogLut(
  entry: CatalogLutEntry,
  fetchImpl: typeof fetch = fetch,
): Promise<ParsedLut3D> {
  const cached = catalogMemoryCache.get(entry.id);
  if (cached) {
    return cached;
  }

  let cubeText: string | null = null;

  try {
    cubeText = await fetchCubeText(entry.localPath, fetchImpl);
  } catch {
    // Fallback to CORS-enabled remote raw URL if local bundled file is unavailable
    cubeText = await fetchCubeText(entry.remoteUrl, fetchImpl);
  }

  const parsed = parseCube(cubeText, entry.name);
  const normalized: ParsedLut3D = {
    ...parsed,
    id: entry.id,
    name: entry.name,
    formatLabel: `${parsed.size}³ ${entry.license}`,
  };
  catalogMemoryCache.set(entry.id, normalized);
  return normalized;
}
