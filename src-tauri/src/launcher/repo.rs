//! Project folders on disk: repo dirs, build workspaces, flavours and the repo state.

use super::*;
use std::io::BufRead;

pub(crate) fn repo_dir(repo: &str) -> PathBuf {
    workspace().join("repos").join(slug(repo))
}
pub(crate) fn target_dir(repo: &str) -> PathBuf {
    workspace().join("target").join(slug(repo))
}

/// Puts what the build scripts of a build made here left in the source's own `target` folder
/// where its program looks for it, beside the launcher's target folder (rust_project.rs,
/// `place_build_outputs`; CNF's replacement shaders, #375). After every build, and before
/// Play and warm-up, so a build made before this existed plays too. Nothing for a program the
/// player chose or a maker's release.
pub(crate) fn place_build_outputs(job: &Arc<Mutex<Job>>, p: &Project) {
    if (!p.is_git() && p.local_source.is_none())
        || release::read(&target_dir(&p.repo)).is_some_and(|r| r.kind != release::Kind::Repo)
    {
        return;
    }
    let root = p.source_dir();
    let Ok(workspace) = cargo_workspace(&root) else {
        return;
    };
    let line =
        match rust_project::place_build_outputs(&workspace.join("target"), &target_dir(&p.repo)) {
            Ok(names) if names.is_empty() => return,
            Ok(names) => format!(
                "Put the build's {} folder beside its program's target folder.",
                names.join(", ")
            ),
            Err(error) => {
                format!("Could not put the build's own files beside its program: {error}")
            }
        };
    job.lock().unwrap().log.push(line);
}
pub(crate) fn built_exe_in(dir: &Path, repo: &str) -> PathBuf {
    let workspace = cargo_workspace(dir).unwrap_or_else(|_| dir.to_path_buf());
    let target = target_dir(repo);
    let executable = victory_program(&target.join(detect_build_profile(&workspace)));
    let previous = victory_program(&target.join("release"));
    if workspace != dir && !executable.is_file() && previous.is_file() {
        return previous;
    }
    executable
}
pub(crate) fn built_exe(repo: &str) -> PathBuf {
    built_exe_in(&repo_dir(repo), repo)
}

/// The program a victory build leaves in `dir`: the native name (`victory`),
/// else the `.exe` a Windows build made, else the native name for the error.
pub(crate) fn victory_program(dir: &Path) -> PathBuf {
    let native = dir.join(crate::platform::exe_name("victory"));
    if native.is_file() {
        return native;
    }
    #[cfg(not(windows))]
    {
        let windows = dir.join("victory.exe");
        if windows.is_file() {
            return windows;
        }
    }
    native
}

/// Most projects build at the root. Some wrap a Cargo workspace one level down.
pub(crate) fn cargo_workspace(repo: &Path) -> Result<PathBuf, String> {
    if repo.join("Cargo.toml").is_file() {
        return Ok(repo.to_owned());
    }
    let candidates = nested_workspaces(repo)?;
    match candidates.as_slice() {
        [workspace] => Ok(workspace.clone()),
        [] => Err(format!(
            "No Cargo.toml found at {} or one folder down. The launcher builds Rust source only. This repo has no Rust source, so it cannot be built here: it may ship ready-made programs instead. Ask its maker for the source.",
            repo.display()
        )),
        _ => Err(format!("Multiple nested Cargo projects found in {}. Put a workspace manifest at the repository root.", repo.display())),
    }
}

/// Cargo workspaces one folder down, the ones with a victory app first (only those, if any).
pub(crate) fn nested_workspaces(repo: &Path) -> Result<Vec<PathBuf>, String> {
    let entries = std::fs::read_dir(repo)
        .map_err(|error| format!("Could not inspect {}: {error}", repo.display()))?;
    let mut nested = Vec::new();
    let mut victory = Vec::new();
    for entry in entries {
        let entry =
            entry.map_err(|error| format!("Could not inspect {}: {error}", repo.display()))?;
        let path = entry.path();
        if entry.file_type().is_ok_and(|kind| kind.is_dir()) && path.join("Cargo.toml").is_file() {
            if path.join("apps/victory/Cargo.toml").is_file() {
                victory.push(path.clone());
            }
            nested.push(path);
        }
    }
    let mut out = if victory.is_empty() { nested } else { victory };
    out.sort();
    Ok(out)
}

