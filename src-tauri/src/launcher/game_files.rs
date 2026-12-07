//! Checking the game folder holds every file the game needs.

use super::*;

/// Every required game file is in `dir`.
/// The game's program must be a Windows program, which starts with "MZ". A damaged copy, or
/// another file under the game's name, does not; the game's loader then fails with
/// "malformed image". Returns the message for the player when it does not. A missing file
/// is left to the file check.
pub(crate) fn game_program_problem(dir: &Path) -> Option<String> {
    let path = dir.join(EXE_NAME);
    let mut magic = [0u8; 2];
    let read = std::fs::File::open(&path)
        .and_then(|mut file| std::io::Read::read_exact(&mut file, &mut magic));
    match read {
        Ok(()) if &magic == b"MZ" => None,
        Ok(()) => Some(format!(
            "The game's program {} is not a Windows program, so the game cannot load it. Copy the game files again from your own copy, then press Play.",
            path.display()
        )),
        // Listed in the folder but not readable (#320): the build would stop at once with
        // "reading …game_scarlett_master.exe" and exit code 1. A missing file is left to the
        // file check.
        Err(error) if path.is_file() => Some(game_program_unreadable(&path, &error)),
        Err(_) => None,
    }
}

/// What to do when the game's program at `path` is listed but cannot be opened.
pub(crate) fn game_program_unreadable(path: &Path, error: &std::io::Error) -> String {
    let path = path.display();
    msg!(
        "The game's program {path} is in the game folder but cannot be opened ({error}), so the build cannot start the game. Copy the game files from your own copy into a folder of your own (a game installed by the Xbox app or the Microsoft Store keeps its files closed to other programs), choose that folder in Settings, then press Play."
    )
}

pub(crate) fn game_files_ok(dir: &Path) -> bool {
    missing_game_files(dir).is_empty()
}

/// The required game files `dir` lacks, for the log: which one is missing says whether the
/// copy is partial or another kind of package.
pub(crate) fn missing_game_files(dir: &Path) -> Vec<&'static str> {
    REQUIRED
        .iter()
        .copied()
        .filter(|name| !dir.join(name).is_file())
        .collect()
}

/// Finds the game folder again: in the chosen folder, under it, on another drive under
/// the same path, else in the home folder and on every drive. Accepts only a folder with
/// every file. With no folder chosen (#365, #367, #368, #373) the search starts at the home
/// folder and the drives.
pub(crate) fn fix_game_files(l: &mut Launch, log: &dyn Fn(String)) -> Result<String, String> {
    let places = game_search_places(
        &l.game_dir,
        crate::platform::home_folder(),
        crate::platform::game_search_roots(),
    );
    fix_game_files_in(l, &places, log)
}

/// [`fix_game_files`] searching `places` after the chosen folder.
pub(crate) fn fix_game_files_in(
    l: &mut Launch,
    places: &[PathBuf],
    log: &dyn Fn(String),
) -> Result<String, String> {
    let chosen = l.game_dir.clone();
    if chosen.is_dir() {
        let missing = missing_game_files(&chosen);
        if !missing.is_empty() {
            log(format!("Not in the chosen folder: {}.", missing.join(", ")));
        }
    }
    log(game_search_start(&chosen, places));
    let search = search_for_game(&chosen, places);
    if let Some(found) = search.complete {
        l.game_dir = found.clone();
        log(format!("Every required file is in {}.", found.display()));
        return Ok(format!(
            "Found the game in {} and checked every required file.",
            found.display()
        ));
    }
    Err(game_not_found(&search, places))
}
