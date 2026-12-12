//! Full Fix: tools, cache, permissions, disk, graphics, commit.

use super::*;

pub(crate) fn install_missing_tools(job: &Arc<Mutex<Job>>, ctx: &Ctx) -> Result<(), String> {
    let mut have = tools::detect();
    if have.ready() {
        return Ok(());
    }
    // rustup is there but cargo does not answer: no default toolchain (#183, a Linux
    // distribution's rustup, #189) or a damaged one (#163). rustup repairs it; no installer.
    if have.cargo.is_none() && tools::rustup().is_some() {
        repair_rust_toolchain(job, ctx, None)?;
        have = tools::detect();
        if have.ready() {
            return Ok(());
        }
    }
    // Visual Studio is there without the C++ libraries or the Windows SDK (#268, #87):
    // its own installer adds them; winget would report the Build Tools as installed.
    if !have.clt {
        let missing = crate::platform::build_tools_missing();
        if !missing.is_empty() {
            job.lock().unwrap().log.push(format!(
                "The C++ build tools are missing: {}.",
                missing.join(", ")
            ));
        }
        if let Some((installer, arguments)) = crate::platform::build_tools_modify() {
            let failure = add_build_tools_parts(job, ctx, &installer, &arguments);
            have = tools::detect();
            if have.ready() {
                return Ok(());
            }
            // #342: only the C++ parts are missing and Visual Studio's own installer refused
            // to add them. winget cannot add parts to an installed Visual Studio either, so
            // its absence is not the reason: say what the installer's code means.
            if let Some(failure) = failure {
                if have.git.is_some() && have.cargo.is_some() {
                    return Err(failure);
                }
            }
        }
    }
    let steps = tools::install_steps(&have);
    if steps.is_empty() && cfg!(all(unix, not(target_os = "macos"))) {
        return Err(tools::LINUX_PACKAGES_HINT.to_string());
    }
    if !tools::has_manager() {
        return Err(install_by_hand());
    }
    for step in steps {
        let what = step.what;
        stage(job, ctx, &msg!("Installing {what} (this can take a while)"));
        if step.program == "winget" {
            install_with_winget(job, ctx, what, &step.args)?;
            if what == tools::BUILD_TOOLS {
                add_cpp_tools_to_visual_studio(job, ctx);
            }
            continue;
        }
        let mut c = Command::new(step.program);
        c.args(&step.args);
        if let Err(error) = run(job, ctx, &mut c) {
            // `xcode-select --install` refuses when it thinks the tools are there (a
            // Command Line Tools folder left by an old or moved Xcode): no window opens.
            if !step.opens_installer {
                return Err(format!("{what}: {error}"));
            }
            if !tools::wait_until_installed(what, 5) {
                return Err(format!(
                    "{what}: the installer did not start ({error}). In Terminal run `sudo xcode-select --reset`, then `xcode-select --install`, finish Apple's installer and press Install again."
                ));
            }
            continue;
        }
        if step.opens_installer {
            // Apple's installer returns at once and asks the player in its own window;
            // wait for the tools to answer rather than for the command.
            stage(
                job,
                ctx,
                msg_str!("Waiting for the Command Line Tools installer"),
            );
            if !tools::wait_until_installed(what, 900) {
                return Err(msg!(
                    "the {what} installer was not finished (its window may still be open). Run Install missing tools again when it is."
                ));
            }
        }
    }
    // Rustup can be present while its stable toolchain is not, and then cargo never appears.
    if tools::detect().cargo.is_none() && tools::rustup().is_some() {
        repair_rust_toolchain(job, ctx, None)?;
    }
    // Every installer ran and Visual Studio still lacks a part (winget says the Build Tools are
    // installed, #303): name the parts, so the player can add them in its installer.
    let missing = crate::platform::build_tools_missing();
    if !missing.is_empty() && !tools::detect().clt {
        let parts = missing.join(", ");
        return Err(msg!(
            "The C++ build tools are still missing {parts}. Open the Visual Studio Installer, press Modify on your Visual Studio, add them under Individual components, then press Install missing tools again."
        ));
    }
    // On Linux the launcher installs only Rust (with curl or wget); Git and the C
    // compiler need the system's package manager, so say what to run when a tool is
    // still missing.
    if cfg!(all(unix, not(target_os = "macos"))) {
        let now = tools::detect();
        if !now.ready() {
            return Err(tools::LINUX_PACKAGES_HINT.to_string());
        }
    }
    Ok(())
}

