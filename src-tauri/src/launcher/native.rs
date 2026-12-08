//! Native play without the build: menus, nvidia files, the standalone program.

use super::*;

/// Full Fix and verify: rebuild first if the program is gone, then every other fix.
pub(crate) fn fix_known_problems(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    l: &mut Launch,
) -> Result<(), String> {
    stage(job, ctx, msg_str!("Checking every known problem"));
    if project_exe(p).is_err() {
        let done = fix_build(job, ctx, p, l)?;
        job.lock()
            .unwrap()
            .log
            .push(format!("Fixed and checked: {done}"));
    }
    run_fixes(job, ctx, p, l, true)
}

/// Whether a build's `play --help` is the play command of VIctory-NVIDIA and the forks with its
/// code: the one that applies the F1 menu's `victory-settings.txt` at every start and restarts the
/// game for it. Told from the program itself, so a build from git, a ZIP or one beside the game
/// is played the same way.
pub(crate) fn has_native_play(help: &str) -> bool {
    [
        "--series-s",
        "--res",
        "--dlss",
        "--set",
        "--no-framegen-ready",
    ]
    .into_iter()
    .all(|flag| help.split_whitespace().any(|word| word == flag))
}

/// The `victory play` arguments for this start, and notes for the log. Err: a launch argument
/// `play` does not take, so the start goes through `run`, where the F1 menu's choices do not apply.
pub(crate) fn native_nvidia_args(
    l: &Launch,
    help: &str,
) -> Result<(Vec<String>, Vec<String>), String> {
    let supports = |flag: &str| help.split_whitespace().any(|word| word == flag);
    let mut notes = Vec::new();
    let mut given: Vec<String> = Vec::new();
    let mut args = l.args.iter();
    while let Some(arg) = args.next() {
        let (flag, inline) = arg
            .split_once('=')
            .map_or((arg.as_str(), None), |(flag, value)| (flag, Some(value)));
        // `run`'s console choice, as `play` says it.
        if flag == "--console" {
            let value = inline.map(str::to_owned).or_else(|| args.next().cloned());
            match value.as_deref() {
                Some("series-s") => given.push("--series-s".into()),
                Some("series-x") => {}
                _ => return Err(format!("{arg} names no console")),
            }
            continue;
        }
        if !supports(flag) {
            return Err(format!(
                "the launch argument {flag} is one `play` does not take"
            ));
        }
        given.push(arg.clone());
        match flag {
            "--series-s" | "--no-framegen-ready" | "--framegen-ready" | "--preload"
                if inline.is_none() => {}
            "--res" | "--dlss" | "--framegen" | "--fg-type" | "--fps" | "--set" => {
                if inline.is_none() {
                    match args.next() {
                        Some(value) if !value.starts_with("--") => given.push(value.clone()),
                        _ => return Err(format!("the launch argument {flag} has no value")),
                    }
                }
            }
            _ => {
                return Err(format!(
                    "the launch argument {arg} is one `play` does not take"
                ))
            }
        }
    }
    let has = |flag: &str| given.iter().any(|arg| arg.split('=').next() == Some(flag));
    let mut native = Vec::new();
    if l.series_s && !has("--series-s") {
        native.push("--series-s".into());
    }
    if !has("--res") {
        // The F1 menu's own picture size wins over this one; it is only the first start's.
        match l.output {
            OutputResolution::Default | OutputResolution::P1440 => {}
            OutputResolution::P1080 => native.extend(["--res".into(), "1080to1440".into()]),
            OutputResolution::P2160 => native.extend(["--res".into(), "4k".into()]),
            other => notes.push(format!(
                "this build's play has no {other:?} output: it uses its own picture size (F1 menu, else 1440p)"
            )),
        }
    }
    native.extend(given);
    if !extra_names(&l.extra, "VICTORY_NATIVE_SIZE") {
        if let Some(size) = native_size_for_screen(screen_for_native_size()) {
            notes.push(format!(
                "this screen is not 16:9: the picture is {size} (VICTORY_NATIVE_SIZE), against this build stopping at the start on such screens; set VICTORY_NATIVE_SIZE in Launch options for another size"
            ));
        }
    }
    Ok((native, notes))
}

