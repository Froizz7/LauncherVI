## What's New in Palmetto Launcher v3.0.0

Palmetto Launcher is the new name of the project. Existing installs, settings, backgrounds, projects, and saves are automatically migrated on first launch.

### Rebrand, Look & Lighter Footprint
- **Palmetto Launcher Branding**: updated window, updater, installer, diagnostics, and docs with new logo, icons, and banner.
- **Lighter Assets & Cleanup**: reduced logo (`1024×1024 → 256×256`), avatars (`256 → 128`), and banner (`2.3 MB → 265 KB`), and removed orphaned components and duplicate images.
- **Developer Kit (`palmetto`)**: CLI shim, MCP server, and skill (`~/.claude/skills/palmetto`) updated for 3.0; mutating actions require explicit user approval.

### One Essential Interface & Home Page
- **Unified Essential UI (Windows)**: retired the Standard UI (29 unused UI files removed) and focused desktop packaging on Windows.
- **Dedicated Home Page**: selected project, **Quick Play** (`Play` + pinned `Update`), and build stats (average FPS, image fidelity, stage) in one clean view.
- **Cleaner Library & PC Fit**: removed redundant hero chips, added a 0–100 **PC Fit** score with verdict tooltip, smoother 1s crossfade backdrops, and wrapping tooltips.

### Simplified Settings & Local Privacy
- **Streamlined Launch Settings**: removed shader warm-up rows and graphics-enhancements toggles while keeping launch options, arguments, and switches.
- **No In-Game Overlay or Telemetry**: removed Discord Rich Presence, the `F8` overlay bar, and session sharing prompts; **Activity** now exports session records as local JSON files.
- **Audited Controls**: removed dead toggles and moved mod management to the dedicated **Mods** page and per-build tabs.

### Mods, Settings & ReShade
- **Community Mods Catalog**: restored the **Mods** page with a unified **Tools & Scripts** filter, per-runtime DLL toggles, load order, conflict detection, and **Safe Launch (No Mods)**.
- **Game Settings & Keybinding Editor**: new **Game settings** tab with search, raw mode, custom key addition, mouse/keyboard toggle, and a keybinding editor with presets, key capture, **Add key**, and per-action reset.
- **Launch & Display Options**: target monitor selection with live HDR status, peak luminance, and SDR white (nits), plus **Memory presets** (Low VRAM / Balanced / High VRAM) on the Graphics tab.
- **Built-In ReShade Manager**: 1-click **Install**, **On/Off**, **Update**, **Look** presets, **Effect packages**, and tracked **Remove** directly from the Graphics tab (auto-restored after updates).
- **Overview & Custom Sources**: quick-open buttons for game folder, build data, and launcher logs, plus custom update sources for forks and mirrors.

### Saves & Quality
- **Save Management**: rename save slots (with automatic pre-rename backup), 1-click **Favorites** checkpoints, and safe import of saves/storage from external launcher folders.
- **5 Languages & Verified Build**: full `en`, `fr`, `es`, `ja`, and `zh-CN` localization (`0` i18n issues), frontend tests, Rust unit tests, `cargo fmt`, and `cargo clippy -- -D warnings`.

**Full Changelog**: https://github.com/Froizz7/Palmetto-Launcher/compare/v2.9.4...v3.0.0