/// Adds the missing C++ tools to the Visual Studio install on this PC with its own installer
/// (Windows asks for permission). A failure is logged and returned as what to do; the
/// look-again decides.
pub(crate) fn add_build_tools_parts(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    installer: &Path,
    arguments: &str,
) -> Option<String> {
    let what = tools::BUILD_TOOLS;
    stage(job, ctx, &msg!("Installing {what} (this can take a while)"));
    job.lock().unwrap().log.push(format!(
        "Visual Studio is installed without the C++ libraries or the Windows SDK; adding them: {} {arguments}",
        installer.display()
    ));
    match crate::platform::run_setup(installer, arguments) {
        // 3010: done, a restart of Windows is needed to finish.
        Ok(0 | 3010) => {
            // The installer can hand the work to its own window and return first.
            if !tools::wait_until_installed(what, 600) {
                job.lock().unwrap().log.push(
                    "The Visual Studio Installer finished, but the C++ libraries or the Windows SDK are still missing.".into(),
                );
            }
            None
        }
        Ok(code) => {
            job.lock().unwrap().log.push(format!(
                "The Visual Studio Installer ended with code {code}."
            ));
            Some(vs_installer_failure(code))
        }
        Err(error) => {
            job.lock().unwrap().log.push(format!(
                "Could not start the Visual Studio Installer: {error}"
            ));
            None
        }
    }
}

/// What the Visual Studio Installer's exit code means for the player, by Microsoft's table
/// (learn.microsoft.com/visualstudio/install/use-command-line-parameters-to-install-visual-studio,
/// "Error codes"). 5007 is "Operation was blocked - the computer does not meet the
/// requirements" (#342).
pub(crate) fn vs_installer_failure(code: i32) -> String {
    let reason = match code {
        5007 => msg_str!(
            "it refused the change because this PC does not meet one of its requirements (a restart Windows is still waiting for can cause this). Restart Windows, then press Fix and verify again. If it refuses again, open the Visual Studio Installer and press Modify on your Visual Studio: it shows what is missing."
        ),
        1001 => msg_str!(
            "the Visual Studio Installer is already open. Close it, then press Fix and verify again."
        ),
        1003 | 8006 => msg_str!(
            "Visual Studio is open. Close it, then press Fix and verify again."
        ),
        1618 => msg_str!(
            "another installation is running. Let it finish (or restart Windows), then press Fix and verify again."
        ),
        740 | 1602 | 5004 | -1073741510 => msg_str!(
            "the change was cancelled, or Windows' permission prompt was declined. Press Fix and verify again and choose Yes when Windows asks."
        ),
        8010 => msg_str!(
            "this version of Windows is not supported by that Visual Studio. Update Windows, then press Fix and verify again."
        ),
        -1073720687 => msg_str!(
            "it could not reach Microsoft's servers. Check the internet connection, then press Fix and verify again."
        ),
        _ => msg_str!(
            "open the Visual Studio Installer, press Modify on your Visual Studio, add Desktop development with C++, then press Fix and verify again. Its logs (dd_setup files in %TEMP%) say what failed."
        ),
    };
    msg!("The Visual Studio Installer could not add the C++ build tools (code {code}): {reason}")
}

#[test]
pub(crate) fn the_visual_studio_installers_codes_say_what_to_do() {
    // #342: "The Visual Studio Installer ended with code 5007." was followed by "winget is
    // not on this PC", which was not why the C++ parts stayed missing.
    let blocked = vs_installer_failure(5007);
    assert!(blocked.contains("code 5007"));
    assert!(blocked.contains("Restart Windows"));
    assert!(!blocked.contains("winget"));
    assert!(vs_installer_failure(8006).contains("Visual Studio is open"));
    assert!(vs_installer_failure(1618).contains("another installation"));
    assert!(vs_installer_failure(1).contains("dd_setup"));
}

