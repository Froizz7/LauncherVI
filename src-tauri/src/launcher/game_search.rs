//! Finding the game folder on the drives, again after a move.

use super::*;

/// The note on a project whose download found its repository taken down. Settings only; the window shows its own wording.
pub(crate) const TAKEN_DOWN_NOTE: &str = "Its repository was taken down after a DMCA notice.";

/// Marks the projects whose repository a download found taken down (`gone`, by key),
/// unless the list already says why they are down.
pub(crate) fn mark_taken_down(projects: &mut [Project], gone: &std::collections::BTreeSet<String>) {
    for p in projects {
        // A project with a mirror is downloaded from it, whatever GitHub answered.
        if p.listing.nuked.is_none()
            && p.listing.mirror.is_none()
            && gone.contains(&project_key(&p.repo))
        {
            p.listing.nuked = Some(TAKEN_DOWN_NOTE.into());
        }
    }
}

/// The note on a kept install the list no longer carries. Settings only; the window shows its own wording.
pub(crate) const REMOVED_NOTE: &str = "Removed from VIPortLive. The installed copy is kept.";

/// The installs to keep, given the list: each installed project the list has, as it has it now;
/// and each earlier kept project the list no longer has, while it is still installed (marked removed).
/// A project that is no longer installed is dropped.
pub(crate) fn keep_installed(
    previous: &[Project],
    list: &[Project],
    installed: impl Fn(&str) -> bool,
) -> Vec<Project> {
    let mut kept: Vec<Project> = list
        .iter()
        .filter(|p| installed(&p.repo))
        .cloned()
        .collect();
    for old in previous {
        let key = project_key(&old.repo);
        let listed = list.iter().any(|p| project_key(&p.repo) == key);
        let already = kept.iter().any(|k| project_key(&k.repo) == key);
        if listed || already || !installed(&old.repo) {
            continue;
        }
        let mut gone = old.clone();
        if gone.listing.nuked.is_none() {
            gone.listing.nuked = Some(REMOVED_NOTE.into());
        }
        kept.push(gone);
    }
    kept
}

/// A folder from what the player typed or picked: quotes and spaces off, and
/// the folder of a file if a file was given (the game's exe, say).
pub(crate) fn normalize_dir(s: &str) -> PathBuf {
    let t = s.trim().trim_matches('"').trim();
    let p = PathBuf::from(t);
    if p.is_file() {
        p.parent().map(Path::to_path_buf).unwrap_or(p)
    } else {
        p
    }
}

/// The folder holding the game's exe: `dir` itself or a folder under it, at
/// most `depth` levels down.
pub(crate) fn find_game_in(dir: &Path, depth: u32) -> Option<PathBuf> {
    find_game_where(dir, depth, &|_| true)
}

/// [`find_game_in`], taking only a folder `accept` agrees to: a folder with the game's program
/// but not every file (a partial copy) does not hide a whole one further on.
pub(crate) fn find_game_where(
    dir: &Path,
    depth: u32,
    accept: &dyn Fn(&Path) -> bool,
) -> Option<PathBuf> {
    walk_for_game(dir, depth, accept, &[])
}

/// [`find_game_where`], not going into the folders in `skip` (searched already).
pub(crate) fn walk_for_game(
    dir: &Path,
    depth: u32,
    accept: &dyn Fn(&Path) -> bool,
    skip_folders: &[PathBuf],
) -> Option<PathBuf> {
    if dir.join(EXE_NAME).is_file() && accept(dir) {
        return Some(dir.to_path_buf());
    }
    if depth == 0 {
        return None;
    }
    let entries = std::fs::read_dir(dir).ok()?;
    for e in entries.flatten() {
        let name = e.file_name().to_string_lossy().to_lowercase();
        // Not worth walking into.
        let skip = [
            "windows",
            "program files",
            "program files (x86)",
            "programdata",
            "appdata",
            // macOS
            "library",
            "system",
            "private",
            "applications",
            "volumes",
        ];
        if name.starts_with('$') || name.starts_with('.') || skip.contains(&name.as_str()) {
            continue;
        }
        if e.file_type().map(|t| t.is_dir()).unwrap_or(false) {
            let path = e.path();
            if skip_folders.iter().any(|done| same_folder(done, &path)) {
                continue;
            }
            if let Some(found) = walk_for_game(&path, depth - 1, accept, skip_folders) {
                return Some(found);
            }
        }
    }
    None
}

