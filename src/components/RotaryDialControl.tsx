import { useRef } from 'react';

export interface RotaryDialControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  minLabel?: string;
  maxLabel?: string;
  disabled?: boolean;
  disabledHint?: string;
  formatValue?: (val: number) => string;
  onChange: (nextValue: number) => void;
  onReset: () => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
}

const TICK_COUNT = 41;
const START_ANGLE = -135;
const END_ANGLE = 135;

export function RotaryDialControl({
  label,
  value,
  min,
  max,
  step,
  minLabel = '0%',
  maxLabel = '100%',
  disabled = false,
  disabledHint = 'Pilih LUT',
  formatValue,
  onChange,
  onReset,
  onDragStart,
  onDragEnd,
}: RotaryDialControlProps) {
  const dialRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const lastDegRef = useRef<number | null>(null);

  const normalized = Math.min(1, Math.max(0, (value - min) / Math.max(1e-6, max - min)));
  const activeTickIndex = Math.round(normalized * (TICK_COUNT - 1));
  const formatted = formatValue ? formatValue(value) : `${Math.round(normalized * 100)}%`;

  const updateFromClientPoint = (clientX: number, clientY: number) => {
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return;
    const el = dialRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    // Angle in degrees with 0 deg at top (12 o'clock), -180..+180
    let deg = (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI + 90;
    if (deg > 180) deg -= 360;

    // Prevent discontinuous wrap jump across the 6 o'clock dead-zone
    if (lastDegRef.current !== null && Math.abs(deg - lastDegRef.current) > 120) {
      deg = lastDegRef.current >= 0 ? END_ANGLE : START_ANGLE;
    }

    if (deg > END_ANGLE) deg = END_ANGLE;
    if (deg < START_ANGLE) deg = START_ANGLE;
    lastDegRef.current = deg;

    const ratio = (deg - START_ANGLE) / (END_ANGLE - START_ANGLE);
    const raw = min + ratio * (max - min);
    const snapped = Math.round(raw / step) * step;
    const clamped = Math.min(max, Math.max(min, Number(snapped.toFixed(2))));
    onChange(clamped);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    lastDegRef.current = null;
    if (typeof e.currentTarget.releasePointerCapture === 'function') {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture was already released
      }
    }
    onDragEnd?.();
  };

  return (
    <div className="flex flex-col items-center py-0.5 select-none">
      <div
        ref={dialRef}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled ? 'true' : undefined}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={disabled ? disabledHint : formatted}
        title={
          disabled
            ? `${label}: ${disabledHint}`
            : `${label}: ${formatted} (Klik ganda untuk reset)`
        }
        onDoubleClick={() => {
          if (!disabled) onReset();
        }}
        onPointerDown={(e) => {
          if (disabled) return;
          e.preventDefault();
          if (typeof e.currentTarget.setPointerCapture === 'function') {
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore in synthetic jsdom pointer events
            }
          }
          draggingRef.current = true;
          lastDegRef.current = null;
          onDragStart?.();
          updateFromClientPoint(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (disabled || !draggingRef.current) return;
          updateFromClientPoint(e.clientX, e.clientY);
        }}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onWheel={(e) => {
          if (disabled) return;
          e.preventDefault();
          const delta = e.deltaY < 0 ? step * 2 : -step * 2;
          const next = Math.min(max, Math.max(min, Number((value + delta).toFixed(2))));
          onChange(next);
        }}
        onKeyDown={(e) => {
          if (disabled) return;
          let next = value;
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
            next = Math.min(max, Number((value + step).toFixed(2)));
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
            next = Math.max(min, Number((value - step).toFixed(2)));
          } else if (e.key === 'Home') {
            next = min;
          } else if (e.key === 'End') {
            next = max;
          } else {
            return;
          }
          e.preventDefault();
          onChange(next);
        }}
        className={`group relative flex h-[168px] w-[168px] items-center justify-center rounded-full transition-opacity ${
          disabled ? 'opacity-50' : ''
        }`}
      >
        {/* Radial Tick Marks SVG Ring (-135 deg to +135 deg) */}
        <svg
          viewBox="0 0 184 184"
          width={168}
          height={168}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          {Array.from({ length: TICK_COUNT }).map((_, i) => {
            const angleDeg = START_ANGLE + (i / (TICK_COUNT - 1)) * (END_ANGLE - START_ANGLE);
            const rad = ((angleDeg - 90) * Math.PI) / 180;
            const isCurrent = !disabled && i === activeTickIndex;
            const isLit = !disabled && i <= activeTickIndex;
            const innerR = 78;
            const outerR = isCurrent ? 90 : i % 5 === 0 ? 86 : 84;

            const x1 = 92 + Math.cos(rad) * innerR;
            const y1 = 92 + Math.sin(rad) * innerR;
            const x2 = 92 + Math.cos(rad) * outerR;
            const y2 = 92 + Math.sin(rad) * outerR;

            return (
              <line
                key={i}
                x1={x1.toFixed(2)}
                y1={y1.toFixed(2)}
                x2={x2.toFixed(2)}
                y2={y2.toFixed(2)}
                stroke={isLit ? '#F26B27' : '#C9CED8'}
                strokeWidth={isCurrent ? 2.2 : 1.35}
                strokeLinecap="round"
              />
            );
          })}
        </svg>

        {/* Sculpted 3D Tactile White/Dark Knob Disc */}
        <div className="rotary-knob-disc relative flex h-[118px] w-[118px] items-center justify-center rounded-full border border-white/80 dark:border-white/10">
          {/* Subtle inner micro-perforated grip ring */}
          <div className="flex h-[100px] w-[100px] flex-col items-center justify-center rounded-full border border-dotted border-[#CBD0DC] dark:border-[#3A4356]">
            {/* Center Optic Resonance Mark ((o)) */}
            <svg
              viewBox="0 0 28 28"
              width={22}
              height={22}
              aria-hidden="true"
              className={`text-[#9FA6B4] transition-colors ${
                disabled ? '' : 'group-hover:text-studio-orange'
              }`}
            >
              <circle
                cx="14"
                cy="14"
                r="4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path
                d="M7.5 9.5a8 8 0 0 0 0 9M20.5 9.5a8 8 0 0 1 0 9"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            <span className="mt-1 font-mono text-[11px] font-semibold tabular-nums text-studio-muted">
              {disabled ? disabledHint : formatted}
            </span>
          </div>
        </div>

        {/* Bottom Arc Scale Labels */}
        <span className="pointer-events-none absolute bottom-1 left-9 font-mono text-[10px] font-medium text-studio-faint">
          {minLabel}
        </span>
        <span className="pointer-events-none absolute bottom-1 right-8 font-mono text-[10px] font-medium text-studio-faint">
          {maxLabel}
        </span>
      </div>
    </div>
  );
}
