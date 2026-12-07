<p align="center">
  <img src="assets/banner.png" alt="LauncherVI" width="100%">
</p>

<h1 align="center">LauncherVI</h1>

<p align="center">
  <strong>LauncherVI — based on <a href="https://github.com/dazacode/vilauncher">VILauncher</a>.</strong><br/>
  A modern Windows &amp; Linux launcher &amp; Command Hub for open-source community builds, built with Tauri 2, React 19, TypeScript &amp; Rust.
</p>

<p align="center">
  <a href="../../releases/latest"><img src="https://img.shields.io/badge/Version-2.5.5-06b6d4?style=for-the-badge" alt="Version 2.5.5"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0--or--later-6366f1?style=for-the-badge" alt="License GPL-3.0-or-later"></a>
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20Linux-0284c7?style=for-the-badge" alt="Windows & Linux">
</p>

> ⚠️ **No game files are included.** LauncherVI does not contain, download, or distribute any proprietary files or copyrighted assets. You must provide your own legal copy. See [LEGAL.md](LEGAL.md).

---

## ✨ Highlights

- **Simple & Advanced UI + Big Picture Gamepad Mode**: defaults to a clean hero view with smooth crossfade backgrounds and full controller navigation (D-Pad / Left Stick, `A`/`B`/`X`/`Y`, `LB`/`RB`), or switch anytime to the full technical dashboard.
- **In-Game `F8` Overlay Menu & Discord Rich Presence**: configurable hotkey (`F8` default) to Quit, Restart, toggle Fullscreen / Borderless / Recenter, Mute/Unmute game audio, control **Spotify Radio**, and toggle Discord Rich Presence.
- **Multi-Runtime Mods, Conflict Detector & Load Order**: 1-click installer for `Froizz7/mod-launchervi`, **VIper**, and **ScriptHook VI**, built-in `.cfg` mod editor, drag-and-drop load order, `ScriptHookVI.dll` age check, and **Safe Launch (No Mods)**.
- **Quick Setup Wizard & Profile Migration**: auto-prompted first-install wizard, bundled chapter saves, `.zip`/`.7z`/`.rar` archive import, and 1-click full profile Export/Import.
- **Command Hub (`Build`) & Extended Runtime Support**: structured & raw editors for `settings.ini`, `darner-settings.txt`, `victory-settings.txt`, and `bindings.ini`, plus **LARP / CNF v1.2.3** (`-amd` / `-linux`) compatibility.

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
- **Gemini** — AI Developer
- **[VILauncher](https://github.com/dazacode/vilauncher)** & all its contributors (and **[Mandyhub](https://github.com/TheGameOnAddict/mandyhub-sinkfinger)**)
- **[AmericasLauncher](https://github.com/isaac-btw/AmericasLauncher)** — bundled chapter saves
- **VIctory**, **PortWatch**, and **VIPortLive**

---

## 📜 License

GPL-3.0-or-later — see [LICENSE](LICENSE) and [LEGAL.md](LEGAL.md).
