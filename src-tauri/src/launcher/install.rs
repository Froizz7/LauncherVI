//! Install, update, build and uninstall of a project.

use super::*;

#[derive(Serialize, Deserialize)]
pub(crate) struct RustInstall {
    pub(crate) executable: Option<PathBuf>,
    /// The program is a VIctory build under its own name (`valhalla`): played as one.
    #[serde(default)]
    pub(crate) victory: bool,
}

pub(crate) fn rust_install_file(repo: &str) -> PathBuf {
    target_dir(repo).join("mandyhub-rust.json")
}

/// The commit Install last stopped at, in Developer mode's review before build.
const REVIEW_MARKER: &str = "review-before-build.txt";

/// The commit the source folder is at, or None when it is not a Git folder (a source ZIP).
fn source_commit(dir: &Path) -> Option<String> {
    let mut c = tools::git();
    c.args(["rev-parse", "HEAD"]).current_dir(dir);
    hide_window(&mut c);
    c.output()
        .ok()
        .filter(|out| out.status.success())
        .map(|out| String::from_utf8_lossy(&out.stdout).trim().to_owned())
}

/// Whether Install stops for review: the source's commit is not the one reviewed last (a new
/// download was made). The commit is recorded as reviewed, so the next press builds it. A
/// source with no commit (an imported ZIP) never stops.
fn review_pending(source: &Path, target: &Path) -> bool {
    review_pending_at(target, &source_commit(source).unwrap_or_default())
}

/// The marker half of [`review_pending`]: `head` is the source's commit, empty when unknown.
fn review_pending_at(target: &Path, head: &str) -> bool {
    if head.is_empty() {
        return false;
    }
    let reviewed = std::fs::read_to_string(target.join(REVIEW_MARKER)).unwrap_or_default();
    if reviewed.trim() == head {
        return false;
    }
    let _ = std::fs::create_dir_all(target)
        .and_then(|()| std::fs::write(target.join(REVIEW_MARKER), head));
    true
}

#[cfg(test)]
mod review_tests {
    use super::*;

    fn git(dir: &Path, args: &[&str]) {
        let out = Command::new("git")
            .args(args)
            .current_dir(dir)
            .env("GIT_AUTHOR_NAME", "test")
            .env("GIT_AUTHOR_EMAIL", "test@example.invalid")
            .env("GIT_COMMITTER_NAME", "test")
            .env("GIT_COMMITTER_EMAIL", "test@example.invalid")
            .output()
            .unwrap();
        assert!(
            out.status.success(),
            "git {args:?}: {}",
            String::from_utf8_lossy(&out.stderr)
        );
    }