/// One winget install. "Already installed" and "restart to finish" are not failures (the
/// look-again decides); a refused permission prompt or a busy Windows Installer stops with
/// what to do; anything else refreshes winget's package list and tries once more.
pub(crate) fn install_with_winget(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    what: &str,
    args: &[String],
) -> Result<(), String> {
    let log = |line: String| job.lock().unwrap().log.push(line);
    let settled = |error: &str| -> Option<Result<(), String>> {
        use tools::WingetOutcome::*;
        match tools::winget_outcome(error) {
            AlreadyInstalled => {
                log(format!("{what} is already installed; checking it."));
                Some(Ok(()))
            }
            RestartToFinish => {
                log(format!(
                    "{what} is installed; Windows asks for a restart to finish ({error})."
                ));
                Some(Ok(()))
            }
            Cancelled => Some(Err(format!(
                "{what}: the install was cancelled, or Windows' permission prompt was declined ({error}). Press Install again and choose Yes when Windows asks."
            ))),
            Blocked => Some(Err(format!(
                "{what}: another installation is running, or Windows needs a restart first ({error}). Let it finish (or restart Windows), then press Install again."
            ))),
            Failed => None,
        }
    };
    let mut c = Command::new("winget");
    c.args(args);
    let error = match run(job, ctx, &mut c) {
        Ok(()) => return Ok(()),
        Err(error) => error,
    };
    if let Some(result) = settled(&error) {
        return result;
    }
    log(format!("{what}: winget failed ({error}); retrying once."));
    stage(
        job,
        ctx,
        "Resetting winget's package list, then trying again",
    );
    // `source update` needs no administrator; `source reset` does, so it is the fallback.
    let mut update = Command::new("winget");
    update.args(["source", "update"]);
    if run(job, ctx, &mut update).is_err() {
        let mut reset = Command::new("winget");
        reset.args(["source", "reset", "--force"]);
        let _ = run(job, ctx, &mut reset);
    }
    let mut again = Command::new("winget");
    again.args(args);
    let error = match run(job, ctx, &mut again) {
        Ok(()) => return Ok(()),
        Err(error) => error,
    };
    settled(&error).unwrap_or_else(|| {
        Err(format!(
            "{what}: {error}. Install {what} by hand from {} and press Fix again.",
            tools::manual_install_page(what)
        ))
    })
}

/// Adds the C++ tools and the Windows SDK to a Visual Studio install that is already there,
/// when winget's install left them missing: winget only answers "no newer version" for an
/// installed Build Tools and never adds the components (#87, #208). Nothing happens without
/// a Visual Studio install (and off Windows).
pub(crate) fn add_cpp_tools_to_visual_studio(job: &Arc<Mutex<Job>>, ctx: &Ctx) {
    if crate::platform::build_tools_installed() {
        return;
    }
    if let Some((installer, arguments)) = crate::platform::build_tools_modify() {
        let _ = add_build_tools_parts(job, ctx, &installer, &arguments);
    }
}

/// What to install by hand, on this system.
pub(crate) fn install_by_hand() -> String {
    #[cfg(windows)]
    {
        "winget (the Windows package manager) is not on this PC. Install them by hand: git-scm.com, rustup.rs and the Visual Studio Build Tools (Desktop development with C++).".into()
    }
    #[cfg(target_os = "macos")]
    {
        "Install them by hand: `xcode-select --install` in Terminal, then GitHub Desktop or Homebrew's git, then rustup from rustup.rs.".into()
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        tools::LINUX_PACKAGES_HINT.into()
    }
}

pub(crate) fn fix_tools(job: &Arc<Mutex<Job>>, ctx: &Ctx) -> Result<String, String> {
    install_missing_tools(job, ctx)?;
    let have = tools::detect();
    if have.ready() {
        Ok(format!(
            "Git, Rust and the {} are installed and answer{}. The installed git is {}.",
            tools::BUILD_TOOLS,
            if cfg!(windows) { "" } else { " on this Mac" },
            tools::git_version().unwrap_or_else(|| "git".into())
        ))
    } else {
        let missing = have.missing();
        Err(format!(
            "these tools still do not answer: {}. {}",
            missing.join(", "),
            tools::by_hand_hint(&missing)
        ))
    }
}

pub(crate) fn fix_build(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    l: &mut Launch,
) -> Result<String, String> {
    if project_exe(p).is_ok() {
        return Ok("The build and its program are still there.".into());
    }
    stage(job, ctx, msg_str!("Rebuilding the missing program"));
    install(job, ctx, p, project_installed(&p.repo), l, 0)?;
    // The build just ran, so a missing program is not "not installed": the file is gone
    // (antivirus often removes a new program) or the build left it elsewhere.
    let expected = installed_exe(&p.repo);
    let found = project_exe(p).map_err(|_| {
        format!(
            "The build finished, but its program is not at {}. Check whether antivirus removed it, then press Fix and verify again.",
            expected.display()
        )
    })?;
    // A release's program is a finished app: started with --version, it would open.
    if release::read(&target_dir(&p.repo)).is_some() {
        return Ok(format!(
            "Installed again from its release: {}.",
            found.display()
        ));
    }
    let (exe, _) = crate::platform::program_for(&found);
    let mut c = Command::new(&exe);
    c.arg("--version");
    hide_window(&mut c);
    let answers = c.output().is_ok_and(|out| out.status.success());
    if !answers {
        return Err(format!(
            "{} was rebuilt but did not answer --version.",
            exe.display()
        ));
    }
    Ok(format!(
        "Rebuilt and checked that {} answers.",
        exe.display()
    ))
}

