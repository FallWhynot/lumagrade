import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseCube } from '../../parsers/parseCube';
import {
  CATALOG_LUT_PACK,
  CATALOG_REPOSITORIES,
  clearCatalogLutCache,
  loadCatalogLut,
} from '../lutCatalog';

const BUNDLED_CUBE_FILES = import.meta.glob('/public/luts/*.cube', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const MINI_CUBE_2 = [
  'TITLE "Mini Test"',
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

describe('Bundled Catalog LUT Pack', () => {
  beforeEach(() => {
    clearCatalogLutCache();
  });

  it('contains all 10 bundled .cube files in public/luts and parses every single one validly', () => {
    expect(CATALOG_LUT_PACK).toHaveLength(10);

    for (const entry of CATALOG_LUT_PACK) {
      const globKey = `/public${entry.localPath}`;
      const content = BUNDLED_CUBE_FILES[globKey];
      expect(content, `Missing bundled file ${globKey}`).toBeDefined();

      const parsed = parseCube(content!, entry.name);

      expect(parsed.size).toBe(entry.cubeSize);
      expect(parsed.bytes.length).toBe(entry.cubeSize * entry.cubeSize * entry.cubeSize * 3);
    }
  });

  it('loads locally first, caches in memory, and falls back to remoteUrl when local fails', async () => {
    const entry = CATALOG_LUT_PACK[0]!;
    const mockFetch = vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url === entry.localPath) {
        return new Response('Not Found', { status: 404 });
      }
      if (url === entry.remoteUrl) {
        return new Response(MINI_CUBE_2, { status: 200 });
      }
      throw new Error(`Unexpected URL ${url}`);
    });

    const first = await loadCatalogLut(entry, mockFetch);
    expect(first.id).toBe(entry.id);
    expect(first.name).toBe(entry.name);
    expect(first.size).toBe(2);
    expect(mockFetch).toHaveBeenCalledTimes(2);

    // Second call uses in-memory cache without re-fetching
    const second = await loadCatalogLut(entry, mockFetch);
    expect(second).toBe(first);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('exposes all 6 open-source and free LUT repositories with HTTPS URLs', () => {
    expect(CATALOG_REPOSITORIES).toHaveLength(6);
    for (const repo of CATALOG_REPOSITORIES) {
      expect(repo.url.startsWith('https://')).toBe(true);
      expect(repo.formats.length).toBeGreaterThan(0);
    }
  });
});