/// For a repo that ships one folder per graphics card maker (`Whiplash-NVIDIA`,
/// `Whiplash-AMD`, ...), the folder for this PC's card. None when the repo builds at its root
/// or has a single workspace. An error names the flavours when none fits the card.
pub(crate) fn pick_flavour(
    repo: &Path,
    gpu_vendor: Option<&str>,
) -> Result<Option<String>, String> {
    if repo.join("Cargo.toml").is_file() {
        return Ok(None);
    }
    let candidates = nested_workspaces(repo)?;
    if candidates.len() < 2 {
        return Ok(None);
    }
    let names: Vec<String> = candidates
        .iter()
        .filter_map(|path| path.file_name()?.to_str().map(str::to_owned))
        .collect();
    let words: &[&str] = match gpu_vendor {
        Some("nvidia") => &["nvidia", "geforce", "rtx"],
        Some("amd") => &["amd", "radeon"],
        Some("intel") => &["intel", "arc"],
        _ => &[],
    };
    let fits = |name: &str| {
        name.to_ascii_lowercase()
            .split(|c: char| !c.is_ascii_alphanumeric())
            .any(|part| words.contains(&part))
    };
    let matching: Vec<&String> = names.iter().filter(|name| fits(name)).collect();
    match matching.as_slice() {
        [one] => Ok(Some((*one).clone())),
        _ => Err(format!(
            "This repo has one folder per version ({}), and none is clearly for this PC's graphics card. Add the link to the folder you want instead, for example the repo's link followed by /src/branch/main/{} on Codeberg or /tree/main/{} on GitHub.",
            names.join(", "),
            names[0],
            names[0]
        )),
    }
}

#[cfg(test)]
#[test]
pub(crate) fn picks_the_flavour_for_the_graphics_card() {
    let root = std::env::temp_dir().join(format!("vilauncher-flavours-{}", std::process::id()));
    for folder in ["Whiplash-NVIDIA", "Whiplash-AMD"] {
        std::fs::create_dir_all(root.join(folder).join("apps/victory")).unwrap();
        std::fs::write(root.join(folder).join("Cargo.toml"), "").unwrap();
        std::fs::write(root.join(folder).join("apps/victory/Cargo.toml"), "").unwrap();
    }
    std::fs::create_dir_all(root.join("Whiplash-Launcher")).unwrap();
    assert_eq!(
        pick_flavour(&root, Some("nvidia")).unwrap().as_deref(),
        Some("Whiplash-NVIDIA")
    );
    assert_eq!(
        pick_flavour(&root, Some("amd")).unwrap().as_deref(),
        Some("Whiplash-AMD")
    );
    assert!(pick_flavour(&root, Some("intel")).is_err());
    assert!(pick_flavour(&root, None).is_err());
    std::fs::remove_dir_all(root.join("Whiplash-AMD")).unwrap();
    assert_eq!(pick_flavour(&root, Some("amd")).unwrap(), None);
    std::fs::remove_dir_all(root).unwrap();
}

#[cfg(test)]
#[test]
pub(crate) fn finds_a_unique_nested_victory_workspace_and_prefers_the_root() {
    let root = std::env::temp_dir().join(format!("vilauncher-workspace-{}", std::process::id()));
    std::fs::create_dir(&root).unwrap();
    let nested = root.join("cool_fox");
    std::fs::create_dir_all(nested.join("apps/victory")).unwrap();
    std::fs::write(nested.join("Cargo.toml"), "[profile.diag]").unwrap();
    std::fs::write(nested.join("apps/victory/Cargo.toml"), "").unwrap();
    assert_eq!(cargo_workspace(&root).unwrap(), nested);
    assert_eq!(detect_build_profile(&nested), "release");
    let other = root.join("other");
    std::fs::create_dir_all(other.join("apps/victory")).unwrap();
    std::fs::write(other.join("Cargo.toml"), "").unwrap();
    std::fs::write(other.join("apps/victory/Cargo.toml"), "").unwrap();
    assert!(cargo_workspace(&root).is_err());
    std::fs::write(root.join("Cargo.toml"), "").unwrap();
    assert_eq!(cargo_workspace(&root).unwrap(), root);
    std::fs::remove_dir_all(root).unwrap();
}

