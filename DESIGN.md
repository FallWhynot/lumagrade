# DESIGN.md: LumaGrade Studio (Tactile Studio Reference Edition)

## Design System Spec (Extracted from Reference Screenshots)

- **Surface & Theme Tokens (Light Tactile Studio Default + Darkroom Toggle):**
  - Top Window Tab Strip: `#F4F5F7` (`--studio-topbar`)
  - Primary Workspace & Artboard: `#FFFFFF` (`--studio-surface`)
  - Inspector & Subtle Fill: `#F8F9FB` (`--studio-subtle`)
  - Numeric Badge & Resting Pill: `#EFEFF3` (`--studio-pill`)
  - Crisp 1px Structural Hairline: `#ECEEF2` (`--studio-border`), Control Outline: `#D5D9E2` (`--studio-border-strong`)
  - Darkroom Toggle (`html[data-theme="dark"]` via bottom-left Moon icon): `#161A22` surface, `#11141B` subtle, `#242A36` border.
- **Accent & Semantic Tokens:**
  - Primary Tactile Action & Active Rail Pill: `#F26B27` (Vibrant Tangerine Orange, hover `#E05A17`, soft elevation glow `rgba(242, 107, 39, 0.28)`)
  - Multi-Channel Slider Accents: `#F26B27` (Channel 1 / Orange), `#38BDF8` (Channel 2 / Sky Blue), `#6366F1` (Channel 3 / Indigo), `#14B8A6` (Channel 4 / Teal)
  - Status Circle Pills: `#9CEBF2` (`3D` LUT size indicator) & `#F3D670` (`UI` / HSL shortcut)
  - Destructive Context Menu Action: `#E5484D` (`Close image`)
- **Typography:**
  - `Geist Variable` (400, 500, 600, 700 uppercase micro-CTAs at `11.5px-12px` with `0.04em` tracking; body/labels `12.5px-15px`)
  - `Geist Mono Variable` (`tabular-nums` on `Dimensions` pill, ruler coordinates, slider value pills, rotary dial readout, and zoom badge)
- **Measured Reference Layout Anatomy Adapted to LumaGrade Features:**
  1. **Row 1 Window Tab Bar:** Studio traffic dots, active project tab (`Alpine Golden Hour`), Side-by-Side compare toggle (`❐`), Open Photo (`+`), and top-right `Impor LUT / Preset` pill with orange notification dot.
  2. **Row 2 Action Sub-Header:** `Dimensions` readout pill (`1600 x 1000`), `SPLIT WIPE` pill + `Undo`/`Redo`, inline editable project title with pencil trigger (`✎`), `3D`/`UI` status circles, and `DOWNLOAD` popover button (`PNG`, `JPEG`, `WebP`, `.CUBE 17³/33³`, `JSON`).
  3. **Left Slim Icon Rail (`68px`):** 5 top tool icons (`Tone & Exposure`, `Presets`, `Color & HSL`, `LUT & Film` with left `3px` orange edge bar + `#F26B27` rounded pill, and `Folder` Importer), plus bottom `Scope`, `Moon/Sun` theme switch, `Hexagon` JSON contract inspector, and `Version 2.0`.
  4. **Center Ruled Artboard:** Top horizontal & left vertical pixel coordinate rulers (with live `#2563EB` blue cursor tracker), filename + `⋮` floating context card (`Duplicate preset`, `Reset settings`, `Close image`), live 60fps WebGL2 canvas, `[Split Wipe]` + `[FULL SCREEN]` action pills, and bottom rounded `Zoom` sheet (`25%..250%`) with capsule-thumb slider.
  5. **Right Tactile Inspector (`340px`):** `Grading / {Section}` breadcrumb header, 3-column rounded-2xl live graded thumbnail strip, sculpted `184px` **Rotary Knob Dial** with 41 radial tick marks and warm rim glow, color-coded **Tactile Capsule Sliders** with 7 scale ticks & grey numeric pills, plus pinned `CANCEL` (Reset) and orange `SAVE` (Save Custom Preset) footer buttons.
