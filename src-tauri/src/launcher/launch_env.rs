//! The command and environment a launch runs with: switches, victory_env, shaders warm-up.

use super::*;

/// Windows needs this for git's read-only objects; `set_readonly(false)` is only ever applied to our own folders.
#[allow(clippy::permissions_set_readonly_false)]
pub(crate) fn clear_read_only(dir: &Path) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if let Ok(meta) = std::fs::symlink_metadata(&path) {
            if meta.file_type().is_symlink() {
                continue;
            }
            if meta.is_dir() {
                clear_read_only(&path);
            }
            let mut perm = meta.permissions();
            if perm.readonly() {
                perm.set_readonly(false);
                let _ = std::fs::set_permissions(&path, perm);
            }
        }
    }
    if let Ok(meta) = std::fs::metadata(dir) {
        let mut perm = meta.permissions();
        if perm.readonly() {
            perm.set_readonly(false);
            let _ = std::fs::set_permissions(dir, perm);
        }
    }
}

/// Ends every process whose program lives under `dir` (the game and the runner).
pub(crate) fn stop_programs_under(dir: &Path) {
    crate::platform::stop_programs_under(dir);
}

/// Checks a program can run here: a native or script file, with its execute
/// bit, not under quarantine. Fixes what it can and says what the player can
/// do when it cannot. A macOS `.app` bundle is handed back as it is.
pub(crate) fn runnable(path: PathBuf) -> Result<PathBuf, String> {
    let bundle = path.extension().is_some_and(|ext| ext == "app") && path.is_dir();
    if !bundle && !path.is_file() {
        return Err(format!(
            "{} is missing: install the build again.",
            path.display()
        ));
    }
    if !bundle {
        if crate::platform::binary_kind(&path) == crate::platform::Binary::Windows
            && cfg!(target_os = "macos")
            && crate::runner::current().is_none()
        {
            let program = path.display();
            return Err(msg!(
                "{program} is a Windows program. Choose a runner (CrossOver or Wine) in Settings under Windows builds on this Mac, or build the project from source on macOS."
            ));
        }
        if crate::platform::binary_kind(&path) == crate::platform::Binary::Windows
            && cfg!(target_os = "linux")
            && crate::runner::current().is_none()
        {
            return Err(crate::runner::NO_PROTON.to_owned());
        }
        crate::platform::make_executable(&path);
        if crate::platform::is_quarantined(&path) {
            crate::platform::clear_quarantine(&path);
            if crate::platform::is_quarantined(&path) {
                return Err(format!(
                    "macOS still holds {} in quarantine. Allow it in System Settings > Privacy & Security, or run: xattr -dr com.apple.quarantine \"{}\"",
                    path.display(),
                    path.display()
                ));
            }
        }
    }
    Ok(path)
}

/// The program `p` runs with: its build (under whatever name the project gives it), or a
/// build already on this PC.
pub(crate) fn project_exe(p: &Project) -> Result<PathBuf, String> {
    let exe = p
        .archive_program()
        .or_else(|| p.local_exe.as_ref().map(PathBuf::from))
        .unwrap_or_else(|| installed_exe(&p.repo));
    if crate::platform::is_program(&exe) {
        Ok(exe)
    } else {
        Err("this project is not installed yet: press Install".into())
    }
}

/// The environment victory.exe runs with, the same for the warm-up and for
/// Play: the project's own env vars (from its scripts/play.ps1) first, then
/// the mode, its data and cache folders, and the player's switches.
/// The `VICTORY_OUTPUT` a start sends: the chosen output size, but none on Series S (see
/// [`victory_env`]), where the title keeps its own.
pub(crate) fn output_switch(l: &Launch) -> Option<String> {
    if l.series_s {
        return None;
    }
    l.output.dimensions()
}

/// LarpCity's HDR variables: the switch, plus the display's peak and SDR white when known.
fn larp_hdr_aliases(peak: Option<u32>, white: Option<u32>) -> Vec<(&'static str, String)> {
    let mut out = vec![("DARNER_HDR", "1".to_owned())];
    if let Some(peak) = peak.filter(|peak| (200..=10_000).contains(peak)) {
        out.push(("DARNER_HDR_MAX_NITS", peak.to_string()));
    }
    if let Some(white) = white.filter(|white| (80..=500).contains(white)) {
        out.push(("DARNER_HDR_PAPER_WHITE", white.to_string()));
    }
    out
}

fn env_value(command: &Command, key: &str) -> Option<String> {
    command.get_envs().find_map(|(name, value)| {
        (name == key)
            .then(|| value.map(|value| value.to_string_lossy().into_owned()))
            .flatten()
    })
}

#[cfg(test)]
#[test]
fn larp_hdr_aliases_carry_the_displays_nits_within_their_range() {
    assert_eq!(
        larp_hdr_aliases(Some(1000), Some(203)),
        vec![
            ("DARNER_HDR", "1".to_owned()),
            ("DARNER_HDR_MAX_NITS", "1000".to_owned()),
            ("DARNER_HDR_PAPER_WHITE", "203".to_owned()),
        ]
    );
    assert_eq!(
        larp_hdr_aliases(Some(50), Some(900)),
        vec![("DARNER_HDR", "1".to_owned())]
    );
}