/// How many folders down the search for the game walks under the home folder and each
/// drive's root: deep enough for `D:\Games\Xbox\<title>\Content` and
/// `<home>\Downloads\<copy>\<title>`.
pub(crate) const GAME_SEARCH_DEPTH: u32 = 4;

/// Where the search for the game looks after the chosen folder, in order: the player's home
/// folder (a copy unpacked in Downloads, on the Desktop or in Documents), then the root of
/// every drive or disk. Each place once, and not the chosen folder, which is searched first.
pub(crate) fn game_search_places(
    chosen: &Path,
    home: Option<PathBuf>,
    roots: Vec<PathBuf>,
) -> Vec<PathBuf> {
    let mut places: Vec<PathBuf> = Vec::new();
    for place in home.into_iter().chain(roots) {
        if place.as_os_str().is_empty()
            || same_folder(&place, chosen)
            || places.iter().any(|known| same_folder(known, &place))
        {
            continue;
        }
        places.push(place);
    }
    places
}

/// Whether two paths name the same folder, ignoring a trailing separator (and case on
/// Windows). An empty path is no folder.
pub(crate) fn same_folder(a: &Path, b: &Path) -> bool {
    fn text(path: &Path) -> Option<String> {
        let text = path.to_string_lossy();
        if text.is_empty() {
            return None;
        }
        let trimmed = text.trim_end_matches(['\\', '/']);
        let trimmed = if trimmed.is_empty() {
            &text[..1]
        } else {
            trimmed
        };
        Some(if cfg!(windows) {
            trimmed.to_lowercase()
        } else {
            trimmed.to_string()
        })
    }
    matches!((text(a), text(b)), (Some(a), Some(b)) if a == b)
}

