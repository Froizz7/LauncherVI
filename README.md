<p align="center">
  <img src="assets/banner.png" alt="LauncherVI" width="100%">
</p>

<p align="center">
  <img src="public/logo.svg" alt="LauncherVI Logo" width="84">
</p>

<h1 align="center">🚀 LauncherVI</h1>

<p align="center">
  <strong>A modern Windows launcher &amp; Command Hub for open-source community compatibility layers and builds.</strong><br/>
  Built with <strong>Tauri 2</strong>, <strong>React 19</strong>, <strong>TypeScript</strong> &amp; <strong>Rust</strong> · Forked from <a href="https://github.com/dazacode/vilauncher">VILauncher</a> &amp; Mandyhub.
</p>

<p align="center">
  <a href="../../releases/latest"><img src="https://img.shields.io/badge/Version-2.3.3-06b6d4?style=for-the-badge" alt="Version 2.3.3"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0--or--later-6366f1?style=for-the-badge" alt="License GPL-3.0-or-later"></a>
  <img src="https://img.shields.io/badge/Platform-Windows%2010%2F11%20x64-0284c7?style=for-the-badge" alt="Windows x64">
  <img src="https://img.shields.io/badge/Languages-12%20(%2B%20RTL)-22d3ee?style=for-the-badge" alt="12 Languages">
</p>

<p align="center">
  <a href="#-preview">🖼️ Preview</a> ·
  <a href="#-whats-new">✨ What's New</a> ·
  <a href="#-download">⬇️ Download</a> ·
  <a href="#%EF%B8%8F-features">🛠️ Features</a> ·
  <a href="#-build-from-source">🧱 Build</a> ·
  <a href="#%EF%B8%8F-legal-notice">⚖️ Legal</a>
</p>

> ⚠️ **No game files are included.** LauncherVI does not contain, download, or distribute any proprietary executables, assets, or copyrighted data, and is not affiliated with or endorsed by any game publisher. You must provide your own legal copy. See [LEGAL.md](LEGAL.md).

---

## 🧭 About LauncherVI

