//! Running processes with their output in the job log, and session records.

use super::*;

pub(crate) fn run(job: &Arc<Mutex<Job>>, ctx: &Ctx, c: &mut Command) -> Result<(), String> {
    run_with(job, ctx, c, |_| {})
}

/// Runs a Cargo build, `build(locked)`, with `--locked` when the project has a Cargo.lock. A
/// Cargo.lock its maker left behind Cargo.toml (#352: it still named the project's previous
/// version) makes `--locked` refuse before anything is built; the build then runs once more
/// without it, as for a project with no Cargo.lock, and Cargo brings the lock up to date.
pub(crate) fn build_locked(
    job: &Arc<Mutex<Job>>,
    has_lockfile: bool,
    mut build: impl FnMut(bool) -> Result<(), String>,
) -> Result<(), String> {
    let total = |j: &Job| j.omitted_log_lines + j.log.len();
    let before = total(&job.lock().unwrap());
    let result = build(has_lockfile);
    if result.is_err() && has_lockfile {
        let stale = {
            let j = job.lock().unwrap();
            let added = total(&j).saturating_sub(before).min(j.log.len());
            stale_lockfile(&j.log[j.log.len() - added..])
        };
        if stale {
            job.lock().unwrap().log.push(
                "The project's Cargo.lock is out of date with its Cargo.toml (its maker did not update it), so the build runs again without --locked.".to_owned(),
            );
            return build(false);
        }
    }
    result
}

/// Whether Cargo refused a build because `--locked` met a Cargo.lock it would have to change.
pub(crate) fn stale_lockfile(lines: &[String]) -> bool {
    lines
        .iter()
        .any(|line| line.contains("because --locked was passed to prevent this"))
}

/// [`run`], and the lines it added to the job's log (for reading why it failed).
pub(crate) fn run_logged(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    c: &mut Command,
) -> (Result<(), String>, Vec<String>) {
    let total = |j: &Job| j.omitted_log_lines + j.log.len();
    let before = total(&job.lock().unwrap());
    let result = run(job, ctx, c);
    let j = job.lock().unwrap();
    let added = total(&j).saturating_sub(before).min(j.log.len());
    let lines = j.log[j.log.len() - added..].to_vec();
    (result, lines)
}

/// How long a download waits before each new try after a passing network error.
pub(crate) const DOWNLOAD_RETRY_WAITS: [u64; 2] = [3, 10];

/// Runs the git download `make` builds, again after a pause (3 s, then 10 s) when it failed
/// on a passing network error: a busy server's 502/504, a reset connection (#191, #224).
/// `before_retry` clears what the failed try left. Other failures stop at once.
pub(crate) fn run_download(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    make: impl Fn() -> Command,
    before_retry: impl Fn(),
) -> Result<(), String> {
    run_download_with(job, ctx, make, before_retry, &DOWNLOAD_RETRY_WAITS)
}

/// [`run_download`] with its pauses (seconds) given: one more try than pauses.
pub(crate) fn run_download_with(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    make: impl Fn() -> Command,
    before_retry: impl Fn(),
    waits: &[u64],
) -> Result<(), String> {
    let mut tries = 0;
    loop {
        tries += 1;
        let (result, lines) = run_logged(job, ctx, &mut make());
        let error = match result {
            Ok(()) => return Ok(()),
            Err(_) if tools::repository_gone(&lines).is_some() => {
                return Err(repository_gone_error(job, &lines))
            }
            // #360: git's own certificate list lacks the root of an antivirus or proxy that
            // inspects secure connections. Tried once more with the system's own store (Windows).
            Err(_) if tools::certificate_problem(&lines) => {
                if tools::use_system_certificates() {
                    job.lock().unwrap().log.push(
                        "Git could not check the server's certificate with its own certificate list; trying again with the system's certificate store.".to_owned(),
                    );
                    ctx.request_repaint();
                    before_retry();
                    tries -= 1;
                    continue;
                }
                return Err(msg_str!("The download failed because the connection's security certificate could not be checked. This usually means an antivirus, a firewall or a proxy (at work or school) checks secure connections. Turn off its HTTPS or SSL scanning for a moment, or use another network, then try again.").to_owned());
            }
            Err(error) if tools::transient_network_error(&lines) => error,
            Err(error) => return Err(error),
        };
        let Some(wait) = waits.get(tries - 1).copied() else {
            return Err(msg!(
                "The download failed {tries} times because the server or the network did not answer ({error}). Check the internet connection, or try again in a few minutes: the site may be busy."
            ));
        };
        job.lock().unwrap().log.push(format!(
            "The download failed on a network error; trying again in {wait} s (try {} of {}).",
            tries + 1,
            waits.len() + 1
        ));
        ctx.request_repaint();
        before_retry();
        std::thread::sleep(std::time::Duration::from_secs(wait));
    }
}

