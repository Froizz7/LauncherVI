## What's New in LauncherVI v2.9.1

- **Mods & Runner Tools**: moved Runner tools (MFG Unlocker, World Smith Trainer VI, Get DLSS/FSR files) to **Build › Mods**; catalog entries without a named DLL can no longer be installed.
- **Security & Robustness**:
  - Capped mod archive extraction (1 GiB total / per entry) and runner DLL downloads (64 MB) to prevent oversized/malformed archives.
  - Added GitHub SHA-256 verification for MFG Unlocker downloads when provided.
  - Skipped **Review before build** during bulk queue runs; unified mod error messages in English.
  - Completed security review across update rollback, archive extraction, save deletion, HTTPS links, download host filtering, CSP/Tauri permissions, and pad bridge.

**Full Changelog**: https://github.com/Froizz7/LauncherVI/compare/v2.9.0...v2.9.1