#[cfg(test)]
#[test]
pub(crate) fn series_s_starts_keep_the_titles_output_size() {
    let mut l = test_launch(std::env::temp_dir());
    l.output = OutputResolution::P1440;
    l.series_s = true;
    assert_eq!(
        output_switch(&l),
        None,
        "#237: Series S with 2560x1440 stopped at start"
    );
    l.series_s = false;
    assert_eq!(output_switch(&l).as_deref(), Some("2560x1440"));
    l.output = OutputResolution::Default;
    assert_eq!(output_switch(&l), None);
}

pub(crate) fn victory_env(c: &mut Command, p: &Project, l: &Launch) {
    // A ZIP build's program, or one in the repo's own files: its folder and launch scripts.
    let shipped = p.archive_program().or_else(|| {
        release::read(&target_dir(&p.repo))
            .filter(|r| r.kind == release::Kind::Repo)
            .map(|_| installed_exe(&p.repo))
    });
    if let Some(program) = shipped {
        if let Some(directory) = program.parent() {
            c.current_dir(directory);
            if !l.use_script_defaults {
                for (key, value) in build_zip::launch_defaults(directory) {
                    c.env(key, value);
                }
                // A fork's own launch .bat (RAZDA4A XEN.bat) carries its tuned settings.
                for (key, value) in build_zip::batch_defaults(directory) {
                    c.env(key, value);
                }
            }
        }
    }
    // The game's folder is always named, so the runtime never has to guess it (the player's own VICTORY_/DARNER_ lines below still win).
    let (leonida, darner, larp) = match l.engine_override.as_deref() {
        Some("darner") => (false, true, false),
        Some("leonida") => (true, false, false),
        Some("larp") => (false, false, true),
        Some("victory") => (false, false, false),
        _ => (
            is_leonida_source(&p.source_dir()),
            is_darner_project(p, None),
            is_larp_project(p, None),
        ),
    };
    let prefix = if darner {
        "DARNER_"
    } else if larp {
        "LARP_"
    } else if leonida {
        "LEONIDA_"
    } else {
        "VICTORY_"
    };
    c.env("VICTORY_GAME_DIR", &l.game_dir);
    if leonida {
        c.env("LEONIDA_GAME_DIR", &l.game_dir);
    }
    if darner {
        c.env("DARNER_GAME_DIR", &l.game_dir);
    }
    if larp {
        c.env("LARP_GAME_DIR", &l.game_dir);
    }
    // Developer mode: a crash prints its whole backtrace into the log (the player's own lines still win).
    if l.verbose {
        c.env("RUST_BACKTRACE", "full");
    }
    if !l.use_script_defaults {
        for (k, v) in detect_launch_env(&p.source_dir()) {
            c.env(&k, &v);
        }
    }
    if !l.keep_game_settings {
        if l.series_s {
            c.env(format!("{prefix}OWN_UPSCALER"), "1");
            c.env(format!("{prefix}RENDER_SCALE"), format!("{:.2}", l.scale));
        }
        // Not on Series S: the output-size patch was worked out on Series X, and on a Series S
        // start (victory-amd, RX 9070 XT, #237) the title stopped in its back-buffer setup 0.7 s
        // in with it; with the title's own output it played. Series S keeps the title's size.
        if let Some(size) = output_switch(l) {
            c.env(format!("{prefix}OUTPUT"), &size);
            if larp {
                c.env("LARP_RESOLUTION", &size);
            }
        }
    }
    let ws = workspace();
    let shared_sdk = sdk::shared_status(&ws);
    let resolved_sdk = sdk::resolve_project_sdk(Some(&effective_project_root(p)), &shared_sdk);
    if let Some(dir) = resolved_sdk.dlss_dir {
        if larp {
            c.env("LARP_DLSS_PATH", &dir);
        }
        c.env(format!("{prefix}STREAMLINE_DIR"), dir);
    } else if larp {
        let sl_dir = crate::streamline::default_dir();
        if sl_dir.join("nvngx_dlss.dll").is_file() {
            c.env("LARP_DLSS_PATH", &sl_dir);
        }
    }
    if let Some(dir) = resolved_sdk.fsr_dir {
        if larp {
            c.env("LARP_FSR_PATH", &dir);
        }
        c.env(format!("{prefix}FIDELITYFX_DIR"), dir);
    }
    if larp
        && !l.extra.lines().any(|line| {
            line.split_once('=')
                .is_some_and(|(k, _)| k.trim() == "LARP_SHADER_REPLACE")
        })
    {
        let exe_dir = project_exe(p)
            .ok()
            .and_then(|e| e.parent().map(Path::to_path_buf));
        let shader_dir = [
            exe_dir.as_ref().map(|d| d.join("shader-replace")),
            exe_dir
                .as_ref()
                .map(|d| d.join("bin").join("shader-replace")),
            Some(builds_dir(p).join("shader-replace")),
            Some(p.source_dir().join("target").join("shader-replace")),
            Some(p.source_dir().join("shader-replace")),
        ]
        .into_iter()
        .flatten()
        .find(|d| d.is_dir());
        if let Some(dir) = shader_dir {
            c.env("LARP_SHADER_REPLACE", dir);
        }
    }
    let data = project_data(&p.repo);
    let _ = std::fs::create_dir_all(&data);
    c.env(format!("{prefix}DATA_DIR"), &data);
    c.env(
        format!("{prefix}CACHE_DIR"),
        run_cache(&p.repo, &l.game_dir),
    );
    if leonida {
        let menu_file = data.join("victory-settings.txt");
        c.env("LEONIDA_MENU_FILE", &menu_file);
        if let Ok(saved) = std::fs::read_to_string(&menu_file) {
            for line in saved.lines() {
                if let Some((k, v)) = line.split_once('=') {
                    let k = k.trim();
                    if script_preset::is_switch_name(k) {
                        c.env(k, v.trim());
                    }
                }
            }
        }
    }
    for line in l.extra.lines() {
        if let Some((k, v)) = line.split_once('=') {
            let k = k.trim();
            // KLBF Lab's own switches (KLBF_FPS_CAP, KLBF_DSTORAGE_CACHE_MB...) as well as VICTORY_ ones.
            if script_preset::has_switch_prefix(k) && k != script_preset::OWN_STARTER_ONLY {
                c.env(k, v.trim());
            }
        }
    }
    // LarpCity's launch script clears LARP_* before starting the game, so its HDR settings
    // reach it as the DARNER_ aliases (hdr.rs reads both). The nits come from the display
    // the player put the game on, or the primary one.
    if larp
        && env_value(c, "LARP_HDR").as_deref() == Some("1")
        && env_value(c, "DARNER_HDR").is_none()
    {
        let (x, y) = saved_monitor(&p.repo).unwrap_or((0, 0));
        let (_, peak, white) = crate::fullscreen::hdr_nits(x, y);
        for (key, value) in larp_hdr_aliases(peak, white) {
            if env_value(c, key).is_none() {
                c.env(key, value);
            }
        }
    }
    // `auto`, from whichever source, is refused by builds that know only `default` and the
    // model letters (#195); it is the default model.
    let preset = c
        .get_envs()
        .find(|(key, _)| *key == "VICTORY_DLSS_PRESET")
        .and_then(|(_, value)| value)
        .map(|value| value.to_string_lossy().into_owned());
    if let Some(fixed) = preset.as_deref().and_then(start_fixes::dlss_preset) {
        c.env("VICTORY_DLSS_PRESET", fixed);
    }
}

