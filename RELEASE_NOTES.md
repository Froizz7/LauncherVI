## What's New in Palmetto Launcher v3.0

Palmetto Launcher is the new name of the project. Existing installs, settings and projects are migrated from the old `LauncherVI`, `VILauncher` and `Mandyhub` folders on first start.

### A new name and a new look
- **Palmetto Launcher branding** across the window, updater, installer, diagnostics and docs.
- **New logo, icons and banner**, rebuilt from the new artwork.
- **Palmetto folder** for settings, projects, backgrounds and saves, with automatic migration from the old names.

### Essential UI
- **One Essential interface** built around Home, Library, Mods and Settings, with smooth background transitions and gamepad navigation.
- **Quick Play** on Home, with readable contrast on the Play button and a pinned Update action when a build is behind.
- **PC Fit** tells you whether a build matches your RAM and video memory before you install it.
- **Mods** page with the community catalog, **ViL-mods** and PortWatch filters, load order, conflict detection and Safe Launch without mods.

### Builds and runtimes
- **Victory, larp and Darner** runtimes, including VODKA and LarpCity forks.
- **Command Hub** editors for `settings.ini` (with the Game tab), `victory-settings.txt`, `darner-settings.txt` and `bindings.ini`, with CNF key recording.
- **Memory presets, HDR, shaders and caches** managed from Settings.
- **Custom update sources** for forks and mirrors, and per-build monitor selection.

### Saves and sessions
- Bundled saves, `.zip` / `.7z` / `.rar` import, rename and transfer between builds.
- **Local JSON session export** instead of in-app sharing. Discord presence, the F8 overlay and session sharing are gone.

### Developer tools
- **Agent tool, MCP server and Claude Code skill**, generated from Settings › Developer.
- The MCP server and CLI shim are now named `palmetto`; the skill installs to `~/.claude/skills/palmetto`.
- All changing agent actions still need AI agent access and an explicit approval.

### Localization and quality
- Five languages: English, Français, Español, 简体中文 and 日本語.
- Frontend tests, Rust unit tests, `cargo fmt`, `cargo clippy -- -D warnings` and the i18n check pass.

**Full Changelog**: https://github.com/Froizz7/Palmetto-Launcher/compare/v2.9.4...v3.0