/// The player's answer to a download whose repository is gone (#282), in place of git's
/// exit code. A takedown also marks the job's project taken down for this session, so the
/// list shows it as such and Install is not offered again.
pub(crate) fn repository_gone_error(job: &Arc<Mutex<Job>>, lines: &[String]) -> String {
    match tools::repository_gone(lines) {
        Some(tools::RepoGone::TakenDown) => {
            let mut j = job.lock().unwrap();
            j.taken_down = j.repo.clone();
            release::TAKEN_DOWN.into()
        }
        _ => msg!(
            "This project's repository is no longer available: the host says it was removed, made private or blocked, so it cannot be downloaded."
        ),
    }
}

/// [`run`], telling `spawned` the process id once it started.
pub(crate) fn run_with(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    c: &mut Command,
    spawned: impl FnOnce(u32),
) -> Result<(), String> {
    run_with_output(job, ctx, c, spawned, Some)
}

/// The SHA-256 of an imported ZIP, recorded at import: the build's identity (session_record.rs).
pub(crate) fn archive_hash_file(repo: &str) -> PathBuf {
    target_dir(repo).join("archive-sha256.txt")
}

/// The build `p` is: its commit, or its imported archive's hash (`git:…` / `zip:…`).
pub(crate) fn build_identity(p: &Project) -> Option<String> {
    let built = std::fs::read_to_string(built_file(&p.repo)).ok();
    let archive = std::fs::read_to_string(archive_hash_file(&p.repo)).ok();
    crate::session_record::build_id(built.as_deref(), archive.as_deref())
}

/// The preset's name as a session record (and so a shared payload) keeps it: a preset from the
/// repo's own scripts by its name; one the player named is "custom", so nothing they typed can
/// reach a public issue.
pub(crate) fn recorded_preset(presets: &[LaunchPreset], name: &str) -> String {
    let from_repo = presets
        .iter()
        .any(|saved| saved.name == name && saved.repo_script.is_some());
    if from_repo {
        name.to_owned()
    } else {
        "custom".to_owned()
    }
}

pub(crate) fn memory_saver_name(memory: MemorySaver) -> &'static str {
    match memory {
        MemorySaver::Normal => "normal",
        MemorySaver::Light => "light",
        MemorySaver::VeryLight => "very-light",
    }
}

/// The PC part of a session record, from what the launcher detected.
pub(crate) fn record_pc(
    system: Option<&crate::system::SystemInfo>,
) -> crate::session_record::SessionRecord {
    use crate::system::Vendor;
    let gpu = system.and_then(|s| crate::system::main_gpu(&s.gpus));
    crate::session_record::SessionRecord {
        os: std::env::consts::OS.to_owned(),
        osb: system.and_then(|s| s.os_version.clone()),
        gpu: gpu.map(|g| g.name.clone()),
        gvend: crate::bench::vendor_word(gpu.map_or(Vendor::Other, |g| g.vendor)).to_owned(),
        drv: system.zip(gpu).and_then(|(s, g)| s.driver_of(&g.name)),
        vram: gpu.and_then(|g| g.vram_gb).map(|gb| gb.round() as u32),
        ram: system.and_then(|s| s.ram_gb).map(|gb| gb.round() as u32),
        cpu: system.and_then(|s| s.cpu.clone()),
        ..Default::default()
    }
}