/// The F1 menu's file. The game writes it when a choice applies at the next Play; Neptune's own
/// launcher reads it the same way (`%LOCALAPPDATA%\ProjectNeptune\menu.txt`).
pub(crate) fn f1_menu_file() -> Option<PathBuf> {
    std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        // On a Mac the game runs in a runner's bottle or prefix, and keeps the file there.
        .or_else(|| crate::runner::current().and_then(|runner| runner.local_app_data()))
        .map(|dir| dir.join("ProjectNeptune").join("menu.txt"))
}

pub(crate) fn f1_menu_text() -> Option<String> {
    std::fs::read_to_string(f1_menu_file()?).ok()
}

/// The `VICTORY_NAME=value` or `DARNER_NAME=value` lines of the F1 menu's file, in order.
pub(crate) fn f1_menu_switches(text: &str) -> Vec<(String, String)> {
    text.lines()
        .filter_map(|line| {
            let (name, value) = line.trim().split_once('=')?;
            let valid = (name.starts_with("VICTORY_") || name.starts_with("DARNER_"))
                && name
                    .bytes()
                    .all(|b| b.is_ascii_uppercase() || b.is_ascii_digit() || b == b'_');
            valid.then(|| (name.to_string(), value.trim().to_string()))
        })
        .collect()
}

/// The RTX generation of a card's name (`NVIDIA GeForce RTX 4060` is 40); 0 when it names none.
pub(crate) fn rtx_generation(name: &str) -> u32 {
    let lower = name.to_ascii_lowercase();
    let Some(at) = lower.find("rtx") else {
        return 0;
    };
    if lower[..at]
        .chars()
        .last()
        .is_some_and(|c| c.is_ascii_alphanumeric())
    {
        return 0;
    }
    let rest = lower[at + 3..].trim_start();
    let digits: String = rest.chars().take_while(|c| c.is_ascii_digit()).collect();
    if rest[digits.len()..]
        .chars()
        .next()
        .is_some_and(|c| c.is_ascii_alphanumeric())
    {
        return 0;
    }
    let b = digits.as_bytes();
    match b {
        [g @ b'2'..=b'9', b'0', b'5'..=b'9', b'0'] => u32::from(g - b'0') * 10,
        _ => 0,
    }
}

pub(crate) fn extra_sets(extra: &str, name: &str, value: &str) -> bool {
    extra.lines().any(|line| {
        line.split_once('=')
            .is_some_and(|(k, v)| k.trim() == name && v.trim() == value)
    })
}

/// Whether the player's lines name the switch `name`, with any value.
pub(crate) fn extra_names(extra: &str, name: &str) -> bool {
    extra
        .lines()
        .any(|line| line.split_once('=').is_some_and(|(k, _)| k.trim() == name))
}

