//! The state of one launch: Launch and the job slots.

use super::*;

/// Shared state of the background job (download, build, play).
#[derive(Default)]
pub(crate) struct Job {
    pub(crate) running: bool,
    /// A developer run (Kind::DevRun): run_with_output records its command and output.
    pub(crate) dev_run: bool,
    /// The developer run's live log file, while its program runs.
    pub(crate) dev_live: Option<crate::dev_run::LiveLog>,
    /// A test harness run (Kind::Harness): the scenario's watch over the game's own start.
    pub(crate) harness: Option<Arc<crate::harness::Live>>,
    /// Install stopped after downloading the source, for the developer to read it first.
    pub(crate) review_ready: bool,
    /// The last harness run's verdict, and its file once written.
    pub(crate) harness_verdict: Option<(crate::harness::Verdict, Option<PathBuf>)>,
    pub(crate) play_stats: Option<crate::play_stats::History>,
    pub(crate) session: Option<crate::play_stats::Session>,
    /// The build's own output and the launcher's steps of this Play, for the benchmark.
    pub(crate) telemetry: Option<crate::telemetry::Observer>,
    pub(crate) generation: u64,
    /// The project the job works on.
    pub(crate) repo: Option<String>,
    pub(crate) stage: String,
    /// How far the stage is, read from its tools' output (progress.rs).
    pub(crate) progress: crate::progress::Tracker,
    pub(crate) log: Vec<String>,
    pub(crate) omitted_log_lines: usize,
    pub(crate) imported_project: Option<Project>,
    pub(crate) removed_archive: Option<String>,
    /// The project whose download found its repository taken down (#282).
    pub(crate) taken_down: Option<String>,
    pub(crate) import_error: Option<String>,
    pub(crate) failed: bool,
    /// The process running now, while the player may stop it (a warm-up).
    pub(crate) pid: Option<u32>,
    /// Piped stdin of the currently running foreground child process, if any.
    pub(crate) stdin: Option<Arc<Mutex<std::process::ChildStdin>>>,
    pub(crate) stoppable: bool,
    /// The player pressed Stop.
    pub(crate) stopped: bool,
    /// The launcher closed the game itself (the F1 menu's restart): not the player, not a crash.
    pub(crate) ended_by_launcher: bool,
    /// The environment and arguments the game's last start was given, for its session record.
    pub(crate) launch_env: Vec<(String, String)>,
    pub(crate) launch_args: Vec<String>,
    /// A build started through its own `play`: the F1 menu's file when the game closed.
    pub(crate) native_menu: Option<String>,
    /// The program runs through a runner on a Mac (runner.rs), so Stop can end it in its bottle.
    pub(crate) through_runner: bool,
    /// The last job's output, for a finding that is fixed before the next Play.
    pub(crate) last_log: Vec<String>,
    /// A game folder the fixer found: the window moves the setting to it.
    pub(crate) fixed_game_dir: Option<String>,
    /// Settings a fixer lowered, applied to the saved project on the next look.
    pub(crate) adjusted_graphics: Option<(String, GraphicsSettings)>,
    /// Whether to run Play with its own external console window on Windows.
    pub(crate) external_console: bool,
    /// Switches a repo's own docs recommend: merged into the saved project on the next look.
    pub(crate) adjusted_switches: Option<(String, Vec<(String, String)>)>,
}

