export interface CanvasTopRulerProps {
  naturalWidth?: number;
  zoomLevel?: number;
}

export interface CanvasLeftRulerProps {
  naturalHeight?: number;
  zoomLevel?: number;
  cursorY?: number | null;
  cursorNormY?: number | null;
}

const H_STOPS = [-2500, -2250, -2000, -1750, -1500, -1250, -1000, -750, -500];
const V_STOPS = [-1750, -1500, -1250, -1000, -750];

export function CanvasTopRuler({ naturalWidth, zoomLevel = 1 }: CanvasTopRulerProps) {
  const effectiveWidth = naturalWidth ? Math.round(naturalWidth / Math.max(0.25, zoomLevel)) : null;
  const stops = effectiveWidth
    ? Array.from({ length: 9 }, (_, i) => Math.round((i / 8) * effectiveWidth))
    : H_STOPS;

  return (
    <div
      aria-hidden="true"
      className="hidden h-6 w-full select-none items-end justify-between border-b border-studio-border bg-studio-subtle/70 px-8 font-mono text-[9.5px] text-studio-faint sm:flex"
    >
      {stops.map((val, idx) => (
        <div key={idx} className="flex flex-col items-center">
          <span className="mb-0.5 leading-none">{val}</span>
          <div className="flex items-end gap-2">
            <span className="h-2 w-px bg-studio-borderStrong" />
            <span className="hidden h-1 w-px bg-studio-border md:inline-block" />
            <span className="hidden h-1 w-px bg-studio-border lg:inline-block" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CanvasLeftRuler({
  naturalHeight,
  zoomLevel = 1,
  cursorY,
  cursorNormY,
}: CanvasLeftRulerProps) {
  const effectiveHeight = naturalHeight
    ? Math.round(naturalHeight / Math.max(0.25, zoomLevel))
    : null;
  const stops = effectiveHeight
    ? Array.from({ length: 5 }, (_, i) => Math.round((i / 4) * effectiveHeight))
    : V_STOPS;

  const indicatorTopPercent =
    cursorNormY !== null && cursorNormY !== undefined
      ? Math.min(94, Math.max(6, cursorNormY * 100))
      : null;

  return (
    <div
      aria-hidden="true"
      className="relative hidden w-6 shrink-0 select-none flex-col items-end justify-between border-r border-studio-border bg-studio-subtle/70 py-10 font-mono text-[9.5px] text-studio-faint sm:flex"
    >
      {stops.map((val, idx) => (
        <div key={idx} className="flex items-center gap-0.5 pr-0.5">
          <span className="-rotate-90 leading-none">{val}</span>
          <span className="h-px w-2 bg-studio-borderStrong" />
        </div>
      ))}

      {cursorY !== null && cursorY !== undefined && indicatorTopPercent !== null && (
        <span
          style={{ top: `${indicatorTopPercent.toFixed(1)}%` }}
          className="pointer-events-none absolute right-0.5 -translate-y-1/2 -rotate-90 rounded bg-studio-surface/90 px-0.5 font-mono text-[9.5px] font-bold text-[#2563EB] shadow-sm"
        >
          {cursorY}
        </span>
      )}
    </div>
  );
}
