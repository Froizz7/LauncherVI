<p align="center">
  <img src="assets/banner.png" alt="LauncherVI" width="100%">
</p>

<h1 align="center">LauncherVI</h1>

<p align="center">
  <strong>LauncherVI — based on <a href="https://github.com/dazacode/vilauncher">VILauncher</a>.</strong><br/>
  A modern Windows &amp; Linux launcher &amp; Command Hub for open-source community builds, built with Tauri 2, React 19, TypeScript &amp; Rust.
</p>

<p align="center">
  <a href="../../releases/latest"><img src="https://img.shields.io/badge/Version-2.9.4-06b6d4?style=for-the-badge" alt="Version 2.9.4"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0--or--later-6366f1?style=for-the-badge" alt="License GPL-3.0-or-later"></a>
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20Linux-0284c7?style=for-the-badge" alt="Windows & Linux">
</p>

> ⚠️ **No game files are included.** LauncherVI does not contain, download, or distribute any proprietary files or copyrighted assets. You must provide your own legal copy. See [LEGAL.md](LEGAL.md).

---

## ✨ Highlights

- **Essential & Standard UI + `Ctrl+K` Command Palette**: defaults to the **Essential** hero view with smooth crossfade backgrounds and zone-aware Big Picture gamepad navigation across both modes (`A`/`B`/`X`/`Y`, `LB`/`RB`), or switch anytime to the **Standard** dashboard with **Scarlett**, **Calm**, and **Emerald** themes, Ultrawide/4K layout, and `Ctrl+K` / `Cmd+K` global search.
- **In-Game `F8` Overlay Bar & Screenshot Gallery**: switch between Game and Settings to capture delayed screenshots (`2`/`3`/`5 s`, viewable in the **Gallery** page), trigger 1-click checkpoints, control game volume & audio output device, **Quit**, and toggle Discord Rich Presence.
- **Multi-Runtime Mods, Runner Tools & Load Order**: shared Runner tools card (**ScriptHook VI**, **MFG Unlocker**, **World Smith Trainer VI**, **Darner** DLSS/FSR), **Grade A/B/C/D** filters and colored badges, built-in `.cfg` mod editor, drag-and-drop load order, and **Safe Launch (No Mods)**.
- **5 Languages, Diagnostics & Instant Storage Cache**: full localization in **English**, **Français**, **Español**, **简体中文**, and **日本語 (Japanese)**, Developer Diagnostics & Maintenance page (system info, sanitized bug report, proxy tester), and instant disk scan cache in **Settings › Storage**.
- **Quick Setup Wizard & Profile Migration**: auto-prompted first-install wizard, bundled chapter saves, `.zip`/`.7z`/`.rar` archive import, and 1-click full profile Export/Import.
- **Command Hub (`Build`) & Custom Update Sources**: structured, annotated & raw editors for `settings.ini`, `darner-settings.txt`, `victory-settings.txt`, and `bindings.ini` (with in-app keybinding recorder), per-build target monitor selection, and custom update source (fork/mirror) URLs.

---

## ⬇️ Download

Get the latest release from [Releases](../../releases/latest):
- **Windows Portable**: `LauncherVI.exe`
- **Windows Installer**: `LauncherVI_<version>_x64-setup.exe`
- **Linux**: `.AppImage` & `.deb`

---

## 🧱 Build from Source

*(Only needed if you want to compile LauncherVI yourself instead of downloading the prebuilt binaries from Releases.)*

Requires **Node.js 22+**, **pnpm 10+**, **Rust stable**, and Visual Studio C++ Build Tools (or `libwebkit2gtk-4.1-dev` on Linux):

```powershell
pnpm install --frozen-lockfile   # Install UI dependencies
pnpm tauri dev                   # Run in development mode (hot reload)
pnpm tauri build                 # Build release (.exe + NSIS installer / AppImage)
```

---

## 🙌 Credits

- **Froizz** — LauncherVI
- **Gemini, GLM,Subq, Deepseek** — AI Dev
- **[VILauncher](https://github.com/dazacode/vilauncher)** & all its contributors (and **[Mandyhub](https://github.com/TheGameOnAddict/mandyhub-sinkfinger)**)
- **[AmericasLauncher](https://github.com/isaac-btw/AmericasLauncher)** — bundled chapter saves
- **PortWatch**, and **VIPortLive**

---

## 📜 License

GPL-3.0-or-later — see [LICENSE](LICENSE) and [LEGAL.md](LEGAL.md).
