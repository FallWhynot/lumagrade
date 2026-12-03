import { useId, useRef } from 'react';
import { GRADING_RANGES, type ColorGradingState } from '../contracts/grading.types';
import { useGradingStore } from '../store/useGradingStore';

export type TactileAccent = 'orange' | 'sky' | 'indigo' | 'teal';

export interface TactileSliderProps {
  paramKey: keyof ColorGradingState;
  label: string;
  accent?: TactileAccent;
  unit?: string;
}

export function TactileSlider({
  paramKey,
  label,
  accent = 'orange',
  unit = '',
}: TactileSliderProps) {
  const inputId = useId();
  const dragPausedRef = useRef(false);

  const value = useGradingStore((s) => s.grading[paramKey]);
  const setParam = useGradingStore((s) => s.setParam);
  const resetParam = useGradingStore((s) => s.resetParam);

  const range = GRADING_RANGES[paramKey];

  const displayPill = (() => {
    if (paramKey === 'exposure') {
      return `${value > 0 ? '+' : ''}${value.toFixed(2)}${unit}`;
    }
    if (range.min >= 0 && unit === '') {
      return String(Math.round(value)).padStart(2, '0');
    }
    return `${value > 0 && range.min < 0 ? '+' : ''}${Math.round(value)}${unit}`;
  })();

  const beginDragCoalesce = () => {
    dragPausedRef.current = true;
  };

  const endDragCoalesce = () => {
    if (dragPausedRef.current) {
      dragPausedRef.current = false;
      useGradingStore.temporal.getState().resume();
    }
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-[12.5px] font-semibold text-studio-ink">
          {label}
        </label>
        <span className="inline-flex min-w-[2.1rem] items-center justify-center rounded-[6px] bg-studio-pill px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-studio-ink">
          {displayPill}
        </span>
      </div>

      <div className="relative">
        {/* 7 subtle scale ruler ticks beneath the capsule slider track */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2 top-[62%] flex justify-between"
        >
          {Array.from({ length: 7 }).map((_, i) => (
            <span
              key={i}
              className={`w-px bg-studio-borderStrong/70 ${i === 3 ? 'h-2' : 'h-1.5'}`}
            />
          ))}
        </div>

        <input
          id={inputId}
          type="range"
          data-accent={accent === 'orange' ? undefined : accent}
          min={range.min}
          max={range.max}
          step={range.step}
          value={value}
          aria-valuetext={`${displayPill}`}
          title="Klik ganda untuk mereset parameter ini"
          onDoubleClick={() => resetParam(paramKey)}
          onPointerDown={beginDragCoalesce}
          onPointerUp={endDragCoalesce}
          onPointerCancel={endDragCoalesce}
          onChange={(e) => {
            const next = Number(e.target.value);
            setParam(paramKey, next);
            if (dragPausedRef.current && useGradingStore.temporal.getState().isTracking) {
              useGradingStore.temporal.getState().pause();
            }
          }}
          style={
            {
              '--attr-min': range.min,
              '--attr-max': range.max,
              '--control-value': value,
            } as React.CSSProperties
          }
          className="tactile-slider relative z-10"
        />
      </div>
    </div>
  );
}
