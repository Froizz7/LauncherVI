## What's New in LauncherVI v2.4.2

### UI & Customization
- **Simple Mode Improvements**:
  - Moved the quick `Console / FPS / Skip intro` bar cleanly **below** the `Play` / `Versions` row so its position never shifts.
  - Added a divider in the sidebar separating installed builds from the community catalog.
  - Removed background blur and added **dynamic background auto-rotation** (`15s`, `30s`, `1 min`, `5 min`, or fixed) in **Settings → Appearance**.
- **Settings Cleanup**:
  - Simplified the interface mode selector (`Simple` / `Advanced`) and moved it into **Settings → Appearance**.
  - Simplified the **About** section and updated the launcher's logos and icons.
  - Removed duplicate right-side update popup toasts (kept the clean sidebar update card) and fixed the **Restart now** update button to respond immediately with a loading indicator and faster staging.

### Compatibility, Mods & Command Hub
- **`larp-amd` (`iceboerg00/larp-amd`) Support**: automatic detection as a Larp runtime, hardware compatibility entry, and full AMD/Larp options in the Command Hub (`LARP_HEAP_NONUNIFORM`, `LARP_VIEW_HEAP`, `LARP_HOST_MAX_WAVE`, `LARP_CPU_CORES`, `LARP_COMPILE_THREADS`, `LARP_DSP_GAIN`, `LARP_DSP_CONVOLVE`, `LARP_LEAVE_OUT`).
- **Modding Frameworks & Multi-Runtime Mods**:
  - Added 1-click installer for **VIper** and **ScriptHook VI** in the Mods tab.
  - Cleaned up **Settings → Mods** actions (`Refresh`, `Add mod`, `Open folder`).
- **Interactive Log Console**: send commands directly to a running process's `stdin` from the **Activity** log box.
- **Install Old Releases on Forgejo / Gitea / Codeberg**: the **Changes / Versions** tab now lists and installs previous releases from Forgejo/Gitea hosts (e.g. `git.gtahub.st`) in addition to GitHub.

### Repository
- Removed proprietary assets, simplified `README.md` in English, and updated contributor credits.