pub(crate) fn documented_scarlet_script(root: &Path) -> Option<&'static str> {
    let readme = std::fs::read_to_string(root.join("README.md"))
        .ok()?
        .to_ascii_lowercase()
        .replace('/', "\\");
    if !readme
        .lines()
        .any(|line| line.trim() == "cargo build --release --bin victory")
    {
        return None;
    }
    ["scarlet-fps", "play-3070"].into_iter().find(|stem| {
        let argument = format!(".\\scripts\\{stem}.ps1");
        root.join("scripts").join(format!("{stem}.ps1")).is_file()
            && readme.lines().any(|line| {
                let mut words = line.split_whitespace();
                matches!(words.next(), Some("powershell" | "powershell.exe" | "pwsh"))
                    && words.any(|word| word.trim_matches(['"', '\'']) == argument)
            })
    })
}

/// Chooses the project's build profile, honoring a documented Scarlet release build.
/// The Cargo profile of a project's diagnostics build (Developer mode).
pub(crate) const DIAGNOSTICS_PROFILE: &str = "diag";

/// The workspace has a diagnostics build: a `[profile.diag]` in its Cargo.toml and a
/// `diagnostics` feature on its `victory` package (VIctory-NVIDIA and forks such as blackbebecomp).
pub(crate) fn has_diagnostics_build(workspace: &Path, metadata: &serde_json::Value) -> bool {
    let profile = std::fs::read_to_string(workspace.join("Cargo.toml"))
        .is_ok_and(|text| text.lines().any(|line| line.trim() == "[profile.diag]"));
    profile && diagnostics_feature(metadata)
}

/// The `victory` package of `cargo metadata` has a `diagnostics` feature.
pub(crate) fn diagnostics_feature(metadata: &serde_json::Value) -> bool {
    metadata["packages"].as_array().is_some_and(|packages| {
        packages.iter().any(|package| {
            package["name"] == "victory" && package["features"].get("diagnostics").is_some()
        })
    })
}

#[test]
pub(crate) fn a_diagnostics_build_needs_the_victory_feature() {
    let with =
        serde_json::json!({"packages": [{"name": "victory", "features": {"diagnostics": []}}]});
    let other =
        serde_json::json!({"packages": [{"name": "tool", "features": {"diagnostics": []}}]});
    assert!(diagnostics_feature(&with));
    assert!(!diagnostics_feature(&other));
    assert!(!diagnostics_feature(&serde_json::json!({})));
}

pub(crate) fn detect_build_profile(repo_dir: &Path) -> &'static str {
    // Players get the plain release build. A project's `diag` profile is its development
    // build (slower, with diagnostics) and is not what a player should run by default.
    let _ = repo_dir;
    "release"
}

/// Reads VICTORY_* environment variables from a project's scripts/play.ps1.
pub(crate) fn detect_launch_env(repo_dir: &Path) -> Vec<(String, String)> {
    let script = repo_dir.join("scripts").join("play.ps1");
    let Ok(text) = std::fs::read_to_string(&script) else {
        return Vec::new();
    };
    // Only what the script sets when run with no arguments: not both sides of `if ($Safe)`,
    // and never a value it fills from a variable (`VICTORY_GAME_DIR = $Game`).
    script_preset::default_settings(&text)
}
/// The commit an installed build was made from, written after a build.
pub(crate) fn built_file(repo: &str) -> PathBuf {
    target_dir(repo).join("built-from.txt")
}

/// The build an update replaced, kept for one restore (previous.rs). Not the saves.
pub(crate) fn previous_dir(repo: &str) -> PathBuf {
    workspace().join("previous").join(slug(repo))
}