/// The file the F1 menu of `victory play` (or `darner play`) saves its choices in.
pub(crate) fn victory_menu_file_for(darner: bool) -> Option<PathBuf> {
    if cfg!(test) {
        return None;
    }
    let (home_var, app_dir, file_name) = if darner {
        ("DARNER_HOME", "darner", "darner-settings.txt")
    } else {
        ("VICTORY_HOME", "victory", "victory-settings.txt")
    };
    let home = std::env::var_os(home_var)
        .filter(|home| !home.is_empty())
        .map(PathBuf::from)
        .or_else(|| {
            std::env::var_os("LOCALAPPDATA")
                .map(PathBuf::from)
                .or_else(|| crate::runner::current().and_then(|runner| runner.local_app_data()))
                .map(|dir| dir.join(app_dir))
        })?;
    Some(home.join(file_name))
}

pub(crate) fn victory_menu_file() -> Option<PathBuf> {
    victory_menu_file_for(false)
}

/// Drops from `switches` every one the F1 menu's file (`menu`) holds, with a value or
/// empty (empty: the player turned it off there).
pub(crate) fn without_f1_saved(switches: &mut std::collections::BTreeMap<&str, &str>, menu: &str) {
    for (name, _) in f1_menu_switches(menu) {
        switches.remove(name.as_str());
    }
}

#[test]
pub(crate) fn switches_saved_in_f1_are_left_to_the_menu() {
    let mut switches: std::collections::BTreeMap<&str, &str> = [
        ("VICTORY_RELAY", "2"),
        ("VICTORY_AMBIENT_SPECULAR", "1"),
        ("VICTORY_CARD_CPU_HEAP", "1"),
        ("VICTORY_FULLSCREEN", "1"),
    ]
    .into_iter()
    .collect();
    let menu = "# Saved by the F1 menu
VICTORY_RELAY=0
VICTORY_AMBIENT_SPECULAR=
VICTORY_FULLSCREEN=1
not a switch
";
    without_f1_saved(&mut switches, menu);
    assert_eq!(
        switches.into_iter().collect::<Vec<_>>(),
        vec![("VICTORY_CARD_CPU_HEAP", "1")]
    );
}

/// VIctory-NVIDIA v2026.11.29.01 sizes its picture after the main screen's shape
/// (apps/victory/src/native_1440p.rs), and players with a screen that is not 16:9 (21:9, 32:9,
/// 16:10, a scaled laptop) report it stopping with 0x80000003 at +0x247af2d or +0x56a2afd
/// (upstream issues #2055, #2060, #2073), which `VICTORY_NATIVE_SIZE=2560x1440`, the size it
/// had before, avoids. Some(that) for such a screen; None for a 16:9 one (within 1%, the
/// build's own rule) or one that is not known.
/// The main screen, for [`native_size_for_screen`]; none in tests, which never depend on the
/// screen of the machine they run on.
pub(crate) fn screen_for_native_size() -> Option<(u32, u32)> {
    if cfg!(test) {
        None
    } else {
        crate::platform::primary_screen()
    }
}

pub(crate) fn native_size_for_screen(screen: Option<(u32, u32)>) -> Option<&'static str> {
    let (w, h) = screen?;
    if w == 0 || h == 0 {
        return None;
    }
    let off = (u64::from(w) * 9).abs_diff(u64::from(h) * 16) * 100 > u64::from(h) * 16;
    off.then_some("2560x1440")
}