/// How a project is started, read from the settings when its job starts.
/// The warm-up and Play share it, so the warm-up fills the cache Play reads.
#[derive(Clone)]
pub(crate) struct Launch {
    pub(crate) save_protection: bool,
    pub(crate) game_dir: PathBuf,
    /// The player's FSR upscaler DLL, if one is set (see [`set_streamline_switches`]).
    pub(crate) fsr_dll: Option<PathBuf>,
    /// On a Mac through a runner with MetalFX on: the player's Streamline folder, for DLSS through MetalFX.
    pub(crate) metalfx: Option<PathBuf>,
    pub(crate) series_s: bool,
    pub(crate) scale: f32,
    pub(crate) output: OutputResolution,
    /// `VICTORY_*` lines: the player's switches and the graphics fixes.
    pub(crate) extra: String,
    pub(crate) use_script_defaults: bool,
    pub(crate) foxhound_preset: bool,
    /// The switches are the project's own play script's, unchanged ([`Saved::script_switches`]).
    pub(crate) script_switches: bool,
    pub(crate) keep_game_settings: bool,
    pub(crate) fullscreen: bool,
    pub(crate) warm_first: bool,
    pub(crate) pipelines: bool,
    /// Show the in-game bar over the game (ingame_bar.rs).
    pub(crate) ingame_bar: bool,
    /// The in-game bar's size step and drag offset, as the player left them.
    pub(crate) bar_scale: usize,
    pub(crate) bar_offset: Option<(i32, i32)>,
    /// Launch without mods enabled (temporarily suspends active mods for this session).
    pub(crate) safe_launch: bool,
    /// The Vice Mods VI preset Play starts the build with, through the app; None plays clean.
    pub(crate) vicemods_preset: Option<String>,
    pub(crate) args: Vec<String>,
    pub(crate) program_args: Vec<String>,
    /// The project's settings, so a fix can lower them and have them saved.
    pub(crate) graphics: GraphicsSettings,
    /// The first video card's maker, for the driver page.
    pub(crate) gpu_vendor: Option<&'static str>,
    /// What the PC is, for the advice conditions (known_problems.rs).
    pub(crate) hardware: crate::known_problems::Hardware,
    /// The main card's video memory (the player's own figure first), for a project's Linux
    /// env preset (env_preset.rs).
    pub(crate) vram_gb: Option<f64>,
    /// Developer mode: keep this job's log in `logs/history/` too.
    pub(crate) log_history: bool,
    /// Developer mode: verbose Cargo output and full Rust backtraces.
    pub(crate) verbose: bool,
    /// Developer mode: the project's diagnostics build where it has one.
    pub(crate) diagnostics: bool,
    /// Developer mode: stop after the source is downloaded, before building it.
    pub(crate) review_before_build: bool,
    pub(crate) external_console: Option<bool>,
    pub(crate) engine_override: Option<String>,
}

/// How long the game files are trusted before they are looked at again.
pub(crate) const FILES_RECHECK: std::time::Duration = std::time::Duration::from_secs(3);

/// The game files `victory translate --cache` reads shaders from (those that exist are passed).
pub(crate) const WARM_FILES: &[&str] = &[
    "shaders.rpf",
    EXE_NAME,
    "XboxBvhBuilder.dll",
    "amd_fidelityfx_upscaler_xbox.dll",
];

