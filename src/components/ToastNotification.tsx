import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useGradingStore } from '../store/useGradingStore';
import type { ToastItem } from '../contracts/grading.types';

function ToastCard({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: (id: string) => void;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [hasFocusWithin, setHasFocusWithin] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    if (typeof el.showPopover === 'function') {
      try {
        el.showPopover();
      } catch {
        // Fallback layout handles visibility if popover state is already active or unsupported
      }
    }
  }, []);

  // Pause auto-dismiss while keyboard focus is inside the toast (modern-web-guidance: persistent-toast-notifications)
  useEffect(() => {
    if (hasFocusWithin) return;
    const timer = setTimeout(() => {
      onDismiss(item.id);
    }, 4500);
    return () => clearTimeout(timer);
  }, [hasFocusWithin, item.id, onDismiss]);

  const toneConfig = {
    success: {
      icon: CheckCircle2,
      border: 'border-teal-accent',
      badgeText: 'Berhasil',
      badgeColor: 'text-teal-bright',
    },
    info: {
      icon: Info,
      border: 'border-darkroom-stroke',
      badgeText: 'Info',
      badgeColor: 'text-ink-secondary',
    },
    warning: {
      icon: AlertCircle,
      border: 'border-amber-accent',
      badgeText: 'Perhatian',
      badgeColor: 'text-amber-bright',
    },
    error: {
      icon: AlertCircle,
      border: 'border-[#FCA5A5]',
      badgeText: 'Galat',
      badgeColor: 'text-[#FCA5A5]',
    },
  }[item.tone];

  const Icon = toneConfig.icon;

  return (
    <div
      ref={cardRef}
      {...({ popover: 'manual' } as Record<string, string>)}
      onFocusCapture={() => setHasFocusWithin(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setHasFocusWithin(false);
        }
      }}
      className={`pointer-events-auto static m-0 w-full max-w-sm rounded-md border ${toneConfig.border} bg-darkroom-elevated p-3 text-ink-primary shadow-lg`}
    >
      <div className="flex items-start gap-2.5">
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${toneConfig.badgeColor}`} aria-hidden="true" />
        <div className="min-w-0 flex-1 text-xs leading-relaxed">
          <p className="font-semibold text-ink-primary">
            <span className={`mr-1.5 uppercase tracking-wide ${toneConfig.badgeColor}`}>
              [{toneConfig.badgeText}]
            </span>
            {item.title}
          </p>
          {item.detail && <p className="mt-1 text-ink-secondary">{item.detail}</p>}
        </div>
        <button
          type="button"
          onClick={() => onDismiss(item.id)}
          aria-label={`Tutup notifikasi ${item.title}`}
          className="inline-flex min-h-11 min-w-11 -mr-1.5 -mt-1.5 items-center justify-center rounded text-ink-secondary hover:bg-darkroom-hover hover:text-ink-primary active:bg-darkroom-panel"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function ToastNotification() {
  const toasts = useGradingStore((s) => s.toasts);
  const lutModalOpen = useGradingStore((s) => s.lutModalOpen);
  const jsonModalOpen = useGradingStore((s) => s.jsonModalOpen);
  const dismissToast = useGradingStore((s) => s.dismissToast);

  const latestAnnouncement = toasts.length > 0 ? toasts[toasts.length - 1] : null;
  // Suppress background floating toast stack while a modal dialog has inerted the page
  const visibleToasts = lutModalOpen || jsonModalOpen ? [] : toasts;

  return (
    <>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {latestAnnouncement
          ? `${latestAnnouncement.title}. ${latestAnnouncement.detail ?? ''}`
          : ''}
      </div>
      <div
        role="region"
        aria-label="Notifikasi Studio"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
      >
        {visibleToasts.map((item) => (
          <ToastCard key={item.id} item={item} onDismiss={dismissToast} />
        ))}
      </div>
    </>
  );
}