#[test]
pub(crate) fn a_screen_that_is_not_16_9_gets_the_old_picture_size() {
    for screen in [(2560, 1440), (1920, 1080), (3840, 2160), (1366, 768)] {
        assert_eq!(native_size_for_screen(Some(screen)), None, "{screen:?}");
    }
    for screen in [
        (3440, 1440),
        (5120, 1440),
        (2560, 1600),
        (1920, 1200),
        (1280, 800),
    ] {
        assert_eq!(
            native_size_for_screen(Some(screen)),
            Some("2560x1440"),
            "{screen:?}"
        );
    }
    assert_eq!(native_size_for_screen(None), None);
}

/// The memory saver on VIctory-NVIDIA (`victory play`). That build sizes its own pools for a
/// PC under 24 GB of RAM and a card of 8 GB or less, so the launcher only adds what its
/// docs/windows-memory.md measured against the crashes the saver is for:
/// - Light and up: two pipeline workers. Each compile asks the driver for commit; a 32 GB PC
///   with 8 workers' worth of compiles reached the Windows commit limit and closed, with two
///   it loaded past that point (the default is up to 8 on a PC with 32 GB or less).
/// - Very light: the VRAM kept for render targets that may come later, lowered from its
///   2,560 MiB (8 GB card) default to 768 MiB and given back once the targets settle (8 s):
///   with the default it was never given back on Series S, where targets stay under 1.5 GiB.
///   Also no title buffers on the card (`VICTORY_CARD_WINDOWS_MB=0`, from 9% of the card's
///   budget, about 630 MiB on an 8 GB card): 8 GB testers saw fewer stalls and distant
///   buildings drawn again once the card was full.
pub(crate) fn native_memory_switches(
    memory: MemorySaver,
) -> &'static [(&'static str, &'static str)] {
    match memory {
        MemorySaver::Normal => &[],
        MemorySaver::Light => &[("VICTORY_PIPELINE_WORKERS", "2")],
        MemorySaver::VeryLight => &[
            ("VICTORY_PIPELINE_WORKERS", "2"),
            ("VICTORY_CARD_ROOM_FOR_TARGETS_MB", "768"),
            ("VICTORY_CARD_ROOM_FOR_TARGETS_SETTLE_MS", "8000"),
            ("VICTORY_CARD_WINDOWS_MB", "0"),
        ],
    }
}

#[test]
pub(crate) fn memory_saver_on_native_play_sends_switches_the_build_reads() {
    let root =
        std::env::temp_dir().join(format!("vilauncher-nvidia-memory-{}", std::process::id()));
    let mut launch = test_launch(root.clone());
    let set = |launch: &Launch| -> Vec<String> {
        let command = native_nvidia_command(
            &root.join("victory.exe"),
            &root,
            &test_project(),
            launch,
            &[],
        );
        command
            .get_args()
            .map(|arg| arg.to_string_lossy().into_owned())
            .filter(|arg| arg.starts_with("VICTORY_"))
            .collect()
    };
    launch.graphics.memory = MemorySaver::Normal;
    assert!(!set(&launch)
        .iter()
        .any(|a| a.starts_with("VICTORY_PIPELINE_WORKERS")));
    launch.graphics.memory = MemorySaver::Light;
    let light = set(&launch);
    assert!(light.contains(&"VICTORY_PIPELINE_WORKERS=2".to_string()));
    assert!(!light
        .iter()
        .any(|a| a.starts_with("VICTORY_CARD_ROOM_FOR_TARGETS")));
    launch.graphics.memory = MemorySaver::VeryLight;
    let very = set(&launch);
    assert!(very.contains(&"VICTORY_CARD_ROOM_FOR_TARGETS_MB=768".to_string()));
    assert!(very.contains(&"VICTORY_CARD_WINDOWS_MB=0".to_string()));
    // The player's own value wins.
    launch.extra = "VICTORY_PIPELINE_WORKERS=4".into();
    let own = set(&launch);
    assert!(own.contains(&"VICTORY_PIPELINE_WORKERS=4".to_string()));
    assert!(!own.contains(&"VICTORY_PIPELINE_WORKERS=2".to_string()));
}