**LauncherVI** is an enhanced fork of [VILauncher](https://github.com/dazacode/vilauncher) (itself derived from [Mandyhub](https://github.com/TheGameOnAddict/mandyhub-sinkfinger) by Zettrox). It brings together the core **VILauncher** feature set (community benchmarks, session reports, 12 languages, save protection, bulk actions, developer & agent tools) along with LauncherVI-exclusive additions:

- 🎛️ **Dual Simple & Advanced UI**: switch seamlessly between a clean hero-style view with dynamic royalty-free backgrounds and the full technical dashboard.
- 🧰 **Command Hub & SDK (`Build`)**: structured & raw editors for community runtime settings (`settings.ini`, `victory-settings.txt`, etc.), keybindings (`bindings.ini`), local file inspector, logs/crash viewer, save manager, shader cache cleaner, and mod manager.
- 🧩 **Mods & Frameworks**: 1-click installer for community modding frameworks (**VIper**, **ScriptHook VI**), DLL/ASI toggling, and `ViL-mods` catalog browsing.
- 📂 **Smart Local Detection**: scan local folders to import your own Git repositories, Cargo workspaces, or precompiled community builds, with custom settings path overrides.
- 🔄 **Automatic Migration**: existing settings and installed builds from `VILauncher`, `Mandyhub`, or `VI Launcher` are preserved on first launch.

---

## ⚖️ Legal Notice

- ✅ **Open-source under GPL-3.0-or-later**: any redistributed or modified version must remain open-source under the same license, preserve copyright notices, and credit Mandyhub, VILauncher, and LauncherVI.
- ❌ **No closed-source redistribution**: any distributed binary must provide its full corresponding source code.
- 🔍 **Third-party builds**: LauncherVI does not audit or guarantee third-party community repositories. Always verify what you run.
- 🎮 **Bring your own legal copy**: no copyrighted assets or game binaries are bundled in this repository.

---

## 🖼️ Preview

<p align="center">
  <img src="assets/screenshots/simple-mode.jpg" alt="LauncherVI Simple Mode" width="100%">
</p>
<p align="center"><em>🎨 <strong>Simple Mode</strong> — clean view with dynamic abstract backgrounds and one-click launch</em></p>

<p align="center">
  <img src="assets/screenshots/launch-hub.jpg" alt="Launch Hub" width="49%">
  <img src="assets/screenshots/library-view.jpg" alt="Unified Library" width="49%">
</p>
<p align="center"><em>🚀 <strong>Advanced Mode</strong> — Launch Hub (left) &amp; 📚 Unified Library with GPU filters (right)</em></p>

<p align="center">
  <img src="assets/screenshots/mods-hub.jpg" alt="Command Hub and Mod Catalog" width="49%">
  <img src="assets/screenshots/storage-saves.jpg" alt="Storage and Saves Manager" width="49%">
</p>
<p align="center"><em>🧩 <strong>Command Hub &amp; Mod Catalog</strong> (left) · 💾 <strong>Storage &amp; Saves</strong> (right)</em></p>

> ℹ️ *The screenshots above use the built-in Screenshot Mode with sample data. Built-in backgrounds in `public/backdrops/` are original royalty-free vector graphics; users may also add their own local images in `%LOCALAPPDATA%\LauncherVI\backgrounds`.*

---

## ✨ What's New

- 🎨 **Simple / Advanced UI & Dynamic Backgrounds**: multiple themes, zero-blur abstract vector wallpapers with configurable auto-rotation interval, or custom local images (`.jpg`, `.png`, `.webp`).
- 📊 **Community Benchmarks & Session Reports**: average FPS, median, `5%` & `1%` lows, frame-time distribution, peak memory, and *This build vs previous* comparison after every session.
- 🛡️ **Trust Notice & Privacy**: warning before first install of a project; automatic anonymization of usernames, Windows paths, MAC addresses, and IDs in shared reports.
- 💾 **Save Protection**: SHA-256 verified checkpoint before any build update or rollback (optional in Settings).
- 📋 **Queue & Bulk Actions**: select multiple builds (`Ctrl+click` or right-click) to install, update, warm shaders, or uninstall in batch.
- 🕹️ **PS4 / PS5 Controller Bridge (`pad-bridge`)**: native Windows support (opt-in, no Steam Input or DS4Windows required).
- 🌐 **12 Languages (+ RTL)**: `English`, `Deutsch`, `繁體中文`, `简体中文`, `Français`, `Magyar`, `Español`, `Русский`, `Português (Brasil)`, `Polski`, `Türkçe`, and `فارسی` (RTL).
- 🌍 **HTTP Proxy & Offline Mode**: GitHub HTTP proxy support and automatic offline banner.

---

## ⬇️ Download

Download the latest release from [Releases](../../releases/latest):

- **Windows (portable)**: `LauncherVI.exe`
- **Windows (installer)**: `LauncherVI_<version>_x64-setup.exe`

### 🛡️ Antivirus False Positives

Unsigned or freshly compiled executables can occasionally trigger heuristic warnings. Always compare the **SHA-256** digest published on the release page. See [docs/FALSE-POSITIVES.md](docs/FALSE-POSITIVES.md).

---

## 🛠️ Features

<details>
<summary><strong>📚 Library, Filters &amp; Hardware Compatibility</strong></summary>

- **Unified Catalog**: community tracker feeds, personal Git repositories, precompiled ZIP archives, and auto-detected local folders.
- **Hardware Fit Checks**: inspects your GPU, RAM, VRAM, and CPU capabilities to highlight compatible builds.
- **Sort & Filters**: instant search, GPU filtering (**NVIDIA / AMD / Intel**), compatibility, favorites, watchlist, and custom builds.
- **Release Notes & Changes**: commit diffs between installed version and available update, with one-click `Rollback`.

</details>

<details>
<summary><strong>🎛️ Command Hub, SDK, Mods &amp; Addons</strong></summary>

- **Built-in Editors**: structured and raw editors for runtime settings (`settings.ini`, `victory-settings.txt`, etc.) and `bindings.ini`.
- **File & Script Inspector**: read `README.md`, `Cargo.toml`, scripts, and local executables directly.
- **Mods & Frameworks**: DLL/ASI management, `ViL-mods` community catalog, and 1-click installer for **VIper** and **ScriptHook VI**.
- **Toolchain & Runtime**: detection/installation of `Git`, `Rust`, `MSVC` (`winget` / `rustup-init.exe` fallback), recursive Git submodules, and optional runtime SDKs.

</details>

<details>
<summary><strong>🔧 Auto-Fixes, Shaders &amp; Saves</strong></summary>

- **Shader Warm-up**: pre-compile shader caches and pipelines before launching compatible builds.
- **Known Fixes (`known-problems/` & `start_fixes`)**: SHA-256 verified runtime helpers, missing file detection, cache cleanup, and post-crash recovery presets.
- **Graphics Presets**: `Fast`, `Balanced`, and `Max Quality` profiles (console target, render scale, memory).
- **Storage & Saves**: per-project disk usage breakdown (source, build, rollback, shader cache, saves), ZIP save import/export, and checkpoints.

</details>

<details>
<summary><strong>🤖 Developer Mode, CLI &amp; Agent Tools</strong></summary>

- **Developer Mode (`Settings › Developer`)**: full log retention, verbose/diagnostic builds, *Run in Console*, runtime checks, and developer kit.
- **Built-in CLI**: `LauncherVI cli <command>`.
- **Agent Tool (`scripts/vilauncher-agent.mjs`)**: read projects/logs, run *Fix & Verify*, and apply patches (opt-in write access + `--yes`).
- Full guide in [docs/DEVELOPER.md](docs/DEVELOPER.md).

</details>

---

## 📋 Requirements

- **Windows 10 or 11 (64-bit)** with **WebView2** (built into Windows 11, installed automatically otherwise).
- **Your own legal copy** of the game files required by your chosen community runtime.
- **To compile source builds**: `Git`, `Rust`, and Visual Studio C++ Build Tools (installable from the launcher).

---

## 📁 Data Folders

| Location | Contents |
| --- | --- |
| `%LOCALAPPDATA%\LauncherVI` | Repositories, compiled builds, shader caches, saves & profiles (`data/`), rollbacks, patches, logs, and `backgrounds/` |
| `%APPDATA%\LauncherVI\settings.json` | User settings, custom projects, and launch profiles |

*(Saves in `data/` are never deleted during updates, rollbacks, or cache cleanups.)*

---

## 🧱 Build from Source

Prerequisites: **Node.js 22+**, **pnpm 10+**, and **Rust stable** (+ Visual Studio C++ Build Tools).

```powershell
pnpm install --frozen-lockfile
pnpm tauri dev          # Development mode (hot reload)
pnpm tauri build        # Release build (portable .exe + NSIS installer)
```

Outputs:
- Portable: `src-tauri\target\release\LauncherVI.exe`
- Installer: `src-tauri\target\release\bundle\nsis\LauncherVI_<version>_x64-setup.exe`

### ✅ Run CI Checks Locally

```powershell
pnpm ci:check                              # install, typecheck, translations, vite build, cargo test
node scripts/ci.mjs --only typecheck,test  # fast subset
node scripts/ci.mjs --tauri --keep-going   # includes full Tauri build
```

---

## 🗂️ Project Structure

| Path | Role |
| --- | --- |
| [`src/`](src/) | React UI (TypeScript, Tailwind CSS) |
| [`src/dev/mock.ts`](src/dev/mock.ts) | Mock backend for browser development |
| [`src-tauri/`](src-tauri/) | Rust core (Tauri 2): catalog, Git/Cargo jobs, saves, presets, diagnostics |
| [`src-tauri/src/sdk.rs`](src-tauri/src/sdk.rs) | Command Hub & build settings / mods / saves management |
| [`src-tauri/src/brand.rs`](src-tauri/src/brand.rs) | Identity, links, folders, and catalog sources |
| [`src-tauri/src/platform/`](src-tauri/src/platform/) | Windows / macOS / Linux platform layers |
| [`scripts/`](scripts/) | CI checks (`ci.mjs`) and agent tool (`vilauncher-agent.mjs`) |

---

## 🙌 Contributors & Credits

- **Froizz7** — **LauncherVI** creator & maintainer (Simple & Advanced Mode, Command Hub / SDK, UI/UX, documentation)
- **Antigravity** (Google Deepmind AI assistant) — AI co-developer (Simple Mode features, Quick Setup, Command Hub multi-runtime support, dynamic backgrounds, mods & updater improvements)
- **dazacode & VIPortLive team** — **[VILauncher](https://github.com/dazacode/vilauncher)**
- **Zettrox & contributors** — **[Mandyhub](https://github.com/TheGameOnAddict/mandyhub-sinkfinger)**
- **ellion369** — VILauncher visual redesign
- **Dolo22** — macOS port
- **karrot0** — Linux support
- **TheGameOnAddict** — Save selector, checkpoints, presets, and build tracking
- **ySKELLETONX** — Brazilian Portuguese translation & executable renaming
- **akosd127** — Hungarian translation
- **neocromicon** — *What's new* project update notes
- **Matartos** — *Changes* tab & save protection
- **donpolloasd** — PS4 & PS5 controller support
- **Marvisak & contributors** — **VIctory**
- **PortWatch / VIPortLive** — Community project tracker
- Fonts: **Inter** & **Schibsted Grotesk** (SIL Open Font License), **Yellowtail** (Apache License 2.0), via Fontsource

---

## 📜 License

**GPL-3.0-or-later** — see [LICENSE](LICENSE), as well as [SECURITY.md](SECURITY.md), [CONTRIBUTING.md](CONTRIBUTING.md), and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Third-party components retain their respective licenses.