/// Launch arguments as the player typed them: split at spaces, "double quotes" keeping one together.
pub(crate) fn split_args(s: &str) -> Vec<String> {
    let (mut out, mut cur, mut quoted, mut any) = (Vec::new(), String::new(), false, false);
    for ch in s.chars() {
        match ch {
            '"' => {
                quoted = !quoted;
                any = true;
            }
            c if c.is_whitespace() && !quoted => {
                if any {
                    out.push(std::mem::take(&mut cur));
                    any = false;
                }
            }
            c => {
                cur.push(c);
                any = true;
            }
        }
    }
    if any {
        out.push(cur);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::split_args;

    #[test]
    fn f1_menu_lines_are_the_switches_that_apply_at_the_next_play() {
        let text = "VICTORY_DLSS=1\nVICTORY_DLSS_MODE=quality\nnot a switch\nvictory_lower=1\nVICTORY_FRAMEGEN_X=2\n";
        assert_eq!(
            super::f1_menu_switches(text),
            vec![
                ("VICTORY_DLSS".to_string(), "1".to_string()),
                ("VICTORY_DLSS_MODE".to_string(), "quality".to_string()),
                ("VICTORY_FRAMEGEN_X".to_string(), "2".to_string()),
            ]
        );
    }

    #[test]
    fn rtx_generation_reads_the_card_name_as_neptune_does() {
        use super::rtx_generation;
        assert_eq!(rtx_generation("NVIDIA GeForce RTX 4060"), 40);
        assert_eq!(rtx_generation("NVIDIA GeForce RTX 5090"), 50);
        assert_eq!(rtx_generation("NVIDIA GeForce RTX 3050 Ti"), 30);
        assert_eq!(rtx_generation("NVIDIA GeForce GTX 1080"), 0);
        assert_eq!(rtx_generation("RTX 4060x"), 0);
        assert_eq!(rtx_generation("AMD Radeon RX 7900 XT"), 0);
    }

    #[test]
    fn streamline_switches_are_set_only_where_neptune_would_set_them() {
        use super::streamline_switches;
        let rtx40 = [(Some("nvidia"), "NVIDIA GeForce RTX 4060".to_string())];
        let menu = |text: &str| super::f1_menu_switches(text);
        let dir = std::env::temp_dir().join(format!("vl-streamline-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();

        // DLSS asked, NVIDIA's files not there: off, and the note names the missing file.
        let dlss = menu("VICTORY_DLSS=1\nVICTORY_DLSS_MODE=quality\n");
        let (env, notes) = streamline_switches(&dlss, "", &rtx40, true, true, false, &dir);
        assert!(env.is_empty());
        assert!(
            notes
                .iter()
                .any(|n| n.contains("sl.interposer.dll is not in")),
            "{notes:?}"
        );

        // With the files: DLSS on, with the menu's mode.
        let files = crate::streamline::needed(true, true);
        for file in &files {
            std::fs::write(dir.join(file), b"").unwrap();
        }
        crate::streamline::record_for_tests(&dir, &files);
        let (env, _) = streamline_switches(&dlss, "", &rtx40, true, true, false, &dir);
        assert!(env.contains(&("VICTORY_DLSS".to_string(), "1".to_string())));
        assert!(env.contains(&("VICTORY_DLSS_MODE".to_string(), "quality".to_string())));
        assert!(env.iter().any(|(name, _)| name == "VICTORY_STREAMLINE_DIR"));
        assert!(!env.iter().any(|(name, _)| name == "VICTORY_FRAMEGEN"));

        // Frame generation needs draw threads; without them it is off.
        let frames = menu("VICTORY_FRAMEGEN=1\nVICTORY_FRAMEGEN_X=3\n");
        let (env, notes) = streamline_switches(&frames, "", &rtx40, true, true, false, &dir);
        assert!(env.is_empty());
        assert!(
            notes.iter().any(|n| n.contains("Extra draw threads")),
            "{notes:?}"
        );

        // With draw threads, an RTX 40 card gets 2x (3x needs RTX 50).
        let (env, notes) =
            streamline_switches(&frames, "VICTORY_THIN=1", &rtx40, true, true, false, &dir);
        assert!(env.contains(&("VICTORY_FRAMEGEN".to_string(), "1".to_string())));
        assert!(env.contains(&("VICTORY_FRAMEGEN_X".to_string(), "2".to_string())));
        assert!(
            notes
                .iter()
                .any(|n| n.contains("more than 2x needs an RTX 50")),
            "{notes:?}"
        );

        // No NVIDIA card, or the player's own Launch options name the switches: nothing is set.
        let amd = [(Some("amd"), "AMD Radeon RX 7900 XT".to_string())];
        let (env, notes) = streamline_switches(&dlss, "", &amd, true, true, false, &dir);
        assert!(env.is_empty());
        assert!(
            notes.iter().any(|n| n.contains("no NVIDIA RTX card")),
            "{notes:?}"
        );
        let (env, _) =
            streamline_switches(&dlss, "VICTORY_DLSS=0", &rtx40, true, true, false, &dir);
        assert!(env.is_empty());

        // The menu's DLSS off and frame generation off: nothing to do, no note.
        let off = menu("VICTORY_DLSS=0\nVICTORY_FRAMEGEN=0\n");
        let (env, notes) = streamline_switches(&off, "", &rtx40, true, true, false, &dir);
        assert!(env.is_empty() && notes.is_empty());

        std::fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn dlss_runs_through_metalfx_on_a_mac_with_the_players_own_files() {
        use super::streamline_switches;
        let apple = [(Some("apple"), "Apple M5 (Unified Memory)".to_string())];
        let menu = |text: &str| super::f1_menu_switches(text);
        let dir = std::env::temp_dir().join(format!("vl-metalfx-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let dlss = menu("VICTORY_DLSS=1\nVICTORY_DLSS_MODE=balanced\nVICTORY_FRAMEGEN=1\n");

        // Without MetalFX, a Mac gets nothing (NVIDIA's files are checked on Windows only).
        let (env, notes) = streamline_switches(&dlss, "", &apple, false, true, false, &dir);
        assert!(env.is_empty());
        assert!(
            notes.iter().any(|n| n.contains("checked on Windows only")),
            "{notes:?}"
        );

        // With MetalFX but an empty folder: off, and the note names the missing file.
        let (env, notes) = streamline_switches(&dlss, "", &apple, false, true, true, &dir);
        assert!(env.is_empty());
        assert!(notes.iter().any(|n| n.contains("is not in")), "{notes:?}");

        // With the files there (no record needed): DLSS on with the menu's mode; frame generation off.
        for file in crate::streamline::needed(false, true) {
            std::fs::write(dir.join(file), b"").unwrap();
        }
        let (env, notes) = streamline_switches(&dlss, "", &apple, false, true, true, &dir);
        assert!(env.contains(&("VICTORY_DLSS".to_string(), "1".to_string())));
        assert!(env.contains(&("VICTORY_DLSS_MODE".to_string(), "balanced".to_string())));
        assert!(!env.iter().any(|(name, _)| name == "VICTORY_FRAMEGEN"));
        assert!(
            notes
                .iter()
                .any(|n| n.contains("frame generation does not run through MetalFX")),
            "{notes:?}"
        );
        assert!(
            notes
                .iter()
                .any(|n| n.contains("through MetalFX, with the Streamline files")),
            "{notes:?}"
        );

        std::fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn launch_arguments_split_at_spaces_and_keep_quotes_together() {
        assert_eq!(split_args(""), Vec::<String>::new());
        assert_eq!(split_args("  --strict   "), ["--strict"]);
        assert_eq!(
            split_args("--strict -- -windowed"),
            ["--strict", "--", "-windowed"]
        );
        assert_eq!(
            split_args(r#"-- -name "two words" """#),
            ["--", "-name", "two words", ""]
        );
    }
}

/// The project list as the background fetch leaves it: not yet, or the list or why not.
pub(crate) type ProjectsSlot = Arc<Mutex<Option<Result<Vec<Project>, String>>>>;
/// The drive search: not started, running, or its result.
pub(crate) type FindingSlot = Arc<Mutex<Option<Option<Result<String, String>>>>>;

pub(crate) struct App {
    pub(crate) saved: Saved,
    pub(crate) updater: updater::Updater,
    /// "Get NVIDIA's files": the background download and its last status.
    pub(crate) streamline: crate::streamline::Shared,
    /// ReShade on a larp build's Graphics tab (reshade.rs): the download and check that run.
    pub(crate) reshade: crate::reshade::Shared,
    pub(crate) projects: ProjectsSlot,
    pub(crate) job: Arc<Mutex<Job>>,
    pub(crate) builds: ProjectBuilds,
    pub(crate) next_generation: u64,
    /// The same job for several projects, one after another (bulk.rs).
    pub(crate) bulk: Option<bulk::Bulk>,
    /// Next Play session starts in Safe Launch mode (mods suspended).
    pub(crate) pending_safe_launch: bool,
    pub(crate) files: Vec<(&'static str, bool)>,
    pub(crate) files_for: String,
    /// A new install folder waiting for "move the projects there?" (from, to).
    pub(crate) pending_move: Option<(PathBuf, PathBuf)>,
    /// The folder the files were checked in was empty.
    pub(crate) empty: bool,
    /// The game's drive is not connected (an external SSD that is unplugged).
    pub(crate) unplugged: bool,
    /// When the game files were last looked at.
    pub(crate) files_checked: Option<Instant>,
    /// Whether the kept installs were checked against the list that is loaded now.
    pub(crate) kept_synced: bool,
    /// The drive search: `None` idle, `Some(None)` searching, `Some(Some(r))` done.
    pub(crate) finding: FindingSlot,
    /// What is known about each project's install, by repo.
    pub(crate) repos: Arc<Mutex<std::collections::HashMap<String, RepoState>>>,
    /// When every installed project was last checked for updates.
    pub(crate) last_auto_check: Option<Instant>,
    pub(crate) started: Instant,
    /// Why the last drive search found no game.
    pub(crate) find_error: Option<String>,
    /// Says that something changed, so the window asks for a new snapshot.
    pub(crate) ctx: Ctx,
    /// Which projects are on disk, and when that was looked at.
    pub(crate) installed_cache: Arc<Mutex<std::collections::HashMap<String, (Instant, bool)>>>,
    /// The memory each project's text reports, with a hash of that text: read again only when it changes.
    pub(crate) reported_cache: Mutex<std::collections::HashMap<String, (u64, reported::Reported)>>,
    /// The player's PC, once it was looked at (in the background at start).
    pub(crate) system: Arc<Mutex<Option<crate::system::SystemInfo>>>,
    /// The system's languages in order of preference, as the window reported them.
    pub(crate) system_languages: Vec<String>,
    /// Projects whose download found the repository taken down this session (#282), by key.
    pub(crate) taken_down: std::collections::BTreeSet<String>,
    /// Play on open, for this start (autoplay.rs).
    pub(crate) autoplay: autoplay::Autoplay,
}

#[derive(Default)]
pub(crate) struct ProjectBuilds(pub(crate) std::collections::BTreeMap<String, Arc<Mutex<Job>>>);

impl ProjectBuilds {
    pub(crate) fn key(repo: &str) -> String {
        // Use the install folder identity, including Windows' case insensitivity.
        slug(repo).to_ascii_lowercase()
    }

    pub(crate) fn get(&self, repo: &str) -> Option<&Arc<Mutex<Job>>> {
        self.0.get(&Self::key(repo))
    }

    pub(crate) fn start(&mut self, repo: &str, generation: u64) -> Option<Arc<Mutex<Job>>> {
        if self
            .get(repo)
            .is_some_and(|job| job.lock().unwrap().running)
        {
            return None;
        }
        let job = Arc::new(Mutex::new(Job {
            running: true,
            generation,
            repo: Some(repo.to_owned()),
            ..Job::default()
        }));
        self.0.insert(Self::key(repo), job.clone());
        Some(job)
    }

    pub(crate) fn running(&self) -> usize {
        self.0
            .values()
            .filter(|job| job.lock().unwrap().running)
            .count()
    }
}

#[test]
pub(crate) fn parallel_builds_reserve_each_install_folder_and_keep_separate_logs() {
    let mut builds = ProjectBuilds::default();
    let first = builds.start("owner/example", 1).unwrap();
    let second = builds.start("owner/other", 2).unwrap();
    assert!(builds.start("Owner/EXAMPLE", 3).is_none());
    first.lock().unwrap().log.push("first".into());
    second.lock().unwrap().log.push("second".into());
    assert_eq!(builds.running(), 2);
    assert_eq!(
        builds.get("owner/example").unwrap().lock().unwrap().log,
        ["first"]
    );
    assert_eq!(
        builds.get("owner/other").unwrap().lock().unwrap().log,
        ["second"]
    );
    first.lock().unwrap().running = false;
    assert_eq!(builds.running(), 1);
    assert!(builds.start("owner/example", 3).is_some());
}

/// How often installed projects are checked for updates: every 15 minutes.
pub(crate) const AUTO_CHECK_SECS: f64 = 15.0 * 60.0;

/// A project's install on this PC and the newest version online.
#[derive(Clone, Default)]
pub(crate) struct RepoState {
    pub(crate) checking: bool,
    /// Built and ready to play.
    pub(crate) installed: bool,
    /// The commit the installed build was made from.
    pub(crate) built: Option<String>,
    pub(crate) version: Option<String>,
    /// The newest commit online (`None` while unknown or unreachable).
    pub(crate) remote: Option<String>,
    pub(crate) activity: Option<build_activity::BuildActivity>,
    /// The project's own launcher (own_launcher.rs), when it has one.
    pub(crate) own_launcher: Option<OwnLauncher>,
}

/// A project's own launcher: its name, and whether it is on this PC or comes with its release.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub(crate) struct OwnLauncher {
    pub name: String,
    pub ready: bool,
}

/// What the background job does.
#[derive(Clone, PartialEq)]
pub(crate) enum Kind {
    Install,
    Play(saves::LaunchSave),
    Uninstall,
    /// Shaders into the cache ahead of time, without playing.
    Warm,
    /// Known problems: fix and verify them without playing.
    Fix,
    /// The player's "Clear shader cache" (opt-in), through the same fix step as Fix.
    ClearCache,
    /// Swap the installed build with the previous one (previous.rs).
    Rollback,
    /// Developer mode's "Run in console": one start the way Play does it, with no session
    /// record, its output kept live in a file and its command saved as a script (dev_run.rs).
    DevRun,
    /// Developer mode's test harness (harness.rs): a developer run watched by a scenario, which
    /// stops it and writes a verdict.
    Harness(Box<crate::harness::Scenario>),
    /// Open the project's own launcher, fetching it from the release first (own_launcher.rs).
    OwnLauncher,
    /// Run Darner's own download command (`get-dlss` or `get-fsr`) on a Darner build.
    DarnerTool(String),
}

/// Whether `name` is a branch a player may build: letters, digits and `._/-`, in git's
/// rules for branch names (no `..`, no empty parts, no leading `-`), checked before git sees it.
pub(crate) fn valid_branch(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 200
        && !name.starts_with(['-', '/'])
        && !name.ends_with(['/', '.'])
        && !name.ends_with(".lock")
        && !name.contains("..")
        && !name.contains("//")
        && name
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || b"._/-".contains(&byte))
}

/// Adds `repo` to a list of projects (favourites, watched) or takes it off; adding twice keeps one.
pub(crate) fn mark(list: &mut Vec<String>, repo: &str, on: bool) {
    let key = project_key(repo);
    list.retain(|marked| *marked != key);
    if on {
        list.push(key);
    }
}

#[test]
pub(crate) fn a_mark_is_kept_once_whatever_the_case_of_its_repo() {
    let mut favorites = Vec::new();
    mark(&mut favorites, "Owner/Build", true);
    mark(&mut favorites, "owner/build", true);
    mark(&mut favorites, "https://example.com/A.git", true);
    assert_eq!(favorites, ["owner/build", "https://example.com/A.git"]);
    mark(&mut favorites, "OWNER/build", false);
    mark(&mut favorites, "owner/unknown", false);
    assert_eq!(favorites, ["https://example.com/A.git"]);
    // Settings written before favourites and watched existed still load, and an
    // empty list is not written.
    let saved: Saved = serde_json::from_str("{}").unwrap();
    assert!(saved.favorites.is_empty() && saved.watched.is_empty());
    let json = serde_json::to_string(&saved).unwrap();
    assert!(
        !json.contains("favorites") && !json.contains("watched"),
        "{json}"
    );
}

pub(crate) fn project_key(repo: &str) -> String {
    if repo.contains("://") {
        repo.to_owned()
    } else {
        repo.to_ascii_lowercase()
    }
}

pub(crate) fn slug(repo: &str) -> String {
    if repo.contains("://") {
        let hash = ring::digest::digest(&ring::digest::SHA256, repo.as_bytes());
        let hex: String = hash.as_ref()[..16]
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect();
        return format!("git-{hex}");
    }
    repo.replace('/', "_")
}