/// The DLSS and frame-generation switches for one run, set the way Neptune's own launcher sets them:
/// the F1 menu's saved choice, only on NVIDIA RTX cards, with NVIDIA's files in `dir`. The player's own
/// Launch options that name these switches win (nothing is set then). Returns the switches and, for the
/// run's log, why any were left off.
pub(crate) fn streamline_switches(
    menu: &[(String, String)],
    extra: &str,
    gpus: &[(Option<&str>, String)],
    windows: bool,
    series_s: bool,
    metalfx: bool,
    dir: &Path,
) -> (Vec<(String, String)>, Vec<String>) {
    let mut notes = Vec::new();
    let names_own = ["VICTORY_STREAMLINE_DIR", "VICTORY_DLSS", "VICTORY_FRAMEGEN"]
        .iter()
        .any(|name| {
            extra
                .lines()
                .any(|line| line.split_once('=').is_some_and(|(k, _)| k.trim() == *name))
        });
    if names_own {
        return (Vec::new(), notes);
    }
    let value = |name: &str| {
        menu.iter()
            .rev()
            .find(|(k, _)| k == name)
            .map(|(_, v)| v.as_str())
    };
    let dlss = value("VICTORY_DLSS") == Some("1");
    let mut frames: u32 = if value("VICTORY_FRAMEGEN") == Some("1") {
        value("VICTORY_FRAMEGEN_X")
            .and_then(|x| x.trim().parse::<u32>().ok())
            .filter(|x| *x >= 2)
            .map_or(1, |x| (x - 1).min(5))
    } else {
        0
    };
    if !dlss && frames == 0 {
        return (Vec::new(), notes);
    }
    let gen = gpus
        .iter()
        .filter(|(vendor, _)| *vendor == Some("nvidia"))
        .map(|(_, name)| rtx_generation(name))
        .max()
        .unwrap_or(0);
    let mut why: Option<String> = None;
    if metalfx {
        // A Mac through a runner: its D3DMetal runs DLSS upscaling on MetalFX, on any Apple GPU.
        if frames > 0 {
            notes.push("frame generation does not run through MetalFX: off".into());
            frames = 0;
        }
        if !dlss {
            why = Some("nothing left to turn on".into());
        }
    } else if !windows {
        why = Some("NVIDIA's files are checked on Windows only".into());
    } else if gen < 20 {
        why = Some("no NVIDIA RTX card found".into());
    } else {
        if frames > 0 && gen < 40 {
            notes.push("frame generation needs an RTX 40 or 50 card: off".into());
            frames = 0;
        }
        if frames > 1 && gen < 50 {
            notes.push("more than 2x needs an RTX 50 card: 2x".into());
            frames = 1;
        }
        let draw_threads = extra_sets(extra, "VICTORY_THIN", "1")
            || extra_sets(extra, "VICTORY_ASYNC_SUBMIT", "1");
        if frames > 0 && !draw_threads {
            notes.push(
                "frame generation needs Extra draw threads (VICTORY_THIN=1 in Launch options): off"
                    .into(),
            );
            frames = 0;
        }
        if frames > 0 && !dlss && !series_s {
            notes.push("frame generation on Series X needs DLSS upscaling as well: off".into());
            frames = 0;
        }
        if frames == 0 && !dlss {
            why = Some("nothing left to turn on".into());
        }
    }
    if why.is_none() {
        let files = crate::streamline::needed(frames > 0, dlss);
        // The player's own folder on a Mac has no Windows signature check behind it: the files must be there.
        why = if metalfx {
            crate::streamline::present(dir, &files)
        } else {
            crate::streamline::missing(dir, &files)
        };
    }
    if let Some(why) = why {
        notes.push(format!("DLSS and frame generation off: {why}"));
        return (Vec::new(), notes);
    }
    let mut env = vec![(
        "VICTORY_STREAMLINE_DIR".to_string(),
        dir.display().to_string(),
    )];
    if frames > 0 {
        env.push(("VICTORY_FRAMEGEN".into(), "1".into()));
        env.push(("VICTORY_FRAMEGEN_FRAMES".into(), frames.to_string()));
        env.push(("VICTORY_FRAMEGEN_X".into(), (frames + 1).to_string()));
    }
    if dlss {
        env.push(("VICTORY_DLSS".into(), "1".into()));
        if let Some(mode) = value("VICTORY_DLSS_MODE") {
            env.push(("VICTORY_DLSS_MODE".into(), mode.to_string()));
        }
    }
    if metalfx {
        notes.push(format!(
            "DLSS upscaling through MetalFX, with the Streamline files in {}; the runner's DLSS setting must be on (in CrossOver: the bottle's DLSS)",
            dir.display()
        ));
        return (env, notes);
    }
    let frame_gen = if frames > 0 {
        format!("{}x", frames + 1)
    } else {
        "off".into()
    };
    notes.push(format!(
        "using NVIDIA's Streamline: DLSS upscaling {}, frame generation {frame_gen}, NVIDIA's files in {}",
        if dlss { "on" } else { "off" },
        dir.display()
    ));
    (env, notes)
}

/// Sets this run's Streamline switches on `c` from the F1 menu's file `menu` (see [`streamline_switches`]),
/// logs why any are off, and returns the names it set so the next start can clear them.
pub(crate) fn set_streamline_switches(
    c: &mut Command,
    job: &Arc<Mutex<Job>>,
    l: &Launch,
    menu: &str,
) -> Vec<String> {
    let dir = l
        .metalfx
        .clone()
        .unwrap_or_else(crate::streamline::default_dir);
    let (mut env, notes) = streamline_switches(
        &f1_menu_switches(menu),
        &l.extra,
        &l.hardware.gpus,
        l.hardware.windows,
        l.series_s,
        l.metalfx.is_some(),
        &dir,
    );
    // The FSR upscaler DLL (Settings › Graphics): only when DLSS upscaling is off, as in Neptune's launcher,
    // and not when the player's own Launch options name it. The runtime does not say when its DLL is
    // missing, so the launcher does.
    let dlss_on = env
        .iter()
        .any(|(name, value)| name == "VICTORY_DLSS" && value == "1")
        || extra_sets(&l.extra, "VICTORY_DLSS", "1");
    let names_fsr = l
        .extra
        .lines()
        .filter_map(|line| line.split_once('='))
        .any(|(k, _)| k.trim() == "VICTORY_FSR_DLL");
    let mut notes = notes;
    if let Some(path) = l.fsr_dll.as_ref() {
        if names_fsr {
            // The player's own line wins.
        } else if dlss_on {
            notes.push("the FSR upscaler DLL is not used while DLSS upscaling is on".into());
        } else if path.is_file() {
            env.push(("VICTORY_FSR_DLL".into(), path.display().to_string()));
        } else {
            notes.push(format!(
                "the upscaler DLL {} is not there: the title's FidelityFX upscaler has no file this run",
                path.display()
            ));
        }
    }
    let mut j = job.lock().unwrap();
    for note in notes {
        j.log.push(note);
    }
    drop(j);
    env.into_iter()
        .map(|(name, value)| {
            c.env(&name, value);
            name
        })
        .collect()
}

