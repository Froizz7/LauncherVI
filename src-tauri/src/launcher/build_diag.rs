//! Explaining a failed build from its log, and repairing the toolchain.

use super::*;

/// A failed build's error, or what to do when its log shows a known cause: the linker could
/// not find the Windows SDK's `kernel32.lib` (LNK1181), so the SDK is not installed (#87).
pub(crate) fn explain_build_failure(job: &Arc<Mutex<Job>>, error: String) -> String {
    let log = &job.lock().unwrap().log;
    build_failure_hint(log).map_or(error, str::to_owned)
}

/// What to do about a failed build whose log shows a cause the player can act on.
pub(crate) fn build_failure_hint(log: &[String]) -> Option<&'static str> {
    let has = |needle: &str| log.iter().any(|line| line.contains(needle));
    // The drive dropped out under the build (an external one, mid-build): every write after
    // fails, with Windows' "device does not exist", "not connected" or "not ready".
    if drive_dropped(log) {
        return Some(msg_str!("The drive with the install folder stopped responding or was disconnected during the build, so the build could not write its files. This is the drive, not the project: check its cable and power (an external drive works best plugged straight into the PC), let Windows scan and repair it, or move the install folder to an internal drive in Settings › Storage. Then press Install again."));
    }
    // The drive filled up while the build wrote its files or Cargo its downloads (#310).
    if log.iter().any(|line| tools::disk_full(line)) {
        return Some(msg_str!("The drive is full, so the build could not write its files. Free space on the drive with the install folder (Settings › Storage) and on the one with your user folder, where Rust keeps its downloads: a build needs several GB. Then press Install again."));
    }
    if windows_sdk_missing(log) {
        return Some(msg_str!("The Windows SDK is missing or incomplete, so Rust cannot link the program (LNK1181: a Windows library such as kernel32.lib or dbghelp.lib was not found). Press Fix and verify to install the C++ build tools with it, or add the Windows 11 SDK in the Visual Studio Installer (Modify, Individual components), then press Install again."));
    }
    // Smart App Control or an organisation's App Control (WDAC) policy refuses programs it
    // does not know, and every build makes new ones (#209, #211, #220).
    if has("os error 4551") || has("Application Control policy has blocked") {
        return Some(msg_str!("Windows blocked the programs the build makes (os error 4551: an Application Control policy). Smart App Control, or a policy set by your school or workplace, refuses new unsigned programs, and building a project from source makes many. Check Windows Security, App & browser control, Smart App Control: while it is On, projects cannot be built on this PC. Turning it off is your choice; on some Windows versions it cannot be turned back on without resetting Windows. On a managed PC, ask its administrator. Antivirus exclusions do not change this policy."));
    }
    // Cargo's download folder belongs to another account or refuses writing (#246).
    if has("Access is denied. (os error 5)") && (has(".cargo") || has("cargo-home")) {
        return Some(msg_str!("Windows refused access to Rust's download folder (.cargo), so Cargo could not keep the project's libraries. The launcher tried its own Cargo folder too. Antivirus may be holding the files: allow the launcher's install folder and the .cargo folder in your user folder, or delete the .cargo\\registry folder there, then press Install again."));
    }
    // A MinGW (-gnu) Rust toolchain linking through a clang without MinGW's libgcc (#166).
    if has("unable to find library -lgcc") || has("cannot find -lgcc") {
        return Some(msg_str!("Rust is set up for MinGW (the -gnu toolchain), and its linker cannot find MinGW's libgcc. The launcher builds with Visual C++ instead when the C++ build tools are installed: press Fix and verify to install them, then press Install again. Or run `rustup default stable-msvc` in a terminal."));
    }
    // A MinGW (-gnu) Rust toolchain without MinGW's own tools: no gcc for build scripts, no
    // dlltool for the windows crates (#277).
    if mingw_tools_missing(log) {
        return Some(msg_str!("Rust is set up for MinGW (the -gnu toolchain), and MinGW's tools (gcc, dlltool) are not on this PC. The launcher builds with Visual C++ instead when the C++ build tools are installed: press Fix and verify to install them, then press Install again. Or run `rustup default stable-msvc` in a terminal."));
    }
    // The C++ build tools' linker without their C runtime libraries (#268).
    if cpp_libraries_missing(log) {
        return Some(msg_str!("The C++ build tools are missing their libraries, so Rust cannot link the program (LNK1104: msvcrt.lib). Press Fix and verify to add them, or add the MSVC C++ x64/x86 build tools and a Windows SDK in the Visual Studio Installer (Modify, Individual components), then press Install again."));
    }
    // The project's build compiles its own shaders with dxc, and dxc refused one (#377).
    if shader_source_refused(log) {
        return Some(msg_str!("The project's own shader code (its .hlsl files) did not compile. The shader compiler on this PC (dxc, from the Windows SDK) refused it: this is a problem in the project's code, which the launcher cannot change. Tell the project's makers, and press Update once they have fixed it."));
    }
    // Last, as the causes on this PC above come first: the project's own code.
    if project_code_broken(log) {
        return Some(PROJECT_CODE_BROKEN);
    }
    None
}