    #[test]
    fn review_stops_once_per_new_commit_and_never_without_one() {
        let root = std::env::temp_dir().join(format!("vil-review-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let source = root.join("source");
        let target = root.join("target");
        std::fs::create_dir_all(&source).unwrap();
        // Not a Git folder (an imported ZIP): nothing to review.
        assert!(!review_pending(&source, &target));
        git(&source, &["init", "-q"]);
        std::fs::write(source.join("a.txt"), "one").unwrap();
        git(&source, &["add", "."]);
        git(&source, &["commit", "-qm", "one"]);
        // The first press downloads and stops, for review.
        assert!(review_pending(&source, &target));
        // The second press builds the same commit.
        assert!(!review_pending(&source, &target));
        // A new download is reviewed again.
        std::fs::write(source.join("a.txt"), "two").unwrap();
        git(&source, &["commit", "-qam", "two"]);
        assert!(review_pending(&source, &target));
        std::fs::remove_dir_all(root).unwrap();
    }
}

pub(crate) fn record_rust_install(repo: &str, install: &RustInstall) -> Result<(), String> {
    let marker = rust_install_file(repo);
    let temporary = marker.with_extension("tmp");
    let record = serde_json::to_vec(install).map_err(|error| error.to_string())?;
    std::fs::write(&temporary, record)
        .and_then(|_| std::fs::rename(&temporary, &marker))
        .map_err(|error| format!("Could not record the installed Rust project: {error}"))
}

pub(crate) fn rust_install(repo: &str) -> Option<RustInstall> {
    serde_json::from_slice(&std::fs::read(rust_install_file(repo)).ok()?).ok()
}

pub(crate) fn project_installed(repo: &str) -> bool {
    match rust_install(repo) {
        Some(install) => install
            .executable
            .is_none_or(|exe| target_dir(repo).join(exe).is_file()),
        None => built_exe(repo).is_file(),
    }
}
pub(crate) fn project_installed_for(p: &Project) -> bool {
    match rust_install(&p.repo) {
        Some(install) => install
            .executable
            .is_none_or(|exe| target_dir(&p.repo).join(exe).is_file()),
        None => built_exe_in(&p.source_dir(), &p.repo).is_file(),
    }
}
pub(crate) fn stage(job: &Arc<Mutex<Job>>, ctx: &Ctx, s: &str) {
    let mut j = job.lock().unwrap();
    j.stage = s.to_string();
    j.progress.reset();
    j.log.push(format!("== {s}"));
    ctx.request_repaint();
}

/// Removes the lock files an ended git left in the project folder `dir` (#362, #372: an update
/// stopped part way left `shallow.lock`, and every later fetch refused with exit code 128).
pub(crate) fn clear_stale_git_locks(job: &Arc<Mutex<Job>>, dir: &Path) {
    let removed = crate::git_locks::clear_stale(dir);
    if !removed.is_empty() {
        job.lock().unwrap().log.push(format!(
            "Removed lock files a stopped git run left in the project folder: {}.",
            removed.join(", ")
        ));
    }
}

/// Checks out only `folder` (and the files at the repo's root) for a project that is one
/// folder of a bigger repo, so the build finds that folder's workspace one level down.
pub(crate) fn sparse_checkout(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    dir: &std::path::Path,
    folder: &str,
) -> Result<(), String> {
    run(
        job,
        ctx,
        tools::git()
            .args(["sparse-checkout", "set", "--"])
            .arg(folder)
            .current_dir(dir),
    )
}

/// Fetches a project's git submodules (when it has a `.gitmodules`), shallowly, so the
/// build finds their sources. A plain clone or fetch leaves them empty.
pub(crate) fn init_submodules(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    dir: &std::path::Path,
) -> Result<(), String> {
    if !dir.join(".gitmodules").is_file() {
        return Ok(());
    }
    stage(job, ctx, "Downloading the project's submodules");
    run_download(
        job,
        ctx,
        || {
            let mut c = tools::git();
            c.args([
                "submodule",
                "update",
                "--init",
                "--recursive",
                "--progress",
                "--depth",
                "1",
            ])
            .current_dir(dir);
            c
        },
        || {},
    )
}

/// Protect the active managed save before an update or rollback. `keep` is how many automatic
/// checkpoints to keep afterwards (0: all).
pub(crate) fn backup_before_port_change(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    operation: &str,
    keep: usize,
) -> Result<(), String> {
    if p.runs_standalone() {
        job.lock()
            .unwrap()
            .log
            .push("Standalone program: save location unknown; back up its saves manually.".into());
        return Ok(());
    }
    let data = project_data(&p.repo);
    if shared_saves().is_some() && !data.is_dir() {
        return Err(msg!(
            "Save backup failed: the shared saves folder is unavailable."
        ));
    }
    job.lock()
        .unwrap()
        .log
        .push("Checking active save before changing the build.".into());
    ctx.request_repaint();
    let line = match saves::before_change(&workspace(), &data, operation) {
        Ok(Some(path)) => format!("Verified save checkpoint: {}", path.display()),
        Ok(None) => "No active save files to back up.".into(),
        Err(error) => {
            return Err(msg!(
                "Stopped before changing build: save backup failed: {error}"
            ))
        }
    };
    job.lock().unwrap().log.push(line);
    if keep > 0 {
        // Best effort: a checkpoint that cannot be pruned never stops the build.
        let _ = saves::prune_automatic(&workspace().join("checkpoints"), keep);
    }
    ctx.request_repaint();
    Ok(())
}

/// Downloads `p` (or its newest version) and builds it, once; it stays
/// installed until the player updates it.
pub(crate) fn install(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    updating: bool,
    l: &mut Launch,
    keep: usize,
) -> Result<(), String> {
    // A version picked in the Changes tab is for this install only (versions.rs).
    let _picked = crate::versions::hold(&p.repo);
    if updating && l.save_protection {
        backup_before_port_change(job, ctx, p, "update", keep)?;
    }
    let ws = workspace();
    std::fs::create_dir_all(ws.join("repos")).map_err(|e| {
        // The install folder's drive is gone (an external one unplugged or dropping out).
        if !drive_connected(&ws) || drive_dropped(&[e.to_string()]) {
            msg_str!("The drive with the install folder is not connected or not responding. Plug it back in (an external drive works best plugged straight into the PC), or choose an install folder on another drive in Settings › Storage. Then press Install again.").to_owned()
        } else {
            format!("cannot make {}: {e}", ws.display())
        }
    })?;
    // A download link: its file is downloaded and installed; a ZIP of source goes on to the
    // build below, with the link's version as what was built.
    let downloaded = if is_download(p) {
        match install_from_download(job, ctx, p, updating, l)? {
            None => return Ok(()),
            Some(tag) => Some(tag),
        }
    } else {
        None
    };
    // A project installed from its release is updated from its release: its source, which the
    // launcher cannot build, is not downloaded again.
    if let Some(record) = release::read(&target_dir(&p.repo))
        .filter(|r| r.kind != release::Kind::Repo && downloaded.is_none())
    {
        let found = release_for(job, p, l)?.ok_or_else(|| {
            format!(
                "This project was installed from its release {}, and its latest release has no download for this PC now.",
                record.tag
            )
        })?;
        return install_from_release(job, ctx, p, updating, found);
    }
    // Where the build being replaced runs from, read before the download changes anything.
    let replaced = updating.then(|| installed_exe_for(p));
    let dir = p.source_dir();
    let url = p.clone_url();
    if downloaded.is_some() {
        // The download's source was put in its folder above.
    } else if p.local_source.is_some() {
        stage(job, ctx, "Checking local project folder");
        if !dir.is_dir() {
            return Err(format!("Local folder {} does not exist.", dir.display()));
        }
    } else if p.is_source_archive() {
        // The source tree is already in its folder (imported from a ZIP): nothing to download.
        if !dir.is_dir() {
            return Err("the imported source folder is missing; import the ZIP again".into());
        }
    } else if dir.join(".git").is_dir() {
        stage(job, ctx, msg_str!("Downloading the new version"));
        clear_stale_git_locks(job, &dir);
        let refspec = crate::versions::refspec(&p.repo)
            .unwrap_or_else(|| p.branch.clone().unwrap_or_else(|| "HEAD".into()));
        // A project pointed at another source fetches from it; a mirrored one from its mirror:
        // `origin` is still the GitHub repo it was cloned from. The remote is left as it is.
        let from = if p.update_url.is_some() {
            p.clone_url()
        } else {
            p.listing.mirror.clone().unwrap_or_else(|| "origin".into())
        };
        run_download(
            job,
            ctx,
            || {
                let mut c = tools::git();
                c.args(["fetch", "--progress", "--depth", "1", &from, &refspec])
                    .current_dir(&dir);
                c
            },
            || {},
        )?;
        if let Some(folder) = p.subdir() {
            sparse_checkout(job, ctx, &dir, folder)?;
        }
        // Uncommitted edits in the folder are saved as a patch before the reset discards them.
        let patches_dir = ws.join("patches");
        match patches::save(&dir, &patches_dir, &slug(&p.repo)) {
            Ok(None) => {}
            Ok(Some(saved)) => {
                let mut j = job.lock().unwrap();
                j.log.push(format!(
                    "Your uncommitted changes were saved to {} before the update.",
                    saved.path.display()
                ));
                for (path, why) in &saved.skipped {
                    j.log.push(format!(
                        "Could not read {path}, so its changes are not in the patch ({why}). Antivirus or another program may be holding it."
                    ));
                }
                drop(j);
                if let Err(error) = patches::rotate(&patches_dir, &slug(&p.repo), patches::KEEP) {
                    job.lock()
                        .unwrap()
                        .log
                        .push(format!("Could not remove old patch files: {error}"));
                }
            }
            Err(error) => {
                return Err(format!(
                    "The update stopped before the project folder was changed, because your uncommitted changes could not be saved to {}: {error}",
                    patches_dir.display()
                ));
            }
        }
        run(
            job,
            ctx,
            tools::git()
                .args(["reset", "--hard", "FETCH_HEAD"])
                .current_dir(&dir),
        )?;
        init_submodules(job, ctx, &dir)?;
    } else {
        stage(job, ctx, msg_str!("Downloading the project"));
        let existed = dir.exists();
        run_download(
            job,
            ctx,
            || {
                let mut c = tools::git();
                c.args(["clone", "--progress", "--depth", "1"]);
                if p.subdir().is_some() {
                    c.arg("--sparse");
                }
                if let Some(b) = &p.branch {
                    c.args(["--branch", b]);
                }
                c.arg("--").arg(&url).arg(&dir);
                c
            },
            // A failed clone can leave its half-made folder, which the next clone refuses.
            || {
                if !existed {
                    let _ = std::fs::remove_dir_all(&dir);
                }
            },
        )?;
        if let Some(folder) = p.subdir() {
            sparse_checkout(job, ctx, &dir, folder)?;
        }
        init_submodules(job, ctx, &dir)?;
    }
    // A repo with one folder per card maker: keep only the folder for this PC's card. The
    // checkout remembers it, so updates and the build find that one workspace.
    if p.subdir().is_none() && dir.join(".git").is_dir() {
        if let Some(folder) = pick_flavour(&dir, l.gpu_vendor)? {
            job.lock().unwrap().log.push(format!(
                "This repo has a version for each graphics card maker; building {folder} for this PC's card."
            ));
            sparse_checkout(job, ctx, &dir, &folder)?;
        }
    }
    // Source the launcher cannot build (no Rust, or a Tauri app missing what `tauri build`
    // makes): its release is installed instead when it has a download for this PC.
    let unbuildable = if p.is_source_archive() || downloaded.is_some() {
        None
    } else {
        release::unbuildable(&dir)
    };
    if let Some(why) = &unbuildable {
        job.lock()
            .unwrap()
            .log
            .push(format!("The launcher cannot build this project: {why}."));
        let lookup_failed = match release_for(job, p, l) {
            Ok(Some(found)) => return install_from_release(job, ctx, p, updating, found),
            Ok(None) => None,
            Err(error) => {
                job.lock()
                    .unwrap()
                    .log
                    .push(format!("Could not look at its release: {error}"));
                Some(error)
            }
        };
        // GitHub took the project down (#369): that one fact is what the player needs, not
        // why its files cannot be built.
        let taken_down = lookup_failed
            .as_deref()
            .is_some_and(|error| error == release::TAKEN_DOWN);
        let taken_down_error = || {
            String::from(if updating {
                release::TAKEN_DOWN
            } else {
                release::TAKEN_DOWN_INSTALL
            })
        };
        match cargo_workspace(&dir) {
            Err(error) => {
                // Last, a ready-made program in the repo's own files (RAZDA4A-XEN ships its exe).
                if let Some(program) = repo_program(p, &dir) {
                    return install_repo_program(job, ctx, p, updating, &dir, &program);
                }
                if taken_down {
                    return Err(taken_down_error());
                }
                return Err(format!(
                    "{error} Its GitHub release has no download for this PC either, and its files have no program for this PC."
                ));
            }
            // A Tauri app missing what only its release has: building it can only fail with
            // Tauri's "resource path doesn't exist" (#262, #286, #291). Say why instead.
            Ok(_) if why.contains("Tauri app") => {
                if taken_down {
                    return Err(taken_down_error());
                }
                return Err(match lookup_failed {
                    Some(error) => format!(
                        "The launcher cannot build this project ({why}), and its GitHub release could not be read: {error}. Press Install again in a few minutes."
                    ),
                    None => format!(
                        "The launcher cannot build this project ({why}), and its GitHub release has no download for this PC."
                    ),
                });
            }
            Ok(_) => {}
        }
    }
    // Developer mode's review before build: the source is in place, and the build waits for a
    // second press so it can be read first. The marker holds the commit already reviewed, so
    // pressing Install again on the same source builds it; a new download is reviewed again.
    if l.review_before_build && review_pending(&dir, &target_dir(&p.repo)) {
        job.lock().unwrap().review_ready = true;
        return Ok(());
    }
    stage(
        job,
        ctx,
        msg_str!("Building (the first time takes several minutes)"),
    );
    let target = target_dir(&p.repo);
    // An update keeps the build it replaces, so a failed build can be put back (previous.rs).
    let previous = previous_dir(&p.repo);
    let kept = match &replaced {
        Some(old) => previous::keep_for_update(old, &built_file(&p.repo), &previous)?,
        None => false,
    };
    let mut built = build_project(job, ctx, p, &dir, &target, l.verbose, l.diagnostics);
    // Windows refused Cargo's download folder (#246): once more with the launcher's own.
    if built.is_err()
        && tools::cargo_home_override().is_none()
        && cargo_folder_refused(&job.lock().unwrap().log)
    {
        use_own_cargo_home(job);
        stage(
            job,
            ctx,
            msg_str!("Building again with the launcher's own Cargo folder"),
        );
        built = build_project(job, ctx, p, &dir, &target, l.verbose, l.diagnostics);
    }
    if let Err(error) = built {
        let mut old_back = false;
        if replaced.is_some() {
            match previous::restore_failed(&previous) {
                Ok(()) => old_back = kept,
                Err(restore) => job
                    .lock()
                    .unwrap()
                    .log
                    .push(format!("Could not put the old version back: {restore}")),
            }
        }
        let next = failed_build(
            &error,
            old_back,
            unbuildable.is_some(),
            &job.lock().unwrap().log,
        );
        match next {
            FailedBuild::KeepOld => return Err(UPDATE_CODE_BROKEN.to_owned()),
            FailedBuild::Stop => return Err(error),
            FailedBuild::TryRelease(why) => {
                // The build's own explanation first, so a cause on this PC is still seen.
                let mut job = job.lock().unwrap();
                job.log.push(format!("The build failed: {error}"));
                job.log.push(why.to_owned());
            }
        }
        match release_for(job, p, l) {
            Ok(Some(found)) => return install_from_release(job, ctx, p, updating, found),
            Ok(None) => {}
            Err(lookup) => job
                .lock()
                .unwrap()
                .log
                .push(format!("Could not look at its release: {lookup}")),
        }
        return Err(error);
    }
    place_build_outputs(job, p);
    // A build of a runtime without its compiled replacement shaders (a source without them)
    // takes them from its author's ready-made package now; Play tries again if this fails.
    if let Some((profile, exe)) = project_exe(p)
        .ok()
        .and_then(|exe| crate::launch_profile::for_program(&exe).map(|profile| (profile, exe)))
    {
        if let Err(error) = ensure_replacements(job, ctx, p, profile, &exe) {
            job.lock().unwrap().log.push(error.reason().to_owned());
        }
    }
    // The runtime loads Microsoft's D3D12 Agility files from D3D12\ next to its exe. Put them
    // there now and check them, so the new build is playable as soon as it finishes.
    // Other Rust programs need none of that.
    let runtime = project_exe(p)
        .ok()
        .filter(|exe| !p.runs_standalone() || diagnose::exe_names_agility(exe));
    if let Some(exe) = runtime {
        let data = project_data(&p.repo);
        let cache = run_cache(&p.repo, &l.game_dir);
        let check = diagnose::Check {
            exe: &exe,
            game_dir: &l.game_dir,
            repo_dir: &repo_dir(&p.repo),
            data: &data,
            cache: &cache,
            last_log: &[],
            switches: &check_switches(l, starts_native(&exe, l)),
            installed: true,
            game_ok: game_files_ok(&l.game_dir),
            unplugged: !drive_connected(&l.game_dir),
            slow: false,
            free_bytes: None,
            gpu: l.gpu_vendor,
            hardware: Some(&l.hardware),
        };
        for finding in diagnose::preflight_with_permissions(&check, !updating || l.save_protection)
        {
            if finding.heavy {
                continue;
            }
            match apply_finding(job, ctx, p, l, &exe, &finding) {
                Ok(Some(done)) => job
                    .lock()
                    .unwrap()
                    .log
                    .push(format!("Fixed after building: {done}")),
                Ok(None) => {}
                Err(error) => job.lock().unwrap().log.push(format!(
                    "Could not fix it after building: {error}. Play tries again before starting."
                )),
            }
            ctx.request_repaint();
        }
    }
    match stage_compiled_build(p) {
        Ok(Some(dest)) => job
            .lock()
            .unwrap()
            .log
            .push(format!("Compiled files ready in {}", dest.display())),
        Ok(None) => {}
        Err(error) => job
            .lock()
            .unwrap()
            .log
            .push(format!("Could not mirror build output: {error}")),
    }
    // The commit built; a source tree has none, so it is marked as built from its ZIP.
    let stamp = if p.is_source_archive() {
        Some("source".to_owned())
    } else if p.local_source.is_some() {
        Some("local".to_owned())
    } else if let Some(tag) = &downloaded {
        Some(tag.clone())
    } else {
        let mut c = tools::git();
        c.args(["rev-parse", "HEAD"]).current_dir(&dir);
        hide_window(&mut c);
        c.output()
            .ok()
            .filter(|out| out.status.success())
            .map(|out| String::from_utf8_lossy(&out.stdout).trim().to_owned())
    };
    if let Some(stamp) = stamp {
        let record = std::fs::write(built_file(&p.repo), stamp)
            .and_then(|_| build_activity::BuildActivity::record_build(&target, updating));
        if let Err(error) = record {
            job.lock()
                .unwrap()
                .log
                .push(format!("Could not record the update: {error}"));
        }
    }
    Ok(())
}

pub(crate) fn build_project(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    dir: &Path,
    target: &Path,
    verbose: bool,
    diagnostics: bool,
) -> Result<(), String> {
    let workspace = cargo_workspace(dir)?;
    let _slot = build_slot(job, ctx);
    let toolchain = prepare_rust(job, ctx, &workspace)?;
    let metadata = rust_project::metadata(&workspace)?;
    // A listed project is built by name only when its workspace has the `victory` program
    // (under any name); otherwise the whole workspace is built and its program found from
    // Cargo's output.
    let victory = rust_project::victory_program(&metadata)
        .filter(|_| !p.custom || rust_project::is_victory(&workspace, &metadata));
    // VIctory games are Windows-only (their code calls Windows' own libraries): on Linux the
    // program is built for Windows with MinGW and played through Proton (#401); on macOS the
    // build would end in dozens of compile errors (#255, #263), so it is not started.
    let cross = rust_project::cross_target(std::env::consts::OS, victory.is_some());
    if victory.is_some() && !cfg!(windows) && cross.is_none() {
        job.lock()
            .unwrap()
            .log
            .push(WINDOWS_ONLY_PROJECT.to_owned());
        return Err(WINDOWS_ONLY_PROJECT.to_owned());
    }
    if let Some(triple) = cross {
        prepare_cross_build(job, ctx, &workspace, toolchain.as_deref(), triple)?;
    }
    // Developer mode can ask for the project's diagnostics build, where it has one.
    let diagnostics =
        diagnostics && victory.is_some() && has_diagnostics_build(&workspace, &metadata);
    let profile = if diagnostics {
        DIAGNOSTICS_PROFILE
    } else if victory.is_some() {
        detect_build_profile(&workspace)
    } else {
        "release"
    };
    let has_lockfile = workspace.join("Cargo.lock").is_file();
    let crates = crate::progress::crates_in_lock(&workspace);
    job.lock().unwrap().progress.expect_crates(crates);
    let cargo_build = |locked: bool| {
        let mut cargo = tools::cargo_for(&workspace);
        if let Some(toolchain) = &toolchain {
            cargo.env("RUSTUP_TOOLCHAIN", toolchain);
        }
        cargo.args(["build", "--profile", profile, "--target-dir"]);
        cargo.arg(target);
        if let Some(triple) = cross {
            cargo.args(["--target", triple]);
        }
        if locked {
            cargo.arg("--locked");
        }
        cargo.current_dir(&workspace);
        crate::progress::cargo_bar(&mut cargo);
        // Developer mode: every rustc command line, and a full backtrace when a build script
        // panics.
        if verbose {
            cargo.arg("-v");
            cargo.env("RUST_BACKTRACE", "full");
        }
        if diagnostics {
            cargo.args(["--features", "diagnostics"]);
        }
        cargo
    };
    if diagnostics {
        job.lock().unwrap().log.push(format!(
            "Developer mode: diagnostics build (--profile {DIAGNOSTICS_PROFILE} --features diagnostics)."
        ));
    }
    if let Some(program) = victory {
        let renamed = program != "victory";
        let by_name = renamed || documented_scarlet_script(&workspace).is_some();
        build_locked(job, has_lockfile, |locked| {
            let mut cargo = cargo_build(locked);
            cargo.args(["-p", "victory"]);
            if by_name {
                cargo.args(["--bin", program]);
            }
            run(job, ctx, &mut cargo)
        })
        .map_err(|error| explain_build_failure(job, error))?;
        let dir = target.join(profile);
        let executable = if let Some(triple) = cross {
            rust_project::cross_program(target, triple, profile, program)
        } else if renamed {
            dir.join(crate::platform::exe_name(program))
        } else {
            victory_program(&dir)
        };
        if !executable.is_file() {
            return Err(format!("the build made no {}", executable.display()));
        }
        let marker = rust_install_file(&p.repo);
        // A diagnostics build's program is under target\diag\, and a build for Windows made on
        // Linux under target/x86_64-pc-windows-gnu/: not where Play looks by default.
        if renamed || profile != "release" || cross.is_some() {
            let executable = executable
                .strip_prefix(target)
                .map(Path::to_path_buf)
                .map_err(|error| error.to_string())?;
            record_rust_install(
                &p.repo,
                &RustInstall {
                    executable: Some(executable),
                    victory: true,
                },
            )?;
        } else if marker.exists() {
            std::fs::remove_file(marker).map_err(|error| error.to_string())?;
        }
    } else {
        let artifacts = Arc::new(Mutex::new(Vec::new()));
        build_locked(job, has_lockfile, |locked| {
            artifacts.lock().unwrap().clear();
            let captured = artifacts.clone();
            let mut cargo = cargo_build(locked);
            cargo.args(["--workspace", "--message-format=json-render-diagnostics"]);
            run_with_output(
                job,
                ctx,
                &mut cargo,
                |_| {},
                move |line| {
                    let Ok(message) = serde_json::from_str::<serde_json::Value>(&line) else {
                        return Some(line);
                    };
                    if message["reason"] == "compiler-artifact" && message["executable"].is_string()
                    {
                        captured.lock().unwrap().push(message);
                        return None;
                    }
                    message["message"]["rendered"].as_str().map(str::to_owned)
                },
            )
        })
        .map_err(|error| explain_build_failure(job, error))?;
        let artifacts = artifacts.lock().unwrap();
        let executable = rust_project::select_executable(&metadata, &artifacts)
            .map(|exe| Path::new(exe).strip_prefix(target).map(Path::to_owned))
            .transpose()
            .map_err(|_| "Cargo reported an executable outside the install folder")?;
        record_rust_install(
            &p.repo,
            &RustInstall {
                executable,
                victory: false,
            },
        )?;
    }
    Ok(())
}

/// Gets a Windows-only project ready to build for Windows on Linux (#401): MinGW's linker must
/// be there (the player installs it with the system's packages), and Rust's `triple` target
/// is added to the toolchain the project builds with (its rust-toolchain.toml counts).
pub(crate) fn prepare_cross_build(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    workspace: &Path,
    toolchain: Option<&str>,
    triple: &str,
) -> Result<(), String> {
    let say = |line: String| job.lock().unwrap().log.push(line);
    let path = crate::platform::with_tool_dirs(std::env::var_os("PATH"));
    if let Some(problem) = rust_project::cross_linker_problem(path.as_deref()) {
        say(problem.to_owned());
        return Err(problem.to_owned());
    }
    say(format!(
        "This project is Windows-only: building it for Windows ({triple}) with MinGW, to play through Proton."
    ));
    let rustup = tools::rustup().ok_or_else(|| {
        String::from(msg_str!(
            "Building this project for Windows needs rustup, which was not found. Press Fix and verify to set up Rust, then press Install again."
        ))
    })?;
    stage(job, ctx, msg_str!("Setting up the Rust toolchain"));
    let mut add = Command::new(&rustup);
    add.args(["target", "add", triple]).current_dir(workspace);
    if let Some(toolchain) = toolchain {
        add.env("RUSTUP_TOOLCHAIN", toolchain);
    }
    hide_window(&mut add);
    run(job, ctx, &mut add)
        .map_err(|error| format!("Could not add Rust's {triple} target: {error}"))
}

/// A release download for this PC: the release and the file to install. None when the project
/// is not on GitHub, has no release, or its release has nothing for this PC (the log says why).
pub(crate) fn release_for(
    job: &Arc<Mutex<Job>>,
    p: &Project,
    l: &Launch,
) -> Result<Option<(release::Release, release::Asset, release::Kind)>, String> {
    let say = |line: String| job.lock().unwrap().log.push(line);
    let (repo_label, latest) = if let Some(repo) = p.release_repo() {
        (
            repo.clone(),
            crate::versions::release_wanted(&p.repo, &repo),
        )
    } else if crate::versions::forgejo_api_base(&p.clone_url()).is_some() {
        (
            p.repo.clone(),
            crate::versions::release_wanted_forgejo(&p.repo, &p.clone_url()),
        )
    } else {
        return Ok(None);
    };
    let repo = repo_label;
    if latest
        .as_ref()
        .is_err_and(|error| error == release::TAKEN_DOWN)
    {
        let mut j = job.lock().unwrap();
        j.taken_down = j.repo.clone();
    }
    let Some(found) = latest? else {
        say(format!("{repo} has no GitHub release."));
        return Ok(None);
    };
    let pc = release::Pc::this(l.hardware.os_build);
    let Some((asset, kind)) = release::choose(&found.assets, &pc) else {
        let windows = release::Pc {
            os: release::Os::Windows,
            arm: false,
            windows10: false,
        };
        if pc.os != release::Os::Windows && release::choose(&found.assets, &windows).is_some() {
            say(format!(
                "Its release {} has Windows downloads only: install it on a Windows PC.",
                found.tag
            ));
        } else {
            say(format!(
                "Its release {} has no download for this PC.",
                found.tag
            ));
        }
        return Ok(None);
    };
    let asset = asset.clone();
    Ok(Some((found, asset, kind)))
}

/// The last part of `p`'s repo link: `OpenScarlett` for `californiaAlmonds/OpenScarlett`.
pub(crate) fn repo_name(p: &Project) -> String {
    repo_link_parts(&p.repo)
        .0
        .trim_end_matches('/')
        .trim_end_matches(".git")
        .rsplit('/')
        .next()
        .unwrap_or_default()
        .to_owned()
}

/// The ready-made program `p`'s checkout ships for this PC (release.rs), relative to `dir`.
pub(crate) fn repo_program(p: &Project, dir: &Path) -> Option<PathBuf> {
    let repo_name = repo_name(p);
    let pc = release::Pc::this(None);
    release::prebuilt_program(dir, &[repo_name.as_str(), p.name.as_str()], pc.os)
}

/// Records `program`, a ready-made program in `p`'s checkout, as the one Play starts. It runs
/// from the checkout; the commit is recorded, so updates come from the repo as for a build.
pub(crate) fn install_repo_program(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    updating: bool,
    dir: &Path,
    program: &Path,
) -> Result<(), String> {
    stage(
        job,
        ctx,
        msg_str!("Installing the program in the project's files"),
    );
    let full = dir.join(program);
    job.lock().unwrap().log.push(format!(
        "Installing {} from the program in its repository: {}.",
        p.name,
        program.display()
    ));
    crate::platform::make_executable(&full);
    let target = target_dir(&p.repo);
    std::fs::create_dir_all(&target).map_err(|error| error.to_string())?;
    // Kept relative to the install folder (workspace/target/<slug> to workspace/repos/<slug>),
    // so the record holds when the player moves the install folder.
    let executable = Path::new("..")
        .join("..")
        .join("repos")
        .join(slug(&p.repo))
        .join(program);
    // A VIctory fork under its own name (RAZDA4A_XEN.exe) is played the VIctory way.
    let victory = build_zip::is_victory(program) || is_victory_fork(&full);
    record_rust_install(
        &p.repo,
        &RustInstall {
            executable: Some(executable),
            victory,
        },
    )?;
    let commit = {
        let mut c = tools::git();
        c.args(["rev-parse", "HEAD"]).current_dir(dir);
        hide_window(&mut c);
        c.output()
            .ok()
            .filter(|out| out.status.success())
            .map(|out| String::from_utf8_lossy(&out.stdout).trim().to_owned())
            .unwrap_or_default()
    };
    release::write(
        &target,
        &release::Record {
            tag: commit.clone(),
            asset: program
                .file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .into_owned(),
            kind: release::Kind::Repo,
            source: None,
        },
    )?;
    let record = std::fs::write(built_file(&p.repo), &commit)
        .and_then(|_| build_activity::BuildActivity::record_build(&target, updating));
    if let Err(error) = record {
        job.lock()
            .unwrap()
            .log
            .push(format!("Could not record the install: {error}"));
    }
    Ok(())
}

/// Whether `p` installs from a download link (download.rs) rather than a Git clone: added
/// from Add a build as one, installed from one before, or a list link to a file.
/// Whether installing or updating `p` may compile it. A release's download, or a download
/// link's program, compiles nothing. A download link not installed before is taken as a
/// program; if it turns out to be a ZIP of source, its build still waits for [`BUILD_SLOT`].
pub(crate) fn may_compile(p: &Project) -> bool {
    if p.local_exe.is_some() {
        return false;
    }
    match release::read(&target_dir(&p.repo)) {
        Some(record) => matches!(record.kind, release::Kind::Repo | release::Kind::Source),
        None => !is_download(p),
    }
}

/// One build at a time (#334). Builds side by side share rustup's toolchains folder, which
/// rustup does not lock: forks pin the same toolchain in rust-toolchain.toml, so when it is
/// new, both builds' rustup install it into the same folder at once, and a build whose
/// `rustc -vV` meets the half-made one "repairs" it (uninstall, install again) under the
/// other build's compiler. Two release builds at once also need twice the memory.
/// Held from getting Rust ready to the end of Cargo's build; downloads do not wait for it.
pub(crate) static BUILD_SLOT: Mutex<()> = Mutex::new(());

/// Takes [`BUILD_SLOT`], saying so on the job while another build holds it.
pub(crate) fn build_slot(job: &Arc<Mutex<Job>>, ctx: &Ctx) -> std::sync::MutexGuard<'static, ()> {
    match BUILD_SLOT.try_lock() {
        Ok(slot) => return slot,
        // A build that panicked left nothing half-done that the lock guards.
        Err(std::sync::TryLockError::Poisoned(slot)) => return slot.into_inner(),
        Err(std::sync::TryLockError::WouldBlock) => {}
    }
    let stage_before = job.lock().unwrap().stage.clone();
    stage(job, ctx, msg_str!("Waiting for the other build to finish"));
    let slot = BUILD_SLOT
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner);
    stage(job, ctx, &stage_before);
    slot
}

