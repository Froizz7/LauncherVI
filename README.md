<p align="center">
  <img src="assets/banner.png" alt="LauncherVI" width="100%">
</p>

<h1 align="center">LauncherVI</h1>

<p align="center">
  <strong>LauncherVI — based on <a href="https://github.com/dazacode/vilauncher">VILauncher</a>.</strong><br/>
  A modern Windows launcher &amp; Command Hub for open-source community builds, built with Tauri 2, React 19, TypeScript &amp; Rust.
</p>

<p align="center">
  <a href="../../releases/latest"><img src="https://img.shields.io/badge/Version-2.5.0-06b6d4?style=for-the-badge" alt="Version 2.5.0"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0--or--later-6366f1?style=for-the-badge" alt="License GPL-3.0-or-later"></a>
  <img src="https://img.shields.io/badge/Platform-Windows%2010%2F11%20x64-0284c7?style=for-the-badge" alt="Windows x64">
</p>

> ⚠️ **No game files are included.** LauncherVI does not contain, download, or distribute any proprietary files or copyrighted assets. You must provide your own legal copy. See [LEGAL.md](LEGAL.md).

---

## ✨ Highlights

- **Dual Simple & Advanced UI**: switch between a clean hero view with crisp, zero-blur dynamic backgrounds (configurable auto-rotation interval or your own local images) and the full technical dashboard.
- **Quick Setup Wizard**: guided first-run setup for your folder, hardware preset, starter build, toolchain dependencies, and save import.
- **Command Hub (`Build`)**: structured & raw editors for `settings.ini`, `darner-settings.txt`, `victory-settings.txt`, and `bindings.ini`, plus custom per-build `settings_path` overrides.
- **Multi-Runtime Mods & Frameworks**: sync mods across runtimes and 1-click installer for **VIper** and **ScriptHook VI**.
- **Extended Runtime & Local Support**: smart local folder scanner, custom build icons/engines, and `larp-amd` compatibility.

---

## ⬇️ Download

Get the latest release from [Releases](../../releases/latest):
- **Portable**: `LauncherVI.exe`
- **Installer**: `LauncherVI_<version>_x64-setup.exe`

---

## 🧱 Build from Source

*(Only needed if you want to compile LauncherVI yourself instead of downloading the prebuilt `.exe` from Releases.)*

Requires **Node.js 22+**, **pnpm 10+**, **Rust stable**, and Visual Studio C++ Build Tools:

```powershell
pnpm install --frozen-lockfile   # Install UI dependencies
pnpm tauri dev                   # Run in development mode (hot reload)
pnpm tauri build                 # Build release (.exe + NSIS installer)
```

---

## 🙌 Credits

- **Froizz7** — LauncherVI
- **Gemini** — AI Developer
- **[VILauncher](https://github.com/dazacode/vilauncher)** & all its contributors (and **[Mandyhub](https://github.com/TheGameOnAddict/mandyhub-sinkfinger)**)
- **[AmericasLauncher](https://github.com/isaac-btw/AmericasLauncher)** — bundled chapter saves
- **VIctory**, **PortWatch**, and **VIPortLive**

---

## 📜 License

**GPL-3.0-or-later** — see [LICENSE](LICENSE) and [LEGAL.md](LEGAL.md).
