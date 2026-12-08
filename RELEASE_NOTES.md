## What's New in LauncherVI v2.7.2

### Global Command Palette (`Ctrl+K` / `Cmd+K`)
- **Instant Navigation & Project Search**: Added a global command palette (`Ctrl+K` / `Cmd+K`) to jump directly to any page (Home, Library, Build, Tools, Storage, Settings) or open any project card.
- **Full Keyboard Control**: Navigate with Up/Down arrows, `Enter` to open, and `Esc` to close, with case-insensitive filtering across project names and repositories.

### Unified i18n & 5 Supported Languages
- **Single Translation System**: Removed the legacy parallel dictionary (`src/lib/i18n.ts`) and migrated all 716 messages into the unified `@/i18n` catalogs across **English**, **Français**, **Español**, **简体中文**, and **日本語 (Japanese)**, with 349 keys organized into clean feature namespaces.
- **Streamlined Locales**: Removed 8 unsupported legacy locales (archived in `new/archive-locales-2026-12-08/`), removed 86 unused keys, and significantly reduced untranslated fallback warnings in `es`, `ja`, and `zh-CN`.

### Standard UI Contrast & Polish
- **Improved Readability**: Tuned secondary text contrast tokens (`fg-4` / `fg-3`) in `src/styles.css` across dark, Calm, and light themes for clearer hierarchy without altering layout or behavior.

### Frontend Tests, CI & Rust Code Quality
- **Frontend Test Suite (`vitest`)**: Added `vitest` with 7 test files covering compatibility thresholds, byte/graphics formatting, drift poses, INI parsing/upserts, proxy URL validation, GitHub version link safety, and command palette search filtering.
- **CI Scripts & Workflow**: Added `test:ui` (`vitest run`) and `i18n:check` scripts in `package.json`, and integrated `vitest run` into `.github/workflows/build.yml`.
- **Rust Clippy, Formatting & Archive Security Audit**: Fixed 4 `cargo clippy --all-targets --locked -- -D warnings` issues (`actions.rs` and `sdk.rs`), formatted the entire Rust codebase with `cargo fmt`, and audited `build_zip.rs` & `save_zip.rs` archive extraction safeguards (path traversal, symlink, size/entry caps, atomic temp extraction).

**Full Changelog**: https://github.com/Froizz7/LauncherVI/compare/v2.6.0...v2.7.2
