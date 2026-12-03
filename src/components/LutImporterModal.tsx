import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, Download, ExternalLink, FileUp, Globe, Package, X } from 'lucide-react';
import type { CubeExportSize } from '../engine/CubeExporter';
import { fetchRemoteLut } from '../parsers/fetchRemoteLut';
import { parseUniversalFile } from '../parsers';
import type { UniversalImportResult } from '../contracts/lut.types';
import {
  CATALOG_LUT_PACK,
  CATALOG_REPOSITORIES,
  loadCatalogLut,
  type CatalogLutEntry,
  type CatalogPackId,
} from '../presets/lutCatalog';
import { useGradingStore } from '../store/useGradingStore';

export interface LutImporterModalProps {
  onApplyImportResult: (result: UniversalImportResult) => Promise<void>;
  onExportCube: (size: CubeExportSize, title: string) => void;
}

export function LutImporterModal({
  onApplyImportResult,
  onExportCube,
}: LutImporterModalProps) {
  const titleId = useId();
  const fileInputId = useId();
  const urlInputId = useId();
  const cubeTitleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const open = useGradingStore((s) => s.lutModalOpen);
  const activeLut = useGradingStore((s) => s.activeLut);
  const customLuts = useGradingStore((s) => s.customLuts);
  const setLutModalOpen = useGradingStore((s) => s.setLutModalOpen);
  const setActiveLut = useGradingStore((s) => s.setActiveLut);
  const addImportedLut = useGradingStore((s) => s.addImportedLut);

  const [packFilter, setPackFilter] = useState<'all' | CatalogPackId>('all');
  const [loadingEntryId, setLoadingEntryId] = useState<string | null>(null);
  const [loadingAllCatalog, setLoadingAllCatalog] = useState(false);
  const [remoteUrl, setRemoteUrl] = useState('');
  const [cubeTitle, setCubeTitle] = useState('LumaGrade Landscape Look');
  const [cubeSize, setCubeSize] = useState<CubeExportSize>(17);
  const [status, setStatus] = useState<
    | { kind: 'idle' }
    | { kind: 'loading'; message: string }
    | { kind: 'error'; message: string }
    | { kind: 'success'; message: string }
  >({ kind: 'idle' });

  const installedIds = useMemo(() => new Set(customLuts.map((item) => item.id)), [customLuts]);
  const visibleCatalogEntries = useMemo(
    () =>
      packFilter === 'all'
        ? CATALOG_LUT_PACK
        : CATALOG_LUT_PACK.filter((entry) => entry.pack === packFilter),
    [packFilter],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setStatus({ kind: 'idle' });
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Light-dismiss fallback for browsers without native dialog[closedby="any"] support
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const onClick = (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) {
        dialog.close();
      }
    };
    dialog.addEventListener('click', onClick);
    return () => dialog.removeEventListener('click', onClick);
  }, []);

  const handleApplyCatalogEntry = async (entry: CatalogLutEntry) => {
    const alreadyLoaded = customLuts.find((item) => item.id === entry.id);
    if (alreadyLoaded) {
      setActiveLut(alreadyLoaded);
      setStatus({
        kind: 'success',
        message: `3D LUT "${entry.name}" (${entry.cubeSize}³) diaktifkan.`,
      });
      return;
    }

    setLoadingEntryId(entry.id);
    setStatus({ kind: 'loading', message: `Memuat paket LUT "${entry.name}"...` });
    try {
      const parsed = await loadCatalogLut(entry);
      await onApplyImportResult({ kind: 'lut', lut: parsed });
      setStatus({
        kind: 'success',
        message: `3D LUT "${parsed.name}" (${parsed.formatLabel}) aktif di GPU.`,
      });
    } catch (err) {
      setStatus({
        kind: 'error',
        message: err instanceof Error ? err.message : `Gagal memuat ${entry.name}.`,
      });
    } finally {
      setLoadingEntryId(null);
    }
  };

  const handleInstallAllCatalog = async () => {
    setLoadingAllCatalog(true);
    setStatus({
      kind: 'loading',
      message: `Memuat seluruh ${CATALOG_LUT_PACK.length} LUT katalog ke pustaka lokal...`,
    });
    let loadedCount = 0;
    try {
      for (const entry of CATALOG_LUT_PACK) {
        const alreadyLoaded = useGradingStore
          .getState()
          .customLuts.some((item) => item.id === entry.id);
        if (alreadyLoaded) {
          loadedCount++;
          continue;
        }
        const parsed = await loadCatalogLut(entry);
        await addImportedLut(parsed);
        loadedCount++;
      }
      setStatus({
        kind: 'success',
        message: `${loadedCount} LUT katalog siap dipakai offline dan tersimpan di pustaka studio.`,
      });
    } catch (err) {
      setStatus({
        kind: 'error',
        message:
          err instanceof Error
            ? `Berhenti di ${loadedCount}/${CATALOG_LUT_PACK.length} LUT: ${err.message}`
            : 'Sebagian LUT katalog gagal dimuat.',
      });
    } finally {
      setLoadingAllCatalog(false);
    }
  };

  const handleLocalFile = async (file: File) => {
    setStatus({ kind: 'loading', message: `Memeriksa dan mengurai ${file.name}...` });
    try {
      const result = await parseUniversalFile(file);
      await onApplyImportResult(result);
      setLutModalOpen(false);
    } catch (err) {
      setStatus({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Gagal membaca file LUT atau preset.',
      });
    }
  };

  const handleRemoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus({ kind: 'loading', message: 'Mengunduh file warna melalui HTTPS...' });
    try {
      const result = await fetchRemoteLut(remoteUrl);
      await onApplyImportResult(result);
      setRemoteUrl('');
      setLutModalOpen(false);
    } catch (err) {
      setStatus({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Gagal mengunduh LUT dari URL.',
      });
    }
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        setLutModalOpen(false);
      }}
      className="m-auto max-h-[88dvh] w-[calc(100vw-1.5rem)] max-w-2xl overflow-hidden rounded-[20px] border border-studio-borderStrong bg-studio-surface p-0 text-studio-ink shadow-2xl open:flex open:flex-col"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-studio-border px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Package className="h-4 w-4 text-studio-orange" aria-hidden="true" />
          <h1 id={titleId} className="text-sm font-bold text-studio-ink sm:text-base">
            Katalog LUT & Universal Importer / Exporter
          </h1>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Tutup dialog importer"
          className="inline-flex min-h-10 min-w-10 -mr-2 items-center justify-center rounded-xl text-studio-muted hover:bg-studio-pill hover:text-studio-ink"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="studio-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
        {/* Inline Loading / Error / Success Banner */}
        {status.kind === 'loading' && (
          <div
            role="status"
            className="rounded-xl border border-studio-sky/50 bg-studio-subtle px-3.5 py-2.5 text-xs font-medium text-studio-ink"
          >
            {status.message}
          </div>
        )}
        {status.kind === 'error' && (
          <div
            role="alert"
            className="rounded-xl border border-[#E5484D]/50 bg-[#E5484D]/10 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-[#C62828] dark:text-[#FCA5A5]"
          >
            {status.message}
          </div>
        )}
        {status.kind === 'success' && (
          <div
            role="status"
            className="rounded-xl border border-studio-orange/50 bg-studio-orange/10 px-3.5 py-2.5 text-xs font-medium text-studio-orange"
          >
            {status.message}
          </div>
        )}

        {/* 1. Bundled Open-Source LUT Catalog Pack (10 .cube LUTs) */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold text-studio-ink">
                1. Paket Katalog LUT Siap Pakai (10 `.cube` Lokal & Offline)
              </h2>
              <p className="text-[11px] text-studio-muted">
                Koleksi resmi <span className="font-semibold">slaycamera (33³ · CC BY 4.0)</span>{' '}
                dan <span className="font-semibold">Suemura CC0 (17³ · CC0 1.0)</span>.
              </p>
            </div>

            <button
              type="button"
              disabled={loadingAllCatalog || loadingEntryId !== null}
              onClick={() => void handleInstallAllCatalog()}
              className="studio-btn inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-studio-orange px-3 text-[11px] font-bold text-white shadow-sm hover:bg-studio-orangeHover disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{loadingAllCatalog ? 'Memuat...' : 'Muat Semua (10 LUT)'}</span>
            </button>
          </div>

          <div role="group" aria-label="Filter paket katalog LUT" className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: `Semua (${CATALOG_LUT_PACK.length})` },
                { id: 'slay', label: 'slaycamera (5 · 33³)' },
                { id: 'cc0', label: 'CC0 Studio (5 · 17³)' },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                aria-pressed={packFilter === pill.id}
                onClick={() => setPackFilter(pill.id)}
                className={`min-h-8 rounded-lg px-2.5 text-[11px] font-semibold transition-colors ${
                  packFilter === pill.id
                    ? 'bg-studio-orange text-white'
                    : 'bg-studio-pill text-studio-muted hover:text-studio-ink'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {visibleCatalogEntries.map((entry) => {
              const isActive = activeLut?.id === entry.id;
              const isInstalled = installedIds.has(entry.id);
              const isLoading = loadingEntryId === entry.id;

              return (
                <div
                  key={entry.id}
                  className={`flex items-start justify-between gap-2.5 rounded-xl border p-2.5 transition-colors ${
                    isActive
                      ? 'border-studio-orange bg-studio-orange/5'
                      : 'border-studio-border bg-studio-subtle/60 hover:border-studio-borderStrong'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-studio-ink">{entry.name}</span>
                      <span className="rounded bg-studio-pill px-1.5 py-0.5 font-mono text-[10px] font-semibold text-studio-muted">
                        {entry.cubeSize}³
                      </span>
                      <span className="rounded bg-studio-pill px-1.5 py-0.5 text-[10px] font-medium text-studio-muted">
                        {entry.license}
                      </span>
                    </div>
                    <p className="text-[11px] leading-snug text-studio-muted">{entry.character}</p>
                  </div>

                  <button
                    type="button"
                    disabled={isLoading || loadingAllCatalog}
                    aria-label={`Terapkan LUT ${entry.name}`}
                    onClick={() => void handleApplyCatalogEntry(entry)}
                    className={`studio-btn inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold disabled:opacity-50 ${
                      isActive
                        ? 'border-studio-orange bg-studio-orange text-white'
                        : isInstalled
                          ? 'border-studio-borderStrong bg-studio-surface text-studio-ink hover:border-studio-orange'
                          : 'border-studio-borderStrong bg-studio-surface text-studio-ink hover:bg-studio-pill'
                    }`}
                  >
                    {isActive && <Check className="h-3 w-3" aria-hidden="true" />}
                    <span>
                      {isLoading
                        ? 'Muat...'
                        : isActive
                          ? 'Aktif'
                          : isInstalled
                            ? 'Pakai'
                            : 'Muat'}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. Local File Import */}
        <section className="space-y-2 border-t border-studio-border pt-4">
          <h2 className="text-xs font-bold text-studio-ink">2. Impor File dari Perangkat</h2>
          <p className="text-xs leading-relaxed text-studio-muted">
            Mendukung Adobe/DaVinci <code className="font-mono text-studio-orange">.cube</code> (1D
            & 3D), Autodesk/Nuke <code className="font-mono text-studio-orange">.3dl</code>,
            HaldCLUT / OBS Strip / 8×8 Grid{' '}
            <code className="font-mono text-studio-orange">.png</code>, Lightroom{' '}
            <code className="font-mono text-studio-orange">.xmp</code>, SpeedGrade{' '}
            <code className="font-mono text-studio-orange">.look</code>, dan{' '}
            <code className="font-mono text-studio-orange">.json</code>.
          </p>
          <div>
            <label
              htmlFor={fileInputId}
              className="studio-btn inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-studio-borderStrong bg-studio-subtle px-4 text-xs font-semibold text-studio-ink transition-colors hover:border-studio-orange hover:text-studio-orange"
            >
              <FileUp className="h-4 w-4 text-studio-orange" aria-hidden="true" />
              <span>Pilih File LUT atau Preset</span>
            </label>
            <input
              id={fileInputId}
              type="file"
              accept=".cube,.3dl,.png,.xmp,.look,.json"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleLocalFile(file);
                e.target.value = '';
              }}
            />
          </div>
        </section>

        {/* 3. Remote HTTPS URL Import */}
        <section className="space-y-2 border-t border-studio-border pt-4">
          <h2 className="text-xs font-bold text-studio-ink">3. Muat dari URL HTTPS Publik</h2>
          <form onSubmit={(e) => void handleRemoteSubmit(e)} className="space-y-2">
            <label htmlFor={urlInputId} className="block text-xs text-studio-muted">
              Tautan langsung ke file mentah (GitHub Raw, jsDelivr, atau CDN publik)
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id={urlInputId}
                type="url"
                value={remoteUrl}
                onChange={(e) => setRemoteUrl(e.target.value)}
                placeholder="https://raw.githubusercontent.com/.../film.cube"
                className="min-h-10 min-w-0 flex-1 rounded-xl border border-studio-borderStrong bg-studio-subtle px-3 font-mono text-xs text-studio-ink placeholder:text-studio-faint"
              />
              <button
                type="submit"
                disabled={!remoteUrl.trim() || status.kind === 'loading'}
                className="studio-btn inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-studio-borderStrong bg-studio-surface px-4 text-xs font-semibold text-studio-ink hover:bg-studio-pill disabled:opacity-45"
              >
                <Globe className="h-4 w-4 text-studio-orange" aria-hidden="true" />
                <span>Muat URL</span>
              </button>
            </div>
          </form>
        </section>

        {/* 4. Free LUT Repositories Directory */}
        <section className="space-y-2.5 border-t border-studio-border pt-4">
          <div>
            <h2 className="text-xs font-bold text-studio-ink">
              4. Direktori Repositori & Paket LUT Gratis (6 Sumber)
            </h2>
            <p className="text-[11px] text-studio-muted">
              Unduh paket `.cube`, `.3dl`, atau HaldCLUT `.png` dari repositori terbuka berikut,
              lalu tarik (drag-and-drop) langsung ke kanvas LumaGrade.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {CATALOG_REPOSITORIES.map((repo) => (
              <a
                key={repo.id}
                href={repo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between gap-1.5 rounded-xl border border-studio-border bg-studio-subtle/50 p-2.5 transition-colors hover:border-studio-orange"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold text-studio-ink group-hover:text-studio-orange">
                    {repo.name}
                  </span>
                  <ExternalLink
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-studio-muted group-hover:text-studio-orange"
                    aria-hidden="true"
                  />
                </div>
                <p className="text-[11px] leading-snug text-studio-muted">{repo.collection}</p>
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {repo.formats.map((fmt) => (
                    <span
                      key={fmt}
                      className="rounded bg-studio-pill px-1.5 py-0.5 font-mono text-[10px] font-semibold text-studio-ink"
                    >
                      {fmt}
                    </span>
                  ))}
                </div>
              </a>
            ))}
          </div>
        </section>

        {/* 5. Bake & Export 3D .cube */}
        <section className="space-y-2.5 border-t border-studio-border pt-4">
          <h2 className="text-xs font-bold text-studio-ink">
            5. Panggang & Ekspor State Saat Ini ke .CUBE
          </h2>
          <p className="text-xs text-studio-muted">
            Menggabungkan seluruh slider aktif dan 3D LUT saat ini menjadi satu file .cube standar
            untuk Premiere, Resolve, Lightroom, atau OBS.
          </p>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor={cubeTitleId} className="mb-1 block text-xs text-studio-muted">
                Judul Metadata TITLE
              </label>
              <input
                id={cubeTitleId}
                type="text"
                value={cubeTitle}
                onChange={(e) => setCubeTitle(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-studio-borderStrong bg-studio-subtle px-3 text-xs text-studio-ink"
              />
            </div>

            <div>
              <label htmlFor="cube-size-select" className="mb-1 block text-xs text-studio-muted">
                Resolusi Kubus
              </label>
              <select
                id="cube-size-select"
                value={cubeSize}
                onChange={(e) => setCubeSize(Number(e.target.value) as CubeExportSize)}
                className="min-h-10 w-full rounded-xl border border-studio-borderStrong bg-studio-subtle px-2.5 text-xs text-studio-ink"
              >
                <option value={17}>17×17×17 (Cepat)</option>
                <option value={33}>33×33×33 (Presisi)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onExportCube(cubeSize, cubeTitle);
                setStatus({
                  kind: 'success',
                  message: `File .cube ${cubeSize}³ berhasil dipanggang dan diunduh.`,
                });
              }}
              className="studio-btn inline-flex min-h-10 items-center gap-2 rounded-xl bg-studio-orange px-4 text-xs font-bold text-white shadow-sm hover:bg-studio-orangeHover"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Unduh File .CUBE ({cubeSize}³)</span>
            </button>

            <form method="dialog">
              <button
                type="submit"
                value="close"
                className="studio-btn inline-flex min-h-10 items-center rounded-xl border border-studio-borderStrong bg-studio-surface px-4 text-xs font-semibold text-studio-ink hover:bg-studio-pill"
              >
                Selesai
              </button>
            </form>
          </div>
        </section>
      </div>
    </dialog>
  );
}
