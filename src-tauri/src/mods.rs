//! The mods folder of VIctory-NVIDIA (PR #1892, release v2026.11.29.01 on).
//!
//! At every start, `victory` loads each `*.dll` in `<home>\mods`, by name, before the title runs;
//! `<home>` is `VICTORY_HOME`, else `%LOCALAPPDATA%\victory` (the same home as the F1 menu's
//! `victory-settings.txt`). The folder is the runtime's, so it is shared by every build of it.
//! Here the player can see what is in it, add a DLL, turn one off (renamed to `<name>.dll.off`,
//! which the runtime does not load), turn it on again, or remove it. Mods load with
//! `LoadLibrary`, so the folder is a Windows one; elsewhere there is none.
//!
//! A mod is native code run inside the game with the player's rights. The launcher only moves
//! files: it never downloads a mod, and it never runs one itself.

use std::path::{Path, PathBuf};

/// The suffix a turned-off mod gets after `.dll`.
const OFF: &str = ".off";
/// Temporary suffix while Safe Launch suspends active mods for one run.
const SAFE_OFF: &str = ".safe";
const MANIFEST_FILE: &str = ".manifests.json";
const SCRIPTHOOK_TAG_FILE: &str = ".scripthook-tag";

#[derive(Clone, Debug, PartialEq, serde::Serialize)]
pub(crate) struct FileConflict {
    pub file: String,
    pub mods: Vec<String>,
    pub winner: String,
}

#[derive(Clone, Debug, Default, PartialEq, serde::Serialize)]
pub(crate) struct ModConflictReport {
    pub file_conflicts: Vec<FileConflict>,
    pub scripthook_warning: Option<String>,
}

/// Temporarily renames active mods to `.safe` for Safe Launch and restores them on drop.
pub(crate) struct SafeLaunchGuard {
    moved: Vec<(PathBuf, PathBuf)>,
}

impl Drop for SafeLaunchGuard {
    fn drop(&mut self) {
        for (original, backup) in self.moved.drain(..) {
            if backup.is_file() && !original.exists() {
                let _ = std::fs::rename(&backup, &original);
            }
        }
    }
}

/// Suspends every active `.dll`/`.asi` mod across all runtime mod folders until the returned guard drops.
pub(crate) fn safe_mode_suspend() -> SafeLaunchGuard {
    let mut moved = Vec::new();
    for id in ["victory", "darner", "larp"] {
        let Some(dir) = runtime_folder(Some(id)) else {
            continue;
        };
        let Ok(entries) = std::fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            if !entry.file_type().is_ok_and(|k| k.is_file()) {
                continue;
            }
            let name = entry.file_name().to_string_lossy().into_owned();
            if parse_name(&name).is_some_and(|(_, on)| on) {
                let orig = entry.path();
                let backup = dir.join(format!("{name}{SAFE_OFF}"));
                if !backup.exists() && std::fs::rename(&orig, &backup).is_ok() {
                    moved.push((orig, backup));
                }
            }
        }
    }
    SafeLaunchGuard { moved }
}

/// Restores any `.safe` mod files left behind if the launcher closed mid-Safe-Launch.
pub(crate) fn restore_safe_mode() {
    for id in ["victory", "darner", "larp"] {
        let Some(dir) = runtime_folder(Some(id)) else {
            continue;
        };
        let Ok(entries) = std::fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            if let Some(orig_name) = name.strip_suffix(SAFE_OFF) {
                let orig = dir.join(orig_name);
                if !orig.exists() {
                    let _ = std::fs::rename(entry.path(), orig);
                }
            }
        }
    }
}

/// One mod in the folder.
#[derive(Clone, Debug, PartialEq, serde::Serialize)]
pub(crate) struct Mod {
    /// The DLL's name as the runtime loads it (`example.dll`), also when it is off.
    pub file: String,
    /// Its name in the folder now (`example.dll`, or `example.dll.off` when off). The actions
    /// take it, so a mod that is there both on and off is two rows, each acting on its own file.
    pub entry: String,
    pub on: bool,
    pub bytes: u64,
}

#[derive(Clone, Debug, PartialEq, serde::Serialize)]
pub(crate) struct RuntimeMods {
    pub id: String,
    pub label: String,
    pub folder: String,
    pub items: Vec<Mod>,
}

/// The runtime's home: `VICTORY_HOME`, else `%LOCALAPPDATA%\victory`. None off Windows, in
/// tests (they never touch the player's own), and with neither variable.
pub(crate) fn victory_home() -> Option<PathBuf> {
    if cfg!(test) || !(cfg!(windows) || cfg!(target_os = "linux")) {
        return None;
    }
    std::env::var_os("VICTORY_HOME")
        .filter(|home| !home.is_empty())
        .map(PathBuf::from)
        .or_else(|| Some(crate::brand::local_base().join("victory")))
}

/// The mods folder (it may not exist yet).
pub(crate) fn folder() -> Option<PathBuf> {
    victory_home().map(|home| home.join("mods"))
}

pub(crate) fn runtime_folder(runtime: Option<&str>) -> Option<PathBuf> {
    if cfg!(test) || !(cfg!(windows) || cfg!(target_os = "linux")) {
        return None;
    }
    match runtime.unwrap_or("victory") {
        "victory" => folder(),
        "darner" => std::env::var_os("DARNER_HOME")
            .filter(|h| !h.is_empty())
            .map(PathBuf::from)
            .or_else(|| Some(crate::brand::local_base().join("darner")))
            .map(|h| h.join("mods")),
        "larp" => std::env::var_os("LARP_HOME")
            .filter(|h| !h.is_empty())
            .map(PathBuf::from)
            .or_else(|| Some(crate::brand::local_base().join("larp")))
            .map(|h| h.join("mods")),
        _ => None,
    }
}