/// The program the installed build runs: a Rust project's recorded exe, else victory.exe.
/// The program a project's build runs, for Developer mode's dependency check: a local or
/// downloaded program, else the installed build's. None when nothing is installed.
pub(crate) fn dev_program(p: &Project) -> Option<PathBuf> {
    standalone_program(p)
        .ok()
        .or_else(|| Some(installed_exe(&p.repo)))
        .filter(|exe| exe.is_file())
        .map(|exe| crate::platform::program_for(&exe).0)
}

pub(crate) fn installed_exe(repo: &str) -> PathBuf {
    match rust_install(repo).and_then(|install| install.executable) {
        Some(exe) => target_dir(repo).join(exe),
        None => built_exe(repo),
    }
}

pub(crate) fn installed_exe_for(p: &Project) -> PathBuf {
    match rust_install(&p.repo).and_then(|install| install.executable) {
        Some(exe) => target_dir(&p.repo).join(exe),
        None => built_exe_in(&p.source_dir(), &p.repo),
    }
}

/// The newest commit of `p`'s branch online (`git ls-remote`, no download).
pub(crate) fn remote_head(p: &Project) -> Option<String> {
    let url = p.clone_url();
    let mut c = tools::git();
    c.args(["ls-remote", "--"]).arg(&url);
    match &p.branch {
        Some(b) => c.arg(format!("refs/heads/{b}")),
        None => c.arg("HEAD"),
    };
    hide_window(&mut c);
    let out = c.output().ok()?;
    let text = String::from_utf8_lossy(&out.stdout);
    text.split_whitespace()
        .next()
        .filter(|hash| {
            matches!(hash.len(), 40 | 64) && hash.bytes().all(|byte| byte.is_ascii_hexdigit())
        })
        .map(str::to_string)
}

pub(crate) fn repo_state(p: &Project) -> RepoState {
    let mut state = repo_state_of_build(p);
    if state.installed {
        state.own_launcher = own_launcher_of(p);
    }
    state
}

/// The name a launcher goes by: its file's name without the extension, and without what a
/// release adds after it (`XSEmuLauncher-windows.zip` is XSEmuLauncher).
pub(crate) fn launcher_name(file: &str) -> String {
    let stem = Path::new(file)
        .file_stem()
        .map(|stem| stem.to_string_lossy().into_owned())
        .unwrap_or_default();
    let cut = stem
        .find(['-', '_', ' '])
        .filter(|at| stem[..*at].to_ascii_lowercase().contains("launcher"));
    cut.map_or(stem.clone(), |at| stem[..at].to_owned())
}

/// The installed project's own launcher: on this PC, else in its latest release (not looked
/// for online when the project was taken down).
pub(crate) fn own_launcher_of(p: &Project) -> Option<OwnLauncher> {
    let target = target_dir(&p.repo);
    let play = project_exe(p).ok();
    if let Some(program) = own_launcher::installed(&target, play.as_deref()) {
        let name = program.file_name()?.to_string_lossy().into_owned();
        return Some(OwnLauncher {
            name: launcher_name(&name),
            ready: true,
        });
    }
    if (p.off_github() && p.update_url.is_none()) || p.local_exe.is_some() {
        return None;
    }
    let repo = p.release_repo()?;
    let latest = release::latest(&repo).ok().flatten()?;
    let installed_from = release::read(&target).map(|record| record.asset);
    let asset = own_launcher::in_release(&latest.assets, installed_from.as_deref())?;
    Some(OwnLauncher {
        name: launcher_name(&asset.name),
        ready: false,
    })
}

