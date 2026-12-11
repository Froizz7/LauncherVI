//! Play: starting the game and following it.

use super::*;

/// Starts the installed build of `p`, warming its shaders first when the player asked for that.
pub(crate) fn play(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    l: &mut Launch,
    choice: &saves::LaunchSave,
) -> Result<(), String> {
    let _safe_guard = if l.safe_launch {
        job.lock()
            .unwrap()
            .log
            .push("Safe Launch: active mods temporarily suspended for this session.".into());
        Some(crate::mods::safe_mode_suspend())
    } else {
        None
    };
    struct RpcGuard;
    impl Drop for RpcGuard {
        fn drop(&mut self) {
            crate::discord_rpc::set_playing(None);
        }
    }
    crate::discord_rpc::set_playing(Some(&p.name));
    let _rpc_guard = RpcGuard;
    job.lock().unwrap().telemetry =
        Some(crate::telemetry::Observer::new(crate::telemetry::Context {
            slug: slug(&p.repo),
            gpu: l.gpu_vendor,
            switches: l.extra.clone(),
            agility: None,
        }));
    place_build_outputs(job, p);
    let (fork, standalone_cli) = standalone_start(p, l);
    let fork_run = standalone_cli == Some(start_fixes::RunCli::Victory);
    if fork_run {
        job.lock().unwrap().log.push(
            "This build has VIctory's run command: starting it with run and the game.".into(),
        );
    }
    if p.runs_standalone() && !fork && !fork_run {
        let raw = standalone_program(p)?;
        // A `.app` runs its own program; anything else is checked first.
        let (exe, dir) = crate::platform::program_for(&runnable(raw)?);
        prefer_main_gpu(job, p, l, &exe);
        let mut command = Command::new(&exe);
        if let Some(dir) = dir {
            command.current_dir(dir);
        }
        command.args(&l.program_args);
        if let Some(start_fixes::RunCli::GameDir { console, repo }) = standalone_cli {
            let root = repo_dir(&p.repo);
            let source = root
                .is_dir()
                .then(|| cargo_workspace(&root).unwrap_or(root));
            command.args(start_fixes::game_dir_args(
                console,
                repo,
                &l.game_dir,
                l.series_s,
                source.as_deref(),
            ));
            // Such a wrapper builds and starts VIctory itself: it gets the tools' PATH, and the
            // launcher's saves and cache folders.
            let tools = tools::cargo();
            for (key, value) in tools.get_envs() {
                if let Some(value) = value {
                    command.env(key, value);
                }
            }
            let data = project_data(&p.repo);
            let _ = std::fs::create_dir_all(&data);
            command
                .env("VICTORY_DATA_DIR", data)
                .env("VICTORY_CACHE_DIR", run_cache(&p.repo, &l.game_dir));
            job.lock().unwrap().log.push(
                "This build starts the game with run --game-dir: giving it the game folder.".into(),
            );
        }
        stage(job, ctx, msg_str!("Checking known problems"));
        run_fixes(job, ctx, p, l, false)?;
        prepare_pad_bridge(job, &exe);
        stage(job, ctx, msg_str!("Playing"));
        job.lock().unwrap().stoppable = true;
        job.lock().unwrap().last_log.clear();
        let _ = std::fs::remove_file(project_state(&p.repo).join("last-run.txt"));
        let (bar, started) = (l.ingame_bar, crate::ingame_bar::now_ms());
        crate::ingame_bar::set_layout(l.bar_scale, l.bar_offset);
        let result = run_with(job, ctx, &mut command, |pid| {
            record_play_spawn(job, p, pid);
            follow_with_bar(job, p, bar, pid, started);
            if let Err(error) = build_activity::BuildActivity::record_run(&target_dir(&p.repo)) {
                job.lock()
                    .unwrap()
                    .log
                    .push(format!("Could not record the launch: {error}"));
            }
        });
        {
            let mut j = job.lock().unwrap();
            j.stoppable = false;
            j.pid = None;
        }
        return result;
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
    // Quick known problems are repaired and checked before the game starts; one that cannot
    // be repaired stops the launch here, rather than starting a game that will fail. Heavy ones
    // (a tool install, a rebuild) are left to Fix and verify.
    stage(job, ctx, msg_str!("Checking known problems"));
    run_fixes(job, ctx, p, l, false)?;
    // A damaged or missing game program stops Play now, before minutes of shader work it would waste.
    if let Some(problem) = game_program_problem(&l.game_dir) {
        return Err(problem);
    }
    let cache = run_cache(&p.repo, &l.game_dir);
    if cache != project_cache(&p.repo) {
        job.lock().unwrap().log.push(format!(
            "The launcher's folder is inside the game folder, where builds refuse a cache: this run's cache is {}. Choose an install folder outside the game folder (Settings) to keep everything in one place.",
            cache.display()
        ));
    }
    // After the fixes, which may have put the Agility SDK beside the program.
    let agility = diagnose::agility_in_use(&exe, &p.source_dir());
    if let Some(telemetry) = job.lock().unwrap().telemetry.as_mut() {
        telemetry.agility(agility);
        // Measured from here: 0 when nothing needed preparing.
        telemetry.add_shader_prep(0.0);
    }
    if l.warm_first && profile.is_none() {
        if let Err(e) = warm(job, ctx, p, l) {
            if job.lock().unwrap().stopped {
                return Err("stopped".into());
            }
            job.lock().unwrap().log.push(warm_up_failed_line(&e));
        }
    }
    prepare_ahead(job, ctx, p, l, &exe)?;
    prepare_pad_bridge(job, &exe);
    stage(job, ctx, msg_str!("Playing"));
    let (darner, larp) = match l.engine_override.as_deref() {
        Some("darner") => (true, false),
        Some("larp") => (false, true),
        Some("leonida") | Some("victory") => (false, false),
        _ => (
            is_darner_project(p, Some(&exe)),
            is_larp_project(p, Some(&exe)),
        ),
    };
    let prefix = if darner {
        "DARNER_"
    } else if larp {
        "LARP_"
    } else {
        "VICTORY_"
    };
    // The build's folder: its repo for a build made here, else the program's own folder.
    let root = p.source_dir();
    let root = if root.is_dir() {
        cargo_workspace(&root).unwrap_or(root)
    } else {
        exe.parent().map_or(root, Path::to_path_buf)
    };
    // A build whose own `play` applies the F1 menu's saved choices is started through it: through
    // `run`, those choices would never apply, and its "save and restart" could not restart.
    let native = match victory_help(&exe, "play")
        .filter(|help| profile.is_none() && has_native_play(help))
    {
        None => None,
        Some(help) => match native_nvidia_args(l, &help) {
            Ok((args, notes)) => {
                job.lock().unwrap().log.extend(notes);
                Some(native_nvidia_command(&exe, &root, p, l, &args))
            }
            Err(reason) => {
                job.lock().unwrap().log.push(format!(
                    "Not starting through this build's own play, so the F1 menu's saved choices do not apply this time: {reason}. Remove it from Launch options to use them."
                ));
                None
            }
        },
    };
    // A build started through its own `play` applies the F1 menu's choices itself and restarts
    // itself for those that need it; it also drops every switch given as an environment
    // variable (play.rs's KEPT). The launcher's F1 watcher, which closes the game whenever the
    // menu's file changes, would close it at every F1 change, even one applied at once.
    let native_start = native.is_some();
    let project_data = project_data(&p.repo);
    let data = saves::prepare(&project_data, choice)
        .map_err(|error| format!("Could not prepare saves: {error}"))?;
    let mut c = if let Some(profile) = profile {
        profile_command(
            job,
            profile,
            p,
            l,
            &exe,
            &replacement_places(&p.repo, profile),
            &cache,
            &data,
            version.as_deref(),
        )
    } else if let Some(command) = native {
        job.lock()
            .unwrap()
            .log
            .push("Using native NVIDIA Play for saved F1 settings.".into());
        command
    } else {
        let mut command = Command::new(&exe);
        command
            .arg("run")
            .arg(l.game_dir.join(EXE_NAME))
            .arg("--execute");
        let explicit_console = l
            .args
            .iter()
            .take_while(|arg| arg.as_str() != "--")
            .any(|arg| arg == "--console" || arg.starts_with("--console="));
        // A fork's own launch .bat runs it as Series S; the player's output choice still wins.
        let fork_series_s = fork && l.output == OutputResolution::Default;
        let series_s = l.series_s || fork_series_s;
        if !explicit_console && (series_s || l.output != OutputResolution::Default) {
            command.args(["--console", if series_s { "series-s" } else { "series-x" }]);
        }
        // The player's own: more `run` flags, and after `--` the game's.
        command.args(&l.args);
        victory_env(&mut command, p, l);
        command
    };
    if data != project_data && profile.is_none() {
        c.env(format!("{prefix}DATA_DIR"), data);
    }
    prepare_linux_runner(job, p, l, &exe, &root, &mut c)?;
    let fullscreen = l.fullscreen;
    let game_dir = l.game_dir.clone();
    let (bar, started) = (l.ingame_bar, crate::ingame_bar::now_ms());
    crate::ingame_bar::set_layout(l.bar_scale, l.bar_offset);
    {
        let mut j = job.lock().unwrap();
        j.stoppable = true;
        j.external_console = l.external_console == Some(true) && j.harness.is_none();
        j.last_log.clear();
    }
    let _ = std::fs::remove_file(project_state(&p.repo).join("last-run.txt"));
    let monitor = saved_monitor(&p.repo);
    let spawned = |pid| {
        record_play_spawn(job, p, pid);
        if p.local_exe.is_none() {
            if let Err(error) = build_activity::BuildActivity::record_run(&target_dir(&p.repo)) {
                job.lock()
                    .unwrap()
                    .log
                    .push(format!("Could not record the launch: {error}"));
            }
        }
        if fullscreen {
            fullscreen::keep_borderless(pid, monitor);
        } else if let Some((x, y)) = monitor {
            fullscreen::move_when_ready(pid, x, y);
        }
        follow_with_bar(job, p, bar, pid, started);
        // The game's own splash covers the start until its window is up.
        let job = job.clone();
        crate::splash::cover_start(&game_dir, pid, fullscreen, move || {
            job.lock().unwrap().pid == Some(pid)
        });
    };
    let result = if let Some(preset) = l.vicemods_preset.as_deref() {
        play_through_vice_mods(job, p, &exe, &c, preset, spawned)
    } else if profile.is_some() {
        run_with(job, ctx, &mut c, spawned)
    } else if native_start {
        let result = run_with(job, ctx, &mut c, spawned);
        // The build applied the F1 menu's choices itself: the session record reads them back,
        // from the file its `play` reads (`victory-settings.txt`), else Neptune's menu file.
        let menu = victory_menu_file_for(darner)
            .and_then(|file| std::fs::read_to_string(file).ok())
            .or_else(f1_menu_text);
        job.lock().unwrap().native_menu = Some(menu.unwrap_or_default());
        result
    } else {
        run_until_f1_restart(job, ctx, &mut c, l, spawned)
    };
    job.lock().unwrap().external_console = false;
    // The player's Stop is not a crash: nothing is reported for it.
    let stopped = {
        let mut j = job.lock().unwrap();
        j.stoppable = false;
        j.pid = None;
        j.stopped
    };
    if let (Err(error), false) = (&result, stopped) {
        report_known_problems(job, p, l, error);
    }
    result
}

/// Play with a Vice Mods VI preset: the launcher profile beside the program (the save and cache
/// folders and the player's larp options from `c`, the command a clean Play would run), then
/// `vicemods://play` with the build and the preset. The app switches to the preset, puts its
/// mods in place and starts the build through its loader. The launcher then finds the game by
/// its program and follows it as its own: the in-game bar, the quit keys, Stop, the update lock.
fn play_through_vice_mods(
    job: &Arc<Mutex<Job>>,
    p: &Project,
    exe: &Path,
    c: &Command,
    preset: &str,
    spawned: impl FnOnce(u32),
) -> Result<(), String> {
    use crate::vicemods_bridge as bridge;
    let say = |line: String| job.lock().unwrap().log.push(line);
    if let Some(profile) = bridge::profile_from(c) {
        match bridge::write_profile(exe, &profile) {
            Ok(bridge::Written::At(path)) => {
                // Kept beside the build's state too, to put back after an update.
                let _ = std::fs::create_dir_all(project_state(&p.repo));
                let _ = std::fs::copy(&path, project_state(&p.repo).join(bridge::PROFILE_FILE));
                say(format!("Wrote the launcher profile {}.", path.display()));
            }
            Ok(bridge::Written::Refused(why)) => {
                // vm6's loader refuses a profile whose folders go through a reparse point.
                let _ = std::fs::remove_file(project_state(&p.repo).join(bridge::PROFILE_FILE));
                say(format!(
                    "No launcher profile: the launcher's save or cache folder is {}, which vm6's loader does not accept. Modded play keeps its own saves.",
                    match why {
                        bridge::OwnSaves::OneDrive => "in OneDrive",
                        bridge::OwnSaves::Link => "behind a junction or link",
                    }
                ));
            }
            Err(error) => say(format!("Could not write the launcher profile: {error}")),
        }
    }
    let link = bridge::play_link(&vicemods_actions::vicemods_build_id(&p.repo), Some(preset))?;
    say(format!(
        "Asking Vice Mods VI to start the build with preset {preset}: {link}"
    ));
    bridge::send(&link).map_err(|error| msg!("Could not reach Vice Mods VI: {error}"))?;
    // The app may ask the player first (the first time, or to sign in): up to five minutes.
    let started = Instant::now();
    let pid = loop {
        if job.lock().unwrap().stopped {
            return Err("stopped".into());
        }
        if let Some(pid) = crate::platform::pid_of_program(exe) {
            break pid;
        }
        // A build the app has not taken from the launcher's list (by its id) opens its Game
        // installs instead of the game: that is "not set up there yet", said at once.
        let waited = started.elapsed();
        if waited > std::time::Duration::from_secs(8) && waited.as_millis() % 4000 < 500 {
            let id = vicemods_actions::vicemods_build_id(&p.repo);
            let known = crate::vicemods_status::read().is_none_or(|s| s.linked(&id).is_some());
            if !known {
                return Err(msg!(
                    "Vice Mods VI hasn't set up {build} yet. Set it up there, then press Play again.",
                    build = p.name.clone()
                ));
            }
        }
        if started.elapsed() > std::time::Duration::from_secs(300) {
            return Err(msg!(
                "Vice Mods VI did not start the game. Open Vice Mods VI to see why, then press Play again."
            ));
        }
        std::thread::sleep(std::time::Duration::from_millis(500));
    };
    say(format!("Vice Mods VI started the game (process {pid})."));
    spawned(pid);
    while crate::platform::process_alive(pid) && !job.lock().unwrap().stopped {
        std::thread::sleep(std::time::Duration::from_millis(500));
    }
    Ok(())
}

pub(crate) fn prepare_linux_runner(
    job: &Arc<Mutex<Job>>,
    p: &Project,
    l: &Launch,
    exe: &Path,
    root: &Path,
    c: &mut Command,
) -> Result<(), String> {
    let Some(runner) = crate::runner::for_program(exe).filter(|runner| runner.is_linux()) else {
        return Ok(());
    };
    let repo = repo_dir(&p.repo);
    let roots: Vec<&Path> = if repo == root {
        vec![root]
    } else {
        vec![root, &repo]
    };
    let (mut vars, preset) = crate::env_preset::for_build(&roots, l.vram_gb);
    let vendors: Vec<Option<&str>> = l.hardware.gpus.iter().map(|(vendor, _)| *vendor).collect();
    vars.extend(
        crate::env_preset::offload(&vendors)
            .iter()
            .map(|(k, v)| (k.to_string(), v.to_string())),
    );
    let mut lines = vec![match &preset {
        Some(preset) => format!("Wine settings from the project's {}.", preset.display()),
        None => "The project has no Linux env preset: using the launcher's Wine defaults.".into(),
    }];
    crate::env_preset::fill(c, &vars, |key| std::env::var_os(key).is_some());
    let overrides = c
        .get_envs()
        .find(|(key, _)| *key == "WINEDLLOVERRIDES")
        .and_then(|(_, value)| value)
        .map(|value| value.to_string_lossy().into_owned())
        .or_else(|| std::env::var("WINEDLLOVERRIDES").ok())
        .unwrap_or_default();
    if crate::proton::needs_own_d3dcompiler(&overrides) {
        match crate::proton::place_d3dcompiler(exe, runner.prefix().as_deref(), &l.game_dir) {
            Ok(Some(line)) => lines.push(line),
            Ok(None) => {}
            Err(folder) => {
                job.lock().unwrap().log.extend(lines);
                let folder = folder.display();
                return Err(msg!(
                    "This build needs Microsoft's d3dcompiler_47.dll to run through Proton, and it was not found. Put your own copy of d3dcompiler_47.dll in {folder}, then press Play again."
                ));
            }
        }
    }
    let started = project_state(&p.repo).join("runner-started");
    if !started.exists() {
        lines.push(FIRST_RUNNER_START.to_owned());
        let _ = std::fs::create_dir_all(project_state(&p.repo))
            .and_then(|_| std::fs::write(&started, b""));
    }
    job.lock().unwrap().log.extend(lines);
    Ok(())
}

pub(crate) const FIRST_RUNNER_START: &str = msg_str!("First start through Proton: the shaders are translated while the game loads, so this launch can take several minutes. Later launches reuse them.");

pub(crate) fn follow_with_bar(
    job: &Arc<Mutex<Job>>,
    p: &Project,
    on: bool,
    pid: u32,
    started: u64,
) {
    if !on {
        return;
    }
    let built = std::fs::read_to_string(built_file(&p.repo)).ok();
    let build = crate::ingame_bar::build_label(built.as_deref());
    let job = job.clone();
    crate::ingame_bar::follow(
        pid,
        p.repo.clone(),
        p.name.clone(),
        build,
        started,
        on,
        move || job.lock().unwrap().pid == Some(pid),
    );
}

/// Puts the PS4/PS5 controller bridge beside the program about to start when the player
/// turned it on (pad_bridge.rs), every Play, so a project's update cannot lose it.
pub(crate) fn prepare_pad_bridge(job: &Arc<Mutex<Job>>, exe: &Path) {
    if let Some(line) = crate::pad_bridge::prepare(exe, &workspace()) {
        job.lock().unwrap().log.push(line);
    }
}

/// After the game stopped badly, names the known problems in its output and keeps those
/// lines for the next start, even across a launcher restart. Nothing is restarted: a fix
/// that can be repaired runs before the next Play.
pub(crate) fn report_known_problems(job: &Arc<Mutex<Job>>, p: &Project, l: &Launch, ended: &str) {
    let mut j = job.lock().unwrap();
    let mut lines = known_problem_lines(&j);
    // How the game ended, as its exit code can be the only sign of the cause: a game that
    // lost its graphics device may exit with 0x887a0005 without printing it (#400).
    lines.push(ended.to_string());
    let data = project_state(&p.repo);
    let kept = std::fs::create_dir_all(&data)
        .and_then(|_| std::fs::write(data.join("last-run.txt"), lines.join("\n")));
    if let Err(error) = kept {
        j.log
            .push(format!("Could not keep the last output: {error}"));
    }
    let context = diagnose::LogContext {
        script_switches: l.script_switches,
        agility_in_place: project_exe(p)
            .is_ok_and(|exe| diagnose::agility_ready(&exe, &p.source_dir())),
        native_play: project_exe(p).is_ok_and(|exe| starts_native(&exe, l)),
    };
    for finding in diagnose::from_log_in(&lines, context) {
        let action = if finding.fix.is_some() {
            " It is repaired automatically before the next Play."
        } else {
            ""
        };
        j.log.push(format!(
            "Found in the game's output: {} {}{action}",
            finding.title, finding.detail
        ));
    }
}

// --- Palmetto Launcher Command Hub, Darner, Staging & Local Build Helpers ---

pub(crate) fn safe_build_folder(name: &str, fallback: &str) -> String {
    let clean: String = name
        .trim()
        .chars()
        .map(|c| {
            if c.is_control() || matches!(c, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*') {
                '-'
            } else {
                c
            }
        })
        .collect();
    let trimmed = clean.trim_matches([' ', '.']);
    if trimmed.is_empty() {
        fallback.to_owned()
    } else {
        trimmed.to_owned()
    }
}

pub(crate) fn builds_dir(p: &Project) -> PathBuf {
    workspace()
        .join("builds")
        .join(safe_build_folder(&p.name, &slug(&p.repo)))
}