/// The opt-in "Clear shader cache": the one fix the player asked for, run through the
/// same step as Fix and verify (`apply_finding`), so its log and result read the same.
pub(crate) fn clear_shader_cache_job(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    l: &mut Launch,
) -> Result<(), String> {
    stage(job, ctx, msg_str!("Clearing the shader cache"));
    // The fix does not need the program; a missing one is passed as an empty path.
    let exe = project_exe(p).unwrap_or_default();
    let finding = diagnose::Finding {
        title: "The player asked to clear the shader cache.".to_string(),
        detail: "Deletes what is inside the project's cache folder and checks that it is empty; the next Play fills it again.".to_string(),
        fix: Some(diagnose::FIX_CLEAR_SHADER_CACHE),
        heavy: false,
        data: None,
        advice: None,
    };
    apply_finding(job, ctx, p, l, &exe, &finding).map(|_| ())
}

/// Clears the project's shader cache folder (the one `VICTORY_CACHE_DIR` names) and checks it.
pub(crate) fn clear_shader_cache(p: &Project) -> Result<String, String> {
    let root = cache_root();
    let dir = project_cache(&p.repo);
    let bytes = crate::shader_cache::clear(&root, &dir)?;
    Ok(format!(
        "Cleared {:.1} MB from {} and checked it is empty; the next Play fills it again.",
        bytes as f64 / 1_000_000.0,
        dir.display()
    ))
}

pub(crate) fn fix_cache(
    p: &Project,
    job: &Arc<Mutex<Job>>,
    game_dir: &Path,
) -> Result<String, String> {
    let dir = run_cache(&p.repo, game_dir);
    if !dir.exists() {
        return Ok("The cache folder was already gone.".into());
    }
    remove_tree_forcibly(&dir, &|line| job.lock().unwrap().log.push(line))?;
    if dir.exists() && std::fs::read_dir(&dir).is_ok_and(|mut d| d.next().is_some()) {
        return Err(format!("{} is still not empty.", dir.display()));
    }
    Ok(format!(
        "Deleted {}; it is rebuilt on the next Play.",
        dir.display()
    ))
}

/// Deletes the program images the build keeps in its cache folder (`images\`, #370) and checks
/// they are gone; the shaders beside them stay. The next Play writes the image again.
pub(crate) fn fix_image_cache(cache: &Path, job: &Arc<Mutex<Job>>) -> Result<String, String> {
    let dir = cache.join("images");
    if !dir.exists() {
        return Ok("The cached program image was already gone.".into());
    }
    remove_tree_forcibly(&dir, &|line| job.lock().unwrap().log.push(line))?;
    if dir.exists() && std::fs::read_dir(&dir).is_ok_and(|mut d| d.next().is_some()) {
        return Err(format!("{} is still not empty.", dir.display()));
    }
    Ok(format!(
        "Deleted {}; the shader cache stays, and the next Play makes the image again.",
        dir.display()
    ))
}

/// Clears macOS's quarantine flag from the build and checks it is gone.
pub(crate) fn fix_quarantine(exe: &Path) -> Result<String, String> {
    if !crate::platform::is_quarantined(exe) {
        return Ok(format!("{} is no longer in quarantine.", exe.display()));
    }
    crate::platform::clear_quarantine(exe);
    if crate::platform::is_quarantined(exe) {
        return Err(format!(
            "{} is still in quarantine. Allow it in System Settings > Privacy & Security, or run: xattr -dr com.apple.quarantine \"{}\"",
            exe.display(),
            exe.display()
        ));
    }
    Ok(format!(
        "Cleared the quarantine flag from {} and checked it.",
        exe.display()
    ))
}

/// Sets the execute bit on the build and checks the system sees it.
pub(crate) fn fix_exec_bit(exe: &Path) -> Result<String, String> {
    #[cfg(unix)]
    {
        crate::platform::make_executable(exe);
        use std::os::unix::fs::PermissionsExt;
        let mode = exe
            .metadata()
            .map_err(|error| error.to_string())?
            .permissions()
            .mode();
        if mode & 0o111 == 0 {
            return Err(format!(
                "{} still is not executable (mode {mode:o}).",
                exe.display()
            ));
        }
        Ok(format!(
            "Set the execute bit on {} and checked it.",
            exe.display()
        ))
    }
    #[cfg(not(unix))]
    {
        let _ = exe;
        Ok("The system has no execute bit.".into())
    }
}

