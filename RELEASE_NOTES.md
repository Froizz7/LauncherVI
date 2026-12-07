## What's New in LauncherVI v2.6.0

### UI & Design
- **Unified Essential & Standard Palette**:
  - Renamed UI modes: Simple → **Essential** (`Essentiel`) and Advanced → **Standard** (removed Minimalist mode; existing profiles automatically fall back to Essential).
  - Aligned **Standard** mode surfaces with **Essential**'s clean `#0e0e11` neutral dark palette, sharper sidebar contrast, active 3 px accent rail indicator, and unified card/border opacities.
- **Streamlined Themes**:
  - Reduced theme presets to **Scarlett (default)**, **Calm**, and **Emerald** with color swatches in the theme selector (removed hidden "Paws" theme; unknown themes fall back to Scarlett).
- **Library & Settings Reorganization**:
  - Grouped **Compile Shaders**, **Copy exe to game folder**, and **Open compiled build** at the top of the library `…` menu.
  - Split **Shaders and launch** into 3 dedicated groups: **Shaders**, **Graphics Enhancements** (NVIDIA, FSR), and **Launch**.
  - Reorganized **Settings › General** with **Discord Rich Presence** moved up alongside Build list, Privacy, LauncherVI Profile, and PC Specs.
  - Removed random backdrop on startup toggle, Controller settings section (backend preserved), and VIper/ScriptHookVI install cards from the UI.

### Performance & Architecture
- **Faster Startup & -55% Main Bundle Size**:
  - Added on-demand code splitting (`React.lazy`) across Library, Storage, Tools, Essential UI, and Dashboard views.
  - Lazy-loaded translation catalogs on demand (main chunk reduced from **1,861 KB → 840 KB**).
- **Storage Scan Cache & Tools**:
  - **Settings › Storage** now displays the previous disk scan immediately on open and refreshes in the background, with a project search/filter bar (when 10+ projects are active), **Open folder** buttons, and Trash icons for clearing caches/previous builds.
- **Modular Codebase Refactor**:
  - Split `src-tauri/src/launcher.rs` (464 KB → 51 KB) into 18 domain modules (`install`, `launch`, `fixes`, `shaders`, `storage`, `runs`, etc.) and `src/features/build/build-view.tsx` (107 KB → 13 KB) into 10 modular files.

### Languages & Localization
- **5 Languages + System (New Japanese Support)**:
  - Streamlined to **English**, **Français**, **Español**, **简体中文**, and **日本語 (Japanese — new full translation across UI and 400+ Rust messages)**.
  - Removed unused legacy language files (Traditional Chinese falls back to Simplified Chinese).
  - Extracted and localized hardcoded strings across Settings, Storage, and Mods.
  - Aligned `LEGAL.md` §7 (Takedowns) with `en/legal.notice`.

### Mods Browser (Essential & Standard)
- **Grade B, C, D Filters & Colored Badges**:
  - Added **Grade B**, **Grade C**, and **Grade D** filter pills in both **Essential** and **Standard** Mods views, with color-coded grade badges (A green, B blue, C amber, D red).
  - Sticky search + filter bar in **Build › Mods**.
  - Automatic GitHub repository avatar fallback for mods without a custom icon (and initial letter fallback).

**Full Changelog**: https://github.com/Froizz7/LauncherVI/compare/v2.5.6...v2.6.0
