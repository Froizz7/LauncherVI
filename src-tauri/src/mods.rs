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

fn sync_dirs(sources: &[PathBuf], dest: &Path) -> Result<usize, String> {
    let mut copied = 0usize;
    for src_dir in sources {
        for m in list(src_dir) {
            if present(dest, &m.file) {
                continue;
            }
            std::fs::create_dir_all(dest).map_err(|e| msg!("Could not make the mods folder: {e}"))?;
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
        let count = crate::build_zip::unpack_archive_raw(source, dir)?;
        if count == 0 {
            return Err(format!("Archive {file} is empty."));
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

/// Downloads and extracts the latest GitHub release ZIP of a modding framework
/// (`viper` or `scripthook-vi`) into `dest_dir`.
pub(crate) fn install_framework(
    framework: &str,
    dest_dir: &Path,
) -> Result<FrameworkInstall, String> {
    let (repo, label) = match framework {
        "viper" => ("viper-community/viper", "VIper"),
        "scripthook-vi" => ("modpapi/scripthook-vi", "ScriptHook VI"),
        _ => return Err(format!("Unsupported modding framework: {framework}")),
    };
    let api_url = format!("https://api.github.com/repos/{repo}/releases/latest");
    let raw = crate::github::get(&api_url, 2 * 1024 * 1024).map_err(|e| match e {
        crate::github::Error::Status(404) => format!(
            "{label} n'a pas encore de release ZIP publiée sur github.com/{repo} (compilation manuelle requise)."
        ),
        other => format!("Impossible de vérifier la release de {label} : {other:?}"),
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
        std::io::copy(&mut entry, &mut f)
            .map_err(|e| format!("Could not extract {}: {e}", out.display()))?;
        files += 1;
    }

    Ok(FrameworkInstall {
        framework: framework.to_owned(),
        tag,
        dest: dest_dir.display().to_string(),
        files,
    })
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
}