/// Ends the Play's session, if the game started: its record is kept with the project's last ones.
pub(crate) fn finish_session(
    job: &Arc<Mutex<Job>>,
    p: &Project,
    l: &Launch,
    system: Option<&crate::system::SystemInfo>,
    preset: Option<&str>,
) {
    let mut j = job.lock().unwrap();
    let Some(session) = j.session.take() else {
        return;
    };
    let cfg = crate::session_record::launch_cfg(&crate::session_record::LaunchFacts {
        envs: &j.launch_env,
        args: &j.launch_args,
        native_menu: j.native_menu.as_deref(),
        metalfx: l.metalfx.is_some(),
        preset,
        memory_saver: Some(memory_saver_name(l.graphics.memory)),
    });
    let run = j
        .through_runner
        .then(crate::runner::current)
        .flatten()
        .map(|runner| runner.kind_word().to_owned());
    let (tel, diag) = j
        .telemetry
        .take()
        .map(|telemetry| telemetry.finish())
        .unzip();
    let finish = crate::play_stats::Finish {
        stopped_by_player: j.stopped,
        through_runner: j.through_runner,
        record: crate::session_record::SessionRecord {
            b: build_identity(p),
            run,
            cfg,
            tel,
            diag,
            ..record_pc(system)
        },
    };
    drop(j);
    let record = session.finish(finish);
    if let (Some(tel), Some(diag)) = (&record.tel, &record.diag) {
        job.lock()
            .unwrap()
            .log
            .push(crate::telemetry::Observer::summary(tel, diag));
    }
}

pub(crate) fn record_play_spawn(job: &Arc<Mutex<Job>>, p: &Project, pid: u32) {
    let mut job = job.lock().unwrap();
    job.pid = Some(pid);
    // A Stop pressed while the program was starting found no pid to end: end it now.
    if job.stopped {
        crate::platform::stop_program(pid);
    }
    // One Play is one session: a start after the F1 menu's restart adds to it.
    if let Some(session) = job.session.as_mut() {
        session.restarted();
    } else {
        job.session = job
            .play_stats
            .take()
            .map(|history| history.start(project_key(&p.repo)));
    }
}