pub(crate) fn runtime_mods_list() -> Vec<RuntimeMods> {
    [
        ("victory", "VIctory-NVIDIA"),
        ("darner", "Darner"),
        ("larp", "Larp (CNF)"),
    ]
    .into_iter()
    .filter_map(|(id, label)| {
        let dir = runtime_folder(Some(id))?;
        Some(RuntimeMods {
            id: id.to_owned(),
            label: label.to_owned(),
            folder: dir.display().to_string(),
            items: list(&dir),
        })
    })
    .collect()
}

/// Copies mod DLLs/ASIs not already present in `target_runtime` from the other runtimes.
pub(crate) fn sync_to(target_runtime: &str) -> Result<usize, String> {
    let dest = runtime_folder(Some(target_runtime))
        .ok_or_else(|| format!("Unsupported runtime: {target_runtime}"))?;
    let sources: Vec<PathBuf> = ["victory", "darner", "larp"]
        .into_iter()
        .filter(|id| *id != target_runtime)
        .filter_map(|id| runtime_folder(Some(id)))
        .collect();
    sync_dirs(&sources, &dest)
}

/// Copies mod DLLs/ASIs from `from_runtime` into `to_runtime` (skipping mods already present).
pub(crate) fn copy_between(from_runtime: &str, to_runtime: &str) -> Result<usize, String> {
    if from_runtime == to_runtime {
        return Ok(0);
    }
    let src = runtime_folder(Some(from_runtime))
        .ok_or_else(|| format!("Unsupported runtime: {from_runtime}"))?;
    let dest = runtime_folder(Some(to_runtime))
        .ok_or_else(|| format!("Unsupported runtime: {to_runtime}"))?;
    sync_dirs(&[src], &dest)
}

fn sync_dirs(sources: &[PathBuf], dest: &Path) -> Result<usize, String> {
    let mut copied = 0usize;
    for src_dir in sources {
        for m in list(src_dir) {
            if present(dest, &m.file) {
                continue;
            }
            std::fs::create_dir_all(dest)
                .map_err(|e| msg!("Could not make the mods folder: {e}"))?;
            let src_file = src_dir.join(&m.entry);
            let dst_file = dest.join(&m.entry);
            let file = &m.file;
            std::fs::copy(&src_file, &dst_file).map_err(|e| msg!("Could not copy {file}: {e}"))?;
            copied += 1;
        }
    }
    Ok(copied)
}

/// The DLL/ASI name of a folder entry, and whether it is on: `x.dll` on, `x.dll.off` off.
fn parse_name(name: &str) -> Option<(String, bool)> {
    let lower = name.to_ascii_lowercase();
    if (lower.ends_with(".dll") || lower.ends_with(".asi")) && name.len() > 4 {
        return Some((name.to_owned(), true));
    }
    if (lower.ends_with(".dll.off") || lower.ends_with(".asi.off")) && name.len() > 8 {
        return Some((name[..name.len() - OFF.len()].to_owned(), false));
    }
    None
}

/// Every mod in `dir`, by name (the order the runtime loads them in), the one on first when a
/// name is there twice. A folder that does not exist has none.
pub(crate) fn list(dir: &Path) -> Vec<Mod> {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return Vec::new();
    };
    let mut mods: Vec<Mod> = entries
        .flatten()
        .filter(|entry| entry.file_type().is_ok_and(|kind| kind.is_file()))
        .filter_map(|entry| {
            let name = entry.file_name().to_string_lossy().into_owned();
            let (file, on) = parse_name(&name)?;
            let bytes = entry.metadata().map(|m| m.len()).unwrap_or(0);
            Some(Mod {
                file,
                entry: name,
                on,
                bytes,
            })
        })
        .collect();
    mods.sort_by(|a, b| a.file.cmp(&b.file).then(b.on.cmp(&a.on)));
    mods
}

/// Orders `mods` by `order` (earliest entry = highest priority). Unlisted mods stay after, sorted alphabetically.
pub(crate) fn apply_order(mut mods: Vec<Mod>, order: &[String]) -> Vec<Mod> {
    if order.is_empty() {
        return mods;
    }
    let rank = |file: &str| -> usize {
        order
            .iter()
            .position(|o| o.eq_ignore_ascii_case(file))
            .unwrap_or(usize::MAX)
    };
    mods.sort_by(|a, b| {
        rank(&a.file)
            .cmp(&rank(&b.file))
            .then_with(|| a.file.cmp(&b.file))
            .then_with(|| b.on.cmp(&a.on))
    });
    mods
}

/// A plain file name of a DLL: no folder, no `..`, ends in `.dll`.
fn checked_name(file: &str) -> Result<&str, String> {
    let plain = !file.is_empty()
        && !file.contains(['/', '\\', ':'])
        && file != "."
        && file != ".."
        && Path::new(file).file_name().is_some_and(|name| name == file);
    let lower = file.to_ascii_lowercase();
    if !plain || !(lower.ends_with(".dll") || lower.ends_with(".asi")) || file.len() <= 4 {
        return Err(msg!("{file} is not the name of a mod DLL."));
    }
    Ok(file)
}

/// Whether a mod named `file` is in `dir`, on or off.
fn present(dir: &Path, file: &str) -> bool {
    dir.join(file).is_file() || dir.join(format!("{file}{OFF}")).is_file()
}