pub(crate) fn is_download(p: &Project) -> bool {
    p.download.is_some()
        || release::read(&target_dir(&p.repo)).is_some_and(|r| r.source.is_some())
        || (p.repo.contains("://") && crate::download::looks_like_download(&p.repo))
}

/// Installs `p` from its download link: asks the link for its files, takes the one chosen in
/// Add a build (or the one for this PC's card), downloads and checks it, and installs it as a
/// release's file. A ZIP of source is moved to the project's folder and its version returned,
/// for the build that follows; a program or setup is installed, and None returned.
pub(crate) fn install_from_download(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    updating: bool,
    l: &Launch,
) -> Result<Option<String>, String> {
    use crate::download;
    stage(job, ctx, msg_str!("Looking at the download link"));
    let saved = p.download.as_deref().filter(|file| !file.is_empty());
    let vendor = download::Vendor::from_word(l.gpu_vendor);
    let offer = match download::probe(&p.repo, vendor, l.hardware.os_build, saved.is_none())? {
        download::Probed::Download(offer) => offer,
        download::Probed::Git => {
            return Err(
                "This link is a Git repository, not a download. Remove it and add it again.".into(),
            )
        }
    };
    let file = match download::pick(&offer, saved) {
        Some(file) if file.leans.is_some() && file.leans != vendor => {
            job.lock().unwrap().log.push(format!(
                "{} looks made for {:?} cards, not this PC's card.",
                file.name,
                file.leans.expect("checked")
            ));
            file.clone()
        }
        Some(file) => file.clone(),
        None if saved.is_some() => {
            return Err(msg_str!("That file is not offered at the link any more.").into())
        }
        None => {
            let names: Vec<&str> = offer.files.iter().map(|f| f.name.as_str()).collect();
            job.lock()
                .unwrap()
                .log
                .push(format!("The link offers: {}", names.join(", ")));
            return Err(msg_str!(
                "The link offers several files, and none clearly fits this PC's graphics card. Add it again from Add a build and choose one."
            )
            .into());
        }
    };
    job.lock().unwrap().log.push(format!(
        "Installing {} from {}: {}{}.",
        p.name,
        offer.host,
        file.name,
        file.version
            .as_deref()
            .map(|v| format!(" ({v})"))
            .unwrap_or_default()
    ));
    let target = target_dir(&p.repo);
    let downloads = target.join(release::FOLDER).join("download");
    std::fs::create_dir_all(&downloads).map_err(|error| error.to_string())?;
    if let (Some(size), Some(free)) = (file.size, crate::platform::free_bytes(&downloads)) {
        // A ZIP needs room for itself and what it unpacks to.
        let need = if file.format == download::Format::Zip {
            size * 3
        } else {
            size * 2
        };
        if free < need {
            let (need, free) = (
                format!("{:.1}", need as f64 / 1e9),
                format!("{:.1}", free as f64 / 1e9),
            );
            return Err(msg!(
                "There is not enough free disk space for the download: it needs {need} GB and {free} GB is free."
            ));
        }
    }
    let path = downloads.join(&file.name);
    stage(job, ctx, msg_str!("Downloading the file"));
    let hex = download::fetch(&file, &path, &|line| {
        job.lock().unwrap().log.push(line);
        ctx.request_repaint();
    })?;
    job.lock().unwrap().log.push(format!(
        "Downloaded {} (SHA-256 {hex}{}).",
        file.name,
        if file.sha256.is_some() {
            ", as the link gives"
        } else {
            ""
        }
    ));
    // The file's hash is the build's identity, as for an imported ZIP.
    if let Err(error) = std::fs::write(archive_hash_file(&p.repo), &hex) {
        job.lock()
            .unwrap()
            .log
            .push(format!("Could not record the download's hash: {error}"));
    }
    let mut kind = file.format.kind();
    if kind == release::Kind::Program && release::setup_maker_of(&path).is_some() {
        kind = release::Kind::Setup;
    }
    let tag = download::tag_of(&file).unwrap_or_else(|| hex[..12].to_owned());
    let source = download::Source {
        link: p.repo.clone(),
        host: offer.host.clone(),
        file: file.name.clone(),
        key: file.key.clone(),
        sha256: Some(hex),
    };
    if kind == release::Kind::Zip {
        stage(job, ctx, msg_str!("Unpacking the download"));
    }
    let installed = install_file(
        job,
        ctx,
        p,
        updating,
        &path,
        (&file.name, &file.url),
        kind,
        &tag,
        Some(source.clone()),
    )?;
    if kind == release::Kind::Zip {
        // Unpacked: the ZIP itself is not needed again.
        let _ = std::fs::remove_file(&path);
    }
    if installed {
        return Ok(None);
    }
    // Source: it moves to the project's folder and is built there, as a repo is.
    let app = target.join(release::FOLDER).join("app");
    if cargo_workspace(&app).is_err() {
        let _ = std::fs::remove_dir_all(&app);
        return Err(msg_str!(
            "The download holds no program, and no source the launcher can build."
        )
        .into());
    }
    let dir = repo_dir(&p.repo);
    if dir.exists() {
        remove_tree_forcibly(&dir, &|line| job.lock().unwrap().log.push(line))?;
    }
    std::fs::rename(&app, &dir).map_err(|error| error.to_string())?;
    // A program recorded before (an earlier version's) is not the one the build makes.
    let _ = std::fs::remove_file(rust_install_file(&p.repo));
    release::write(
        &target,
        &release::Record {
            tag: tag.clone(),
            asset: file.name.clone(),
            kind: release::Kind::Source,
            source: Some(source),
        },
    )?;
    job.lock()
        .unwrap()
        .log
        .push("The download is source: building it.".to_owned());
    Ok(Some(tag))
}