pub(crate) fn run_with_output(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    c: &mut Command,
    spawned: impl FnOnce(u32),
    filter: impl Fn(String) -> Option<String> + Send + Sync + 'static,
) -> Result<(), String> {
    if let Some(runner) = crate::runner::adapt(c) {
        let mut j = job.lock().unwrap();
        j.through_runner = true;
        j.log.push(format!(
            "Starting the Windows program through {}.",
            runner.describe()
        ));
    }
    // A developer run: the exact command (after the runner's wrap) as a script, and a live log.
    let dev_run = {
        let j = job.lock().unwrap();
        j.dev_run.then(|| (j.repo.clone(), j.through_runner))
    };
    if let Some((Some(repo), through_runner)) = dev_run {
        let private = crate::report::private_text(&workspace(), Vec::new());
        let files = crate::dev_run::begin(&workspace(), &slug(&repo), c, through_runner, &private);
        let mut j = job.lock().unwrap();
        match files {
            Ok(files) => {
                j.log.push(format!(
                    "Developer run: the output goes to {} as it comes; the command is saved as {} (and {}).",
                    files.log.display(),
                    files.script.display(),
                    files.record.display()
                ));
                if let Some(harness) = harness_of(&j) {
                    harness.files(&files.log, &files.script);
                }
                j.dev_live = Some(files.live);
            }
            Err(error) => j.log.push(format!(
                "Developer run: its files could not be written: {error}"
            )),
        }
    }
    let external_console = job.lock().unwrap().external_console;
    if external_console {
        c.stdout(Stdio::inherit()).stderr(Stdio::inherit());
        crate::platform::configure_console_command(c);
        job.lock().unwrap().log.push(
            "External console enabled: opening the build in its own console window (output is shown there).".to_owned(),
        );
    } else {
        c.stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        hide_window(c);
    }
    // A git run is noted while it works, so a Stop or the launcher's exit can end it with the
    // programs it starts, and its folder's locks are not taken for left behind (git_locks.rs).
    let is_git = Path::new(c.get_program())
        .file_stem()
        .is_some_and(|stem| stem.eq_ignore_ascii_case("git"));
    if is_git {
        crate::platform::own_process_group(c);
    }
    let mut child = match c.spawn() {
        Ok(child) => child,
        // A program that asks for administrator rights (FurrVI's launcher, issue #267).
        Err(error) if crate::platform::needs_elevation(&error) => {
            return run_elevated(job, c, spawned);
        }
        Err(e) => return Err(format!("could not start {:?}: {e}", c.get_program())),
    };
    let _git_run = is_git.then(|| {
        let repo = job.lock().unwrap().repo.clone();
        crate::git_locks::started(c.get_current_dir(), repo.as_deref(), child.id())
    });
    spawned(child.id());
    // A test harness run: the game's start is watched, and stopped when its scenario says.
    let harness = harness_of(&job.lock().unwrap());
    let harness_watch = harness.clone().map(|live| {
        use std::sync::atomic::{AtomicBool, Ordering};
        live.spawned();
        let done = Arc::new(AtomicBool::new(false));
        let (pid, job) = (child.id(), job.clone());
        let thread = {
            let done = done.clone();
            std::thread::spawn(move || {
                while !done.load(Ordering::Relaxed) {
                    if let Some(stop) = live.should_stop() {
                        job.lock().unwrap().log.push(format!(
                            "Test harness: stopping the program ({}).",
                            match stop {
                                crate::harness::Stop::Timeout => "its time is up",
                                crate::harness::Stop::PassMarker => "a pass marker was seen",
                                crate::harness::Stop::FailMarker => "a fail marker was seen",
                            }
                        ));
                        crate::platform::stop_program(pid);
                        break;
                    }
                    std::thread::sleep(std::time::Duration::from_millis(250));
                }
            })
        };
        (done, thread)
    });
    {
        // What this start of a Play was given, for its session record.
        let mut guard = job.lock().unwrap();
        let j = &mut *guard;
        if j.session.is_some() {
            if let Some(telemetry) = j.telemetry.as_mut() {
                let set = c.get_envs().filter(|(_, value)| value.is_some());
                telemetry.spawned(crate::telemetry::switch_count(set.map(|(name, _)| name)));
            }
            j.launch_env = c
                .get_envs()
                .filter_map(|(k, v)| {
                    Some((
                        k.to_string_lossy().into_owned(),
                        v?.to_string_lossy().into_owned(),
                    ))
                })
                .collect();
            j.launch_args = c
                .get_args()
                .map(|a| a.to_string_lossy().into_owned())
                .collect();
        }
    }
    let (out, err) = (child.stdout.take(), child.stderr.take());
    if let Some(stdin) = child.stdin.take() {
        job.lock().unwrap().stdin = Some(Arc::new(Mutex::new(stdin)));
    }
    let filter = Arc::new(filter);
    let live = job.lock().unwrap().dev_live.clone();
    let pipe = |r: Box<dyn std::io::Read + Send>, filter_stdout: bool| {
        let (job, ctx) = (job.clone(), ctx.clone());
        let filter = filter.clone();
        let live = live.clone();
        let harness = harness.clone();
        std::thread::spawn(move || {
            for segment in crate::progress::Segments::new(r) {
                // A line the program redraws in place (git's and Cargo's progress): its count only.
                if segment.redraw {
                    if job.lock().unwrap().progress.observe(&segment.text) {
                        ctx.request_repaint();
                    }
                    continue;
                }
                let line = segment.text;
                // The developer run's file gets every line, before the filter.
                if let Some(live) = &live {
                    crate::dev_run::append(live, &line);
                }
                if let Some(harness) = &harness {
                    harness.line(&line);
                }
                let Some(line) = (if filter_stdout {
                    filter(line)
                } else {
                    Some(line)
                }) else {
                    continue;
                };
                let mut guard = job.lock().unwrap();
                let j = &mut *guard;
                if let Some(session) = &j.session {
                    session.observe(&line);
                    if let Some(telemetry) = j.telemetry.as_mut() {
                        telemetry.observe(&line);
                    }
                }
                if !segment.again {
                    j.progress.observe(&line);
                }
                j.log.push(line);
                if j.log.len() > 4000 {
                    j.log.drain(..1000);
                    j.omitted_log_lines += 1000;
                }
                drop(guard);
                ctx.request_repaint();
            }
        })
    };
    let a = out.map(|o| pipe(Box::new(o), true));
    let b = err.map(|e| pipe(Box::new(e), false));
    // A Play's game: its memory is sampled about every 2 s, and once more after it exited.
    // Not through a Mac runner, whose process is not the game's.
    let sampler = {
        let j = job.lock().unwrap();
        ((j.session.is_some() || harness.is_some()) && !j.through_runner).then(|| {
            use std::sync::atomic::{AtomicBool, Ordering};
            let done = Arc::new(AtomicBool::new(false));
            let pid = child.id();
            let thread = {
                let done = done.clone();
                std::thread::spawn(move || {
                    let mut probe = crate::platform::ProcessProbe::new(pid);
                    while !done.load(Ordering::Relaxed) {
                        probe.sample();
                        for _ in 0..20 {
                            if done.load(Ordering::Relaxed) {
                                break;
                            }
                            std::thread::sleep(std::time::Duration::from_millis(100));
                        }
                    }
                    probe.sample();
                    probe.peak()
                })
            };
            (done, thread)
        })
    };
    let status = child.wait().map_err(|e| e.to_string());
    job.lock().unwrap().stdin = None;
    let peak = sampler
        .and_then(|(done, thread)| {
            done.store(true, std::sync::atomic::Ordering::Relaxed);
            thread.join().ok()
        })
        .unwrap_or_default();
    {
        let mut j = job.lock().unwrap();
        let by_launcher = std::mem::take(&mut j.ended_by_launcher);
        if let Some(session) = j.session.as_mut() {
            session.process_ended(status.as_ref().ok().copied(), by_launcher, peak);
        }
    }
    if let Some((done, thread)) = harness_watch {
        done.store(true, std::sync::atomic::Ordering::Relaxed);
        let _ = thread.join();
    }
    if let (Some(harness), Ok(status)) = (&harness, &status) {
        harness.ended(crate::harness::Exit::of(status), peak);
    }
    for t in [a, b].into_iter().flatten() {
        let _ = t.join();
    }
    // The session stays with the job until the Play ends (a restart adds to it): see finish_session.
    let mut j = job.lock().unwrap();
    if let Some(session) = &j.session {
        let summary = session.summary();
        j.log.push(summary);
    }
    drop(j);
    let status = status?;
    if status.success() {
        return Ok(());
    }
    // A build that fails because the project uses Windows-only libraries says so in the
    // log, where the player reads why it failed.
    let mut j = job.lock().unwrap();
    let recent: Vec<String> = j.log.iter().rev().take(400).cloned().collect();
    if let Some(hint) = windows_only_hint(&recent, cfg!(windows)) {
        j.log.push(hint.to_string());
    }
    drop(j);
    Err(format!("{:?} ended with {status}", c.get_program()))
}