/// Runs the game. When the F1 menu saves a choice that applies at the next Play, the game is
/// closed (it saves first) and started again, so the player does not have to restart it.
/// At most a few restarts in one Play. Each start gets the menu's current Streamline switches.
pub(crate) fn run_until_f1_restart(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    c: &mut Command,
    l: &Launch,
    spawned: impl Fn(u32),
) -> Result<(), String> {
    use std::sync::atomic::{AtomicBool, Ordering};
    const RESTARTS_AT_MOST: u32 = 3;
    let mut restarts = 0;
    let mut set_here: Vec<String> = Vec::new();
    loop {
        let menu = f1_menu_text();
        let before = menu.clone();
        for name in set_here.drain(..) {
            c.env_remove(name);
        }
        set_here = set_streamline_switches(c, job, l, menu.as_deref().unwrap_or(""));
        let finished = Arc::new(AtomicBool::new(false));
        let changed = Arc::new(AtomicBool::new(false));
        let watcher = {
            let (job, finished, changed) = (job.clone(), finished.clone(), changed.clone());
            std::thread::spawn(move || {
                while !finished.load(Ordering::Relaxed) {
                    std::thread::sleep(std::time::Duration::from_millis(500));
                    let pid = job.lock().unwrap().pid;
                    if let Some(pid) = pid {
                        if f1_menu_text() != before {
                            // Give the game time to finish writing the file, and check it still differs.
                            std::thread::sleep(std::time::Duration::from_millis(1500));
                            if finished.load(Ordering::Relaxed) || f1_menu_text() == before {
                                continue;
                            }
                            changed.store(true, Ordering::Relaxed);
                            job.lock().unwrap().ended_by_launcher = true;
                            crate::platform::stop_program(pid);
                            break;
                        }
                    }
                }
            })
        };
        let result = run_with(job, ctx, c, &spawned);
        // The process has exited: no pid is left for the watcher to end.
        job.lock().unwrap().pid = None;
        finished.store(true, Ordering::Relaxed);
        let _ = watcher.join();
        // The exit was classified when the process ended (run_with_output). A mark the watcher
        // set after that (the game had already closed by itself) belongs to no start: it must not
        // make the next start's exit look like the launcher's.
        job.lock().unwrap().ended_by_launcher = false;
        let stopped = job.lock().unwrap().stopped;
        if !changed.load(Ordering::Relaxed) {
            return result;
        }
        // The launcher closed the game for the F1 menu: that is not a crash, so nothing is reported for it.
        if stopped || restarts >= RESTARTS_AT_MOST {
            return Ok(());
        }
        restarts += 1;
        // The session goes on: the next start adds to this Play's record (record_play_spawn).
        stage(
            job,
            ctx,
            msg_str!("Restarting the game to apply the F1 menu's choice"),
        );
    }
}

pub(crate) fn victory_help(exe: &Path, subcommand: &str) -> Option<String> {
    // Asked again for every check and start (through Wine or CrossOver on a Mac, seconds each):
    // one answer per program, subcommand and build of the file.
    type Key = (PathBuf, String, Option<std::time::SystemTime>, u64);
    static ANSWERS: std::sync::OnceLock<Mutex<std::collections::HashMap<Key, Option<String>>>> =
        std::sync::OnceLock::new();
    let meta = std::fs::metadata(exe).ok()?;
    let key = (
        exe.to_path_buf(),
        subcommand.to_owned(),
        meta.modified().ok(),
        meta.len(),
    );
    let answers = ANSWERS.get_or_init(Default::default);
    if let Some(answer) = answers.lock().unwrap().get(&key) {
        return answer.clone();
    }
    let answer = victory_help_uncached(exe, subcommand);
    answers.lock().unwrap().insert(key, answer.clone());
    answer
}

pub(crate) fn victory_help_uncached(exe: &Path, subcommand: &str) -> Option<String> {
    let mut command = Command::new(exe);
    command.args([subcommand, "--help"]);
    crate::runner::adapt(&mut command);
    hide_window(&mut command);
    let output = command.output().ok()?;
    output
        .status
        .success()
        .then(|| String::from_utf8_lossy(&output.stdout).into_owned())
}

/// Whether a program is a VIctory fork under any name: it exports the Agility SDK symbols
/// and its `run` command answers `--help`. Only then is it started with `run`.
pub(crate) fn is_victory_fork(exe: &Path) -> bool {
    crate::diagnose::exe_names_agility(exe) && victory_help(exe, "run").is_some()
}