/// Installs `p` from a release download (release.rs): unpacks a ZIP, keeps a lone program, or
/// runs a setup quietly into the project's install folder; then records the program for Play
/// and the release for Update and Uninstall.
pub(crate) fn install_from_release(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    updating: bool,
    (found, asset, kind): (release::Release, release::Asset, release::Kind),
) -> Result<(), String> {
    stage(job, ctx, msg_str!("Installing from the project's release"));
    job.lock().unwrap().log.push(format!(
        "Installing {} from its GitHub release {}: {}.",
        p.name, found.tag, asset.name
    ));
    let target = target_dir(&p.repo);
    let root = target.join(release::FOLDER);
    let downloads = root.join("download");
    std::fs::create_dir_all(&downloads).map_err(|error| error.to_string())?;
    let file = downloads.join(&asset.name);
    stage(job, ctx, msg_str!("Downloading the project's release"));
    release::download(&asset, &file, &|line| {
        job.lock().unwrap().log.push(line);
        ctx.request_repaint();
    })?;
    install_file(
        job,
        ctx,
        p,
        updating,
        &file,
        (&asset.name, &asset.url),
        kind,
        &found.tag,
        None,
    )?;
    Ok(())
}

/// Installs a downloaded file (a release's or a download link's, `asset` is its name and link):
/// unpacks a ZIP, keeps a lone program, or runs a setup quietly into the project's install
/// folder; then records the program for Play and the version for Update and Uninstall.
/// False when a download link's ZIP holds source: it is left unpacked in `from-release/app`
/// for the caller to build.
#[allow(clippy::too_many_arguments)]
pub(crate) fn install_file(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    updating: bool,
    file: &Path,
    (asset_name, asset_url): (&str, &str),
    kind: release::Kind,
    tag: &str,
    source: Option<crate::download::Source>,
) -> Result<bool, String> {
    let target = target_dir(&p.repo);
    let app = target.join(release::FOLDER).join("app");
    // What runs from the folder now is closed, so its files can be replaced.
    if app.exists() {
        crate::platform::stop_programs_under(&app);
    }
    let program = match kind {
        release::Kind::Zip => {
            if app.exists() {
                remove_tree_forcibly(&app, &|line| job.lock().unwrap().log.push(line))?;
            }
            let repo_name = repo_name(p);
            let names = [repo_name.as_str(), p.name.as_str(), asset_name];
            match build_zip::extract(file, &app, &names)? {
                build_zip::Extracted::Program(exe) => exe,
                build_zip::Extracted::Source if source.is_some() => return Ok(false),
                build_zip::Extracted::Source => {
                    return Err(format!(
                        "{asset_name} holds source, not a program, so there is nothing ready to install."
                    ))
                }
            }
        }
        release::Kind::Program => {
            std::fs::create_dir_all(&app).map_err(|error| error.to_string())?;
            let program = app.join(asset_name);
            std::fs::copy(file, &program).map_err(|error| error.to_string())?;
            crate::platform::make_executable(&program);
            PathBuf::from(asset_name)
        }
        release::Kind::Repo | release::Kind::Source => {
            return Err("a release download is never the repo's own files".into())
        }
        release::Kind::Setup | release::Kind::Msi => {
            if !cfg!(windows) {
                return Err(format!(
                    "{asset_name} is a Windows setup: install this project on a Windows PC."
                ));
            }
            stage(job, ctx, msg_str!("Running the project's setup"));
            std::fs::create_dir_all(&app).map_err(|error| error.to_string())?;
            let (program, arguments) = if kind == release::Kind::Msi {
                (
                    PathBuf::from("msiexec"),
                    format!(
                        "/i \"{}\" /passive /norestart INSTALLDIR=\"{}\"",
                        file.display(),
                        app.display()
                    ),
                )
            } else {
                let maker = release::setup_maker_of(file).ok_or_else(|| {
                    format!(
                        "{asset_name} is not a setup the launcher can run quietly (NSIS or Inno Setup). Download and run it yourself from {asset_url}."
                    )
                })?;
                (file.to_path_buf(), release::setup_arguments(maker, &app))
            };
            job.lock().unwrap().log.push(format!(
                "Running {asset_name} quietly into {}",
                app.display()
            ));
            ctx.request_repaint();
            let code = crate::platform::run_setup(&program, &arguments)?;
            if code != 0 {
                return Err(format!(
                    "{asset_name} ended with exit code {code}: nothing was installed."
                ));
            }
            release::installed_program(&app, asset_name).ok_or_else(|| {
                format!(
                    "{asset_name} finished, but no program is in {}.",
                    app.display()
                )
            })?
        }
    };
    let program = Path::new(release::FOLDER).join("app").join(program);
    job.lock()
        .unwrap()
        .log
        .push(format!("Installed {}", target.join(&program).display()));
    record_rust_install(
        &p.repo,
        &RustInstall {
            victory: build_zip::is_victory(&program),
            executable: Some(program),
        },
    )?;
    release::write(
        &target,
        &release::Record {
            tag: tag.to_owned(),
            asset: asset_name.to_owned(),
            kind,
            source,
        },
    )?;
    let record = std::fs::write(built_file(&p.repo), tag)
        .and_then(|_| build_activity::BuildActivity::record_build(&target, updating));
    if let Err(error) = record {
        job.lock()
            .unwrap()
            .log
            .push(format!("Could not record the install: {error}"));
    }
    Ok(true)
}