/// A folder entry the window names (`x.dll` or `x.dll.off`): its DLL name, whether it is on,
/// and its path. Err for a name with a folder in it, another kind of file, or one not there.
fn checked_entry(dir: &Path, entry: &str) -> Result<(String, bool, PathBuf), String> {
    let parsed = parse_name(entry).filter(|(file, _)| checked_name(file).is_ok());
    let Some((file, on)) = parsed else {
        return Err(msg!("{file} is not the name of a mod DLL.", file = entry));
    };
    let path = dir.join(entry);
    if !path.is_file() {
        return Err(msg!("The mod {file} is not in the mods folder."));
    }
    Ok((file, on, path))
}

/// Turns the mod at folder entry `entry` on or off. Nothing changes when it already is.
pub(crate) fn set_on(dir: &Path, entry: &str, on: bool) -> Result<(), String> {
    let (file, is_on, path) = checked_entry(dir, entry)?;
    if is_on == on {
        return Ok(());
    }
    let to = if on {
        dir.join(&file)
    } else {
        dir.join(format!("{file}{OFF}"))
    };
    if to.exists() {
        return Err(msg!(
            "{file} is in the mods folder twice (on and off): remove one."
        ));
    }
    std::fs::rename(&path, &to).map_err(|e| msg!("Could not rename {file}: {e}"))
}

/// Copies the DLL at `source` into `dir`, on. Refuses another file kind, and a name already
/// there (on or off), so a mod is never overwritten. Returns the name it has there.
pub(crate) fn add(dir: &Path, source: &Path) -> Result<String, String> {
    let file = source
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default();
    checked_name(&file)?;
    if !source.is_file() {
        return Err(msg!("{file} is not a file."));
    }
    if crate::build_zip::is_archive(source) {
        std::fs::create_dir_all(dir).map_err(|e| msg!("Could not make the mods folder: {e}"))?;
        let before = snapshot_rel_files(dir);
        let count = crate::build_zip::unpack_archive_raw(source, dir)?;
        if count == 0 {
            return Err(format!("Archive {file} is empty."));
        }
        let after = snapshot_rel_files(dir);
        let added_files: Vec<String> = after.difference(&before).cloned().collect();
        if !added_files.is_empty() {
            record_manifest(dir, &file, &added_files);
        }
        return Ok(format!("{file} ({count} files)"));
    }
    if present(dir, &file) {
        return Err(msg!("A mod named {file} is already in the mods folder."));
    }
    std::fs::create_dir_all(dir).map_err(|e| msg!("Could not make the mods folder: {e}"))?;
    std::fs::copy(source, dir.join(&file)).map_err(|e| msg!("Could not copy {file}: {e}"))?;
    Ok(file)
}

/// Deletes the folder entry `entry` (a mod, on or off) from `dir`.
pub(crate) fn remove(dir: &Path, entry: &str) -> Result<(), String> {
    let (file, _, path) = checked_entry(dir, entry)?;
    std::fs::remove_file(&path).map_err(|e| msg!("Could not remove {file}: {e}"))
}

#[derive(Clone, Debug, serde::Serialize)]
pub(crate) struct FrameworkInstall {
    pub framework: String,
    pub tag: String,
    pub dest: String,
    pub files: usize,
}

/// The most a downloaded framework or runner tool may write: a release of a few DLLs is far
/// below this; a ZIP that expands past it is not unpacked (a full disk could corrupt saves).
const MAX_EXTRACTED: u64 = 1024 * 1024 * 1024;
/// The most one downloaded DLL may be (MFG Unlocker, World Smith).
const MAX_TOOL_DLL: u64 = 64 * 1024 * 1024;