/// Starts `c`'s program as administrator, after Windows asks the player (it refused a plain
/// start with "requires elevation"), and waits for it. Its output does not reach the log.
pub(crate) fn run_elevated(
    job: &Arc<Mutex<Job>>,
    c: &Command,
    spawned: impl FnOnce(u32),
) -> Result<(), String> {
    let name = Path::new(c.get_program())
        .file_name()
        .unwrap_or(c.get_program())
        .to_string_lossy()
        .into_owned();
    job.lock().unwrap().log.push(format!(
        "{name} asks for administrator rights: starting it through Windows' administrator prompt. Its output is not shown here."
    ));
    let status = crate::platform::run_elevated(c, spawned)
        .map_err(|error| format!("could not start {name} as administrator: {error}"))?
        .ok_or_else(|| {
            msg!("{name} needs administrator rights, and Windows' prompt was answered No, so it was not started. Press Play again and choose Yes to start it.")
        })?;
    {
        let mut j = job.lock().unwrap();
        let by_launcher = std::mem::take(&mut j.ended_by_launcher);
        if let Some(session) = j.session.as_mut() {
            session.process_ended(Some(status), by_launcher, Default::default());
        }
        if let Some(session) = &j.session {
            let summary = session.summary();
            j.log.push(summary);
        }
    }
    if status.success() {
        Ok(())
    } else {
        Err(format!("{name} ended with {status}"))
    }
}
/// Why a VIctory project, or another one whose code needs Windows' own libraries, cannot be
/// built off Windows: the games are Windows-only.
pub(crate) const WINDOWS_ONLY_PROJECT: &str = msg_str!("This project's code uses Windows-only libraries (windows_sys), so it cannot be built on this system. VIctory games are Windows-only: build and play them on Windows.");

