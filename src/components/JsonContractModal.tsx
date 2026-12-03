import { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy, Play, X } from 'lucide-react';
import { parseJsonGradingPreset } from '../parsers';
import { useGradingStore } from '../store/useGradingStore';

export function JsonContractModal() {
  const titleId = useId();
  const textareaId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const open = useGradingStore((s) => s.jsonModalOpen);
  const grading = useGradingStore((s) => s.grading);
  const applyGradingValues = useGradingStore((s) => s.applyGradingValues);
  const setJsonModalOpen = useGradingStore((s) => s.setJsonModalOpen);
  const pushToast = useGradingStore((s) => s.pushToast);

  const [draftJson, setDraftJson] = useState('');
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setDraftJson(JSON.stringify(grading, null, 2));
      setErrorMsg(null);
      setCopied(false);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, grading]);

  // Light-dismiss fallback when dialog[closedby="any"] is unsupported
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

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(draftJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg('Gagal menyalin otomatis. Pilih teks JSON di bawah lalu tekan Ctrl+C.');
    }
  };

  const handleApplyJson = () => {
    try {
      const parsed = parseJsonGradingPreset(draftJson, 'JSON Contract');
      applyGradingValues(parsed.values, null);
      setErrorMsg(null);
      setJsonModalOpen(false);
      pushToast({
        tone: 'success',
        title: `Kontrak JSON diterapkan (${parsed.matchedFields} properti)`,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sintaks JSON tidak valid.');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        setJsonModalOpen(false);
      }}
      className="m-auto w-[calc(100vw-1.5rem)] max-w-lg rounded-[20px] border border-studio-borderStrong bg-studio-surface p-0 text-studio-ink shadow-2xl open:block"
    >
      <div className="flex items-center justify-between border-b border-studio-border px-5 py-3.5">
        <h1 id={titleId} className="text-sm font-bold text-studio-ink sm:text-base">
          Kontrak Data ColorGradingState (JSON)
        </h1>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Tutup dialog JSON"
          className="inline-flex min-h-10 min-w-10 -mr-2 items-center justify-center rounded-xl text-studio-muted hover:bg-studio-pill hover:text-studio-ink"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-4 p-5">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-[#E5484D]/50 bg-[#E5484D]/10 px-3.5 py-2.5 text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5]"
          >
            {errorMsg}
          </div>
        )}

        <div>
          <label htmlFor={textareaId} className="mb-1.5 block text-xs text-ink-secondary">
            Salin skema saat ini atau tempel objek JSON ColorGradingState untuk diterapkan langsung:
          </label>
          <textarea
            id={textareaId}
            rows={12}
            autoFocus
            value={draftJson}
            onChange={(e) => setDraftJson(e.target.value)}
            spellCheck={false}
            className="w-full rounded border border-darkroom-stroke bg-darkroom-canvas p-3 font-mono text-xs leading-relaxed text-ink-primary"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded border border-darkroom-stroke bg-darkroom-elevated px-3.5 text-xs font-medium text-ink-primary hover:bg-darkroom-hover"
            >
              {copied ? (
                <Check className="h-4 w-4 text-teal-bright" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
              )}
              <span>{copied ? 'Tersalin' : 'Salin JSON'}</span>
            </button>

            <button
              type="button"
              onClick={handleApplyJson}
              className="inline-flex min-h-11 items-center gap-1.5 rounded border border-amber-bright bg-amber-accent px-4 text-xs font-semibold text-amber-ink hover:bg-amber-bright"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Terapkan JSON</span>
            </button>
          </div>

          <form method="dialog">
            <button
              type="submit"
              value="close"
              className="inline-flex min-h-11 items-center rounded border border-darkroom-stroke bg-darkroom-elevated px-3.5 text-xs font-medium text-ink-primary hover:bg-darkroom-hover"
            >
              Tutup
            </button>
          </form>
        </div>
      </div>
    </dialog>
  );
}