/// Opens the project's own launcher, fetching it from the latest release when it is not on
/// this PC or a newer one is out. It runs beside Palmetto Launcher; the job ends once it starts.
pub(crate) fn open_own_launcher(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
) -> Result<(), String> {
    let target = target_dir(&p.repo);
    let play = project_exe(p).ok();
    let say = |line: String| job.lock().unwrap().log.push(line);
    let mut program = own_launcher::installed(&target, play.as_deref());
    let online = if (!p.off_github() || p.update_url.is_some()) && p.local_exe.is_none() {
        p.release_repo()
    } else {
        None
    };
    if let Some(repo) = online {
        match release::latest(&repo) {
            Ok(Some(latest)) => {
                let installed_from = release::read(&target).map(|record| record.asset);
                let asset = own_launcher::in_release(&latest.assets, installed_from.as_deref());
                // A launcher the project installed itself is used as it is; one fetched from
                // an older release is fetched again.
                let stale = own_launcher::fetched_tag(&target).is_some_and(|tag| tag != latest.tag);
                if let Some(asset) = asset.filter(|_| program.is_none() || stale) {
                    stage(job, ctx, msg_str!("Downloading the project's own launcher"));
                    say(format!(
                        "Getting {} from release {}.",
                        asset.name, latest.tag
                    ));
                    let beside = play
                        .as_deref()
                        .and_then(Path::parent)
                        .map_or_else(|| target.clone(), Path::to_path_buf);
                    program = Some(own_launcher::fetch(
                        asset,
                        &latest.tag,
                        &target,
                        &beside,
                        &say,
                    )?);
                }
            }
            Ok(None) => {}
            // Offline, or GitHub busy: a launcher already here still opens.
            Err(error) if program.is_some() => {
                say(format!("Could not look at its release: {error}"))
            }
            Err(error) => return Err(error),
        }
    }
    let program = program
        .ok_or_else(|| String::from(msg_str!("This project has no launcher of its own.")))?;
    stage(job, ctx, msg_str!("Opening the project's own launcher"));
    let (exe, dir) = crate::platform::program_for(&program);
    let mut command = Command::new(&exe);
    command.current_dir(dir.unwrap_or_else(|| {
        program
            .parent()
            .map_or_else(|| target.clone(), Path::to_path_buf)
    }));
    crate::runner::adapt(&mut command);
    say(format!("Opening {}.", program.display()));
    match command.spawn() {
        Ok(_) => Ok(()),
        // A launcher that asks for administrator rights goes through Windows' prompt.
        // The job waits for the player's answer, so a No is said, not silently dropped.
        Err(error) if crate::platform::needs_elevation(&error) => {
            say(format!(
                "{} asks for administrator rights: opening it through Windows' administrator prompt.",
                program.display()
            ));
            start_elevated_detached(command, launcher_name(&program.to_string_lossy()))
        }
        Err(error) => Err(format!("Could not open {}: {error}", program.display())),
    }
}

/// Runs Darner's own download command (`get-dlss` or `get-fsr`) from the build's program
/// folder, its output going to the job log as it comes.
pub(crate) fn darner_tool(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    command: &str,
) -> Result<(), String> {
    if !matches!(command, "get-dlss" | "get-fsr") {
        return Err(format!("Unknown Darner command: {command}"));
    }
    let exe = project_exe(p)?;
    if !is_darner_project(p, Some(&exe)) {
        return Err(String::from(msg_str!(
            "This project is not a Darner build: its Darner tools are not there."
        )));
    }
    let dir = exe
        .parent()
        .map_or_else(|| target_dir(&p.repo), Path::to_path_buf);
    stage(job, ctx, &msg!("Running Darner {command}"));
    let mut run = Command::new(&exe);
    run.arg(command)
        .current_dir(&dir)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    hide_window(&mut run);
    let mut child = run
        .spawn()
        .map_err(|error| format!("Could not run {}: {error}", exe.display()))?;
    {
        let mut j = job.lock().unwrap();
        j.pid = Some(child.id());
        j.stoppable = true;
        j.log.push(format!("$ {} {command}", exe.display()));
    }
    ctx.request_repaint();
    // stderr on its own thread, stdout here: a full pipe would block the program.
    let stderr = child.stderr.take();
    let err_job = job.clone();
    let err_ctx = ctx.clone();
    let err_reader = std::thread::spawn(move || {
        let Some(stderr) = stderr else {
            return;
        };
        for line in std::io::BufReader::new(stderr)
            .lines()
            .map_while(|line| line.ok())
        {
            err_job.lock().unwrap().log.push(line);
            err_ctx.request_repaint();
        }
    });
    if let Some(stdout) = child.stdout.take() {
        for line in std::io::BufReader::new(stdout)
            .lines()
            .map_while(|line| line.ok())
        {
            job.lock().unwrap().log.push(line);
            ctx.request_repaint();
        }
    }
    let _ = err_reader.join();
    let status = child.wait().map_err(|error| error.to_string())?;
    {
        let mut j = job.lock().unwrap();
        j.pid = None;
        j.stoppable = false;
    }
    if job.lock().unwrap().stopped {
        return Ok(());
    }
    if status.success() {
        Ok(())
    } else {
        Err(msg!("Darner {command} ended with {status}."))
    }
}