/// On Linux, where VIctory builds are built for Windows and played through Proton: another
/// project whose code needs Windows' own libraries.
pub(crate) const WINDOWS_ONLY_ON_LINUX: &str = msg_str!("This project's code uses Windows-only libraries (windows_sys), so it cannot be built on Linux. The launcher builds VIctory projects for Windows and plays them through Proton, but this one is not a VIctory build.");

/// The line the log gets when a build failed because the project's code uses a crate
/// that only builds for Windows (`windows_sys`, `windows`, `winapi`): the games are
/// Windows-only, so the project cannot be built on this system. None on Windows, or when
/// the log does not show that error.
pub(crate) fn windows_only_hint(lines: &[String], windows: bool) -> Option<&'static str> {
    if windows {
        return None;
    }
    let text = if cfg!(target_os = "linux") {
        WINDOWS_ONLY_ON_LINUX
    } else {
        WINDOWS_ONLY_PROJECT
    };
    lines
        .iter()
        .any(|line| names_missing_windows_crate(line))
        .then_some(text)
}

/// Whether a compiler error line says a Windows crate, or a path in one, is not there:
/// "cannot find module or crate `windows_sys`", "unresolved import `windows::Win32`",
/// "failed to resolve: use of undeclared crate or module `winapi`" (#255, #263).
pub(crate) fn names_missing_windows_crate(line: &str) -> bool {
    const CRATES: [&str; 4] = ["windows_sys", "windows", "winapi", "windows_core"];
    const MISSING: [&str; 6] = [
        "cannot find",
        "could not find",
        "unresolved",
        "undeclared",
        "failed to resolve",
        "unlinked crate",
    ];
    if !MISSING.iter().any(|needle| line.contains(needle)) {
        return false;
    }
    // Each `quoted` name in the line, and the crate it starts with.
    line.split('`')
        .skip(1)
        .step_by(2)
        .any(|name| CRATES.contains(&name.split("::").next().unwrap_or_default()))
}
