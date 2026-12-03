import { useRef } from 'react';
import { RotateCcw } from 'lucide-react';

export interface ColorWheelControlProps {
  label: string;
  hue: number;
  saturation: number;
  defaultHue: number;
  onChange: (hue: number, saturation: number) => void;
  onReset: () => void;
}

const WHEEL_SIZE = 104;
const RADIUS = WHEEL_SIZE / 2;
const INNER_RADIUS = RADIUS - 7;

export function ColorWheelControl({
  label,
  hue,
  saturation,
  defaultHue,
  onChange,
  onReset,
}: ColorWheelControlProps) {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const angleRad = ((hue - 90) * Math.PI) / 180;
  const dist = (Math.min(100, Math.max(0, saturation)) / 100) * INNER_RADIUS;
  const puckX = RADIUS + Math.cos(angleRad) * dist;
  const puckY = RADIUS + Math.sin(angleRad) * dist;

  const updateFromClientPoint = (clientX: number, clientY: number) => {
    const el = wheelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;

    let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;
    const normDist = Math.min(1, Math.hypot(dx, dy) / INNER_RADIUS);

    onChange(Math.round(deg) % 360, Math.round(normDist * 100));
  };

  return (
    <div className="flex flex-col items-center rounded-lg border border-darkroom-hairline bg-darkroom-surface p-2.5">
      <div className="mb-2 flex w-full items-center justify-between">
        <span className="text-xs font-medium text-ink-primary">{label}</span>
        <button
          type="button"
          disabled={saturation === 0 && hue === defaultHue}
          onClick={onReset}
          aria-label={`Reset roda warna ${label}`}
          title="Reset ke netral"
          className="inline-flex min-h-8 min-w-8 items-center justify-center rounded text-ink-muted hover:bg-darkroom-elevated hover:text-ink-primary disabled:opacity-30"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>

      {/* Interactive 2D Conic Color Wheel */}
      <div
        ref={wheelRef}
        role="slider"
        tabIndex={0}
        aria-label={`Roda warna ${label}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={saturation}
        aria-valuetext={`Hue ${hue} derajat, Saturasi ${saturation}%`}
        onDoubleClick={onReset}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          draggingRef.current = true;
          updateFromClientPoint(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          updateFromClientPoint(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (draggingRef.current) {
            draggingRef.current = false;
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            onChange((hue + 5) % 360, saturation);
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            onChange((hue + 355) % 360, saturation);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            onChange(hue, Math.min(100, saturation + 4));
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            onChange(hue, Math.max(0, saturation - 4));
          }
        }}
        style={{
          width: WHEEL_SIZE,
          height: WHEEL_SIZE,
          background:
            'radial-gradient(circle, #808692 0%, rgba(128,134,146,0.28) 58%, transparent 72%), conic-gradient(from 0deg, hsl(0,82%,54%), hsl(60,82%,54%), hsl(120,76%,48%), hsl(180,80%,50%), hsl(240,82%,58%), hsl(300,80%,56%), hsl(360,82%,54%))',
        }}
        className="relative cursor-crosshair select-none rounded-full border border-darkroom-stroke shadow-inner"
      >
        {/* Crosshair center reference */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-3 w-px -translate-x-1/2 -translate-y-1/2 bg-darkroom-panel/70"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-px w-3 -translate-x-1/2 -translate-y-1/2 bg-darkroom-panel/70"
        />

        {/* Active Colorist Puck */}
        <span
          aria-hidden="true"
          style={{
            left: `${puckX}px`,
            top: `${puckY}px`,
            backgroundColor: saturation > 0 ? `hsl(${hue}, 85%, 54%)` : '#F2F4F8',
          }}
          className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#11141A] shadow-[0_0_0_1.5px_#F2F4F8]"
        />
      </div>

      <div className="mt-2 flex w-full items-center justify-between font-mono text-[11px] tabular-nums text-ink-secondary">
        <span>{hue}°</span>
        <span className={saturation > 0 ? 'text-amber-bright font-medium' : ''}>{saturation}%</span>
      </div>
    </div>
  );
}
