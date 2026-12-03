import type { UniversalImportResult } from '../contracts/lut.types';
import { parseUniversalTextOrBlob } from './index';

export async function fetchRemoteLut(
  rawUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<UniversalImportResult> {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Masukkan URL HTTPS ke file LUT atau preset terlebih dahulu.');
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(trimmed);
  } catch {
    throw new Error('Format URL tidak valid. Pastikan alamat lengkap diawali https://.');
  }

  if (parsedUrl.protocol !== 'https:') {
    throw new Error('Demi keamanan, hanya tautan dengan protokol https:// yang diizinkan.');
  }

  let response: Response;
  try {
    response = await fetchImpl(parsedUrl.toString(), {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
    });
  } catch {
    throw new Error(
      'Server tujuan memblokir akses lintas domain (CORS) atau koneksi terputus. Unduh file LUT tersebut ke perangkat Anda, lalu tarik (drag-and-drop) langsung ke kanvas LumaGrade.',
    );
  }

  if (!response.ok) {
    throw new Error(
      `Gagal mengunduh LUT dari URL (HTTP ${response.status}). Pastikan tautan mengarah ke file mentah (seperti GitHub Raw atau jsDelivr).`,
    );
  }

  const pathname = parsedUrl.pathname;
  const filename = decodeURIComponent(pathname.split('/').pop() || 'remote-lut.cube');
  const contentType = response.headers.get('content-type')?.toLowerCase() ?? '';

  if (filename.toLowerCase().endsWith('.png') || contentType.includes('image/png')) {
    const blob = await response.blob();
    return parseUniversalTextOrBlob({ kind: 'blob', blob, filename });
  }

  const text = await response.text();
  return parseUniversalTextOrBlob({ kind: 'text', text, filename });
}