/// Clears read-only flags and proves both folders can be written.
pub(crate) fn fix_permissions(p: &Project, game_dir: &Path) -> Result<String, String> {
    let data = project_data(&p.repo);
    let cache = run_cache(&p.repo, game_dir);
    clear_read_only(&data);
    clear_read_only(&cache);
    if !diagnose::writable(&data) {
        return Err(format!("{} is still not writable.", data.display()));
    }
    if !diagnose::writable(&cache) {
        return Err(format!("{} is still not writable.", cache.display()));
    }
    Ok(format!(
        "Cleared read-only flags and wrote a probe in {} and {}.",
        data.display(),
        cache.display()
    ))
}

pub(crate) fn free_bytes(dir: &Path) -> Option<u64> {
    crate::platform::free_bytes(dir)
}

/// What freeing space removed and what it left: (removed, skipped with the reason).
pub(crate) type Freed = (Vec<String>, Vec<(String, String)>);

/// Removes the other projects' cache folders under `root`, best effort: a folder whose
/// game runs (`running`) is left alone, and one that cannot be removed (in use, access
/// denied) is skipped and the next one tried. Nothing here stops a program.
pub(crate) fn free_other_caches(
    root: &Path,
    keep: &str,
    running: &dyn Fn(&str) -> bool,
    remove: &dyn Fn(&Path) -> std::io::Result<()>,
    log: &dyn Fn(String),
) -> Freed {
    let (mut removed, mut skipped) = (Vec::new(), Vec::new());
    let Ok(entries) = std::fs::read_dir(root) else {
        return (removed, skipped);
    };
    let mut names: Vec<String> = entries
        .flatten()
        .filter(|entry| entry.file_type().is_ok_and(|t| t.is_dir()))
        .map(|entry| entry.file_name().to_string_lossy().to_string())
        .filter(|name| !name.eq_ignore_ascii_case(keep) && name != "agility")
        .collect();
    names.sort();
    for name in names {
        if running(&name) {
            log(format!("Kept the cache of {name}: its game is running."));
            skipped.push((name, "its game is running".to_string()));
            continue;
        }
        let dir = root.join(&name);
        clear_read_only(&dir);
        match remove(&dir) {
            Ok(()) => removed.push(name),
            Err(_) if !dir.exists() => removed.push(name),
            Err(error) => {
                log(format!("Skipped the cache of {name}: {error}"));
                skipped.push((name, error.to_string()));
            }
        }
    }
    (removed, skipped)
}

/// Whether a program runs from `name`'s install or build folder.
pub(crate) fn game_running_from(name: &str) -> bool {
    let ws = workspace();
    [ws.join("repos").join(name), ws.join("target").join(name)]
        .iter()
        .any(|dir| dir.is_dir() && crate::platform::programs_running_under(dir))
}

pub(crate) fn fix_disk(p: &Project, job: &Arc<Mutex<Job>>) -> Result<String, String> {
    let ws = workspace();
    let (removed, skipped) = free_other_caches(
        &cache_root(),
        &slug(&p.repo),
        &game_running_from,
        &|dir| std::fs::remove_dir_all(dir),
        &|line| job.lock().unwrap().log.push(line),
    );
    let kept = if skipped.is_empty() {
        String::new()
    } else {
        format!(" {} in use were left alone.", skipped.len())
    };
    let Some(after) = free_bytes(&ws) else {
        return Ok(format!(
            "Removed {} old shader cache(s).{kept}",
            removed.len()
        ));
    };
    let gb = after as f64 / 1024.0 / 1024.0 / 1024.0;
    if after < 6 * 1024 * 1024 * 1024u64 {
        return Err(format!(
            "removed {} old shader cache(s), but the install drive still has only {gb:.1} GB free.{kept} Free space on it, then run Fix and verify again.",
            removed.len()
        ));
    }
    Ok(format!(
        "Removed {} old shader cache(s); the install drive now has {gb:.1} GB free.{kept}",
        removed.len()
    ))
}