/// Some forks open their pipeline bookkeeping files even before the first game run.
pub(crate) fn prepare_pipeline_cache(command: &Command) -> Result<(), String> {
    let Some(cache) = command.get_envs().find_map(|(key, value)| {
        (key == "VICTORY_CACHE_DIR")
            .then_some(value)
            .flatten()
            .filter(|path| !path.is_empty())
    }) else {
        return Ok(());
    };
    let cache = Path::new(cache);
    let folder = command
        .get_current_dir()
        .unwrap_or(Path::new("."))
        .join(cache)
        .join("pipelines");
    std::fs::create_dir_all(&folder).map_err(|error| {
        format!(
            "Could not create the pipeline cache folder {}: {error}",
            folder.display()
        )
    })
}

#[cfg(test)]
#[test]
pub(crate) fn pipeline_warm_up_creates_the_configured_cache_on_first_use() {
    let root =
        std::env::temp_dir().join(format!("vilauncher-pipeline-cache-{}", std::process::id()));
    let mut command = Command::new("victory.exe");
    command
        .current_dir(&root)
        .env("VICTORY_CACHE_DIR", "custom cache");
    prepare_pipeline_cache(&command).unwrap();
    prepare_pipeline_cache(&command).unwrap();
    assert!(root.join("custom cache").join("pipelines").is_dir());
    std::fs::remove_dir(root.join("custom cache").join("pipelines")).unwrap();
    std::fs::remove_dir(root.join("custom cache")).unwrap();
    std::fs::remove_dir(root).unwrap();
}