/// Downloads a runner tool or modding framework into `dest_dir`:
/// - `viper` or `scripthook-vi`: the latest GitHub release ZIP of the framework;
/// - `mfg-unlocker`: `MFGUnlocker.dll` from dashdogy/MFG-Unlocker's newest release;
/// - `worldsmith-trainer`: `worldsmith.dll` from WorldSmith/WorldSmithTrainerVI's newest release.
pub(crate) fn install_framework(
    framework: &str,
    dest_dir: &Path,
) -> Result<FrameworkInstall, String> {
    match framework {
        "mfg-unlocker" => return install_mfg_unlocker(dest_dir),
        "worldsmith-trainer" => return install_worldsmith_trainer(dest_dir),
        _ => {}
    }
    let (repo, label) = match framework {
        "viper" => ("viper-community/viper", "VIper"),
        "scripthook-vi" => ("modpapi/scripthook-vi", "ScriptHook VI"),
        _ => return Err(format!("Unsupported modding framework: {framework}")),
    };
    let api_url = format!("https://api.github.com/repos/{repo}/releases/latest");
    let raw = crate::github::get(&api_url, 2 * 1024 * 1024).map_err(|e| match e {
        crate::github::Error::Status(404) => format!(
            "{label} has no release ZIP on github.com/{repo} yet (it must be built by hand)."
        ),
        other => format!("Could not check {label}'s release: {other:?}"),
    })?;
    let json: serde_json::Value =
        serde_json::from_slice(&raw).map_err(|e| format!("Invalid GitHub JSON: {e}"))?;
    let tag = json["tag_name"].as_str().unwrap_or("latest").to_owned();
    let assets = json["assets"]
        .as_array()
        .ok_or_else(|| format!("No release assets found for {label}."))?;
    let is_win_zip = |name: &str| {
        let low = name.to_ascii_lowercase();
        low.ends_with(".zip")
            && !low.contains("linux")
            && !low.contains("macos")
            && !low.contains("ps5")
    };
    let chosen = assets
        .iter()
        .filter_map(|a| Some((a["name"].as_str()?, a["browser_download_url"].as_str()?)))
        .find(|(n, _)| {
            let low = n.to_ascii_lowercase();
            is_win_zip(n) && (low.contains("win") || low.contains("x64") || low.contains("pc"))
        })
        .or_else(|| {
            assets
                .iter()
                .filter_map(|a| Some((a["name"].as_str()?, a["browser_download_url"].as_str()?)))
                .find(|(n, _)| is_win_zip(n))
        })
        .ok_or_else(|| format!("No Windows .zip asset found in {label} {tag}."))?;

    let resp = crate::download::agent()
        .get(chosen.1)
        .call()
        .map_err(|e| format!("Download failed for {label}: {e}"))?;
    let mut zip_bytes = Vec::new();
    use std::io::Read as _;
    resp.into_reader()
        .take(256 * 1024 * 1024)
        .read_to_end(&mut zip_bytes)
        .map_err(|e| format!("Could not read {label} archive: {e}"))?;

    let mut archive = zip::ZipArchive::new(std::io::Cursor::new(zip_bytes))
        .map_err(|e| format!("Invalid {label} ZIP archive: {e}"))?;
    std::fs::create_dir_all(dest_dir)
        .map_err(|e| format!("Could not create {}: {e}", dest_dir.display()))?;

    // The archive's own sizes are checked before anything is written; a ZIP that lies about
    // them is stopped again while it is read (the `take` below).
    let planned: u64 = (0..archive.len())
        .map(|i| archive.by_index(i).map(|entry| entry.size()).unwrap_or(0))
        .fold(0u64, u64::saturating_add);
    if planned > MAX_EXTRACTED {
        return Err(format!(
            "The {label} archive expands to more than 1 GiB: nothing was extracted."
        ));
    }
    let mut remaining = MAX_EXTRACTED;
    let mut files = 0usize;
    for i in 0..archive.len() {
        let mut entry = archive
            .by_index(i)
            .map_err(|e| format!("ZIP entry error: {e}"))?;
        let Some(rel) = entry.enclosed_name().map(|p| p.to_path_buf()) else {
            continue;
        };
        let out = dest_dir.join(rel);
        if entry.is_dir() {
            let _ = std::fs::create_dir_all(&out);
            continue;
        }
        if let Some(parent) = out.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let mut f = std::fs::File::create(&out)
            .map_err(|e| format!("Could not write {}: {e}", out.display()))?;
        let written = std::io::copy(&mut std::io::Read::take(&mut entry, remaining + 1), &mut f)
            .map_err(|e| format!("Could not extract {}: {e}", out.display()))?;
        remaining = remaining.checked_sub(written).ok_or_else(|| {
            format!("The {label} archive expands to more than 1 GiB: extraction stopped.")
        })?;
        files += 1;
    }

    if framework == "scripthook-vi" {
        let _ = std::fs::write(dest_dir.join(SCRIPTHOOK_TAG_FILE), tag.as_bytes());
    }

    Ok(FrameworkInstall {
        framework: framework.to_owned(),
        tag,
        dest: dest_dir.display().to_string(),
        files,
    })
}

/// The release API of MFG Unlocker (dashdogy/MFG-Unlocker): the newest release.
const MFG_API: &str = "https://api.github.com/repos/dashdogy/MFG-Unlocker/releases/latest";
const MFG_DLL: &str = "MFGUnlocker.dll";
/// The release API of World Smith Trainer VI (a Gitea host, not GitHub).
const WORLDSMITH_API: &str =
    "https://git.gtahub.st/api/v1/repos/WorldSmith/WorldSmithTrainerVI/releases/latest";
const WORLDSMITH_DLL: &str = "worldsmith.dll";

/// Downloads `MFGUnlocker.dll` from the newest MFG Unlocker release ZIP into `dest_dir`.
fn install_mfg_unlocker(dest_dir: &Path) -> Result<FrameworkInstall, String> {
    use std::io::Read as _;

    let raw = crate::github::get(MFG_API, 2 * 1024 * 1024)
        .map_err(|e| format!("Could not read the MFG Unlocker release: {e:?}"))?;
    let json: serde_json::Value =
        serde_json::from_slice(&raw).map_err(|e| format!("Invalid MFG Unlocker JSON: {e}"))?;
    let tag = json["tag_name"].as_str().unwrap_or("latest").to_owned();
    let asset = json["assets"]
        .as_array()
        .into_iter()
        .flatten()
        .find(|a| {
            a["name"].as_str().is_some_and(|name| {
                let low = name.to_ascii_lowercase();
                low.starts_with("mfgunlocker") && low.ends_with(".zip")
            })
        })
        .ok_or_else(|| format!("No MFGUnlocker .zip asset found in release {tag}."))?;
    let url = asset["browser_download_url"]
        .as_str()
        .ok_or_else(|| format!("The MFG Unlocker asset in release {tag} has no download link."))?;
    // GitHub records the asset's SHA-256: it is checked when it is there.
    let digest = asset["digest"]
        .as_str()
        .and_then(|digest| digest.strip_prefix("sha256:"))
        .map(str::to_owned);
    let mut zip_bytes = Vec::new();
    crate::download::agent()
        .get(url)
        .call()
        .map_err(|e| format!("Download failed for MFG Unlocker: {e}"))?
        .into_reader()
        .take(MAX_TOOL_DLL)
        .read_to_end(&mut zip_bytes)
        .map_err(|e| format!("Could not read the MFG Unlocker archive: {e}"))?;
    if let Some(digest) = digest {
        if !sha256_hex(&zip_bytes).eq_ignore_ascii_case(&digest) {
            return Err(
                "The MFG Unlocker download does not match GitHub's SHA-256: nothing was kept."
                    .to_owned(),
            );
        }
    }
    let dll = zip_member(zip_bytes, MFG_DLL)?;
    keep_dll(dest_dir, MFG_DLL, &dll)?;
    Ok(FrameworkInstall {
        framework: "mfg-unlocker".to_owned(),
        tag,
        dest: dest_dir.display().to_string(),
        files: 1,
    })
}

