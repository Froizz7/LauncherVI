//! How much disk the launcher's projects use, read from the workspace folders.
//! Only reads here; clearing is done by the launcher, inside the workspace.

use serde::Serialize;
use std::path::Path;

/// The bytes one project uses in each of its folders under the workspace.
#[derive(Serialize, Clone, Debug, PartialEq)]
pub(crate) struct ProjectUse {
    pub(crate) slug: String,
    /// The repo the project was added from; the slug until the launcher fills it in.
    pub(crate) repo: String,
    /// The name shown to the player; the slug until the launcher fills it in.
    pub(crate) label: String,
    /// `repos\<slug>`: the downloaded sources.
    pub(crate) sources: u64,
    /// `target\<slug>`: the build output.
    pub(crate) builds: u64,
    /// `previous\<slug>`: the build kept for rollback.
    pub(crate) previous: u64,
    /// `cache\<slug>`, or `<shader cache folder>\<slug>`: the shader cache.
    pub(crate) cache: u64,
    /// `data\<slug>`: saves and profiles. Never cleared.
    pub(crate) saves: u64,
}

/// The checkpoints folder: the saves kept as favourites, and the automatic ones.
#[derive(Serialize, Clone, Copy, Debug, Default, PartialEq)]
pub(crate) struct CheckpointUse {
    /// Every checkpoint folder in `<workspace>\checkpoints`.
    pub(crate) count: usize,
    /// Those the launcher made itself (before an update or rollback): safe to prune.
    pub(crate) automatic: usize,
    pub(crate) bytes: u64,
}

/// What the Storage section shows.
#[derive(Serialize, Clone, Debug, PartialEq)]
pub(crate) struct StorageView {
    /// Everything under the workspace.
    pub(crate) total_bytes: u64,
    /// What is in the workspace but not in any project's folders (checkpoints, logs, ...).
    pub(crate) other_bytes: u64,
    /// Free space on the drive, when it could be read.
    pub(crate) free_bytes: Option<u64>,
    pub(crate) checkpoints: CheckpointUse,
    /// `<workspace>\updates`: launcher releases downloaded and not installed.
    pub(crate) updates: u64,
    /// `%APPDATA%\Palmetto`: settings, filled in by the caller.
    pub(crate) settings: u64,
    pub(crate) projects: Vec<ProjectUse>,
}

/// Total size of the files under `path`, recursively. Symlinks are skipped and
/// anything unreadable counts as zero, so a folder in use never stops the scan.
pub(crate) fn dir_size(path: &Path) -> u64 {
    let mut total = 0u64;
    let mut stack = vec![path.to_path_buf()];
    while let Some(dir) = stack.pop() {
        let Ok(entries) = std::fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let Ok(kind) = entry.file_type() else {
                continue;
            };
            if kind.is_symlink() {
                continue;
            }
            if kind.is_dir() {
                stack.push(entry.path());
            } else if let Ok(meta) = entry.metadata() {
                total += meta.len();
            }
        }
    }
    total
}

/// Sizes every project in `slugs` and the workspace as a whole. `cache_root` is where the
/// shader caches are (`<workspace>\cache` unless the player chose another folder); one
/// outside the workspace is added to the total.
/// `free_bytes` is left empty; the launcher fills it from the drive.
pub(crate) fn scan(workspace: &Path, cache_root: &Path, slugs: &[String]) -> StorageView {
    let outside_cache = !cache_root.starts_with(workspace);
    let mut total_bytes = dir_size(workspace);
    let mut projects_total = 0u64;
    let projects = slugs
        .iter()
        .map(|slug| {
            let folder = |name: &str| dir_size(&workspace.join(name).join(slug));
            let project = ProjectUse {
                slug: slug.clone(),
                repo: slug.clone(),
                label: slug.clone(),
                sources: folder("repos"),
                builds: folder("target"),
                previous: folder("previous"),
                cache: dir_size(&cache_root.join(slug)),
                saves: folder("data"),
            };
            projects_total +=
                project.sources + project.builds + project.previous + project.cache + project.saves;
            project
        })
        .collect::<Vec<_>>();
    if outside_cache {
        total_bytes += projects.iter().map(|p| p.cache).sum::<u64>();
    }
    let checkpoints = checkpoint_use(&workspace.join("checkpoints"));
    StorageView {
        total_bytes,
        other_bytes: total_bytes.saturating_sub(projects_total),
        free_bytes: None,
        checkpoints,
        updates: dir_size(&workspace.join("updates")),
        settings: 0,
        projects,
    }
}