/// What an Install or Update does after its build failed.
#[derive(Debug, PartialEq)]
pub(crate) enum FailedBuild {
    /// The update's code does not build, and the build it replaced was put back: that one stays.
    KeepOld,
    /// The maker's release is installed instead when it has a download for this PC, whatever
    /// stopped the build. The text says why, for the log.
    TryRelease(&'static str),
    /// The build's error is the answer: the release was already looked for.
    Stop,
}

/// What follows a failed build whose error (after [`explain_build_failure`]) is `error`:
/// `old_back` when the update's earlier build was put back, `looked_before` when the release
/// was already looked for because the source was found unbuildable before the build.
pub(crate) fn failed_build(
    error: &str,
    old_back: bool,
    looked_before: bool,
    log: &[String],
) -> FailedBuild {
    // The project's own code does not build (#361, #363, #374, #379): its maker's to fix.
    let broken = error == PROJECT_CODE_BROKEN;
    // An update that does not build leaves the build it replaced, which still plays.
    if broken && old_back {
        return FailedBuild::KeepOld;
    }
    if looked_before {
        return FailedBuild::Stop;
    }
    if broken {
        return FailedBuild::TryRelease("The project's own code does not build right now; its GitHub release is installed instead when it has a download for this PC.");
    }
    // Tauri's build missing the files only its release has.
    if release::build_needs_release(log) {
        return FailedBuild::TryRelease(
            "The build needs files that come only with the maker's release.",
        );
    }
    // A cause on this PC (missing tools, a full drive): the release needs no build, so it is
    // installed instead too. The cause stays in the log, and is the answer without a release.
    FailedBuild::TryRelease("The build failed on this PC; its GitHub release is installed instead when it has a download for this PC.")
}

/// A failed build whose log shows a mistake in the project's own code (#361, #374, #379).
pub(crate) const PROJECT_CODE_BROKEN: &str = msg_str!("This project's own code does not build right now. The build stopped on a mistake in the project itself, not on something missing from this PC, so only the project's maker can fix it. Try again after the project's next update, or pick another project.");

/// The same, for an update whose build failed while the build it replaced was put back.
pub(crate) const UPDATE_CODE_BROKEN: &str = msg_str!("This update of the project does not build. The build stopped on a mistake in the project's own code, not on something missing from this PC, so only the project's maker can fix it. Your earlier version is still installed and plays as before.");

/// Rust's error codes for a build folder or a toolchain this PC has (a crate made by another
/// Rust version, a missing standard library, a feature the installed Rust does not offer):
/// not the project's code.
pub(crate) const TOOLCHAIN_ERRORS: [&str; 5] = ["E0460", "E0463", "E0514", "E0658", "E0786"];

/// Whether a failed build's log shows a mistake in the project's own code: a Rust compile
/// error (`error[E0425]`, #361), the linker's unresolved symbols (LNK2019 / LNK1120, #374: a
/// Windows library the project does not link), or the project's own build script stopping
/// (#379: an input file the repo lacks). A build script in Cargo's download folder (a
/// dependency looking for something on this PC) is not counted, nor a Windows-only project
/// built off Windows.
pub(crate) fn project_code_broken(log: &[String]) -> bool {
    if log
        .iter()
        .any(|line| line == WINDOWS_ONLY_PROJECT || line == WINDOWS_ONLY_ON_LINUX)
    {
        return false;
    }
    let compile_error = |line: &str| {
        line.match_indices("error[E").any(|(at, _)| {
            let code = &line[at + "error[".len()..];
            !TOOLCHAIN_ERRORS.iter().any(|known| code.starts_with(known))
        })
    };
    let link_error = |line: &str| {
        line.contains("unresolved external symbol")
            || line.contains("LNK2019")
            || line.contains("LNK1120")
    };
    let script_failed = log
        .iter()
        .any(|line| line.contains("failed to run custom build command for"));
    let own_script_panicked = |line: &str| {
        script_failed
            && line.contains("panicked at")
            && ![".cargo", "cargo-home", "registry", "checkouts"]
                .iter()
                .any(|folder| line.contains(folder))
    };
    log.iter()
        .any(|line| compile_error(line) || link_error(line) || own_script_panicked(line))
}

/// Whether a build log has dxc's error for one of the project's own `.hlsl` files
/// (`<file>.hlsl:199:25: error: ...`), which its build script compiles (#377).
pub(crate) fn shader_source_refused(log: &[String]) -> bool {
    log.iter().any(|line| {
        let line = line.to_ascii_lowercase();
        [".hlsl:", ".hlsli:"].iter().any(|ext| {
            line.split(ext)
                .nth(1)
                .is_some_and(|rest| rest.contains(": error:"))
        })
    })
}

/// Whether a build log shows the drive going away: Windows' codes for a device that no longer
/// exists (433), is not connected (1167) or not ready (21), and I/O or hardware errors (1117,
/// 483). The codes, unlike their text, are the same in every language of Windows.
pub(crate) fn drive_dropped(log: &[String]) -> bool {
    log.iter().any(|line| {
        [
            "(os error 433)",
            "(os error 1167)",
            "(os error 21)",
            "(os error 1117)",
            "(os error 483)",
        ]
        .iter()
        .any(|code| line.contains(code))
    })
}

/// Whether a build log shows a MinGW toolchain whose gcc or dlltool is not installed (#277).
pub(crate) fn mingw_tools_missing(log: &[String]) -> bool {
    log.iter().any(|line| {
        let line = line.to_ascii_lowercase();
        (line.contains("failed to find tool") && line.contains("gcc"))
            || line.contains("error calling dlltool")
            || (line.contains("dlltool") && line.contains("program not found"))
    })
}

/// Whether a build log has the linker's LNK1104 error for a library of the C++ build tools'
/// C runtime (`msvcrt.lib`, `vcruntime.lib`, `libcmt.lib`, `msvcprt.lib`) (#268).
pub(crate) fn cpp_libraries_missing(log: &[String]) -> bool {
    log.iter().any(|line| {
        let line = line.to_ascii_lowercase();
        line.contains("lnk1104")
            && ["msvcrt.lib", "vcruntime.lib", "libcmt.lib", "msvcprt.lib"]
                .iter()
                .any(|lib| line.contains(lib))
    })
}

/// Whether a failed build's log shows Windows refusing Cargo's download folder (#246).
pub(crate) fn cargo_folder_refused(log: &[String]) -> bool {
    log.iter().any(|line| {
        (line.contains("Access is denied. (os error 5)")
            || line.contains("Permission denied (os error 13)"))
            && (line.contains(".cargo") || line.contains("registry"))
    })
}

/// Gets Rust ready to build `workspace`: repairs a toolchain rustup cannot use (#163, #183),
/// keeps Cargo's downloads in the launcher's own folder when Windows refuses the player's
/// (#246), and on Windows builds with the MSVC toolchain when the active one is MinGW's
/// (#166). Returns the toolchain the build runs with (`RUSTUP_TOOLCHAIN`), when not the
/// project's own choice.
pub(crate) fn prepare_rust(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    workspace: &Path,
) -> Result<Option<String>, String> {
    if tools::cargo_home_override().is_none() {
        if let Some(home) = tools::player_cargo_home() {
            if !tools::cargo_home_writable(&home) {
                use_own_cargo_home(job);
            }
        }
    }
    let version = repair_rust_toolchain(job, ctx, Some(workspace))?;
    if !cfg!(windows) {
        return Ok(None);
    }
    let Some(host) = version.as_deref().and_then(tools::rustc_host) else {
        return Ok(None);
    };
    if !tools::is_windows_gnu(host) || !crate::platform::build_tools_installed() {
        return Ok(None);
    }
    let Some(rustup) = tools::rustup() else {
        return Ok(None);
    };
    let mut show = Command::new(&rustup);
    show.args(["show", "active-toolchain"])
        .current_dir(workspace);
    hide_window(&mut show);
    let active = show
        .output()
        .ok()
        .filter(|out| out.status.success())
        .and_then(|out| {
            String::from_utf8_lossy(&out.stdout)
                .split_whitespace()
                .next()
                .map(str::to_owned)
        })
        .unwrap_or_else(|| "stable".into());
    let msvc = tools::msvc_toolchain(&active);
    job.lock().unwrap().log.push(format!(
        "Rust's active toolchain is {active} (MinGW). The launcher links with Visual C++, so this build uses {msvc}."
    ));
    stage(job, ctx, msg_str!("Setting up the Rust toolchain"));
    let mut install = Command::new(&rustup);
    install.args(["toolchain", "install", &msvc, "--profile", "minimal"]);
    match run(job, ctx, &mut install) {
        Ok(()) => Ok(Some(msvc)),
        Err(error) => {
            job.lock().unwrap().log.push(format!(
                "Could not install {msvc} ({error}); building with {active}."
            ));
            Ok(None)
        }
    }
}

/// From now on the launcher's builds keep Cargo's downloads in `<workspace>/cargo-home`.
pub(crate) fn use_own_cargo_home(job: &Arc<Mutex<Job>>) {
    let own = workspace().join("cargo-home");
    job.lock().unwrap().log.push(format!(
        "The .cargo folder in your user folder refuses writing, so Cargo keeps this build's downloads in {}.",
        own.display()
    ));
    tools::use_cargo_home(own);
}

/// Checks that rustc answers (in `dir`, so a project's rust-toolchain.toml counts) and
/// repairs the toolchain with rustup when it does not: no default toolchain set, or one
/// whose install was interrupted. Returns rustc's `-vV` answer when it answers.
pub(crate) fn repair_rust_toolchain(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    dir: Option<&Path>,
) -> Result<Option<String>, String> {
    let check = || -> Result<String, String> {
        let mut c = tools::rustc();
        c.arg("-vV");
        if let Some(dir) = dir {
            c.current_dir(dir);
        }
        hide_window(&mut c);
        let out = c
            .output()
            .map_err(|error| format!("could not start rustc: {error}"))?;
        let text = format!(
            "{}\n{}",
            String::from_utf8_lossy(&out.stdout),
            String::from_utf8_lossy(&out.stderr)
        );
        if !out.status.success() {
            return Err(text.trim().to_owned());
        }
        // rustc can answer while cargo of the same toolchain is missing, from an install cut
        // short (#321): "the 'cargo.exe' binary … is not applicable to the '1.98.1-…'
        // toolchain". Only a toolchain problem counts: a cargo not found is the build's to say.
        let mut cargo = match dir {
            Some(dir) => tools::cargo_for(dir),
            None => tools::cargo(),
        };
        cargo.arg("-V");
        if let Some(dir) = dir {
            cargo.current_dir(dir);
        }
        hide_window(&mut cargo);
        if let Ok(out) = cargo.output() {
            let answer = String::from_utf8_lossy(&out.stderr).trim().to_owned();
            if !out.status.success() && tools::toolchain_problem(&answer).is_some() {
                return Err(answer);
            }
        }
        Ok(text)
    };
    let failure = match check() {
        Ok(version) => return Ok(Some(version)),
        Err(failure) => failure,
    };
    // rustup fetches a project's pinned toolchain when rustc is first asked: on a full drive
    // that fails, and no repair can help (#310).
    if tools::disk_full(&failure) {
        job.lock()
            .unwrap()
            .log
            .push(format!("rustc did not answer: {failure}"));
        return Err(rust_drive_full());
    }
    let Some(rustup) = tools::rustup() else {
        // No rustup to repair with: the build reports Rust's own error.
        return Ok(None);
    };
    let problem = tools::toolchain_problem(&failure).unwrap_or(tools::ToolchainProblem::NoDefault);
    stage(job, ctx, msg_str!("Repairing the Rust toolchain"));
    job.lock()
        .unwrap()
        .log
        .push(format!("rustc did not answer: {failure}"));
    for args in tools::toolchain_repair(&problem) {
        let mut c = Command::new(&rustup);
        c.args(&args);
        if let Some(dir) = dir {
            c.current_dir(dir);
        }
        let result = run(job, ctx, &mut c);
        if args.get(1).map(String::as_str) == Some("uninstall") {
            // rustup can refuse to uninstall a toolchain whose manifest is gone: remove
            // its folder, so the install after it starts clean.
            if let (Err(_), Some(name), Some(toolchains)) =
                (&result, args.get(2), tools::rustup_toolchains())
            {
                let folder = toolchains.join(name);
                if folder.is_dir() {
                    job.lock().unwrap().log.push(format!(
                        "Removing the damaged toolchain folder {}",
                        folder.display()
                    ));
                    let _ = std::fs::remove_dir_all(&folder);
                }
            }
            continue;
        }
        if result.is_err() && job_log_shows_full_drive(job) {
            return Err(rust_drive_full());
        }
        result.map_err(|error| format!("Rust: {error}"))?;
    }
    match check() {
        Ok(version) => {
            job.lock()
                .unwrap()
                .log
                .push("The Rust toolchain answers again.".into());
            Ok(Some(version))
        }
        Err(still) if tools::disk_full(&still) => {
            job.lock().unwrap().log.push(still);
            Err(rust_drive_full())
        }
        Err(still) => Err(match problem {
            tools::ToolchainProblem::Broken(toolchain)
            | tools::ToolchainProblem::NotInstalled(toolchain) => msg!(
                "Rust's toolchain {toolchain} is damaged and the repair did not work: {still}. Run `rustup toolchain uninstall {toolchain}` and then `rustup toolchain install {toolchain}` in a terminal, or reinstall Rust from rustup.rs, then press Install again."
            ),
            tools::ToolchainProblem::NoDefault => msg!(
                "Rust's toolchain is damaged and the repair did not work: {still}. Run `rustup toolchain uninstall stable` and then `rustup default stable` in a terminal, or reinstall Rust from rustup.rs, then press Install again."
            ),
        }),
    }
}

/// Whether the last lines of the job's log say the drive is full.
pub(crate) fn job_log_shows_full_drive(job: &Arc<Mutex<Job>>) -> bool {
    let job = job.lock().unwrap();
    job.log
        .iter()
        .rev()
        .take(40)
        .any(|line| tools::disk_full(line))
}

/// What to do when rustup could not unpack Rust for want of space: the drive with rustup's
/// folder (`.rustup`, or `RUSTUP_HOME`) is named, with the space left on it (#310).
pub(crate) fn rust_drive_full() -> String {
    let home = tools::rustup_home();
    let free = home
        .as_deref()
        .and_then(|home| {
            // The folder itself, else the nearest one above it that exists.
            home.ancestors().find(|dir| dir.is_dir())
        })
        .and_then(free_bytes);
    rust_drive_full_text(home.as_deref(), free)
}

/// [`rust_drive_full`]'s message for rustup's folder `home` with `free` bytes left on its drive.
pub(crate) fn rust_drive_full_text(home: Option<&Path>, free: Option<u64>) -> String {
    let folder = home.map_or_else(|| ".rustup".to_owned(), |home| home.display().to_string());
    match free {
        Some(bytes) => {
            let free = format!("{:.1} GB", bytes as f64 / 1_073_741_824.0);
            msg!(
                "The drive with Rust's folder ({folder}) is full: rustup could not unpack the Rust toolchain this project needs, and only {free} is free there. A toolchain takes about 1.5 GB, and the build needs several more. Free at least 5 GB on that drive, then press Install again."
            )
        }
        None => msg!(
            "The drive with Rust's folder ({folder}) is full: rustup could not unpack the Rust toolchain this project needs. A toolchain takes about 1.5 GB, and the build needs several more. Free at least 5 GB on that drive, then press Install again."
        ),
    }
}

#[cfg(test)]
#[test]
pub(crate) fn a_full_drive_names_rusts_folder_and_its_free_space() {
    let home = Path::new("D:/rust/.rustup");
    let text = rust_drive_full_text(Some(home), Some(300 * 1024 * 1024));
    assert!(text.contains("D:/rust/.rustup"), "{text}");
    assert!(text.contains("0.3 GB"), "{text}");
    assert!(!text.contains("damaged"), "{text}");
    let unknown = rust_drive_full_text(None, None);
    assert!(
        unknown.contains(".rustup") && unknown.contains("is full"),
        "{unknown}"
    );
}

/// Libraries of the Windows SDK (`Windows Kits\10\Lib\<version>\um\x64`) that Rust programs
/// and their build scripts link: std links kernel32, ntdll, ws2_32, bcrypt and others, and
/// a build script dbghelp (#311).
pub(crate) const WINDOWS_SDK_LIBS: &[&str] = &[
    "kernel32.lib",
    "dbghelp.lib",
    "advapi32.lib",
    "ntdll.lib",
    "ws2_32.lib",
    "bcrypt.lib",
    "userenv.lib",
    "user32.lib",
    "gdi32.lib",
    "ole32.lib",
    "oleaut32.lib",
    "shell32.lib",
    "uuid.lib",
    "synchronization.lib",
    "crypt32.lib",
    "secur32.lib",
    "winmm.lib",
    "d3d12.lib",
    "dxgi.lib",
    "dxguid.lib",
];

/// Whether a build log has the linker's LNK1181 error for a library of the Windows SDK.
pub(crate) fn windows_sdk_missing(log: &[String]) -> bool {
    log.iter().any(|line| {
        let line = line.to_ascii_lowercase();
        line.contains("lnk1181") && WINDOWS_SDK_LIBS.iter().any(|lib| line.contains(lib))
    })
}

#[cfg(test)]
#[test]
pub(crate) fn a_missing_windows_sdk_is_told_from_the_linker_error() {
    let log = vec![
        "error: linking with `link.exe` failed: exit code: 1181".to_string(),
        "  = note: LINK : fatal error LNK1181: cannot open input file 'kernel32.lib'".to_string(),
    ];
    assert!(windows_sdk_missing(&log));
    let other =
        vec!["  = note: LINK : fatal error LNK1181: cannot open input file 'foo.lib'".to_string()];
    assert!(!windows_sdk_missing(&other));
    // #311: serde's build script could not link dbghelp.lib.
    let dbghelp = vec![
        "  = note: LINK : fatal error LNK1181: cannot open input file 'dbghelp.lib'".to_string(),
        "error: could not compile `serde` (build script) due to 1 previous error".to_string(),
    ];
    assert!(windows_sdk_missing(&dbghelp));
    assert!(build_failure_hint(&dbghelp)
        .unwrap()
        .contains("Windows SDK"));
}

#[cfg(test)]
#[test]
pub(crate) fn build_failures_with_a_known_cause_are_explained() {
    let lines = |text: &str| text.lines().map(str::to_owned).collect::<Vec<_>>();
    // #209, #211, #220
    let blocked = lines("error: failed to run custom build command for `quote v1.0.47`\nCaused by:\n  An Application Control policy has blocked this file. (os error 4551)");
    assert!(build_failure_hint(&blocked)
        .unwrap()
        .contains("Smart App Control"));
    // #246
    let denied = lines("error: failed to open `C:\\Users\\x\\.cargo\\registry\\cache\\index.crates.io-1949cf8c6b5b557f\\mimalloc-0.1.52.crate`\nCaused by:\n  Access is denied. (os error 5)");
    assert!(build_failure_hint(&denied).unwrap().contains(".cargo"));
    assert!(cargo_folder_refused(&lines(
        "warning: failed to write cache, path: C:\\Users\\x\\.cargo\\registry\\index\\i/mi, error: Access is denied. (os error 5)"
    )));
    assert!(!cargo_folder_refused(&lines(
        "Access is denied. (os error 5)"
    )));
    // #166
    let gnu = lines("  = note: lld: error: unable to find library -lgcc_eh\n          lld: error: unable to find library -lgcc");
    assert!(build_failure_hint(&gnu).unwrap().contains("MinGW"));
    // #277: MinGW's gcc and dlltool are not installed.
    let no_mingw = lines("  error occurred in cc-rs: failed to find tool \"gcc.exe\": program not found (see https://docs.rs/cc/latest/cc/#compile-time-requirements for help)\nwarning: build failed, waiting for other jobs to finish...\nerror: error calling dlltool 'dlltool.exe': program not found\nerror: could not compile `windows-sys` (lib) due to 1 previous error");
    assert!(build_failure_hint(&no_mingw).unwrap().contains("dlltool"));
    assert!(mingw_tools_missing(&lines(
        "error: error calling dlltool 'dlltool.exe': program not found"
    )));
    assert!(!mingw_tools_missing(&lines(
        "warning: unused variable: `gcc`"
    )));
    // #268: the linker without the C runtime's libraries.
    let no_crt = lines("  = note: some arguments are omitted. use `--verbose` to show all linker arguments\n  = note: LINK : fatal error LNK1104: cannot open file 'msvcrt.lib'");
    assert!(build_failure_hint(&no_crt).unwrap().contains("LNK1104"));
    assert!(!cpp_libraries_missing(&lines(
        "LINK : fatal error LNK1104: cannot open file 'target\\release\\victory.exe'"
    )));
    // #208: the Windows SDK, in any language of the linker's text.
    let sdk = lines(
        "  = note: LINK : fatal error LNK1181: не удается открыть входной файл \"kernel32.lib\"",
    );
    assert!(build_failure_hint(&sdk).unwrap().contains("Windows SDK"));
    // #310: the drive filled up during the build.
    let full = lines("error: failed to write `C:\\x\\target\\release\\deps\\libserde.rlib`\nCaused by:\n  There is not enough space on the disk. (os error 112)");
    assert!(build_failure_hint(&full).unwrap().contains("drive is full"));
    let enospc = lines("error: could not write output to /x/target/release/deps/a.o: No space left on device (os error 28)");
    assert!(build_failure_hint(&enospc)
        .unwrap()
        .contains("drive is full"));
    assert_eq!(
        build_failure_hint(&lines("error[E0308]: mismatched types")),
        Some(PROJECT_CODE_BROKEN)
    );
    assert_eq!(
        build_failure_hint(&lines("warning: unused variable: `off`")),
        None
    );
}

#[cfg(test)]
#[test]
pub(crate) fn a_cargo_lock_left_behind_its_cargo_toml_is_told_from_cargos_refusal() {
    // #352: PercyScarlett's Cargo.lock still named its previous version.
    let log = vec![
        "error: cannot update the lock file C:\\x\\Cargo.lock because --locked was passed to prevent this".to_string(),
        "help: to generate the lock file without accessing the network, remove the --locked flag and use --offline instead.".to_string(),
    ];
    assert!(stale_lockfile(&log));
    assert!(!stale_lockfile(&[
        "error[E0308]: mismatched types".to_string()
    ]));
}

#[cfg(test)]
#[test]
pub(crate) fn a_download_after_a_network_error_is_tried_again_then_explained() {
    let job = Arc::new(Mutex::new(Job::default()));
    let ctx = Ctx::new(|| {});
    let tries = std::sync::atomic::AtomicUsize::new(0);
    // A command that prints a 504 and fails, as git does on a busy server (#191).
    let failing = || {
        tries.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
        let mut c = if cfg!(windows) {
            let mut c = Command::new("cmd");
            c.args([
                "/C",
                "echo fatal: The requested URL returned error: 504 1>&2 && exit 128",
            ]);
            c
        } else {
            let mut c = Command::new("sh");
            c.args([
                "-c",
                "echo 'fatal: The requested URL returned error: 504' >&2; exit 128",
            ]);
            c
        };
        c.stdin(Stdio::null());
        c
    };
    let started = Instant::now();
    let error = run_download_with(&job, &ctx, failing, || {}, &[0, 0]).unwrap_err();
    assert_eq!(tries.load(std::sync::atomic::Ordering::SeqCst), 3);
    assert!(error.contains("3 times"), "{error}");
    assert!(started.elapsed().as_secs() < 30);
    // A lasting error is not tried again.
    let lasting = || {
        let mut c = if cfg!(windows) {
            let mut c = Command::new("cmd");
            c.args(["/C", "echo fatal: repository not found 1>&2 && exit 128"]);
            c
        } else {
            let mut c = Command::new("sh");
            c.args(["-c", "echo 'fatal: repository not found' >&2; exit 128"]);
            c
        };
        c.stdin(Stdio::null());
        c
    };
    let error = run_download_with(&job, &ctx, lasting, || {}, &[0, 0]).unwrap_err();
    assert!(!error.contains("times"), "{error}");
    assert!(error.contains("no longer available"), "{error}");
    assert!(job.lock().unwrap().taken_down.is_none());
    // A DMCA takedown (#282): told plainly, tried once, and the project marked taken down.
    job.lock().unwrap().repo = Some("owner/gone".into());
    let tries = std::sync::atomic::AtomicUsize::new(0);
    let dmca = || {
        tries.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
        let mut c = if cfg!(windows) {
            let mut c = Command::new("cmd");
            c.args([
                "/C",
                "echo remote: Repository unavailable due to DMCA takedown. 1>&2 && echo fatal: The requested URL returned error: 403 1>&2 && exit 128",
            ]);
            c
        } else {
            let mut c = Command::new("sh");
            c.args([
                "-c",
                "echo 'remote: Repository unavailable due to DMCA takedown.' >&2; echo 'fatal: The requested URL returned error: 403' >&2; exit 128",
            ]);
            c
        };
        c.stdin(Stdio::null());
        c
    };
    let error = run_download_with(&job, &ctx, dmca, || {}, &[0, 0]).unwrap_err();
    assert_eq!(tries.load(std::sync::atomic::Ordering::SeqCst), 1);
    assert_eq!(error, release::TAKEN_DOWN);
    assert!(!error.contains("exit code"), "{error}");
    assert_eq!(
        job.lock().unwrap().taken_down.as_deref(),
        Some("owner/gone")
    );
}