/// Downloads `worldsmith.dll` from the newest World Smith Trainer VI release into `dest_dir`.
fn install_worldsmith_trainer(dest_dir: &Path) -> Result<FrameworkInstall, String> {
    use std::io::Read as _;

    let mut raw = Vec::new();
    crate::download::agent()
        .get(WORLDSMITH_API)
        .call()
        .map_err(|e| format!("Could not read the World Smith Trainer VI release: {e}"))?
        .into_reader()
        .take(2 * 1024 * 1024)
        .read_to_end(&mut raw)
        .map_err(|e| format!("Could not read the World Smith Trainer VI release: {e}"))?;
    let json: serde_json::Value =
        serde_json::from_slice(&raw).map_err(|e| format!("Invalid World Smith JSON: {e}"))?;
    let tag = json["tag_name"].as_str().unwrap_or("latest").to_owned();
    let url = json["assets"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|a| Some((a["name"].as_str()?, a["browser_download_url"].as_str()?)))
        .find(|(name, _)| name.eq_ignore_ascii_case(WORLDSMITH_DLL))
        .map(|(_, url)| url.to_owned())
        .ok_or_else(|| format!("The World Smith release {tag} has no {WORLDSMITH_DLL}."))?;
    let mut dll = Vec::new();
    crate::download::agent()
        .get(&url)
        .call()
        .map_err(|e| format!("Download failed for World Smith Trainer VI: {e}"))?
        .into_reader()
        .take(64 * 1024 * 1024)
        .read_to_end(&mut dll)
        .map_err(|e| format!("Could not read {WORLDSMITH_DLL}: {e}"))?;
    keep_dll(dest_dir, WORLDSMITH_DLL, &dll)?;
    Ok(FrameworkInstall {
        framework: "worldsmith-trainer".to_owned(),
        tag,
        dest: dest_dir.display().to_string(),
        files: 1,
    })
}

/// The bytes of `wanted` in a ZIP, at any folder depth (matched by its base name, ignoring
/// case), or why it is not there.
fn zip_member(zip_bytes: Vec<u8>, wanted: &str) -> Result<Vec<u8>, String> {
    use std::io::Read as _;

    let mut archive = zip::ZipArchive::new(std::io::Cursor::new(zip_bytes))
        .map_err(|e| format!("Invalid ZIP holding {wanted}: {e}"))?;
    let index = (0..archive.len())
        .find(|i| {
            archive.by_index(*i).ok().is_some_and(|entry| {
                entry.name().is_ok_and(|name| {
                    name.replace('\\', "/")
                        .rsplit('/')
                        .next()
                        .is_some_and(|file| file.eq_ignore_ascii_case(wanted))
                })
            })
        })
        .ok_or_else(|| format!("The ZIP has no {wanted}."))?;
    let mut entry = archive.by_index(index).map_err(|e| e.to_string())?;
    let mut bytes = Vec::new();
    entry
        .by_ref()
        .take(MAX_TOOL_DLL + 1)
        .read_to_end(&mut bytes)
        .map_err(|e| format!("Could not read {wanted}: {e}"))?;
    if bytes.len() as u64 > MAX_TOOL_DLL {
        return Err(format!(
            "{wanted} in the ZIP is larger than 64 MB: nothing was kept."
        ));
    }
    Ok(bytes)
}