/// Counts and sizes the checkpoints in `root`, telling the launcher's own apart from the
/// player's favourites.
fn checkpoint_use(root: &Path) -> CheckpointUse {
    let mut use_ = CheckpointUse::default();
    for entry in std::fs::read_dir(root).into_iter().flatten().flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        if !name.starts_with("Checkpoint - ") || !entry.path().is_dir() {
            continue;
        }
        use_.count += 1;
        use_.bytes += dir_size(&entry.path());
        if crate::saves::is_automatic(&name) {
            use_.automatic += 1;
        }
    }
    use_
}

/// Whether `dir` may be deleted: it must be strictly inside `workspace` and not in `data`.
pub(crate) fn may_clear(workspace: &Path, dir: &Path) -> bool {
    dir.starts_with(workspace) && dir != workspace && !dir.starts_with(workspace.join("data"))
}

/// Deletes what the launcher put on disk: the workspace's folders, the cache and shared saves
/// folders when the player put them elsewhere, and the settings folder. Nothing else on those
/// drives is touched. Returns the paths that could not be removed; empty means a first start.
pub(crate) fn wipe(
    workspace: &Path,
    cache_root: &Path,
    shared_saves: Option<&Path>,
    settings: &Path,
) -> Vec<String> {
    let mut failed = Vec::new();
    if let Ok(entries) = std::fs::read_dir(workspace) {
        for entry in entries.flatten() {
            remove(&entry.path(), &mut failed);
        }
    }
    for dir in [Some(cache_root), shared_saves].into_iter().flatten() {
        if !dir.starts_with(workspace) {
            remove(dir, &mut failed);
        }
    }
    remove(settings, &mut failed);
    failed
}