/// Whether a start of `exe` with `l` goes through the build's own `victory play`, as [`play`]
/// decides it: the build offers it, and `play` takes this start's launch arguments.
pub(crate) fn starts_native(exe: &Path, l: &Launch) -> bool {
    victory_help(exe, "play")
        .filter(|help| has_native_play(help))
        .is_some_and(|help| native_nvidia_args(l, &help).is_ok())
}

/// The switches a start sends, as the checks read them: the player's and the fixes' lines,
/// and, on a start through `victory play` (`native`), the memory saver's that only that start
/// sends, so advice already in effect is not offered and advice that is not still is.
pub(crate) fn check_switches(l: &Launch, native: bool) -> String {
    let mut text = l.extra.clone();
    if native {
        for (key, value) in native_memory_switches(l.graphics.memory) {
            text.push_str(&format!("\n{key}={value}"));
        }
    }
    text
}

#[test]
pub(crate) fn advice_the_memory_saver_already_sends_is_not_offered() {
    let mut launch = test_launch(std::env::temp_dir());
    launch.graphics.memory = MemorySaver::Light;
    let manifest = crate::known_problems::shipped().unwrap();
    let hardware = crate::known_problems::Hardware {
        gpus: vec![(Some("nvidia"), "NVIDIA GeForce RTX 4060".into())],
        ram_gb: Some(16.0),
        os_build: None,
        windows: true,
    };
    let offered = |switches: &str| {
        crate::known_problems::advice_for(&manifest, "owner_VIctory-NVIDIA", &hardware, switches)
            .iter()
            .any(|entry| entry.id == "victory-nvidia-commit-pipeline-workers")
    };
    // Through `victory play` the saver sends it: not offered.
    assert!(!offered(&check_switches(&launch, true)));
    // Through `run` (no native play, or a launch argument it does not take) it is not sent.
    assert!(offered(&check_switches(&launch, false)));
    launch.graphics.memory = MemorySaver::Normal;
    assert!(offered(&check_switches(&launch, true)));
    // A program that is not there has no native play.
    assert!(!starts_native(
        &std::env::temp_dir().join("no-such-victory.exe"),
        &launch
    ));
}

#[test]
pub(crate) fn the_players_value_wins_over_the_memory_saver_also_when_it_is_the_presets() {
    let root =
        std::env::temp_dir().join(format!("vilauncher-nvidia-preset-{}", std::process::id()));
    std::fs::create_dir_all(root.join("scripts")).unwrap();
    std::fs::write(
        root.join("scripts/play-foxhound.ps1"),
        "$settings = @{
VICTORY_PIPELINE_WORKERS = '4'
}",
    )
    .unwrap();
    let mut launch = test_launch(root.clone());
    launch.foxhound_preset = true;
    launch.graphics.memory = MemorySaver::Light;
    launch.extra = "VICTORY_PIPELINE_WORKERS=4".into();
    let command = native_nvidia_command(
        &root.join("victory.exe"),
        &root,
        &test_project(),
        &launch,
        &[],
    );
    let args: Vec<_> = command
        .get_args()
        .map(|a| a.to_string_lossy().into_owned())
        .collect();
    assert!(
        !args.iter().any(|a| a == "VICTORY_PIPELINE_WORKERS=2"),
        "{args:?}"
    );
    let _ = std::fs::remove_dir_all(root);
}

/// The Streamline folder a build's own `play` is given: its `nvidia-sdk` copy, else the player's
/// checked download in `fetched`.
pub(crate) fn native_streamline_dir(root: &Path, fetched: &Path) -> Option<PathBuf> {
    let own = root.join("nvidia-sdk/Streamline/bin/x64");
    if own.join("sl.interposer.dll").is_file() {
        return Some(own);
    }
    let base = crate::streamline::needed(false, false);
    crate::streamline::missing(fetched, &base)
        .is_none()
        .then(|| fetched.to_path_buf())
}