#[test]
pub(crate) fn a_taken_down_download_marks_its_project_down() {
    let mut projects = vec![listed_project("Owner/Gone"), listed_project("owner/fine")];
    let gone = std::iter::once(project_key("owner/gone")).collect();
    mark_taken_down(&mut projects, &gone);
    assert_eq!(projects[0].listing.nuked.as_deref(), Some(TAKEN_DOWN_NOTE));
    assert!(projects[1].listing.nuked.is_none());
}

/// Deletes `p`'s download and build (and its shader cache); its saves stay.
/// Swaps the installed build with the previous one (the one before the last update).
pub(crate) fn rollback(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    save_protection: bool,
    keep: usize,
) -> Result<(), String> {
    if save_protection {
        backup_before_port_change(job, ctx, p, "rollback", keep)?;
    }
    stage(job, ctx, msg_str!("Restoring the previous build"));
    previous::swap(&previous_dir(&p.repo), &built_file(&p.repo))
}

/// The folders a project's programs run from, where the controller bridge may have gone.
pub(crate) fn pad_bridge_roots(repo: &str) -> Vec<PathBuf> {
    vec![repo_dir(repo), target_dir(repo)]
}

pub(crate) fn uninstall(job: &Arc<Mutex<Job>>, ctx: &Ctx, p: &Project) -> Result<(), String> {
    if p.local_exe.is_some() {
        return Err("this build was not installed by Palmetto Launcher".into());
    }
    stage(job, ctx, msg_str!("Uninstalling"));
    crate::pad_bridge::remove_placed(&workspace(), &pad_bridge_roots(&p.repo));
    uninstall_release(job, p);
    let mut moved = false;
    for dir in [
        repo_dir(&p.repo),
        target_dir(&p.repo),
        project_cache(&p.repo),
    ] {
        if dir.exists() {
            job.lock()
                .unwrap()
                .log
                .push(format!("removing {}", dir.display()));
            ctx.request_repaint();
            // A build's folder holds tens of thousands of files, which Windows deletes slowly:
            // moved aside at once, it is deleted after the job, and the project is uninstalled now.
            if move_to_trash(&dir).is_some() {
                moved = true;
            } else {
                remove_tree_forcibly(&dir, &|line| job.lock().unwrap().log.push(line))?;
            }
        }
    }
    if moved {
        empty_trash_in_background();
    }
    Ok(())
}