/// A byte string's SHA-256, in lower-case hex.
fn sha256_hex(bytes: &[u8]) -> String {
    ring::digest::digest(&ring::digest::SHA256, bytes)
        .as_ref()
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

/// Writes a Windows DLL into `dest_dir` under its own name, after checking it is one.
fn keep_dll(dest_dir: &Path, name: &str, bytes: &[u8]) -> Result<(), String> {
    if bytes.len() < 2 || &bytes[..2] != b"MZ" {
        return Err(msg!("{name} is not a Windows DLL."));
    }
    std::fs::create_dir_all(dest_dir)
        .map_err(|e| format!("Could not create {}: {e}", dest_dir.display()))?;
    std::fs::write(dest_dir.join(name), bytes).map_err(|e| format!("Could not write {name}: {e}"))
}

/// Downloads and installs one or all mods from `Froizz7/mod-launchervi` into `dest_dir`.
/// Checks GitHub Releases first, then falls back to the latest `main` CI artifact.
pub(crate) fn install_launchervi_mods(
    dest_dir: &Path,
    file_filter: Option<&str>,
) -> Result<Vec<String>, String> {
    use std::io::Read as _;

    let zip_url = crate::github::get(
        "https://api.github.com/repos/Froizz7/mod-launchervi/releases/latest",
        2 * 1024 * 1024,
    )
    .ok()
    .and_then(|raw| serde_json::from_slice::<serde_json::Value>(&raw).ok())
    .and_then(|json| {
        let assets = json["assets"].as_array()?;
        assets
            .iter()
            .filter_map(|a| Some((a["name"].as_str()?, a["browser_download_url"].as_str()?)))
            .find(|(name, _)| name.to_ascii_lowercase().ends_with(".zip"))
            .map(|(_, url)| url.to_owned())
    })
    .unwrap_or_else(|| crate::brand::MOD_LAUNCHERVI_ARTIFACT.to_owned());

    let resp = crate::download::agent()
        .get(&zip_url)
        .call()
        .map_err(|e| format!("Download from GitHub failed: {e}"))?;
    let mut zip_bytes = Vec::new();
    resp.into_reader()
        .take(128 * 1024 * 1024)
        .read_to_end(&mut zip_bytes)
        .map_err(|e| format!("Could not read the mods archive: {e}"))?;

    let mut archive = zip::ZipArchive::new(std::io::Cursor::new(zip_bytes))
        .map_err(|e| format!("Invalid mods ZIP archive: {e}"))?;
    std::fs::create_dir_all(dest_dir)
        .map_err(|e| format!("Could not create {}: {e}", dest_dir.display()))?;

    let mut remaining = MAX_EXTRACTED;
    let mut installed = Vec::new();
    for i in 0..archive.len() {
        let mut entry = archive
            .by_index(i)
            .map_err(|e| format!("ZIP entry error: {e}"))?;
        if entry.is_dir() {
            continue;
        }
        let Some(name) = entry
            .enclosed_name()
            .and_then(|p| p.file_name().map(|n| n.to_string_lossy().into_owned()))
        else {
            continue;
        };
        let low = name.to_ascii_lowercase();
        let wanted = match file_filter {
            Some(target) => low == target.to_ascii_lowercase(),
            None => low.ends_with(".dll"),
        };
        if !wanted {
            continue;
        }
        let out = dest_dir.join(&name);
        let mut f = std::fs::File::create(&out)
            .map_err(|e| format!("Could not write {}: {e}", out.display()))?;
        let written = std::io::copy(&mut std::io::Read::take(&mut entry, remaining + 1), &mut f)
            .map_err(|e| format!("Could not extract {}: {e}", out.display()))?;
        remaining = remaining.checked_sub(written).ok_or_else(|| {
            "The mods archive expands to more than 1 GiB: extraction stopped.".to_owned()
        })?;
        let off = dest_dir.join(format!("{name}{OFF}"));
        if off.is_file() {
            let _ = std::fs::remove_file(off);
        }
        installed.push(name);
    }

    if installed.is_empty() {
        return Err(match file_filter {
            Some(target) => format!("{target} is not in the GitHub archive."),
            None => "No .dll file was found in the GitHub archive.".to_owned(),
        });
    }
    Ok(installed)
}

fn snapshot_rel_files(root: &Path) -> std::collections::BTreeSet<String> {
    let mut out = std::collections::BTreeSet::new();
    let mut stack = vec![root.to_path_buf()];
    while let Some(dir) = stack.pop() {
        let Ok(entries) = std::fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                stack.push(path);
            } else if path.is_file() {
                if let Ok(rel) = path.strip_prefix(root) {
                    let s = rel.to_string_lossy().replace('\\', "/");
                    if s != MANIFEST_FILE && s != SCRIPTHOOK_TAG_FILE {
                        out.insert(s);
                    }
                }
            }
        }
    }
    out
}

