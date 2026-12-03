import {
  Activity,
  FolderOpen,
  Hexagon,
  Image,
  LayoutGrid,
  Moon,
  MousePointerClick,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import { useGradingStore, type StudioToolId } from '../store/useGradingStore';

export function LeftToolRail() {
  const activeTool = useGradingStore((s) => s.activeTool);
  const studioTheme = useGradingStore((s) => s.studioTheme);
  const setActiveTool = useGradingStore((s) => s.setActiveTool);
  const toggleStudioTheme = useGradingStore((s) => s.toggleStudioTheme);
  const setLutModalOpen = useGradingStore((s) => s.setLutModalOpen);
  const setJsonModalOpen = useGradingStore((s) => s.setJsonModalOpen);

  const primaryTools: Array<{
    id: StudioToolId;
    label: string;
    icon: typeof Image;
  }> = [
    { id: 'lut', label: '3D LUT & Film Settings', icon: Image },
    { id: 'tone', label: 'Eksposur & Nada Dasar', icon: MousePointerClick },
    { id: 'hsl', label: 'Warna, HSL & Split Toning', icon: SlidersHorizontal },
    { id: 'presets', label: 'Koleksi Preset Warna', icon: LayoutGrid },
  ];

  return (
    <nav
      aria-label="Alat utama studio"
      className="flex w-full shrink-0 items-center justify-between border-b border-studio-border bg-studio-surface px-3 py-2 lg:w-[68px] lg:flex-col lg:border-b-0 lg:border-r lg:px-0 lg:py-5"
    >
      {/* Top 5 Studio Tools matching reference left rail */}
      <div className="flex items-center gap-1.5 lg:w-full lg:flex-col lg:gap-3">
        {primaryTools.map((tool) => {
          const Icon = tool.icon;
          const active = activeTool === tool.id;
          return (
            <div
              key={tool.id}
              className="relative flex items-center justify-center lg:w-full"
            >
              {/* Signature left edge 3px orange pill indicator */}
              {active && (
                <span
                  aria-hidden="true"
                  className="hidden h-7 w-[3px] rounded-r-full bg-studio-orange lg:absolute lg:left-0 lg:block"
                />
              )}
              <button
                type="button"
                aria-pressed={active}
                aria-label={tool.label}
                title={tool.label}
                onClick={() => setActiveTool(tool.id)}
                className={`studio-btn inline-flex h-10 w-12 items-center justify-center rounded-[12px] ${
                  active
                    ? 'bg-studio-orange text-white shadow-[0_6px_16px_rgba(242,107,39,0.34)]'
                    : 'text-studio-ink hover:bg-studio-pill'
                }`}
              >
                <Icon className="h-[19px] w-[19px]" strokeWidth={1.8} aria-hidden="true" />
              </button>
            </div>
          );
        })}

        {/* 5th Folder Icon: Universal File & LUT Importer */}
        <div className="relative flex items-center justify-center lg:w-full">
          <button
            type="button"
            aria-label="Impor berkas LUT atau preset"
            title="Impor LUT / Preset (.cube, .3dl, .png, .xmp)"
            onClick={() => setLutModalOpen(true)}
            className="studio-btn inline-flex h-10 w-12 items-center justify-center rounded-[12px] text-studio-ink hover:bg-studio-pill"
          >
            <FolderOpen className="h-[19px] w-[19px]" strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Bottom Utility Icons: Scope, Moon/Sun Theme Toggle, Hexagon JSON Contract, Version */}
      <div className="flex items-center gap-1.5 lg:w-full lg:flex-col lg:gap-2.5">
        <button
          type="button"
          aria-pressed={activeTool === 'scope'}
          aria-label="Tampilkan RGB Histogram dan Zebra Clipping"
          title="RGB Histogram & Clipping Scope"
          onClick={() => setActiveTool('scope')}
          className={`studio-btn inline-flex h-10 w-10 items-center justify-center rounded-[11px] ${
            activeTool === 'scope'
              ? 'bg-studio-pill text-studio-orange font-semibold'
              : 'text-studio-muted hover:bg-studio-pill hover:text-studio-ink'
          }`}
        >
          <Activity className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
        </button>

        <button
          type="button"
          aria-pressed={studioTheme === 'dark'}
          aria-label={
            studioTheme === 'light' ? 'Aktifkan mode gelap darkroom' : 'Aktifkan mode terang studio'
          }
          title={studioTheme === 'light' ? 'Mode Gelap' : 'Mode Terang'}
          onClick={toggleStudioTheme}
          className="studio-btn inline-flex h-10 w-10 items-center justify-center rounded-[11px] text-studio-muted hover:bg-studio-pill hover:text-studio-ink"
        >
          {studioTheme === 'light' ? (
            <Moon className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
          ) : (
            <Sun className="h-[18px] w-[18px] text-studio-orange" strokeWidth={1.8} aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          aria-label="Inspeksi kontrak JSON ColorGradingState"
          title="Kontrak JSON ColorGradingState"
          onClick={() => setJsonModalOpen(true)}
          className="studio-btn inline-flex h-10 w-10 items-center justify-center rounded-[11px] text-studio-muted hover:bg-studio-pill hover:text-studio-ink"
        >
          <Hexagon className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
        </button>

        <span className="hidden pt-1 font-sans text-[10px] font-medium text-studio-faint lg:block">
          Version 2.0
        </span>
      </div>
    </nav>
  );
}