/// Where uninstalled folders wait to be deleted: in the install folder, so moving one there is
/// a rename on the same drive.
pub(crate) fn trash_dir() -> PathBuf {
    workspace().join("trash")
}

/// Moves `dir` into the trash folder, stopping programs that run from it if the first try is
/// refused. None when it cannot be moved (another drive, a locked file): then it is deleted
/// where it is.
pub(crate) fn move_to_trash(dir: &Path) -> Option<PathBuf> {
    move_to_trash_in(&trash_dir(), dir)
}

pub(crate) fn move_to_trash_in(trash: &Path, dir: &Path) -> Option<PathBuf> {
    std::fs::create_dir_all(trash).ok()?;
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or_default();
    let name = dir.file_name()?.to_string_lossy();
    let kind = dir
        .parent()
        .and_then(Path::file_name)
        .map(|kind| kind.to_string_lossy().into_owned())
        .unwrap_or_default();
    let to = trash.join(format!("{kind}-{name}-{stamp}"));
    if std::fs::rename(dir, &to).is_ok() {
        return Some(to);
    }
    stop_programs_under(dir);
    std::fs::rename(dir, &to).ok().map(|()| to)
}

/// Deletes what is in the trash folder, on its own thread: what this uninstall moved there, or
/// what an earlier one left when the launcher closed before it was done.
pub(crate) fn empty_trash_in_background() {
    static RUNNING: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
    if RUNNING.swap(true, std::sync::atomic::Ordering::SeqCst) {
        return;
    }
    std::thread::spawn(|| {
        // Folders moved in while it runs are taken on the next pass.
        loop {
            let entries: Vec<PathBuf> = std::fs::read_dir(trash_dir())
                .into_iter()
                .flatten()
                .flatten()
                .map(|entry| entry.path())
                .collect();
            if entries.is_empty() {
                break;
            }
            let mut removed = false;
            for path in entries {
                removed |= remove_tree_forcibly(&path, &|_| {}).is_ok();
            }
            if !removed {
                break;
            }
        }
        let _ = std::fs::remove_dir(trash_dir());
        RUNNING.store(false, std::sync::atomic::Ordering::SeqCst);
    });
}