#[cfg(all(test, windows))]
#[test]
pub(crate) fn a_moved_game_folder_keeps_its_path_under_the_drive() {
    assert_eq!(
        folder_tail(Path::new(r"E:\Games\Scarlett")),
        Some(PathBuf::from(r"Games\Scarlett"))
    );
    assert_eq!(folder_tail(Path::new(r"E:\")), None);
    assert!(drive_connected(Path::new(r"C:\")));
    assert!(drive_connected(Path::new("relative")));
    assert_eq!(
        drive_connected(Path::new(r"Z:\Games\Scarlett")),
        Path::new(r"Z:\").exists()
    );
}

/// Makes sure a launch profile's program has its compiled replacement shaders: when none of
/// its places holds them and the profile's ready-made package is offered (launch_profile.rs,
/// `OFFER_PREBUILT`), downloads that package from the third party hosting it (never from the
/// launcher), checks its SHA-256 and unpacks only its `shader-replace` folder into the
/// launcher's folder for the build. The folder found, or why there is none.
pub(crate) fn ensure_replacements(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    profile: &crate::launch_profile::Profile,
    exe: &Path,
) -> Result<PathBuf, NoReplacements> {
    let others = replacement_places(&p.repo, profile);
    let found = profile.replacements_for(exe, &others);
    if let Some(found) = found
        .as_ref()
        .filter(|dir| crate::launch_profile::has_compiled_replacements(dir))
    {
        return Ok(found.clone());
    }
    let (Some(prebuilt), Some(dest)) = (profile.offered_prebuilt(), others.last()) else {
        return Err(NoReplacements::Missing(format!(
            "{} has no compiled replacement shaders, and no package to take them from",
            profile.id
        )));
    };
    if !cfg!(windows) {
        return Err(NoReplacements::Missing(format!(
            "{} is for Windows",
            prebuilt.asset
        )));
    }
    stage(
        job,
        ctx,
        msg_str!("Downloading the author's ready-made package"),
    );
    let url = prebuilt.url();
    job.lock().unwrap().log.push(format!(
        "This build has no compiled replacement shaders: downloading them in {} {} from {url}, its author's package hosted by a third party (not by {}), checked against its SHA-256.",
        prebuilt.asset, prebuilt.tag, brand::NAME
    ));
    let downloads = target_dir(&p.repo).join("download");
    std::fs::create_dir_all(&downloads)
        .map_err(|error| NoReplacements::Download(error.to_string()))?;
    let file = downloads.join(prebuilt.asset);
    let result = (|| {
        let response = ureq::AgentBuilder::new()
            .timeout_connect(std::time::Duration::from_secs(30))
            .timeout_read(std::time::Duration::from_secs(120))
            .user_agent(crate::brand::USER_AGENT)
            .build()
            .get(&url)
            .call()
            .map_err(|error| {
                NoReplacements::Download(format!("Could not download {}: {error}", prebuilt.asset))
            })?;
        let digest = release::save(
            response,
            prebuilt.asset,
            None,
            4 * 1024 * 1024 * 1024,
            &file,
            &|line| {
                job.lock().unwrap().log.push(line);
                ctx.request_repaint();
            },
        )
        .map_err(NoReplacements::Download)?;
        if !crate::launch_profile::checksum_matches(prebuilt, &digest) {
            return Err(NoReplacements::Checksum(format!(
                "{} does not match its SHA-256 checksum (expected {}, got {digest}), so it was not used",
                prebuilt.asset, prebuilt.sha256
            )));
        }
        crate::launch_profile::install_replacements(prebuilt, &file, &digest, dest)
            .map_err(NoReplacements::Missing)
    })();
    let _ = std::fs::remove_file(&file);
    let count = result?;
    job.lock().unwrap().log.push(format!(
        "Put {count} files of the package's compiled replacement shaders in {}.",
        dest.display()
    ));
    Ok(dest.clone())
}

#[derive(Debug)]
pub(crate) enum NoReplacements {
    Missing(String),
    Download(String),
    Checksum(String),
}

impl NoReplacements {
    pub(crate) fn reason(&self) -> &str {
        match self {
            Self::Missing(reason) | Self::Download(reason) | Self::Checksum(reason) => reason,
        }
    }

    pub(crate) fn explain(&self) -> String {
        match self {
            Self::Missing(_) => msg!("This build has no compiled replacement shaders (its shader-replace folder), so the game cannot start. The build makes them from the project's shaders folder with the shader compiler from the Windows SDK. Press Fix and verify, then Update to build it again. If its source has no shaders folder, only the project's makers can provide them."),
            Self::Download(_) => msg!("This build has no compiled replacement shaders, so the launcher tried to download them in their author's ready-made package, and the download failed. The game cannot start without them. Check the internet connection, then press Play again."),
            Self::Checksum(_) => msg!("This build has no compiled replacement shaders, so the launcher downloaded them in their author's ready-made package, but the file was not the expected one (its checksum differs), so it was not used. The game cannot start without them. Try again later; if it keeps happening, the launcher needs an update."),
        }
    }
}

pub(crate) fn installed_version(repo: &str) -> Option<String> {
    release::read(&target_dir(repo))
        .filter(|r| r.kind != release::Kind::Repo)
        .map(|r| r.tag)
        .or_else(|| std::fs::read_to_string(built_file(repo)).ok())
        .map(|v| v.trim().to_owned())
        .filter(|v| !v.is_empty())
}

pub(crate) fn local_build_version(p: &Project, exe: &Path) -> Option<String> {
    let from_txt = exe
        .parent()
        .and_then(|dir| {
            [Some(dir), dir.parent()]
                .into_iter()
                .flatten()
                .find_map(|d| std::fs::read_to_string(d.join("BUILD.txt")).ok())
        })
        .map(|s| s.trim().to_owned())
        .filter(|s| !s.is_empty());
    from_txt.or_else(|| p.local_exe.as_ref().map(|_| p.name.clone()))
}

pub(crate) fn replacement_places(
    repo: &str,
    profile: &crate::launch_profile::Profile,
) -> Vec<PathBuf> {
    let Some((_, folder)) = profile.replacements else {
        return Vec::new();
    };
    let source = repo_dir(repo);
    let source = cargo_workspace(&source).unwrap_or(source);
    vec![
        target_dir(repo).join(folder),
        source.join("target").join(folder),
        target_dir(repo).join("package").join(folder),
    ]
}

#[allow(clippy::too_many_arguments)]
pub(crate) fn profile_command(
    job: &Arc<Mutex<Job>>,
    profile: &crate::launch_profile::Profile,
    p: &Project,
    l: &Launch,
    exe: &Path,
    replacements: &[PathBuf],
    cache: &Path,
    data: &Path,
    version: Option<&str>,
) -> Command {
    let say = |line: String| job.lock().unwrap().log.push(line);
    if let Some(version) = version {
        match profile.clear_for_version(cache, version) {
            Ok(cleared) if !cleared.is_empty() => say(format!(
                "A new version of {}: emptied its old translated shaders and pipelines in {}.",
                profile.id,
                cache.display()
            )),
            Ok(_) => {}
            Err(error) => say(format!("Could not empty the old version's caches: {error}")),
        }
    }
    if profile.first_run(cache) {
        say("First run of this build: it holds the game at its menu, with a count across the top, while it makes about 58,000 pipelines (minutes to an hour, depending on the processor). Later runs reuse them, so keep the cache.".to_owned());
    }
    let folders = crate::launch_profile::Folders {
        cache,
        data,
        replacements,
    };
    let _ = std::fs::create_dir_all(cache);
    let _ = std::fs::create_dir_all(data);
    say(format!(
        "Starting {} as its own launch script does (launch profile {}).",
        exe.display(),
        profile.id
    ));
    let mut cmd = profile.command(
        exe,
        &l.game_dir.join(EXE_NAME),
        l.series_s,
        l.graphics.runtime,
        &folders,
        &l.extra,
        &l.args,
    );
    // Keep Palmetto Launcher's shared SDK & OutputResolution fallbacks if not set beside the exe or in switches.
    let has_switch = |key: &str| {
        l.extra
            .lines()
            .any(|line| line.split_once('=').is_some_and(|(k, _)| k.trim() == key))
    };
    let has_env = |cmd: &Command, key: &str| cmd.get_envs().any(|(k, v)| k == key && v.is_some());
    if profile.id == "larp" {
        if !l.keep_game_settings && !has_switch("LARP_RESOLUTION") {
            if let Some(size) = output_switch(l) {
                cmd.env("LARP_RESOLUTION", size);
            }
        }
        let shared_sdk = sdk::shared_status(&workspace());
        let resolved_sdk = sdk::resolve_project_sdk(Some(&effective_project_root(p)), &shared_sdk);
        if !has_env(&cmd, "LARP_DLSS_PATH") && !has_switch("LARP_DLSS_PATH") {
            if let Some(dir) = resolved_sdk.dlss_dir {
                cmd.env("LARP_DLSS_PATH", dir);
            } else {
                let sl_dir = crate::streamline::default_dir();
                if sl_dir.join("nvngx_dlss.dll").is_file() {
                    cmd.env("LARP_DLSS_PATH", sl_dir);
                }
            }
        }
        if !has_env(&cmd, "LARP_FSR_PATH") && !has_switch("LARP_FSR_PATH") {
            if let Some(dir) = resolved_sdk.fsr_dir {
                cmd.env("LARP_FSR_PATH", dir);
            }
        }
    }
    cmd
}

pub(crate) fn prefer_main_gpu(job: &Arc<Mutex<Job>>, p: &Project, l: &Launch, exe: &Path) {
    if l.hardware.gpus.len() < 2 || !exe.starts_with(target_dir(&p.repo)) {
        return;
    }
    let line = match crate::platform::prefer_high_performance_gpu(exe) {
        Ok(false) => return,
        Ok(true) => "This PC has more than one graphics chip: set Windows' graphics choice for this program to High performance (Settings, System, Display, Graphics changes it).".to_owned(),
        Err(error) => format!("Could not set the program's graphics choice: {error}"),
    };
    job.lock().unwrap().log.push(line);
}

pub(crate) fn warm_up_failed_line(reason: &str) -> String {
    let reason = reason.trim().trim_end_matches('.');
    format!("Warm-up failed: {reason}. Starting the game anyway.")
}

/// Fills the same shader cache as Play, using the commands the installed fork exposes.
pub(crate) fn warm(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    l: &Launch,
) -> Result<(), String> {
    place_build_outputs(job, p);
    if let Some(profile) = project_exe(p)
        .ok()
        .and_then(|exe| crate::launch_profile::for_program(&exe))
    {
        return Err(format!(
            "{} makes its shaders and pipelines itself on its first run, so the launcher's warm-up is not used for it",
            profile.id
        ));
    }
    let (exe, _) = crate::platform::program_for(&runnable(project_exe(p)?)?);
    prefer_main_gpu(job, p, l, &exe);
    // A runtime with its own launch profile (larp): started as its own launch script does.
    let profile = crate::launch_profile::for_program(&exe);
    let version = installed_version(&p.repo).or_else(|| local_build_version(p, &exe));
    if let Some(profile) = profile {
        if version.as_deref().is_some_and(|v| profile.is_broken(v)) {
            return Err(msg!(
                "This version of the build is known to be broken, so Play is stopped. Press Update to install a fixed one."
            ));
        }
        // Without its compiled replacement shaders the runtime stops at once with its own
        // "no replacement shaders" error (#375): say what is missing instead.
        // The author's package's, when the build made none (launch_profile.rs, OFFER_PREBUILT).
        if profile.replacements.is_some() {
            if let Err(error) = ensure_replacements(job, ctx, p, profile, &exe) {
                let others = replacement_places(&p.repo, profile);
                let looked: Vec<String> = others.iter().map(|d| d.display().to_string()).collect();
                job.lock().unwrap().log.push(format!(
                    "{}. Looked beside {}, two folders up, and at {}.",
                    error.reason(),
                    exe.display(),
                    looked.join(", ")
                ));
                return Err(error.explain());
            }
        }
    }
    let files: Vec<PathBuf> = WARM_FILES
        .iter()
        .map(|f| l.game_dir.join(f))
        .filter(|f| f.is_file())
        .collect();
    if files.is_empty() {
        return Err("the game files were not found: choose their folder in Settings".into());
    }
    let translate = victory_help(&exe, "translate");
    let supports_flag = |help: &str, flag: &str| help.split_whitespace().any(|word| word == flag);
    let translate_cache = translate
        .as_deref()
        .filter(|help| supports_flag(help, "--cache"));
    let mut commands = Vec::new();
    let mut shaders = Command::new(&exe);
    if let Some(help) = translate_cache {
        shaders.args(["translate", "--cache"]);
        if l.pipelines && supports_flag(help, "--pipelines") {
            shaders.arg("--pipelines");
        }
    } else if victory_help(&exe, "shaders").is_some() {
        shaders.arg("shaders");
    } else {
        return Err(
            "this build offers neither translate --cache nor shaders for shader warm-up".into(),
        );
    }
    shaders.args(&files);
    commands.push(shaders);
    if l.pipelines && !translate_cache.is_some_and(|help| supports_flag(help, "--pipelines")) {
        if victory_help(&exe, "warm").is_some_and(|help| supports_flag(&help, "--used")) {
            let mut pipelines = Command::new(&exe);
            pipelines.args(["warm", "--used"]);
            commands.push(pipelines);
        } else {
            job.lock().unwrap().log.push(
                "This build does not expose a supported pipeline warm-up. Warming shaders only."
                    .into(),
            );
        }
    }
    stage(
        job,
        ctx,
        if l.pipelines {
            msg_str!("Warming up shaders and pipelines (this can take hours)")
        } else {
            msg_str!("Warming up shaders (the first time takes minutes)")
        },
    );
    for mut command in commands {
        victory_env(&mut command, p, l);
        if command.get_args().next().is_some_and(|arg| arg == "warm") {
            prepare_pipeline_cache(&command)?;
        }
        job.lock().unwrap().stoppable = true;
        let began = std::time::Instant::now();
        let result = run_with(job, ctx, &mut command, |pid| {
            job.lock().unwrap().pid = Some(pid)
        });
        shader_prep_took(job, began);
        let stopped = {
            let mut j = job.lock().unwrap();
            j.stoppable = false;
            j.pid = None;
            j.stopped
        };
        if stopped {
            return Err("stopped".into());
        }
        result?;
    }
    Ok(())
}