/// What a search for the game found: a folder with every required file, else the first folder
/// with the game's program that lacks some (a partial copy) and what it lacks.
pub(crate) struct GameSearch {
    pub(crate) complete: Option<PathBuf>,
    pub(crate) partial: Option<(PathBuf, Vec<&'static str>)>,
}

/// Looks for a folder with every required game file: in `chosen` and under it, under the same
/// path on a drive that changed letter, then in each of `places` ([`game_search_places`]).
pub(crate) fn search_for_game(chosen: &Path, places: &[PathBuf]) -> GameSearch {
    let partial = std::cell::RefCell::new(None);
    let complete = |dir: &Path| {
        let missing = missing_game_files(dir);
        if missing.is_empty() {
            return true;
        }
        partial
            .borrow_mut()
            .get_or_insert_with(|| (dir.to_path_buf(), missing));
        false
    };
    let mut found = None;
    let mut walked: Vec<PathBuf> = Vec::new();
    if chosen.is_dir() {
        found = find_game_where(chosen, 3, &complete);
        walked.push(chosen.to_path_buf());
    }
    if found.is_none() {
        found = find_moved_game(chosen).filter(|dir| complete(dir));
    }
    for place in places {
        if found.is_some() {
            break;
        }
        found = walk_for_game(place, GAME_SEARCH_DEPTH, &complete, &walked);
        walked.push(place.clone());
    }
    GameSearch {
        complete: found,
        partial: partial.into_inner(),
    }
}

/// The places a search walks, for the log: `C:\Users\me, C:\, D:\`.
pub(crate) fn listed_places(places: &[PathBuf]) -> String {
    places
        .iter()
        .map(|place| place.display().to_string())
        .collect::<Vec<_>>()
        .join(", ")
}

/// The part of a saved folder after its drive: `Games\Scarlett` for `E:\Games\Scarlett`.
pub(crate) fn folder_tail(saved: &Path) -> Option<PathBuf> {
    let tail: PathBuf = saved
        .components()
        .skip_while(|c| matches!(c, Component::Prefix(_) | Component::RootDir))
        .collect();
    (!tail.as_os_str().is_empty()).then_some(tail)
}

/// The same folder on another connected drive or volume that holds the game,
/// for when the drive letter or volume name changed (an external SSD that
/// came back as F: instead of E:, a volume that remounted under another name).
pub(crate) fn find_moved_game(saved: &Path) -> Option<PathBuf> {
    let tail = folder_tail(saved)?;
    crate::platform::moved_folder_candidates(saved, &tail)
        .into_iter()
        .find(|candidate| candidate.join(EXE_NAME).is_file())
}

pub(crate) fn drive_connected(dir: &Path) -> bool {
    crate::platform::drive_connected(dir)
}

/// The home folder, then every drive's or volume's folders, four levels down, for the game: a
/// folder with every required file, else the first with the game's program (the file list
/// then shows what it lacks).
pub(crate) fn search_drives() -> Result<String, String> {
    let places = game_search_places(
        Path::new(""),
        crate::platform::home_folder(),
        crate::platform::game_search_roots(),
    );
    let search = search_for_game(Path::new(""), &places);
    match search.complete.or(search.partial.map(|(dir, _)| dir)) {
        Some(found) => Ok(found.display().to_string()),
        None => Err(msg_str!(
            "The game was not found on any drive. Choose its folder with Browse."
        )
        .into()),
    }
}

/// Where the launcher keeps repos it downloads: `%LOCALAPPDATA%\Palmetto Launcher` unless moved.
pub(crate) fn workspace() -> PathBuf {
    INSTALL_DIR
        .lock()
        .unwrap()
        .clone()
        .unwrap_or_else(default_workspace)
}

/// `%LOCALAPPDATA%\Palmetto Launcher`: where projects go unless the player chose
/// another folder (Settings: Install folder).
pub(crate) fn default_workspace() -> PathBuf {
    brand::local_base().join(brand::FOLDER)
}

/// The log's line on where the search for the game looks.
pub(crate) fn game_search_start(chosen: &Path, places: &[PathBuf]) -> String {
    let chosen_text = chosen.display().to_string();
    match (chosen_text.is_empty(), places.is_empty()) {
        (true, true) => "No game folder is chosen and there is no drive to search.".to_string(),
        (true, false) => format!(
            "No game folder is chosen. Searching for the game files in {}, {GAME_SEARCH_DEPTH} folders down.",
            listed_places(places)
        ),
        (false, true) => format!("Searching for the game files from {chosen_text} onwards."),
        (false, false) => format!(
            "Searching for the game files from {chosen_text} onwards, then in {}, {GAME_SEARCH_DEPTH} folders down.",
            listed_places(places)
        ),
    }
}

/// Why the search found no game folder, and what to do.
pub(crate) fn game_not_found(search: &GameSearch, places: &[PathBuf]) -> String {
    if let Some((dir, missing)) = &search.partial {
        return format!(
            "The game's program is in {}, but that folder lacks {}. Copy every game file from your own copy into one folder, then choose it with Browse.",
            dir.display(),
            missing.join(", ")
        );
    }
    if places.is_empty() {
        return "There was no drive to search. Choose your game folder with Browse.".to_string();
    }
    format!(
        "No folder with every required game file ({EXE_NAME}, MicrosoftGame.Config and the .rpf archives) was found in {}, {GAME_SEARCH_DEPTH} folders down. Choose your game folder with Browse.",
        listed_places(places)
    )
}