#[test]
pub(crate) fn an_uninstalled_folder_is_moved_aside_and_then_deleted() {
    let root = std::env::temp_dir().join(format!("vilauncher-trash-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&root);
    let dir = root.join("target").join("owner_repo");
    std::fs::create_dir_all(dir.join("release")).unwrap();
    std::fs::write(dir.join("release").join("victory.exe"), b"MZ").unwrap();
    let to = move_to_trash_in(&root.join("trash"), &dir).unwrap();
    assert!(!dir.exists());
    assert!(to.starts_with(root.join("trash")));
    assert!(to
        .file_name()
        .unwrap()
        .to_string_lossy()
        .starts_with("target-owner_repo-"));
    remove_tree_forcibly(&to, &|_| {}).unwrap();
    assert!(!to.exists());
    std::fs::remove_dir_all(root).unwrap();
}

/// For a project a release's setup installed: its own uninstaller runs first, so the setup's
/// shortcuts and its entry in the system's list of programs go too. A failure is logged; the
/// folder is deleted after it either way.
pub(crate) fn uninstall_release(job: &Arc<Mutex<Job>>, p: &Project) {
    let target = target_dir(&p.repo);
    let Some(record) = release::read(&target) else {
        return;
    };
    let app = target.join(release::FOLDER).join("app");
    crate::platform::stop_programs_under(&app);
    let command = match record.kind {
        release::Kind::Setup => release::uninstaller(&app),
        release::Kind::Msi => {
            let package = target
                .join(release::FOLDER)
                .join("download")
                .join(&record.asset);
            package.is_file().then(|| {
                (
                    PathBuf::from("msiexec"),
                    format!("/x \"{}\" /passive /norestart", package.display()),
                )
            })
        }
        release::Kind::Zip
        | release::Kind::Program
        | release::Kind::Repo
        | release::Kind::Source => None,
    };
    if let Some((program, arguments)) = command {
        let line = match crate::platform::run_setup(&program, &arguments) {
            Ok(0) => format!("Ran the uninstaller of {}", record.asset),
            Ok(code) => format!(
                "The uninstaller of {} ended with exit code {code}",
                record.asset
            ),
            Err(error) => format!("Could not run the uninstaller of {}: {error}", record.asset),
        };
        job.lock().unwrap().log.push(line);
    }
}

/// Deletes `dir` even when a program still runs from it or its files are read-only (git's objects are, on Windows).
/// Each try stops the programs running from `dir`, clears read-only flags and deletes; it retries before giving up.
pub(crate) fn remove_tree_forcibly(dir: &Path, log: &dyn Fn(String)) -> Result<(), String> {
    // Most folders go in one pass. Clearing read-only flags walks every file once more, so it
    // waits for a refusal (git's objects are read-only on Windows).
    if std::fs::remove_dir_all(dir).is_ok() || !dir.exists() {
        return Ok(());
    }
    let mut last = None;
    for attempt in 1..=10u64 {
        stop_programs_under(dir);
        clear_read_only(dir);
        match std::fs::remove_dir_all(dir) {
            Ok(()) => return Ok(()),
            Err(_) if !dir.exists() => return Ok(()),
            Err(error) => {
                log(format!("still busy ({attempt}/10): {error}"));
                last = Some(error);
                std::thread::sleep(std::time::Duration::from_millis(400 * attempt));
            }
        }
    }
    // Also the answer to Clear in Settings: Storage, so the window shows it translated.
    Err(msg!(
        "could not remove {path}: {error}",
        path = dir.display(),
        error = last.map(|e| e.to_string()).unwrap_or_default()
    ))
}

#[test]
pub(crate) fn uninstall_removes_read_only_files_too() {
    let root = std::env::temp_dir().join(format!("vilauncher-uninstall-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&root);
    let objects = root.join("repo").join(".git").join("objects");
    std::fs::create_dir_all(&objects).unwrap();
    let file = objects.join("pack.idx");
    std::fs::write(&file, b"object").unwrap();
    let mut perm = std::fs::metadata(&file).unwrap().permissions();
    perm.set_readonly(true);
    std::fs::set_permissions(&file, perm).unwrap();

    remove_tree_forcibly(&root.join("repo"), &|_| {}).unwrap();
    assert!(!root.join("repo").exists());
    std::fs::remove_dir_all(root).ok();
}
