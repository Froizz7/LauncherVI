//! Install, cache and saves folders, and moving folders around.

use super::*;

/// The install folder the player chose, if any.
pub(crate) static INSTALL_DIR: Mutex<Option<PathBuf>> = Mutex::new(None);

pub(crate) fn set_install_dir(dir: &str) {
    let d = dir.trim();
    *INSTALL_DIR.lock().unwrap() = (!d.is_empty()).then(|| PathBuf::from(d));
}

/// The shader cache folder the player chose, if any (Settings: Shader cache folder).
pub(crate) static CACHE_DIR: Mutex<Option<PathBuf>> = Mutex::new(None);
/// The shared saves folder the player chose, if any (Settings: Saves folder).
pub(crate) static SAVES_DIR: Mutex<Option<PathBuf>> = Mutex::new(None);

pub(crate) fn set_cache_dir(dir: &str) {
    let d = dir.trim();
    *CACHE_DIR.lock().unwrap() = (!d.is_empty()).then(|| PathBuf::from(d));
}

pub(crate) fn set_saves_dir(dir: &str) {
    let d = dir.trim();
    *SAVES_DIR.lock().unwrap() = (!d.is_empty()).then(|| PathBuf::from(d));
}

/// Where every build's shader and pipeline cache lives: the chosen folder, else
/// `<workspace>\cache`. Each build has its own folder inside ([`project_cache`]).
/// A folder the player chose that is on a drive that is not connected now (an unplugged
/// external SSD): what it is ("install", "cache", "saves", "game"), the folder, and the drive.
#[derive(serde::Serialize, Clone, Debug, PartialEq)]
pub(crate) struct OfflineFolder {
    pub what: &'static str,
    pub path: String,
    pub drive: String,
}

/// The drive part of a folder, for people: `D:` on Windows, the volume's name under
/// `/Volumes` on macOS, else the folder itself.
pub(crate) fn drive_label(dir: &Path) -> String {
    let mut parts = dir.components();
    match parts.next() {
        Some(std::path::Component::Prefix(prefix)) => {
            prefix.as_os_str().to_string_lossy().into_owned()
        }
        Some(std::path::Component::RootDir) => match (parts.next(), parts.next()) {
            (Some(volumes), Some(volume)) if volumes.as_os_str() == "Volumes" => {
                volume.as_os_str().to_string_lossy().into_owned()
            }
            _ => dir.display().to_string(),
        },
        _ => dir.display().to_string(),
    }
}

impl Saved {
    /// The chosen folders whose drive is not connected. Default folders are on the system
    /// drive and are never listed.
    pub(crate) fn offline_folders(&self) -> Vec<OfflineFolder> {
        [
            ("install", &self.install_dir),
            ("cache", &self.cache_dir),
            ("saves", &self.saves_dir),
            ("game", &self.game_dir),
        ]
        .into_iter()
        .filter(|(_, dir)| !dir.trim().is_empty())
        .map(|(what, dir)| (what, PathBuf::from(dir.trim())))
        .filter(|(_, dir)| !drive_connected(dir))
        .map(|(what, dir)| OfflineFolder {
            what,
            drive: drive_label(&dir),
            path: dir.display().to_string(),
        })
        .collect()
    }

    /// Why a job cannot start now: the install, cache or saves folder is on a drive that is not
    /// connected. (The game folder has its own message where Play checks it.)
    pub(crate) fn offline_block(&self) -> Option<String> {
        let offline = self.offline_folders();
        let first = offline.iter().find(|f| f.what != "game")?;
        Some(match first.what {
            "install" => msg!("The drive with your install folder ({drive}) is not connected. Plug it in, or choose another install folder in Settings › Storage.", drive = first.drive),
            "cache" => msg!("The drive with your shader cache folder ({drive}) is not connected. Plug it in, or choose another cache folder in Settings › Storage.", drive = first.drive),
            _ => msg!("The drive with your saves folder ({drive}) is not connected. Plug it in, or choose another saves folder in Settings › Storage.", drive = first.drive),
        })
    }
}

#[test]
pub(crate) fn drive_labels_name_the_drive() {
    if cfg!(windows) {
        assert_eq!(drive_label(Path::new(r"D:\VILauncher")), "D:");
    }
    assert_eq!(drive_label(Path::new("/Volumes/SSD/VIL")), "SSD");
    assert_eq!(drive_label(Path::new("/home/me/VIL")), "/home/me/VIL");
}

pub(crate) fn cache_root() -> PathBuf {
    CACHE_DIR
        .lock()
        .unwrap()
        .clone()
        .unwrap_or_else(|| workspace().join("cache"))
}

/// The build's shader cache (`VICTORY_CACHE_DIR`).
pub(crate) fn project_cache(repo: &str) -> PathBuf {
    cache_root().join(slug(repo))
}

