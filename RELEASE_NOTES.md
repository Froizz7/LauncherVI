## What's New in LauncherVI v2.8.5

### UI & Layout
- **App-wide ErrorBoundary**: unexpected render crashes now display a clean fallback screen with a **"Reload UI"** button instead of a blank window.
- **Ultrawide & 4K Support**: expanded layout containers (`1100` to `1680 px`) so Library, Dashboard, and Overview views scale properly on wide displays.
- **Standard Mode Palette Refresh**: deeper background tones, sharper surface borders, subtle cyan/indigo/violet ambient glow, and a glowing gradient active indicator on the navigation rail.

### In-Game `F8` Overlay Bar Overhaul
- **4 Dedicated Tabs**: Game / Music / Settings / Stats, switchable on controller with `LB`/`RB`.
- **Delayed Screenshots**: capture a PNG into `screenshots/` with a 2 s, 3 s, or 5 s timer (bar automatically hides during capture).
- **1-Click Checkpoints & Audio Mixer**: create a save checkpoint from the overlay (plus optional auto-checkpoint before launch in Developer settings), adjust game volume with a slider, and pick the audio output device.
- **Safer Controls & Persistent Layout**: Stop / Restart require a 1-second hold; drag to reposition and scale (`100%` / `125%` / `150%`), saved across sessions.
- **Live Stats**: real-time CPU, memory, resolution, and session playtime.

### Build Properties, Monitor Selection & Custom Update Source
- **Properties for Catalog Builds**: the **Properties** tab is now available for catalog builds in both **Essential** and **Standard** UIs.
- **Custom Update Source (Fork / Mirror)**: redirect installation, updates, version checks, and GitHub release lookups for any build to a custom `owner/repo` or git URL without altering other settings.
- **Per-Build Target Monitor**: select which display a build launches on and move an active game window to the chosen monitor (automatically restored on next launch).
- **In-App Keybinding Recorder & Annotated INI Editor**: record/add/reset bindings with keyboard capture and inspect annotated `settings.ini` options with guided value presets.

### Developer & Diagnostics
- **Diagnostics & Maintenance Page**: inspect environment specs (WebView2, Node, pnpm, Rust, CPU/GPU/RAM), copy or export sanitized `.txt` bug reports, export/import or reset `settings.json`, and clear release-notes or shader caches.
- **Proxy Tester & Agent Command Reference**: test proxy HTTP status and latency directly from Settings, plus 1-click copy for CLI/agent commands.

### Gamepad Navigation & Mods Polish
- **Zone-Aware D-Pad / Stick Navigation**: directional movement stays within the current column or row band when aligned (enter the build panel with `→`, browse vertically with `↑`/`↓`, return to the list with `←`), with progressive hold acceleration (`280 → 130 → 75 ms`), auto-focus on first element, smoother right-stick scrolling, and safe focus-only `A` behavior on text inputs.
- **Full Standard Mode & Dialog Support**: `LB`/`RB` switches rail pages in Standard mode and save tabs inside dialogs (`B` back, `X` play, `Y` safe launch).
- **Essential Mod Cards**: removed redundant duplicate initial letters next to mod icons.

### Localization, Testing & Code Quality
- **0 i18n Errors Across 5 Languages**: completed namespace cleanup (`2,088` keys across `25` namespaces in `en`, `es`, `fr`, `ja`, `zh-CN`) and localized Essential controller footer hints.
- **Expanded Verification & CI**: `54` frontend tests (`vitest`), `544` Rust unit tests, `cargo fmt`, `cargo clippy -- -D warnings`, and archive extraction security checks.

**Full Changelog**: https://github.com/Froizz7/LauncherVI/compare/v2.7.2...v2.8.5