#[test]
pub(crate) fn an_auto_dlss_preset_is_sent_as_the_default_model() {
    // #195: miranda refuses VICTORY_DLSS_PRESET=auto ("not one of default, e, f, j, k, l, m").
    let root = std::env::temp_dir().join(format!("vilauncher-dlss-preset-{}", std::process::id()));
    let mut launch = test_launch(root.clone());
    launch.extra = "VICTORY_DLSS_PRESET=auto\nVICTORY_AMBIENT=0.6".into();
    let p = test_project();
    let help = "--series-s --res --dlss --set --no-framegen-ready";
    let (args, _) = native_nvidia_args(&launch, help).unwrap();
    let command = native_nvidia_command(&root.join("victory.exe"), &root, &p, &launch, &args);
    let command_args: Vec<_> = command
        .get_args()
        .map(|arg| arg.to_string_lossy().into_owned())
        .collect();
    assert!(command_args
        .iter()
        .any(|a| a == "VICTORY_DLSS_PRESET=default"));
    assert!(!command_args.iter().any(|a| a == "VICTORY_DLSS_PRESET=auto"));
    let mut run = Command::new("victory");
    victory_env(&mut run, &p, &launch);
    let preset = run
        .get_envs()
        .find(|(key, _)| *key == "VICTORY_DLSS_PRESET")
        .and_then(|(_, value)| value)
        .map(|value| value.to_string_lossy().into_owned());
    assert_eq!(preset.as_deref(), Some("default"));
    // A model letter is left as it is.
    launch.extra = "VICTORY_DLSS_PRESET=k".into();
    let mut run = Command::new("victory");
    victory_env(&mut run, &p, &launch);
    assert!(run
        .get_envs()
        .any(|(key, value)| key == "VICTORY_DLSS_PRESET" && value.is_some_and(|v| v == "k")));
}

#[test]
pub(crate) fn a_cache_inside_the_game_folder_is_not_given_to_the_build() {
    // #244: the workspace inside the game folder; the build refuses such a cache.
    let inside = project_cache("owner/test");
    let game = inside.parent().unwrap().parent().unwrap().to_path_buf();
    let cache = run_cache("owner/test", &game);
    assert!(!cache.starts_with(&game), "{}", cache.display());
    let elsewhere = PathBuf::from("Z:/nowhere/game");
    assert_eq!(
        run_cache("owner/test", &elsewhere),
        project_cache("owner/test")
    );
}