#[test]
pub(crate) fn freeing_space_skips_busy_and_running_caches_and_keeps_going() {
    let root = std::env::temp_dir().join(format!("vilauncher-free-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&root);
    for name in ["mine", "agility", "busy", "playing", "old"] {
        std::fs::create_dir_all(root.join(name)).unwrap();
        std::fs::write(root.join(name).join("shaders.bin"), b"x").unwrap();
    }
    let lines = Mutex::new(Vec::new());
    let (removed, skipped) = free_other_caches(
        &root,
        "MINE",
        &|name| name == "playing",
        &|dir| {
            if dir.ends_with("busy") {
                Err(std::io::Error::new(
                    std::io::ErrorKind::PermissionDenied,
                    "Access is denied. (os error 5)",
                ))
            } else {
                std::fs::remove_dir_all(dir)
            }
        },
        &|line| lines.lock().unwrap().push(line),
    );
    assert_eq!(removed, ["old"]);
    assert_eq!(
        skipped
            .iter()
            .map(|(name, _)| name.as_str())
            .collect::<Vec<_>>(),
        ["busy", "playing"]
    );
    for name in ["mine", "agility", "busy", "playing"] {
        assert!(root.join(name).is_dir(), "{name} must stay");
    }
    assert!(!root.join("old").exists());
    assert_eq!(lines.lock().unwrap().len(), 2);
    let _ = std::fs::remove_dir_all(&root);
}

/// Sets `K=V` lines in a switch block, replacing an existing value of the same name.
pub(crate) fn merge_switches(existing: &str, pairs: &[(String, String)]) -> String {
    let mut lines: Vec<String> = existing
        .lines()
        .filter(|line| !line.trim().is_empty())
        .map(str::to_string)
        .collect();
    for (name, value) in pairs {
        let wanted = format!("{name}={value}");
        let prefix = format!("{name}=");
        if let Some(line) = lines
            .iter_mut()
            .find(|line| line.trim_start().starts_with(&prefix))
        {
            *line = wanted;
        } else {
            lines.push(wanted);
        }
    }
    lines.join("\n")
}

/// Adds a switch the project's own docs recommend, then reads it back from the launch block.
pub(crate) fn fix_repo_switch(
    job: &Arc<Mutex<Job>>,
    p: &Project,
    l: &mut Launch,
    data: Option<&str>,
) -> Result<String, String> {
    let pairs: Vec<(String, String)> = data
        .unwrap_or("")
        .lines()
        .filter_map(|line| line.split_once('='))
        .map(|(name, value)| (name.to_string(), value.to_string()))
        .collect();
    if pairs.is_empty() {
        return Err("the repo's switch line could not be read.".into());
    }
    l.extra = merge_switches(&l.extra, &pairs);
    let mut added = Vec::new();
    for (name, value) in &pairs {
        let wanted = format!("{name}={value}");
        if !l.extra.lines().any(|line| line.trim() == wanted) {
            return Err(format!("{wanted} did not stay in the launch switches."));
        }
        added.push(wanted);
    }
    {
        let mut job = job.lock().unwrap();
        match &mut job.adjusted_switches {
            Some((repo, pending)) if repo == &p.repo => {
                for (name, value) in &pairs {
                    if let Some(slot) = pending.iter_mut().find(|(have, _)| have == name) {
                        slot.1 = value.clone();
                    } else {
                        pending.push((name.clone(), value.clone()));
                    }
                }
            }
            slot => *slot = Some((p.repo.clone(), pairs.clone())),
        }
    }
    Ok(format!(
        "Set {} from the project's own notes and read it back; saved for the next Play.",
        added.join(", ")
    ))
}

/// Lowers the settings a crash needs, then checks that the result is below the limits.
pub(crate) fn fix_graphics(
    job: &Arc<Mutex<Job>>,
    p: &Project,
    l: &mut Launch,
    memory: bool,
) -> Result<String, String> {
    let before = l.graphics;
    let mut g = before;
    if memory {
        g.render_scale = g.render_scale.min(0.25);
        if g.output.height().is_some_and(|height| height > 1080) {
            g.output = OutputResolution::P1080;
        }
        // The memory saver gives idle memory back sooner: what out-of-memory crashes need.
        g.memory = g.memory.max(MemorySaver::Light);
    } else {
        g.render_scale = (g.render_scale - 0.15).max(0.25);
    }
    g.fix_8gb = true;
    g.series_s = true;
    if g == before {
        return Ok(format!(
            "The settings were already safe (render scale {:.2}).",
            g.render_scale
        ));
    }
    if g.render_scale > before.render_scale || !g.fix_8gb || !g.series_s {
        return Err("The lowered settings did not pass the check.".into());
    }
    l.graphics = g;
    l.series_s = g.series_s;
    l.scale = g.render_scale;
    l.output = g.output;
    if !l.extra.contains("VICTORY_TEXTURE_DROP_MIPS") {
        l.extra
            .push_str("\nVICTORY_TEXTURE_DROP_MIPS=2\nVICTORY_NULL_COLOR=grey");
    }
    if g.memory != before.memory {
        // This run's switches were made from the old level: add the new one's (later lines win).
        l.extra.push_str(&g.memory.lines());
    }
    job.lock().unwrap().adjusted_graphics = Some((p.repo.clone(), g));
    Ok(format!(
        "Render scale {:.2} -> {:.2}, Series S, texture fix on, output {:?}, memory saver {:?}; saved for the next Play.",
        before.render_scale, g.render_scale, g.output, g.memory
    ))
}

/// Windows' commit (RAM and page file) ran out: Series S and the memory saver, which ask
/// Windows for less. The render scale, output and texture fix stay: they are for the card's
/// memory, which had room. The page file is the player's to change (the finding says how).
pub(crate) fn fix_commit(
    job: &Arc<Mutex<Job>>,
    p: &Project,
    l: &mut Launch,
) -> Result<String, String> {
    let before = l.graphics;
    let mut g = before;
    g.series_s = true;
    g.memory = g.memory.max(MemorySaver::Light);
    if g == before {
        return Ok(format!(
            "The settings were already light (Series S, memory saver {:?}).",
            g.memory
        ));
    }
    l.graphics = g;
    l.series_s = g.series_s;
    if g.memory != before.memory {
        // This run's switches were made from the old level: add the new one's (later lines win).
        l.extra.push_str(&g.memory.lines());
    }
    job.lock().unwrap().adjusted_graphics = Some((p.repo.clone(), g));
    Ok(format!(
        "Series S, memory saver {:?}; render scale {:.2} and output {:?} kept; saved for the next Play.",
        g.memory, g.render_scale, g.output
    ))
}

#[test]
pub(crate) fn the_commit_fix_keeps_the_picture_and_lightens_memory() {
    let job = Arc::new(Mutex::new(Job::default()));
    let mut launch = test_launch(std::env::temp_dir());
    launch.series_s = false;
    launch.graphics.series_s = false;
    launch.graphics.render_scale = 0.75;
    launch.graphics.output = OutputResolution::P1440;
    launch.graphics.memory = MemorySaver::Normal;
    let done = fix_commit(&job, &test_project(), &mut launch).unwrap();
    assert!(done.contains("Series S"), "{done}");
    let g = launch.graphics;
    assert!(g.series_s && launch.series_s);
    assert_eq!(g.memory, MemorySaver::Light);
    assert_eq!(g.render_scale, 0.75);
    assert_eq!(g.output, OutputResolution::P1440);
    assert!(job.lock().unwrap().adjusted_graphics.is_some());
    // Run again: nothing more to change.
    assert!(fix_commit(&job, &test_project(), &mut launch)
        .unwrap()
        .contains("already"));
}

pub(crate) fn open_driver_page(vendor: Option<&str>) -> Result<String, String> {
    let url = match vendor {
        Some("nvidia") => "https://www.nvidia.com/Download/index.aspx",
        Some("amd") => "https://www.amd.com/en/support",
        Some("intel") => "https://www.intel.com/content/www/us/en/download-center/home.html",
        _ => "https://www.microsoft.com/en-us/windows/windows-update",
    };
    open_url(url)?;
    Ok(format!("Opened {url}; install what the maker offers."))
}

pub(crate) fn open_url(url: &str) -> Result<(), String> {
    crate::platform::open_url(url)
}

/// Runs one finding's fix with every check logged. `Ok(None)` is a finding with no automatic fix.
pub(crate) fn apply_finding(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    l: &mut Launch,
    exe: &Path,
    finding: &diagnose::Finding,
) -> Result<Option<String>, String> {
    let Some(id) = finding.fix else {
        job.lock()
            .unwrap()
            .log
            .push(format!("Warning: {} {}", finding.title, finding.detail));
        return Ok(None);
    };
    job.lock().unwrap().log.push(format!(
        "Fix and verify: {} {}",
        finding.title, finding.detail
    ));
    ctx.request_repaint();
    let logger = |line: String| {
        job.lock().unwrap().log.push(line);
        ctx.request_repaint();
    };
    let done = match id {
        diagnose::FIX_AGILITY => diagnose::fix_logging(
            id,
            exe,
            &repo_dir(&p.repo),
            &workspace().join("cache").join("agility"),
            &logger,
        ),
        diagnose::FIX_GAME_FILES => fix_game_files(l, &logger).inspect(|_| {
            // The window moves the game folder setting to the folder found.
            job.lock().unwrap().fixed_game_dir = Some(l.game_dir.display().to_string());
        }),
        diagnose::FIX_TOOLS => fix_tools(job, ctx),
        diagnose::FIX_BUILD => fix_build(job, ctx, p, l),
        diagnose::FIX_CACHE => fix_cache(p, job, &l.game_dir),
        diagnose::FIX_CLEAR_SHADER_CACHE => clear_shader_cache(p),
        diagnose::FIX_IMAGE_CACHE => fix_image_cache(&run_cache(&p.repo, &l.game_dir), job),
        diagnose::FIX_PERMISSIONS => fix_permissions(p, &l.game_dir),
        diagnose::FIX_DISK => fix_disk(p, job),
        diagnose::FIX_GRAPHICS_MEMORY => fix_graphics(job, p, l, true),
        diagnose::FIX_COMMIT_MEMORY => fix_commit(job, p, l),
        diagnose::FIX_GRAPHICS_DEVICE => fix_graphics(job, p, l, false),
        diagnose::FIX_DRIVER_PAGE => open_driver_page(l.gpu_vendor),
        diagnose::FIX_REPO_SWITCH => fix_repo_switch(job, p, l, finding.data.as_deref()),
        diagnose::FIX_QUARANTINE => fix_quarantine(exe),
        diagnose::FIX_EXEC_BIT => fix_exec_bit(exe),
        _ => Err(format!("There is no fix called {id}.")),
    }
    .map(Some)
    .map_err(|error| format!("{} {error}", finding.title));
    if let Err(error) = &done {
        job.lock()
            .unwrap()
            .log
            .push(format!("Could not fix: {error}"));
    }
    done
}

/// Checks `p` for every known problem, runs each fix that `all` allows and checks the result.
pub(crate) fn run_fixes(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    l: &mut Launch,
    all: bool,
) -> Result<(), String> {
    let exe = project_exe(p)?;
    let ws = workspace();
    let data = project_data(&p.repo);
    let cache = run_cache(&p.repo, &l.game_dir);
    let last_log = job.lock().unwrap().last_log.clone();
    let check = diagnose::Check {
        exe: &exe,
        game_dir: &l.game_dir,
        repo_dir: &repo_dir(&p.repo),
        data: &data,
        cache: &cache,
        last_log: &last_log,
        switches: &check_switches(l, starts_native(&exe, l)),
        installed: true,
        game_ok: game_files_ok(&l.game_dir),
        unplugged: !drive_connected(&l.game_dir),
        slow: all,
        free_bytes: all.then(|| free_bytes(&ws)).flatten(),
        gpu: l.gpu_vendor,
        hardware: Some(&l.hardware),
    };
    let findings = diagnose::preflight(&check);
    if findings.is_empty() {
        job.lock()
            .unwrap()
            .log
            .push("No known problem was found.".to_string());
        return Ok(());
    }
    let mut tried = 0;
    let mut failures = Vec::new();
    let without_game = runs_without_game(p, l);
    for finding in &findings {
        if finding.heavy && !all {
            job.lock().unwrap().log.push(format!(
                "Left for Fix and verify (heavy): {}",
                finding.title
            ));
            continue;
        }
        // A standalone program can run without the game folder, unless it is started the
        // VIctory way with the game; and without the Agility SDK when it does not name it.
        // The others cannot.
        if (without_game && finding.fix == Some(diagnose::FIX_GAME_FILES))
            || (p.runs_standalone()
                && finding.fix == Some(diagnose::FIX_AGILITY)
                && !diagnose::exe_names_agility(&exe))
        {
            continue;
        }
        tried += 1;
        match apply_finding(job, ctx, p, l, &exe, finding) {
            Ok(Some(done)) => {
                let mut j = job.lock().unwrap();
                j.log.push(format!("Fixed and checked: {done}"));
                if let (Some(telemetry), Some(id)) = (j.telemetry.as_mut(), finding.fix) {
                    telemetry.fixes(&[id]);
                }
            }
            Ok(None) => {}
            Err(error) => failures.push(error),
        }
        ctx.request_repaint();
    }
    if failures.is_empty() {
        job.lock().unwrap().log.push(format!(
            "Verified: {tried} problem(s) fixed or checked; every check passed."
        ));
        Ok(())
    } else {
        Err(failures.join(" | "))
    }
}