fn load_manifests(dir: &Path) -> std::collections::BTreeMap<String, Vec<String>> {
    std::fs::read_to_string(dir.join(MANIFEST_FILE))
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn record_manifest(dir: &Path, mod_name: &str, files: &[String]) {
    let mut map = load_manifests(dir);
    map.insert(mod_name.to_owned(), files.to_vec());
    if let Ok(json) = serde_json::to_string_pretty(&map) {
        let _ = std::fs::write(dir.join(MANIFEST_FILE), json);
    }
}

/// Checks for overlapping files between enabled mods (using `.manifests.json` and duplicate DLL/ASI stems)
/// and warns if `ScriptHookVI.dll` appears older than the selected build by >30 days.
pub(crate) fn detect_conflicts(
    runtime_dir: &Path,
    target_dir: Option<&Path>,
    build_built_ms: Option<u64>,
    order: &[String],
) -> ModConflictReport {
    let mut report = ModConflictReport::default();
    let enabled: Vec<Mod> = apply_order(list(runtime_dir), order)
        .into_iter()
        .filter(|m| m.on)
        .collect();

    // 1) Overlapping files from archive manifests (mods/<name> -> relative paths)
    let manifests = load_manifests(runtime_dir);
    let mut by_file: std::collections::BTreeMap<String, Vec<String>> =
        std::collections::BTreeMap::new();
    for (mod_name, files) in &manifests {
        for f in files {
            by_file
                .entry(f.to_ascii_lowercase())
                .or_default()
                .push(mod_name.clone());
        }
    }

    // 2) Same-stem DLL/ASI conflicts among enabled mods (e.g. modA.dll + modA.asi)
    let mut by_stem: std::collections::BTreeMap<String, Vec<String>> =
        std::collections::BTreeMap::new();
    for m in &enabled {
        let stem = Path::new(&m.file)
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or(&m.file)
            .to_ascii_lowercase();
        by_stem.entry(stem).or_default().push(m.file.clone());
    }
    for (stem, mods_list) in by_stem {
        if mods_list.len() > 1 {
            by_file.insert(format!("{stem}.*"), mods_list);
        }
    }

    let rank = |name: &str| -> usize {
        order
            .iter()
            .position(|o| o.eq_ignore_ascii_case(name))
            .unwrap_or(usize::MAX)
    };
    for (file, mut mods_list) in by_file {
        mods_list.sort_by(|a, b| rank(a).cmp(&rank(b)).then_with(|| a.cmp(b)));
        mods_list.dedup();
        if mods_list.len() > 1 {
            let winner = mods_list[0].clone();
            report.file_conflicts.push(FileConflict {
                file,
                mods: mods_list,
                winner,
            });
        }
    }

    // 3) ScriptHook VI version/age check against the selected build
    let mut scripthook_path = [runtime_dir].into_iter().chain(target_dir).find_map(|d| {
        let p = d.join("ScriptHookVI.dll");
        p.is_file().then_some(p)
    });
    if scripthook_path.is_none() {
        scripthook_path = enabled
            .iter()
            .find(|m| m.file.to_ascii_lowercase().contains("scripthook"))
            .map(|m| runtime_dir.join(&m.entry));
    }
    if let (Some(sh_path), Some(build_ms)) = (scripthook_path, build_built_ms) {
        if let Ok(meta) = std::fs::metadata(&sh_path) {
            if let Ok(mtime) = meta.modified() {
                if let Ok(dur) = mtime.duration_since(std::time::UNIX_EPOCH) {
                    let sh_ms = dur.as_millis() as u64;
                    let thirty_days_ms = 30u64 * 24 * 3600 * 1000;
                    if build_ms > sh_ms.saturating_add(thirty_days_ms) {
                        let tag = sh_path
                            .parent()
                            .and_then(|p| std::fs::read_to_string(p.join(SCRIPTHOOK_TAG_FILE)).ok())
                            .map(|t| format!(" ({})", t.trim()))
                            .unwrap_or_default();
                        report.scripthook_warning = Some(format!(
                            "ScriptHookVI.dll{tag} appears older than this build by more than 30 days and may crash or fail to hook."
                        ));
                    }
                }
            }
        }
    }

    report
}

fn checked_mod_id(mod_id: &str) -> Result<&str, String> {
    if mod_id.is_empty()
        || !mod_id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
    {
        return Err(format!("Invalid mod id: {mod_id}"));
    }
    Ok(mod_id)
}

/// Reads `key=value` entries from `<dir>/<mod_id>.cfg` (matching `vi-mod-sdk`).
pub(crate) fn read_mod_config(
    dir: &Path,
    mod_id: &str,
) -> Result<std::collections::BTreeMap<String, String>, String> {
    let id = checked_mod_id(mod_id)?;
    let path = dir.join(format!("{id}.cfg"));
    let Ok(raw) = std::fs::read_to_string(path) else {
        return Ok(Default::default());
    };
    let mut map = std::collections::BTreeMap::new();
    for line in raw.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        if let Some((k, v)) = trimmed.split_once('=') {
            map.insert(k.trim().to_owned(), v.trim().to_owned());
        }
    }
    Ok(map)
}