/// Starts `command`'s program as administrator, after Windows asks the player, and returns
/// once it started (it runs on beside Palmetto Launcher). Err with a plain message when the player
/// answered No, or Windows could not start it.
pub(crate) fn start_elevated_detached(command: Command, name: String) -> Result<(), String> {
    let (sender, answer) = std::sync::mpsc::channel();
    std::thread::spawn(move || {
        let started = sender.clone();
        let result = crate::platform::run_elevated(&command, move |_| {
            let _ = started.send(Ok(()));
        });
        let failed = match result {
            Ok(Some(_)) => return,
            Ok(None) => msg!("{name} needs administrator rights, and Windows' prompt was answered No, so it was not started. Open it again and choose Yes to start it."),
            Err(error) => format!("could not start {name} as administrator: {error}"),
        };
        let _ = sender.send(Err(failed));
    });
    // The first answer: started, or why not. A thread that ended without one started it.
    answer.recv().unwrap_or(Ok(()))
}

/// What is installed of `p`, and the newest version online.
pub(crate) fn repo_state_of_build(p: &Project) -> RepoState {
    if let Some(exe) = p.archive_program() {
        return RepoState {
            installed: crate::platform::is_program(&exe),
            activity: build_activity::BuildActivity::read(&target_dir(&p.repo)),
            ..RepoState::default()
        };
    }
    if let Some(exe) = &p.local_exe {
        return RepoState {
            installed: Path::new(exe).is_file(),
            built: Some("local".into()),
            ..RepoState::default()
        };
    }
    // Installed from its release: the version is the release's tag, and the newest is the latest
    // release's (an answer GitHub has not changed costs nothing from the hourly limit).
    // From a download link: the newest is what the link offers now (download.rs).
    if let Some(record) =
        release::read(&target_dir(&p.repo)).filter(|r| r.kind != release::Kind::Repo)
    {
        return RepoState {
            checking: false,
            installed: project_installed(&p.repo),
            built: std::fs::read_to_string(built_file(&p.repo))
                .ok()
                .map(|s| s.trim().to_string()),
            version: None,
            remote: if p.off_github() {
                None
            } else if let Some(source) = &record.source {
                crate::download::current_tag(source)
            } else {
                p.release_repo()
                    .and_then(|repo| release::latest(&repo).ok().flatten())
                    .map(|latest| latest.tag)
            },
            activity: build_activity::BuildActivity::read(&target_dir(&p.repo)),
            own_launcher: None,
        };
    }
    RepoState {
        checking: false,
        installed: project_installed_for(p),
        built: std::fs::read_to_string(built_file(&p.repo))
            .ok()
            .map(|s| s.trim().to_string()),
        version: (project_installed_for(p) && p.is_git())
            .then(|| git_tag_or_short(&p.source_dir()))
            .flatten(),
        // A taken-down project is not fetched from its repo again: its copy stays as it is,
        // unless the player pointed its updates at another source.
        remote: if p.local_source.is_some()
            || p.is_source_archive()
            || (p.listing.nuked.is_some() && p.update_url.is_none())
            || is_download(p)
        {
            None
        } else {
            remote_head(p)
        },
        activity: build_activity::BuildActivity::read(&target_dir(&p.repo)),
        own_launcher: None,
    }
}
