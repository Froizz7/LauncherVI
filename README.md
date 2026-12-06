<p align="center">
  <img src="assets/banner.png" alt="LauncherVI" width="100%">
</p>

<p align="center">
  <img src="assets/logo.png" alt="LauncherVI Logo" width="84">
</p>

<h1 align="center">LauncherVI</h1>

<p align="center">
  <strong>LauncherVI — based on <a href="https://github.com/dazacode/vilauncher">VILauncher</a>.</strong><br/>
  A modern Windows launcher &amp; Command Hub for open-source community builds, built with Tauri 2, React 19, TypeScript &amp; Rust.
</p>

<p align="center">
  <a href="../../releases/latest"><img src="https://img.shields.io/badge/Version-2.4.0-06b6d4?style=for-the-badge" alt="Version 2.4.0"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0--or--later-6366f1?style=for-the-badge" alt="License GPL-3.0-or-later"></a>
  <img src="https://img.shields.io/badge/Platform-Windows%2010%2F11%20x64-0284c7?style=for-the-badge" alt="Windows x64">
</p>

> ⚠️ **No game files are included.** LauncherVI does not contain, download, or distribute any proprietary files or copyrighted assets. You must provide your own legal copy. See [LEGAL.md](LEGAL.md).

---

## ✨ Highlights

- **Simple & Advanced UI**: switch between a clean hero view with dynamic royalty-free backgrounds and the full dashboard.
- **Unified Library & Quick Setup**: community catalog feeds, Git repositories, ZIP archives, local folder scanning, and hardware compatibility checks.
- **Command Hub (`Build`)**: structured & raw editors for runtime settings, keybindings (`bindings.ini`), logs, saves, and shader cache cleanup.
- **Mods & Frameworks**: DLL/ASI management, community mod catalog, and 1-click installer for **VIper** and **ScriptHook VI**.
- **Save Protection & Controller Bridge**: SHA-256 save checkpoints before updates/rollbacks and native PS4/PS5 controller support on Windows.
- **12 Languages (+ RTL)** & **Auto-Update**: built-in updater with release notifications and proxy/offline support.

---

## ⬇️ Download

Get the latest release from [Releases](../../releases/latest):
- **Portable**: `LauncherVI.exe`
- **Installer**: `LauncherVI_<version>_x64-setup.exe`

---

## 🧱 Build from Source

Requires **Node.js 22+**, **pnpm 10+**, **Rust stable**, and Visual Studio C++ Build Tools:

```powershell
pnpm install --frozen-lockfile
pnpm tauri dev      # Development
pnpm tauri build    # Release (.exe + NSIS installer)
```

---

## 🙌 Credits

- **Froizz7** — LauncherVI
- **Antigravity** — AI co-developer
- **[VILauncher](https://github.com/dazacode/vilauncher)** & all its contributors (and **[Mandyhub](https://github.com/TheGameOnAddict/mandyhub-sinkfinger)**)
- **VIctory**, **PortWatch**, and **VIPortLive**

---

## 📜 License

**GPL-3.0-or-later** — see [LICENSE](LICENSE) and [LEGAL.md](LEGAL.md).