/// Writes `key=value` entries to `<dir>/<mod_id>.cfg` (matching `vi-mod-sdk`).
pub(crate) fn write_mod_config(
    dir: &Path,
    mod_id: &str,
    values: &std::collections::BTreeMap<String, String>,
) -> Result<(), String> {
    let id = checked_mod_id(mod_id)?;
    std::fs::create_dir_all(dir).map_err(|e| msg!("Could not make the mods folder: {e}"))?;
    let mut out = String::new();
    for (k, v) in values {
        let key = k.trim();
        let val = v.trim();
        if !key.is_empty() && !key.contains(['\r', '\n', '=']) && !val.contains(['\r', '\n']) {
            out.push_str(key);
            out.push('=');
            out.push_str(val);
            out.push('\n');
        }
    }
    std::fs::write(dir.join(format!("{id}.cfg")), out)
        .map_err(|e| format!("Could not save {id}.cfg: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp(name: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("vilauncher-mods-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn one(file: &str, entry: &str, on: bool, bytes: u64) -> Mod {
        Mod {
            file: file.into(),
            entry: entry.into(),
            on,
            bytes,
        }
    }

    #[test]
    fn lists_on_and_off_mods_by_name_and_nothing_else() {
        let dir = temp("list");
        std::fs::write(dir.join("b.dll"), b"bb").unwrap();
        std::fs::write(dir.join("A.DLL.off"), b"a").unwrap();
        std::fs::write(dir.join("notes.txt"), b"").unwrap();
        std::fs::write(dir.join(".dll"), b"").unwrap();
        std::fs::create_dir(dir.join("folder.dll")).unwrap();
        assert_eq!(
            list(&dir),
            vec![
                one("A.DLL", "A.DLL.off", false, 1),
                one("b.dll", "b.dll", true, 2)
            ]
        );
        assert!(list(&dir.join("missing")).is_empty());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn turning_off_renames_so_the_runtime_skips_it_and_on_brings_it_back() {
        let dir = temp("toggle");
        std::fs::write(dir.join("x.dll"), b"x").unwrap();
        set_on(&dir, "x.dll", false).unwrap();
        assert!(!dir.join("x.dll").exists() && dir.join("x.dll.off").is_file());
        // The runtime loads files whose extension is dll: this one's is "off".
        assert_eq!(Path::new("x.dll.off").extension().unwrap(), "off");
        set_on(&dir, "x.dll.off", false).unwrap();
        set_on(&dir, "x.dll.off", true).unwrap();
        assert!(dir.join("x.dll").is_file() && !dir.join("x.dll.off").exists());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_mod_there_on_and_off_is_two_rows_each_acting_on_its_own_file() {
        let dir = temp("twice");
        std::fs::write(dir.join("x.dll"), b"new").unwrap();
        std::fs::write(dir.join("x.dll.off"), b"old").unwrap();
        let rows = list(&dir);
        assert_eq!(
            rows,
            vec![
                one("x.dll", "x.dll", true, 3),
                one("x.dll", "x.dll.off", false, 3)
            ]
        );
        // Neither copy overwrites the other.
        assert!(set_on(&dir, "x.dll.off", true).is_err());
        assert!(set_on(&dir, "x.dll", false).is_err());
        // Removing the off row removes the off copy, never the one that loads.
        remove(&dir, "x.dll.off").unwrap();
        assert_eq!(std::fs::read(dir.join("x.dll")).unwrap(), b"new");
        assert!(!dir.join("x.dll.off").exists());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn adds_a_dll_without_overwriting_and_removes_it() {
        let dir = temp("add");
        let from = temp("add-source");
        std::fs::write(from.join("m.dll"), b"mod").unwrap();
        std::fs::write(from.join("m.exe"), b"no").unwrap();
        let mods = dir.join("mods");
        assert_eq!(add(&mods, &from.join("m.dll")).unwrap(), "m.dll");
        assert_eq!(std::fs::read(mods.join("m.dll")).unwrap(), b"mod");
        assert!(add(&mods, &from.join("m.dll")).is_err(), "already there");
        set_on(&mods, "m.dll", false).unwrap();
        assert!(
            add(&mods, &from.join("m.dll")).is_err(),
            "already there, off"
        );
        assert!(add(&mods, &from.join("m.exe")).is_err(), "not a DLL");
        remove(&mods, "m.dll.off").unwrap();
        assert!(list(&mods).is_empty());
        assert!(remove(&mods, "m.dll").is_err());
        std::fs::remove_dir_all(dir).unwrap();
        std::fs::remove_dir_all(from).unwrap();
    }

    #[test]
    fn names_with_folders_are_refused() {
        let dir = temp("names");
        std::fs::create_dir(dir.join("sub")).unwrap();
        std::fs::write(dir.join("sub").join("x.dll"), b"x").unwrap();
        for bad in [
            "../x.dll",
            "sub/x.dll",
            "sub\\x.dll",
            "C:x.dll",
            "x.exe",
            ".dll",
            ".dll.off",
            "",
        ] {
            assert!(set_on(&dir, bad, false).is_err(), "{bad}");
            assert!(remove(&dir, bad).is_err(), "{bad}");
        }
        assert!(dir.join("sub").join("x.dll").is_file());
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn tests_never_see_the_players_own_folder() {
        assert!(folder().is_none());
    }

    #[test]
    fn load_order_places_listed_mods_first_and_detects_conflicts() {
        let dir = temp("conflicts");
        std::fs::write(dir.join("alpha.dll"), b"1").unwrap();
        std::fs::write(dir.join("alpha.asi"), b"2").unwrap();
        std::fs::write(dir.join("zeta.dll"), b"3").unwrap();
        record_manifest(&dir, "mod_a.zip", &["scripts/menu.ini".into()]);
        record_manifest(&dir, "mod_b.zip", &["scripts/menu.ini".into()]);

        let order = vec!["zeta.dll".into(), "mod_b.zip".into(), "alpha.asi".into()];
        let ordered = apply_order(list(&dir), &order);
        assert_eq!(ordered[0].file, "zeta.dll");
        assert_eq!(ordered[1].file, "alpha.asi");

        let report = detect_conflicts(&dir, None, None, &order);
        assert_eq!(report.file_conflicts.len(), 2);
        let menu_conflict = report
            .file_conflicts
            .iter()
            .find(|c| c.file == "scripts/menu.ini")
            .unwrap();
        assert_eq!(menu_conflict.winner, "mod_b.zip");
        let stem_conflict = report
            .file_conflicts
            .iter()
            .find(|c| c.file == "alpha.*")
            .unwrap();
        assert_eq!(stem_conflict.winner, "alpha.asi");
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_zip_member_is_found_at_any_depth_and_case() {
        use std::io::Write as _;

        let mut writer = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
        let options = zip::write::SimpleFileOptions::default();
        writer.start_file("readme.txt", options).unwrap();
        writer.write_all(b"hi").unwrap();
        writer
            .start_file("bin/x64/mfgunlocker.DLL", options)
            .unwrap();
        writer.write_all(b"MZ mod").unwrap();
        let bytes = writer.finish().unwrap().into_inner();
        assert_eq!(
            zip_member(bytes.clone(), "MFGUnlocker.dll").unwrap(),
            b"MZ mod"
        );
        assert!(zip_member(bytes, "missing.dll").is_err());
    }

    #[test]
    fn mod_config_roundtrips_and_rejects_bad_ids() {
        let dir = temp("cfg");
        let mut map = std::collections::BTreeMap::new();
        map.insert("wheel_degrees".into(), "900".into());
        map.insert("deadzone".into(), "0.02".into());
        write_mod_config(&dir, "g920-wheel", &map).unwrap();
        let loaded = read_mod_config(&dir, "g920-wheel").unwrap();
        assert_eq!(loaded.get("wheel_degrees").map(String::as_str), Some("900"));
        assert!(read_mod_config(&dir, "../evil").is_err());
        std::fs::remove_dir_all(dir).unwrap();
    }
}