/// The cache folder a run of `repo` gets: [`project_cache`], unless that is inside the game
/// folder (a workspace placed in it), which builds refuse to keep the game files untouched (#244);
/// then the default workspace's cache, else one in the system's temporary folder.
pub(crate) fn run_cache(repo: &str, game_dir: &Path) -> PathBuf {
    start_fixes::cache_outside_game(
        project_cache(repo),
        game_dir,
        &[
            default_workspace().join("cache").join(slug(repo)),
            std::env::temp_dir()
                .join("VILauncher-cache")
                .join(slug(repo)),
        ],
    )
}

/// The shared saves folder, when the player chose one.
pub(crate) fn shared_saves() -> Option<PathBuf> {
    SAVES_DIR.lock().unwrap().clone()
}

/// The folder a build plays from (`VICTORY_DATA_DIR`, its save profiles): the shared
/// saves folder when one is set, else the build's own `<workspace>\data\<build>`.
pub(crate) fn project_data(repo: &str) -> PathBuf {
    shared_saves().unwrap_or_else(|| project_state(repo))
}

/// The launcher's own notes on a build (`last-run.txt`): always `<workspace>\data\<build>`,
/// so builds that share a saves folder still keep their own.
pub(crate) fn project_state(repo: &str) -> PathBuf {
    workspace().join("data").join(slug(repo))
}

/// Where the player put the game's window: the chosen display's top-left corner.
pub(crate) fn saved_monitor(repo: &str) -> Option<(i32, i32)> {
    parse_monitor(&std::fs::read_to_string(project_state(repo).join("monitor.txt")).ok()?)
}

/// Remembers the display chosen for this build's game window.
pub(crate) fn save_monitor(repo: &str, x: i32, y: i32) {
    let dir = project_state(repo);
    let _ = std::fs::create_dir_all(&dir);
    let _ = std::fs::write(dir.join("monitor.txt"), format!("{x},{y}"));
}

fn parse_monitor(text: &str) -> Option<(i32, i32)> {
    let (x, y) = text.trim().split_once(',')?;
    Some((x.trim().parse().ok()?, y.trim().parse().ok()?))
}

#[cfg(test)]
#[test]
fn a_saved_monitor_is_two_numbers() {
    assert_eq!(parse_monitor("1920,-1080\n"), Some((1920, -1080)));
    assert_eq!(parse_monitor("left,0"), None);
    assert_eq!(parse_monitor(""), None);
}

/// The parts of an install folder that belong to projects.
pub(crate) const PROJECT_PARTS: &[&str] = &[
    "repos",
    "target",
    "cache",
    "data",
    "checkpoints",
    "deleted-saves",
];

/// Whether `dir` holds any installed project.
pub(crate) fn has_projects(dir: &Path) -> bool {
    std::fs::read_dir(dir.join("repos"))
        .map(|mut d| d.next().is_some())
        .unwrap_or(false)
}

/// Moves a folder: a rename on the same drive, else a copy and a delete.
pub(crate) fn move_dir(from: &Path, to: &Path, log: &dyn Fn(String)) -> std::io::Result<()> {
    if !from.exists() {
        return Ok(());
    }
    if let Some(parent) = to.parent() {
        std::fs::create_dir_all(parent)?;
    }
    if !to.exists() && std::fs::rename(from, to).is_ok() {
        return Ok(());
    }
    copy_dir(from, to, log)?;
    std::fs::remove_dir_all(from)
}

pub(crate) fn copy_dir(from: &Path, to: &Path, log: &dyn Fn(String)) -> std::io::Result<()> {
    std::fs::create_dir_all(to)?;
    for e in std::fs::read_dir(from)? {
        let e = e?;
        let target = to.join(e.file_name());
        if e.file_type()?.is_dir() {
            copy_dir(&e.path(), &target, log)?;
        } else {
            std::fs::copy(e.path(), &target)?;
        }
    }
    log(format!("copied {}", from.display()));
    Ok(())
}

/// The launcher had other names before (Mandyhub, VI Launcher). On the first
/// start, the newest of their settings folders is copied, not moved, so the
/// old launcher keeps working beside this one. Projects are not copied: see
/// `legacy_workspace`.
pub(crate) fn migrate_old_folders() {
    let base = brand::roaming_base();
    let new = base.join(brand::FOLDER);
    if new.exists() {
        return;
    }
    if let Some(old) = brand::LEGACY_FOLDERS
        .iter()
        .map(|name| base.join(name))
        .find(|old| old.is_dir())
    {
        if copy_dir(&old, &new, &|_| {}).is_err() {
            let _ = std::fs::remove_dir_all(&new);
        }
    }
}

/// An install folder of the launcher's earlier names that holds projects:
/// used in place of a new, empty one, so nothing has to be built again.
pub(crate) fn legacy_workspace() -> Option<PathBuf> {
    let base = brand::local_base();
    brand::LEGACY_FOLDERS
        .iter()
        .map(|name| base.join(name))
        .find(|dir| has_projects(dir))
}
