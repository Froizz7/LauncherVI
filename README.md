<p align="center">
  <img src="assets/banner.jpg" alt="Palmetto Launcher" width="100%">
</p>

<h1 align="center">Palmetto Launcher</h1>

<p align="center">
  <strong>A modern Windows community launcher &amp; Command Hub for open-source projects.</strong><br/>
  Install, build, update and play community projects from one place, built with Tauri 2, React 19, TypeScript and Rust.
</p>

<p align="center">
  <a href="../../releases/latest"><img src="https://img.shields.io/badge/Version-3.0.0-06b6d4?style=for-the-badge" alt="Version 3.0.0"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0--or--later-6366f1?style=for-the-badge" alt="License GPL-3.0-or-later"></a>
  <img src="https://img.shields.io/badge/Platform-Windows-0284c7?style=for-the-badge" alt="Windows">
</p>

> **No game files are included.** Palmetto Launcher does not contain, download, host or distribute any game, game build, executable or copyrighted asset. You must provide your own legal copy. See [LEGAL.md](LEGAL.md).

---

## Highlights

- **One place for every build.** A library of community projects with Quick Play, install, update, verify, logs and per-build settings. PC Fit tells you whether your machine can run a build before you download it.
- **Mods.** Community mod catalog, load order, conflict detection, `.cfg` settings, and **Safe Launch (No Mods)**.
- **Command Hub.** Structured &amp; raw editors for game settings and keybindings (with key capture and presets), memory presets, HDR display options, and built-in **ReShade** management.
- **Saves you control.** Bundled chapter saves, `.zip` / `.7z` / `.rar` import, rename, transfer between builds, backup before every change, and local JSON session exports.
- **Five languages.** English, Français, Español, 简体中文 and 日本語.
- **Optional AI agent kit.** An agent tool, an MCP server and a Claude Code skill, generated from Settings › Developer. Every changing action needs the player's approval.

---

## Download

Get the latest release from [Releases](../../releases/latest):

- **Windows portable:** `Palmetto.exe`
- **Windows installer:** `Palmetto Launcher_<version>_x64-setup.exe`

The current line is `3.0`: back up your saves before a big update.

---

## Build from source

Only needed if you want to compile Palmetto Launcher yourself.

Requires **Node.js 22+**, **pnpm 10+**, **Rust stable** and Visual Studio C++ Build Tools:

```powershell
pnpm install --frozen-lockfile   # Install UI dependencies
pnpm tauri dev                   # Run with hot reload
pnpm tauri build                 # Release .exe and NSIS installer
```

Run the same checks as CI before opening a pull request:

```powershell
pnpm ci:check
```

---

## Credits

- **Froizz** — Palmetto Launcher
- **Gemini, GLM, Subq, Deepseek** — AI-assisted development
- **[VILauncher](https://github.com/dazacode/vilauncher)** & all its contributors, and **[Mandyhub](https://github.com/TheGameOnAddict/mandyhub-sinkfinger)**
- **[AmericasLauncher](https://github.com/isaac-btw/AmericasLauncher)** — bundled chapter saves

Palmetto Launcher is a fork. The upstream copyrights, credits and licence notices are kept.

---

## License

GPL-3.0-or-later — see [LICENSE](LICENSE) and [LEGAL.md](LEGAL.md).