/// Removes one file or folder, recording why it stayed. A path holding the running program,
/// or one that is a drive root or the player's home, is never touched: it is left alone
/// without being reported, since the launcher cannot remove itself while it runs.
fn remove(path: &Path, failed: &mut Vec<String>) {
    if !path.exists() {
        return;
    }
    let home = crate::brand::roaming_base()
        .parent()
        .map(std::path::Path::to_path_buf);
    let unsafe_path = path.components().count() <= 1
        || home.as_deref() == Some(path)
        || std::env::current_exe()
            .is_ok_and(|exe| exe.starts_with(path));
    if unsafe_path {
        return;
    }
    let result = if path.is_dir() {
        // Same removal as an uninstall: git's objects are read-only on Windows, and a game
        // still running from the folder holds its files. A plain `remove_dir_all` leaves both
        // behind, so "Delete everything" looked stuck on a workspace that never emptied.
        crate::launcher::remove_tree_forcibly(path, &|_line| {})
    } else {
        let mut perm = std::fs::metadata(path).map(|m| m.permissions()).ok();
        if let Some(p) = perm.as_mut() {
            if p.readonly() {
                p.set_readonly(false);
                let _ = std::fs::set_permissions(path, p.clone());
            }
        }
        std::fs::remove_file(path).map_err(|e| e.to_string())
    };
    if let Err(error) = result {
        failed.push(format!("{}: {error}", path.display()));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A fresh folder under the system temp dir; never the real workspace.
    fn temp_root(name: &str) -> std::path::PathBuf {
        let nanos = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let dir = std::env::temp_dir().join(format!(
            "vilauncher-storage-{name}-{}-{nanos}",
            std::process::id()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn write(path: &Path, bytes: usize) {
        std::fs::create_dir_all(path.parent().unwrap()).unwrap();
        std::fs::write(path, vec![7u8; bytes]).unwrap();
    }

    #[test]
    fn dir_size_adds_up_nested_files() {
        let root = temp_root("size");
        write(&root.join("a.bin"), 10);
        write(&root.join("sub").join("b.bin"), 25);
        write(&root.join("sub").join("deeper").join("c.bin"), 7);
        assert_eq!(dir_size(&root), 42);
        assert_eq!(dir_size(&root.join("missing")), 0);
        let _ = std::fs::remove_dir_all(&root);
    }

    #[cfg(unix)]
    #[test]
    fn dir_size_skips_symlinks() {
        let root = temp_root("symlink");
        let outside = temp_root("symlink-target");
        write(&outside.join("big.bin"), 1000);
        write(&root.join("small.bin"), 5);
        std::os::unix::fs::symlink(&outside, root.join("link")).unwrap();
        assert_eq!(dir_size(&root), 5);
        let _ = std::fs::remove_dir_all(&root);
        let _ = std::fs::remove_dir_all(&outside);
    }

    #[test]
    fn scan_splits_projects_and_other() {
        let ws = temp_root("scan");
        write(&ws.join("repos").join("a_b").join("src.rs"), 100);
        write(&ws.join("target").join("a_b").join("victory.exe"), 200);
        write(&ws.join("cache").join("a_b").join("shaders.bin"), 30);
        write(&ws.join("data").join("a_b").join("save.json"), 4);
        write(&ws.join("previous").join("a_b").join("victory.exe"), 50);
        write(&ws.join("repos").join("other_c").join("x.rs"), 11);
        write(&ws.join("checkpoints").join("note.txt"), 9);

        let slugs = vec!["a_b".to_string(), "missing_proj".to_string()];
        let view = scan(&ws, &ws.join("cache"), &slugs);

        assert_eq!(view.total_bytes, 100 + 200 + 30 + 4 + 50 + 11 + 9);
        assert_eq!(view.other_bytes, 11 + 9);
        assert_eq!(view.free_bytes, None);
        assert_eq!(view.checkpoints, CheckpointUse::default());
        assert_eq!(view.updates, 0);
        assert_eq!(view.settings, 0);
        assert_eq!(view.projects.len(), 2);
        let a = &view.projects[0];
        assert_eq!(a.slug, "a_b");
        assert_eq!(a.label, "a_b");
        assert_eq!(a.sources, 100);
        assert_eq!(a.builds, 200);
        assert_eq!(a.previous, 50);
        assert_eq!(a.cache, 30);
        assert_eq!(a.saves, 4);
        let missing = &view.projects[1];
        assert_eq!(
            missing.sources + missing.builds + missing.cache + missing.saves,
            0
        );
        let _ = std::fs::remove_dir_all(&ws);
    }

    #[test]
    fn scan_counts_the_launcher_s_own_checkpoints_apart() {
        let ws = temp_root("checkpoints");
        write(
            &ws.join("checkpoints")
                .join("Checkpoint - My save")
                .join("slot"),
            100,
        );
        write(
            &ws.join("checkpoints")
                .join("Checkpoint - Before update 42-7")
                .join("slot"),
            50,
        );
        write(&ws.join("updates").join("v3.0.1").join("Palmetto.exe"), 20);
        let view = scan(&ws, &ws.join("cache"), &[]);
        assert_eq!(view.checkpoints.count, 2);
        assert_eq!(view.checkpoints.automatic, 1);
        assert_eq!(view.checkpoints.bytes, 150);
        assert_eq!(view.updates, 20);
        let _ = std::fs::remove_dir_all(&ws);
    }

    #[test]
    fn wipe_leaves_the_workspace_empty_and_keeps_the_profiles_folder_out_of_it() {
        let ws = temp_root("wipe");
        let cache = temp_root("wipe-cache");
        let saves = temp_root("wipe-saves");
        let settings = temp_root("wipe-settings");
        write(&ws.join("repos").join("a_b").join("src.rs"), 10);
        write(&ws.join("data").join("a_b").join("save.json"), 10);
        write(&ws.join("checkpoints").join("Checkpoint - X").join("slot"), 10);
        write(&cache.join("a_b").join("shaders.bin"), 10);
        write(&saves.join("save.json"), 10);
        write(&settings.join("settings.json"), 10);

        let failed = wipe(&ws, &cache, Some(&saves), &settings);
        assert!(failed.is_empty(), "{failed:?}");
        assert_eq!(std::fs::read_dir(&ws).unwrap().count(), 0);
        assert!(!cache.exists());
        assert!(!saves.exists());
        assert!(!settings.exists());
        let _ = std::fs::remove_dir_all(&ws);
    }

    #[test]
    fn may_clear_only_inside_workspace_and_never_data() {
        let ws = Path::new(if cfg!(windows) { "C:\\ws" } else { "/ws" });
        assert!(may_clear(ws, &ws.join("cache").join("a_b")));
        assert!(may_clear(ws, &ws.join("previous").join("a_b")));
        assert!(!may_clear(ws, ws));
        assert!(!may_clear(ws, &ws.join("data").join("a_b")));
        assert!(!may_clear(ws, &ws.join("data")));
        assert!(!may_clear(
            ws,
            &ws.parent().unwrap().join("ws2").join("cache")
        ));
    }
}