#[test]
pub(crate) fn native_play_is_given_the_players_nvidia_files_when_the_build_has_none() {
    let root = std::env::temp_dir().join(format!("vilauncher-native-sl-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&root);
    let build = root.join("build");
    let fetched = root.join("streamline");
    std::fs::create_dir_all(&build).unwrap();
    // Nothing anywhere: nothing is given.
    assert_eq!(native_streamline_dir(&build, &fetched), None);
    // The player's checked download.
    std::fs::create_dir_all(&fetched).unwrap();
    for file in crate::streamline::needed(false, false) {
        std::fs::write(fetched.join(file), file).unwrap();
    }
    assert_eq!(
        native_streamline_dir(&build, &fetched),
        None,
        "not checked yet"
    );
    crate::streamline::record_for_tests(&fetched, &crate::streamline::needed(false, false));
    assert_eq!(
        native_streamline_dir(&build, &fetched),
        Some(fetched.clone())
    );
    // The build's own copy wins.
    let own = build.join("nvidia-sdk/Streamline/bin/x64");
    std::fs::create_dir_all(&own).unwrap();
    std::fs::write(own.join("sl.interposer.dll"), b"x").unwrap();
    assert_eq!(native_streamline_dir(&build, &fetched), Some(own));
    let _ = std::fs::remove_dir_all(&root);
}

pub(crate) fn native_nvidia_command(
    exe: &Path,
    root: &Path,
    p: &Project,
    l: &Launch,
    args: &[String],
) -> Command {
    let baseline = if l.foxhound_preset {
        std::fs::read_to_string(root.join("scripts/play-foxhound.ps1"))
            .ok()
            .and_then(|script| script_preset::parse(&script).ok())
            .map(|(switches, _)| switches)
            .unwrap_or_default()
    } else {
        String::new()
    };
    let defaults: std::collections::BTreeMap<_, _> = baseline
        .lines()
        .filter_map(|line| line.split_once('='))
        .collect();
    let mut command = Command::new(exe);
    command
        .current_dir(root)
        .stdin(Stdio::null())
        .arg("play")
        .arg(l.game_dir.join(EXE_NAME));
    let mut switches = std::collections::BTreeMap::new();
    // Every switch the player's lines name, also one left out below for equalling the preset's.
    let mut named = std::collections::BTreeSet::new();
    switches.insert("VICTORY_FULLSCREEN", if l.fullscreen { "1" } else { "0" });
    for (key, value) in l.extra.lines().filter_map(|line| line.split_once('=')) {
        let (key, value) = (key.trim(), value.trim());
        if key.starts_with("VICTORY_")
            && !matches!(
                key,
                "VICTORY_GAME_DIR" | "VICTORY_CACHE_DIR" | "VICTORY_DATA_DIR"
            )
            && !key.starts_with("VICTORY_MENU_")
        {
            named.insert(key);
            let value = if key == "VICTORY_DLSS_PRESET" {
                start_fixes::dlss_preset(value).unwrap_or(value)
            } else {
                value
            };
            if defaults.get(key).copied() == Some(value) {
                switches.remove(key);
            } else {
                switches.insert(key, value);
            }
        }
    }
    // The memory saver's own switches are mostly KLBF Lab's, which this build does not read.
    // These are the ones it does read for the same need; a player's own value wins.
    for (key, value) in native_memory_switches(l.graphics.memory) {
        if !named.contains(key) {
            switches.insert(key, value);
        }
    }
    if !named.contains("VICTORY_NATIVE_SIZE") {
        if let Some(size) = native_size_for_screen(screen_for_native_size()) {
            switches.insert("VICTORY_NATIVE_SIZE", size);
        }
    }
    // `victory play` puts `--set` over what the F1 menu saved, so a switch the player
    // chose in F1 would be undone at every start: those are left to the menu.
    let saved = victory_menu_file()
        .and_then(|file| std::fs::read_to_string(file).ok())
        .unwrap_or_default();
    without_f1_saved(&mut switches, &saved);
    // A DLSS model the menu of another build saved as `auto`, which this one refuses (#195).
    let saved_auto = f1_menu_switches(&saved)
        .iter()
        .rev()
        .find(|(name, _)| name == "VICTORY_DLSS_PRESET")
        .is_some_and(|(_, value)| start_fixes::dlss_preset(value).is_some());
    if saved_auto && !named.contains("VICTORY_DLSS_PRESET") {
        switches.insert("VICTORY_DLSS_PRESET", "default");
    }
    command
        .env("VICTORY_GAME_DIR", &l.game_dir)
        .env("VICTORY_DATA_DIR", project_data(&p.repo))
        .env("VICTORY_CACHE_DIR", run_cache(&p.repo, &l.game_dir));
    // NVIDIA's files: the build's own copy, else the ones the player got with "Get NVIDIA's
    // files" (checked as NVIDIA's). Without either the build says frame generation is off.
    if std::env::var_os("VICTORY_STREAMLINE_DIR").is_none() {
        if let Some(dir) = native_streamline_dir(root, &crate::streamline::default_dir()) {
            command.env("VICTORY_STREAMLINE_DIR", dir);
        }
    }
    for (key, value) in switches {
        command.arg("--set").arg(format!("{key}={value}"));
    }
    command.args(args);
    command
}

#[test]
pub(crate) fn native_nvidia_play_keeps_f1_defaults_and_passes_profile_overrides() {
    let root = std::env::temp_dir().join(format!("vilauncher-nvidia-play-{}", std::process::id()));
    std::fs::create_dir_all(root.join("scripts")).unwrap();
    let script = root.join("scripts/play-foxhound.ps1");
    std::fs::write(&script, "$settings = @{\nVICTORY_DLSS = 'quality'\n}").unwrap();
    let mut launch = test_launch(root.clone());
    launch.foxhound_preset = true;
    launch.extra = "VICTORY_DLSS=quality\nVICTORY_AMBIENT=0.6".into();
    let help = "--series-s --res --dlss --set --no-framegen-ready";
    assert!(has_native_play(help) && !has_native_play("--series-s --res"));
    let (args, _) = native_nvidia_args(&launch, help).unwrap();
    let command = native_nvidia_command(
        &root.join("victory.exe"),
        &root,
        &test_project(),
        &launch,
        &args,
    );
    let command_args: Vec<_> = command
        .get_args()
        .map(|arg| arg.to_string_lossy())
        .collect();
    assert_eq!(command_args[0], "play");
    assert!(command_args.iter().any(|arg| arg == "--series-s"));
    assert!(command_args.iter().any(|arg| arg == "VICTORY_AMBIENT=0.6"));
    assert!(!command_args
        .iter()
        .any(|arg| arg.starts_with("VICTORY_DLSS=")));
    launch.args = vec!["--strict".into()];
    assert!(native_nvidia_args(&launch, help)
        .unwrap_err()
        .contains("--strict"));
    // `run`'s console flag is said the `play` way, and no output refuses `play`.
    launch.series_s = false;
    launch.args = vec!["--console".into(), "series-s".into()];
    for output in [
        OutputResolution::P720,
        OutputResolution::P936,
        OutputResolution::Screen,
    ] {
        launch.output = output;
        let (args, notes) = native_nvidia_args(&launch, help).unwrap();
        assert_eq!(args, ["--series-s"]);
        assert_eq!(notes.len(), 1, "{output:?}");
    }
    launch.args = vec!["--console=series-x".into(), "--dlss".into(), "dlaa".into()];
    launch.output = OutputResolution::P1080;
    let (args, notes) = native_nvidia_args(&launch, help).unwrap();
    assert_eq!(args, ["--res", "1080to1440", "--dlss", "dlaa"]);
    assert!(notes.is_empty());
    std::fs::remove_file(script).unwrap();
    std::fs::remove_dir(root.join("scripts")).unwrap();
    std::fs::remove_dir(root).unwrap();
}

/// The program of a project that is not started the VIctory way: its archive's program, else
/// the one its Rust build made.
pub(crate) fn standalone_program(p: &Project) -> Result<PathBuf, String> {
    if let Some(exe) = p.archive_program() {
        return Ok(exe);
    }
    let exe = rust_install(&p.repo)
        .and_then(|install| install.executable)
        .ok_or("This Rust workspace has no runnable binary.")?;
    Ok(target_dir(&p.repo).join(exe))
}

/// The harness run's watch, once the job reached the game's own start ("Playing"): the fixes,
/// shader steps and warm-up before it are not what the scenario judges.
pub(crate) fn harness_of(j: &Job) -> Option<Arc<crate::harness::Live>> {
    j.harness.clone().filter(|_| j.stage == msg_str!("Playing"))
}

/// Developer mode's test harness (harness.rs): one start the way Run in console does it, with the
/// scenario's switches and arguments, watched by it. The verdict stays with the job; the end of
/// [`App::start`] writes it, scrubbed. Ok only when it passed.
pub(crate) fn harness_run(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    l: &mut Launch,
    scenario: &crate::harness::Scenario,
) -> Result<(), String> {
    use crate::harness;
    let fork = p.archive_program().is_some_and(|exe| is_victory_fork(&exe));
    let defaults: &[&str] = if !p.runs_standalone() || fork {
        harness::VICTORY_FAIL_MARKERS
    } else {
        &[]
    };
    let live = Arc::new(harness::Live::new(scenario.clone(), defaults)?);
    for (name, value) in &scenario.env {
        l.extra.push_str(&format!(
            "
{name}={value}"
        ));
    }
    l.args.extend(scenario.args.iter().cloned());
    let data = project_data(&p.repo);
    let crashes = harness::crash_sizes(&data);
    {
        let mut j = job.lock().unwrap();
        j.log.push(format!(
            "Test harness: scenario {} ({} s at most, up for {} s).",
            scenario.name, scenario.timeout_s, scenario.min_alive_s
        ));
        j.harness = Some(live.clone());
    }
    let result = play(job, ctx, p, l, &saves::LaunchSave::Continue);
    let stopped = job.lock().unwrap().stopped;
    let commit = std::fs::read_to_string(built_file(&p.repo))
        .ok()
        .map(|text| text.trim().to_string())
        .filter(|text| !text.is_empty());
    let verdict = live.verdict(
        &p.repo,
        result.err(),
        stopped,
        harness::crash_growth(&data, &crashes),
        commit,
    );
    let outcome = verdict.result;
    let first = verdict.reasons.first().cloned();
    let mut j = job.lock().unwrap();
    j.log.push(format!(
        "Test harness: {} ({} s).",
        outcome.word().to_uppercase(),
        verdict.duration_s
    ));
    for reason in &verdict.reasons {
        j.log.push(format!("  {reason}"));
    }
    j.harness = None;
    j.harness_verdict = Some((verdict, None));
    match outcome {
        harness::Outcome::Pass => Ok(()),
        _ => Err(first.unwrap_or_else(|| "the test harness run did not pass".into())),
    }
}

/// Writes the job's harness verdict to `logs/harness/` and names the file in the log.
pub(crate) fn write_harness_verdict(job: &Arc<Mutex<Job>>, p: &Project, private: &[String]) {
    let mut j = job.lock().unwrap();
    let Some((verdict, file)) = j.harness_verdict.as_mut() else {
        return;
    };
    let line = match crate::harness::write(&workspace(), &slug(&p.repo), verdict, private) {
        Ok(path) => {
            let line = format!("Test harness verdict: {}", path.display());
            *file = Some(path);
            line
        }
        Err(error) => format!("Test harness: the verdict could not be written: {error}"),
    };
    j.log.push(line);
}

/// How a standalone project starts: whether it is a VIctory fork shipped under another name,
/// and the `run` command of another program, when it has one.
pub(crate) fn standalone_start(p: &Project, l: &Launch) -> (bool, Option<start_fixes::RunCli>) {
    // A Victory fork shipped under another name (RAZDA4A_XEN.exe) is played the Victory way,
    // not run bare: it exports the Agility symbols and has a `run` command.
    let fork = p.archive_program().is_some_and(|exe| is_victory_fork(&exe));
    // Another program the player gave no arguments of their own to: its `run` command, when it
    // has one, says how it starts a game. Run bare, such a program only prints its help and
    // ends with exit code 2 (a renamed fork such as Leonida or vesper; AnyXboxX's wrapper).
    let cli = if p.runs_standalone() && !fork && l.program_args.is_empty() {
        standalone_program(p)
            .ok()
            .map(|exe| crate::platform::program_for(&exe).0)
            .filter(|exe| {
                std::fs::read(exe).is_ok_and(|bytes| start_fixes::names_console_titles(&bytes))
            })
            .and_then(|exe| victory_help(&exe, "run"))
            .and_then(|help| start_fixes::run_cli(&help))
    } else {
        None
    };
    (fork, cli)
}

/// A standalone program that starts without the game folder: not a fork, and no `run`
/// command that is given the game (#285, #292: vesper was started with a game program that
/// the skipped game-files check would have found missing).
pub(crate) fn runs_without_game(p: &Project, l: &Launch) -> bool {
    p.runs_standalone() && standalone_start(p, l) == (false, None)
}
