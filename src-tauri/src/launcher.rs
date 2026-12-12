//! The launcher itself, without a window: the project list, installs,
//! builds, Play, saves, the settings and the background job. The window
//! (src/main.rs and the web UI in ../src) asks it for a snapshot and sends
//! it actions (src/commands.rs); it says when something changed through
//! [`Ctx`].
//!
//! No game files are included or downloaded: the player supplies their own.

use crate::notify::Ctx;
use crate::{
    brand, build_activity, build_zip, diagnose, fullscreen, job_log, own_launcher, patches,
    previous, release, rust_project, saves, script_preset, sdk, tools, updater,
};
use serde::{Deserialize, Serialize};
use std::path::{Component, Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::{Arc, Mutex};
use std::time::Instant;

mod actions;
mod autoplay;
pub(crate) use autoplay::plain_start;
mod bulk;
#[cfg(all(test, windows))]
mod bulk_tests;
#[cfg(all(test, windows))]
mod parallel_install_tests;
mod presets;
mod project;
mod reported;
mod reshade_actions;
mod save_import;
mod start_fixes;
mod version_pick;
mod vicemods_actions;
mod view;
pub(crate) use project::*;
mod repo;
pub(crate) use repo::*;
mod settings;
pub(crate) use settings::*;
mod launch;
pub(crate) use launch::*;
mod game_search;
pub(crate) use game_search::*;
mod storage;
pub(crate) use storage::*;
mod listing;
pub(crate) use listing::*;
mod install;
pub(crate) use install::*;
mod build_diag;
pub(crate) use build_diag::*;
mod fixtures;
#[cfg(test)]
pub(crate) use fixtures::*;

mod launch_env;
pub(crate) use launch_env::*;
mod shaders;
pub(crate) use shaders::*;
mod game_files;
pub(crate) use game_files::*;
mod fixes;
pub(crate) use fixes::*;
mod native;
pub(crate) use native::*;
mod play;
pub(crate) use play::*;
mod local_scan;
pub(crate) use local_scan::*;
mod runs;
pub(crate) use runs::*;

pub(crate) use actions::{Action, Outcome, SaveChoice};
pub(crate) use view::{LogView, Snapshot};

pub(crate) const EXE_NAME: &str = "game_scarlett_master.exe";
/// What a game folder must hold: the executable, its config and the main archives.
const REQUIRED: &[&str] = &[
    EXE_NAME,
    "MicrosoftGame.Config",
    "common.rpf",
    "data.rpf",
    "levels.rpf",
    "script.rpf",
    "shaders.rpf",
    "textures.rpf",
];

impl App {
    pub(crate) fn import_build_zip(&mut self, ctx: &Ctx, input: PathBuf) {
        if self.builds.running() > 0 {
            return;
        }
        let name = input
            .file_stem()
            .and_then(|name| name.to_str())
            .unwrap_or("Imported build")
            .to_owned();
        let job = self.job.clone();
        let ctx = ctx.clone();
        {
            let mut state = job.lock().unwrap();
            if state.running {
                return;
            }
            *state = Job {
                running: true,
                stage: msg_str!("Extracting build ZIP").into(),
                ..Job::default()
            };
        }
        std::thread::spawn(move || {
            let result = (|| -> Result<Project, String> {
                use ring::rand::{SecureRandom, SystemRandom};
                let mut id = [0; 16];
                SystemRandom::new()
                    .fill(&mut id)
                    .map_err(|_| msg_str!("Could not create a build ID."))?;
                let hex: String = id.iter().map(|byte| format!("{byte:02x}")).collect();
                let repo = format!("archive://{hex}");
                std::fs::create_dir_all(workspace().join("repos"))
                    .map_err(|error| error.to_string())?;
                let folder = repo_dir(&repo);
                // The archive's hash is the build's identity (the same ZIP is the same build).
                let archive_hash = crate::session_record::sha256_file(&input);
                // A program is ready to play. A source tree is not built yet: Install builds it,
                // as it builds a linked repo, so nothing is recorded as built here.
                let executable = match build_zip::extract(&input, &folder, &[name.as_str()])? {
                    build_zip::Extracted::Program(exe) => Some(exe),
                    build_zip::Extracted::Source => {
                        let is_victory = cargo_workspace(&folder).is_ok_and(|workspace| {
                            workspace.join("apps/victory/Cargo.toml").is_file()
                        });
                        if !is_victory {
                            let _ = std::fs::remove_dir_all(&folder);
                            return Err(msg_str!("The ZIP contains no program.").into());
                        }
                        job.lock().unwrap().log.push(
                            "Source imported. Press Install to build it (the first build takes several minutes)."
                                .into(),
                        );
                        None
                    }
                };
                if let Ok(hash) = &archive_hash {
                    let kept = std::fs::create_dir_all(target_dir(&repo))
                        .and_then(|_| std::fs::write(archive_hash_file(&repo), hash));
                    if let Err(error) = kept {
                        job.lock()
                            .unwrap()
                            .log
                            .push(format!("Could not record the archive's hash: {error}"));
                    }
                }
                if executable.is_some() {
                    let target = target_dir(&repo);
                    if let Err(error) = std::fs::create_dir_all(&target)
                        .and_then(|_| std::fs::write(built_file(&repo), "zip"))
                        .and_then(|_| build_activity::BuildActivity::record_build(&target, false))
                    {
                        job.lock()
                            .unwrap()
                            .log
                            .push(format!("Could not record the import date: {error}"));
                    }
                }
                Ok(Project {
                    name,
                    repo,
                    archive_exe: executable,
                    download: None,
                    custom: true,
                    branch: None,
                    gpu: Vec::new(),
                    fps: None,
                    render: None,
                    verified: false,
                    summary: String::new(),
                    local_exe: None,
                    local_source: None,
                    home_url: None,
                    update_url: None,
                    highlights: Vec::new(),
                    blockers: Vec::new(),
                    listing: Default::default(),
                })
            })();
            let mut state = job.lock().unwrap();
            state.running = false;
            match result {
                Ok(project) => {
                    state.stage = msg_str!("Build imported").into();
                    state.imported_project = Some(project);
                }
                Err(error) => {
                    state.stage = msg_str!("Build import failed").into();
                    state.failed = true;
                    state.log.push(format!("ERROR: {error}"));
                    state.import_error = Some(error);
                }
            }
            ctx.request_repaint();
        });
    }

    /// The launcher's state alone: nothing is looked up, on disk or online.
    pub(crate) fn without_background(ctx: Ctx, saved: Saved) -> App {
        App {
            saved,
            updater: updater::Updater::default(),
            streamline: Arc::new(Mutex::new(crate::streamline::Fetch::default())),
            reshade: Arc::new(Mutex::new(crate::reshade::Work::default())),
            projects: Arc::new(Mutex::new(None)),
            job: Arc::new(Mutex::new(Job::default())),
            builds: ProjectBuilds::default(),
            next_generation: 0,
            bulk: None,
            pending_safe_launch: false,
            files: Vec::new(),
            files_for: String::new(),
            pending_move: None,
            empty: false,
            unplugged: false,
            files_checked: None,
            kept_synced: false,
            finding: Arc::new(Mutex::new(None)),
            repos: Arc::new(Mutex::new(std::collections::HashMap::new())),
            last_auto_check: None,
            started: Instant::now(),
            find_error: None,
            ctx,
            installed_cache: Arc::new(Mutex::new(std::collections::HashMap::new())),
            reported_cache: Mutex::new(std::collections::HashMap::new()),
            system: Arc::new(Mutex::new(None)),
            system_languages: Vec::new(),
            taken_down: Default::default(),
            autoplay: Default::default(),
        }
    }

    /// This PC's main graphics card maker: `nvidia`, `amd`, `intel` or `other`; None before
    /// the system is read.
    pub(crate) fn gpu_vendor(&self) -> Option<&'static str> {
        self.system
            .lock()
            .unwrap()
            .as_ref()
            .and_then(|system| system.gpus.first())
            .map(|gpu| match gpu.vendor {
                crate::system::Vendor::Nvidia => "nvidia",
                crate::system::Vendor::Amd => "amd",
                crate::system::Vendor::Intel => "intel",
                _ => "other",
            })
    }

    pub(crate) fn new(ctx: Ctx, mut saved: Saved) -> App {
        crate::mods::restore_safe_mode();
        crate::discord_rpc::configure(false, false);
        crate::ingame_bar::set_hotkey(&saved.overlay_hotkey);
        crate::controller_keys::configure(saved.controller_keys_on, &saved.controller_key_bindings);
        crate::pad_bridge::configure(saved.ps_pads_on);
        if saved.render_scale <= 0.0 {
            saved.render_scale = 0.5;
        }
        let mut app = App::without_background(ctx.clone(), saved);
        app.apply_language();
        if !app.saved.defaults_set {
            app.saved.defaults_set = true;
            app.saved.fix_8gb = true;
            app.saved.bright_shadows = true;
            app.saved.series_s = true;
            app.saved.render_scale = 0.5;
        }
        if app.saved.install_dir.trim().is_empty() && !has_projects(&default_workspace()) {
            if let Some(old) = legacy_workspace() {
                app.saved.install_dir = old.display().to_string();
            }
        }
        set_install_dir(&app.saved.install_dir);
        set_cache_dir(&app.saved.cache_dir);
        // Folders an uninstall moved aside before the launcher closed are deleted now.
        empty_trash_in_background();
        set_saves_dir(&app.saved.saves_dir);
        app.updater.check(&ctx);
        app.refresh_projects(&ctx);
        let (system, system_ctx) = (app.system.clone(), ctx.clone());
        std::thread::spawn(move || {
            let info = crate::system::detect();
            *system.lock().unwrap() = Some(info);
            system_ctx.request_repaint();
        });
        let job = app.job.clone();
        std::thread::spawn(move || {
            let _ = tools::detect();
            job.lock().unwrap().stage = String::new();
            ctx.request_repaint();
        });
        app
    }

    pub(crate) fn refresh_projects(&mut self, ctx: &Ctx) {
        *self.projects.lock().unwrap() = None;
        self.kept_synced = false;
        let (slot, ctx) = (self.projects.clone(), ctx.clone());
        std::thread::spawn(move || {
            let r = fetch_projects();
            *slot.lock().unwrap() = Some(r);
            ctx.request_repaint();
        });
    }

    pub(crate) fn check_files(&mut self) {
        // Looked at again every few seconds, so a drive pulled out while the launcher is open shows up.
        let fresh = self
            .files_checked
            .is_some_and(|at| at.elapsed() < FILES_RECHECK);
        let same = self.files_for == self.saved.game_dir && !self.files.is_empty();
        if same && fresh {
            return;
        }
        // Walking the folder tree only when the folder changed or Play asked; the drive-letter lookup is cheap.
        let walk = !same || self.files_checked.is_none();
        self.files_checked = Some(Instant::now());
        let chosen = !self.saved.game_dir.trim().is_empty();
        let mut dir = normalize_dir(&self.saved.game_dir);
        // The exe in a folder under the one given: that folder is the game's.
        // Or the same folder on another drive, when the drive letter changed.
        if chosen && !dir.join(EXE_NAME).is_file() {
            let below = if walk { find_game_in(&dir, 2) } else { None };
            if let Some(found) = below.or_else(|| find_moved_game(&dir)) {
                dir = found;
            }
        }
        let text = dir.display().to_string();
        if chosen && text != self.saved.game_dir {
            self.saved.game_dir = text;
        }
        self.unplugged = chosen && !drive_connected(&dir);
        self.empty = chosen
            && !self.unplugged
            && std::fs::read_dir(&dir)
                .map(|mut d| d.next().is_none())
                .unwrap_or(true);
        self.files = REQUIRED
            .iter()
            .map(|f| (*f, chosen && !self.unplugged && dir.join(f).is_file()))
            .collect();
        self.files_for = self.saved.game_dir.clone();
    }

    pub(crate) fn files_ok(&self) -> bool {
        !self.files.is_empty() && self.files.iter().all(|f| f.1)
    }

    pub(crate) fn all_projects(&self) -> Vec<Project> {
        let guard = self.projects.lock().unwrap();
        let list: &[Project] = match &*guard {
            Some(Ok(list)) => list,
            _ => &[],
        };
        let mut v: Vec<Project> = self.saved.custom.clone();
        v.extend(list.iter().cloned());
        v.extend(self.kept_missing(list));
        mark_taken_down(&mut v, &self.taken_down);
        // A branch the player chose replaces the feed's, for install, update and the version check.
        for p in v.iter_mut().filter(|p| p.is_git()) {
            if let Some(chosen) = self.chosen_branch(&p.repo) {
                p.branch = Some(chosen.to_owned());
            }
            p.update_url = self.update_source(&p.repo).map(str::to_owned);
        }
        v
    }

    /// Takes the installs the list has now into `saved.kept`, as the list has them.
    pub(crate) fn sync_kept(&mut self, list: &[Project]) {
        self.saved.kept = keep_installed(&self.saved.kept, list, project_installed);
    }

    /// Kept installs the list does not carry (dropped, or taken down and left out).
    pub(crate) fn kept_missing(&self, list: &[Project]) -> Vec<Project> {
        self.saved
            .kept
            .iter()
            .filter(|k| {
                !list
                    .iter()
                    .any(|p| project_key(&p.repo) == project_key(&k.repo))
            })
            .cloned()
            .collect()
    }

    /// The branch the player chose for `repo`, if any.
    pub(crate) fn chosen_branch(&self, repo: &str) -> Option<&str> {
        self.saved
            .branches
            .iter()
            .find(|(saved, _)| project_key(saved) == project_key(repo))
            .map(|(_, branch)| branch.as_str())
    }

    /// The update source the player chose for `repo`, if any.
    pub(crate) fn update_source(&self, repo: &str) -> Option<&str> {
        self.saved
            .update_sources
            .iter()
            .find(|(saved, _)| project_key(saved) == project_key(repo))
            .map(|(_, url)| url.as_str())
    }

    /// Looks again at `p`'s install and the newest version online.
    pub(crate) fn check_repo(&self, ctx: &Ctx, p: &Project) {
        {
            let mut m = self.repos.lock().unwrap();
            let e = m.entry(p.repo.clone()).or_default();
            if e.checking {
                return;
            }
            e.checking = true;
        }
        let (repos, ctx, p) = (self.repos.clone(), ctx.clone(), p.clone());
        std::thread::spawn(move || {
            let st = repo_state(&p);
            repos.lock().unwrap().insert(p.repo.clone(), st);
            ctx.request_repaint();
        });
    }

    pub(crate) fn state_of(&self, repo: &str) -> Option<RepoState> {
        self.repos.lock().unwrap().get(repo).cloned()
    }

    /// Resolve endpoints here, never trust a webview-supplied base or head.
    pub(crate) fn update_notes_key(&self, repo: &str) -> Option<crate::update_notes::Key> {
        let p = self.all_projects().into_iter().find(|p| p.repo == repo)?;
        // A release install's versions are tags, not commits to compare.
        if release::read(&target_dir(repo)).is_some_and(|r| r.kind != release::Kind::Repo) {
            return None;
        }
        let head = self.update_for(&p)?;
        let base = std::fs::read_to_string(built_file(repo))
            .ok()?
            .trim()
            .to_owned();
        Some((p.repo, p.branch, base, head))
    }

    /// A newer version online than the one installed, and not put off.
    pub(crate) fn update_for(&self, p: &Project) -> Option<String> {
        if !p.is_git() {
            return None;
        }
        // Not while this project is being installed or updated.
        if self
            .builds
            .get(&p.repo)
            .is_some_and(|job| job.lock().unwrap().running)
        {
            return None;
        }
        {
            let j = self.job.lock().unwrap();
            if j.running && j.repo.as_deref() == Some(p.repo.as_str()) {
                return None;
            }
        }
        let remote = self.state_of(&p.repo)?.remote?;
        // What is installed now, from disk: a check that started before the
        // last update finished must not bring the old version back.
        if !project_installed(&p.repo) {
            return None;
        }
        let built = std::fs::read_to_string(built_file(&p.repo))
            .ok()
            .map(|s| s.trim().to_string());
        let newer = built.as_deref() != Some(remote.as_str());
        let later = self
            .saved
            .later
            .iter()
            .any(|(r, c)| r == &p.repo && c == &remote);
        (newer && !later).then_some(remote)
    }

    /// Development only: whether the current job runs, and its stage.
    pub(crate) fn job_running(&self) -> (bool, String) {
        let job = self.job.lock().unwrap();
        (job.running || self.builds.running() > 0, job.stage.clone())
    }

    /// The command line (cli.rs): `repo`'s job, if it has one: whether it runs, its stage (in
    /// English) and whether it failed.
    pub(crate) fn project_job_state(&self, repo: &str) -> Option<(bool, String, bool)> {
        let job = self.project_job(repo)?.lock().unwrap();
        Some((job.running, job.stage.clone(), job.failed))
    }

    /// The command line (cli.rs): the last test harness run's verdict and its file.
    pub(crate) fn harness_verdict(&self) -> Option<(crate::harness::Verdict, Option<PathBuf>)> {
        self.job.lock().unwrap().harness_verdict.clone()
    }

    pub(crate) fn project_job(&self, repo: &str) -> Option<&Arc<Mutex<Job>>> {
        if let Some(build) = self.builds.get(repo) {
            return Some(build);
        }
        (self.job.lock().unwrap().repo.as_deref() == Some(repo)).then_some(&self.job)
    }

    /// Development only: whether the project list has arrived.
    pub(crate) fn list_ready(&self) -> bool {
        self.projects
            .lock()
            .unwrap()
            .as_ref()
            .is_some_and(|list| list.is_ok())
    }

    pub(crate) fn start(&mut self, ctx: &Ctx, p: Project, kind: Kind) {
        if self.job.lock().unwrap().running {
            return;
        }
        self.next_generation += 1;
        let job = if kind == Kind::Install {
            let Some(job) = self.builds.start(&p.repo, self.next_generation) else {
                return;
            };
            job
        } else {
            if self.builds.running() > 0 {
                return;
            }
            self.builds.0.remove(&ProjectBuilds::key(&p.repo));
            self.job.clone()
        };
        let updating = kind == Kind::Install && project_installed(&p.repo);
        let skip_save_io = (updating || kind == Kind::Rollback) && !self.saved.save_protection;
        {
            let mut j = job.lock().unwrap();
            let last: Vec<String> =
                if j.log.is_empty() || j.repo.as_deref() != Some(p.repo.as_str()) {
                    if skip_save_io {
                        Vec::new()
                    } else {
                        // After a restart, the last run's output is read from where the crash saved it.
                        std::fs::read_to_string(project_state(&p.repo).join("last-run.txt"))
                            .map(|text| text.lines().map(str::to_owned).collect())
                            .unwrap_or_default()
                    }
                } else {
                    j.log.iter().rev().take(800).rev().cloned().collect()
                };
            *j = Job {
                running: true,
                generation: self.next_generation,
                stage: msg_str!("Starting").into(),
                repo: Some(p.repo.clone()),
                play_stats: matches!(kind, Kind::Play(_)).then(|| self.saved.play_stats.clone()),
                dev_run: matches!(kind, Kind::DevRun | Kind::Harness(_)),
                last_log: last,
                ..Default::default()
            };
        }
        if matches!(kind, Kind::Play(_)) && self.saved.auto_checkpoint {
            // Best effort: a failed checkpoint is noted in the job, never stopping the game.
            if let Some(source) = crate::saves::save_folder(&project_data(&p.repo)) {
                let root = workspace().join("checkpoints");
                let stamp = crate::job_log::history_stamp(std::time::SystemTime::now());
                let outcome = crate::saves::checkpoint(&root, &format!("Auto {stamp}"), &source);
                let line = match outcome {
                    Ok(path) => format!("Checkpoint saved to {}", path.display()),
                    Err(error) => format!("Could not save a checkpoint: {error}"),
                };
                job.lock().unwrap().log.push(line);
                if self.saved.checkpoint_keep > 0 {
                    let _ = crate::saves::prune_automatic(&root, self.saved.checkpoint_keep);
                }
            }
        }
        let settings = self.saved.project_launch.get(&project_key(&p.repo));
        let (args, extra) = self.saved.launch_overrides(&p.repo);
        let graphics = self.saved.graphics_for(&p.repo);
        let gpu_vendor = self.gpu_vendor();
        let mut launch = Launch {
            save_protection: self.saved.save_protection,
            game_dir: PathBuf::from(&self.saved.game_dir),
            series_s: graphics.series_s,
            scale: graphics.render_scale,
            output: graphics.output,
            extra,
            use_script_defaults: settings.is_some_and(|settings| {
                settings.switches.is_some() && settings.script_options.is_some()
            }),
            foxhound_preset: settings.is_some_and(|settings| {
                settings.confirmed_repo_script.as_deref() == Some("play-foxhound")
            }),
            script_switches: self.saved.script_switches(&p.repo),
            keep_game_settings: self
                .saved
                .project_launch
                .get(&project_key(&p.repo))
                .is_some_and(|launch| launch.keep_game_settings),
            fullscreen: graphics.fullscreen,
            warm_first: self.saved.warm_before_play,
            pipelines: self.saved.warm_pipelines,
            ingame_bar: false,
            bar_scale: self.saved.bar_scale,
            safe_launch: matches!(kind, Kind::Play(_))
                && std::mem::take(&mut self.pending_safe_launch),
            vicemods_preset: matches!(kind, Kind::Play(_))
                .then(|| self.vicemods_play_preset(&p))
                .flatten(),
            args,
            program_args: settings
                .and_then(|settings| settings.args.as_deref())
                .map(split_args)
                .unwrap_or_default(),
            graphics,
            gpu_vendor,
            hardware: self.hardware(),
            vram_gb: self.saved.spec_vram_gb.or_else(|| {
                self.system
                    .lock()
                    .unwrap()
                    .as_ref()
                    .and_then(|system| crate::system::main_gpu(&system.gpus))
                    .and_then(|gpu| gpu.vram_gb)
            }),
            fsr_dll: self.saved.fsr_dll.as_ref().map(PathBuf::from),
            metalfx: {
                crate::runner::apply(&self.saved.mac_runner);
                crate::runner::metalfx_dir()
            },
            log_history: self.saved.developer() && self.saved.keep_log_history,
            verbose: self.saved.developer() && self.saved.verbose_builds,
            diagnostics: self.saved.developer() && self.saved.diagnostics_builds,
            // A bulk queue has no window to press Build for each project: it builds straight on.
            review_before_build: self.saved.developer()
                && self.saved.review_before_build
                && self.bulk.is_none(),
            external_console: settings.and_then(|s| s.external_console),
            engine_override: self
                .saved
                .custom_meta
                .get(&project_key(&p.repo))
                .and_then(|m| m.engine.clone()),
        };
        let (ctx, repos) = (ctx.clone(), self.repos.clone());
        let installed_cache = self.installed_cache.clone();
        let system = self.system.lock().unwrap().clone();
        let checkpoint_keep = self.saved.checkpoint_keep;
        let preset = settings
            .and_then(|settings| settings.selected_preset.as_deref())
            .map(|name| recorded_preset(&self.saved.launch_presets, name));
        // What the saved log must not hold: the folders the player chose, and a local program's.
        let mut chosen = self.saved.chosen_dirs();
        chosen.extend(
            p.local_exe
                .as_deref()
                .and_then(|exe| Path::new(exe).parent())
                .map(|dir| dir.to_string_lossy().into_owned()),
        );
        std::thread::spawn(move || {
            let r = match &kind {
                Kind::Install => {
                    let r = install(&job, &ctx, &p, updating, &mut launch, checkpoint_keep);
                    follow_reshade(&job, &p);
                    r
                }
                Kind::Play(choice) => {
                    follow_reshade(&job, &p);
                    let r = play(&job, &ctx, &p, &mut launch, choice);
                    finish_session(&job, &p, &launch, system.as_ref(), preset.as_deref());
                    r
                }
                Kind::Uninstall => uninstall(&job, &ctx, &p),
                Kind::Warm => warm(&job, &ctx, &p, &launch),
                Kind::Fix => fix_known_problems(&job, &ctx, &p, &mut launch),
                Kind::ClearCache => clear_shader_cache_job(&job, &ctx, &p, &mut launch),
                Kind::Rollback => {
                    let r = rollback(&job, &ctx, &p, launch.save_protection, checkpoint_keep);
                    follow_reshade(&job, &p);
                    r
                }
                // No finish_session: a developer run is not a played session.
                Kind::DevRun => play(&job, &ctx, &p, &mut launch, &saves::LaunchSave::Continue),
                Kind::Harness(scenario) => harness_run(&job, &ctx, &p, &mut launch, scenario),
                Kind::OwnLauncher => open_own_launcher(&job, &ctx, &p),
                Kind::DarnerTool(command) => darner_tool(&job, &ctx, &p, command),
            };
            {
                let mut j = job.lock().unwrap();
                j.pid = None;
                j.stoppable = false;
                match r {
                    _ if j.stopped => j.stage = msg_str!("Stopped").into(),
                    // Developer mode's review before build: the source is downloaded, and the
                    // next press builds it.
                    Ok(()) if j.review_ready => {
                        j.review_ready = false;
                        j.stage =
                            msg_str!("Source ready: review it, then press Install again to build")
                                .into();
                    }
                    Ok(()) => {
                        if kind == Kind::Uninstall && p.archive_exe.is_some() {
                            j.removed_archive = Some(p.repo.clone());
                        }
                        j.stage = match kind {
                            Kind::Install if updating => msg_str!("Updated: ready to play").into(),
                            Kind::Install => msg_str!("Installed: ready to play").into(),
                            Kind::Play(_) => {
                                if p.runs_standalone() {
                                    msg_str!("Program closed").into()
                                } else {
                                    msg_str!("Game closed").into()
                                }
                            }
                            Kind::Uninstall => msg_str!("Uninstalled").into(),
                            Kind::Warm => msg_str!("Shaders warmed up: ready to play").into(),
                            Kind::Fix => {
                                msg_str!("Checked: everything a known fix covers is in place")
                                    .into()
                            }
                            Kind::Rollback => {
                                msg_str!("Restored the previous build: ready to play").into()
                            }
                            Kind::ClearCache => msg_str!("Shader cache cleared").into(),
                            Kind::DevRun => msg_str!("Developer run ended").into(),
                            Kind::Harness(_) => msg_str!("Test harness: passed").into(),
                            Kind::OwnLauncher => {
                                msg_str!("The project's own launcher is open").into()
                            }
                            Kind::DarnerTool(_) => msg_str!("Darner tool finished").into(),
                        }
                    }
                    Err(e) => {
                        j.failed = true;
                        j.stage = match kind {
                            Kind::Install if updating => msg_str!(
                                "Update failed: the old version is still installed (see the log)"
                            )
                            .into(),
                            Kind::Install => msg_str!("Install failed (see the log)").into(),
                            Kind::Warm => msg_str!("Warm-up failed (see the log)").into(),
                            Kind::Fix => msg_str!("Fix and verify failed (see the log)").into(),
                            Kind::Rollback => msg_str!("Restore failed (see the log)").into(),
                            Kind::DevRun => msg_str!("Developer run failed (see the log)").into(),
                            Kind::Harness(_) => {
                                msg_str!("Test harness: did not pass (see the verdict)").into()
                            }
                            Kind::ClearCache => {
                                msg_str!("Clearing the shader cache failed (see the log)").into()
                            }
                            Kind::OwnLauncher => msg_str!(
                                "The project's own launcher could not be opened (see the log)"
                            )
                            .into(),
                            Kind::DarnerTool(_) => {
                                msg_str!("The Darner tool failed (see the log)").into()
                            }
                            _ => msg_str!("Failed").into(),
                        };
                        j.log.push(format!("ERROR: {e}"));
                    }
                }
            }
            // The output stays on disk for `log <repo>` after the window closes (logs\<slug>.log).
            let final_stage = job.lock().unwrap().stage.clone();
            // The game folder the job used, which a fixer may have moved from the saved one.
            chosen.push(launch.game_dir.to_string_lossy().into_owned());
            let private = crate::report::private_text(&workspace(), chosen);
            // The verdict's file goes in the log too.
            if matches!(kind, Kind::Harness(_)) {
                write_harness_verdict(&job, &p, &private);
            }
            let output = job.lock().unwrap().log.clone();
            job_log::write(
                &workspace(),
                &slug(&p.repo),
                &final_stage,
                &output,
                &private,
                matches!(kind, Kind::Play(_)),
                launch.log_history,
            );
            if matches!(
                kind,
                Kind::Install | Kind::Uninstall | Kind::Rollback | Kind::OwnLauncher
            ) {
                let st = repo_state(&p);
                repos.lock().unwrap().insert(p.repo.clone(), st);
                // The window's short-lived answer from disk is stale now: an uninstall can finish
                // within the two seconds it is kept.
                installed_cache.lock().unwrap().remove(&p.repo);
            } else if matches!(kind, Kind::Play(_)) && p.local_exe.is_none() {
                if let Some(state) = repos.lock().unwrap().get_mut(&p.repo) {
                    state.activity = build_activity::BuildActivity::read(&target_dir(&p.repo));
                }
            }
            job.lock().unwrap().running = false;
            ctx.request_repaint();
        });
    }
}

impl App {
    pub(crate) fn start_script_job(
        &mut self,
        ctx: &Ctx,
        p: Project,
        rel_path: &str,
    ) -> Result<(), String> {
        let (script_path, script_dir, ext) = resolve_project_script(&p, rel_path)?;
        let job = self.job.clone();
        {
            let mut j = job.lock().unwrap();
            if j.running {
                return Err(msg_str!("Wait for the current job to finish.").into());
            }
            let label = script_path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or(rel_path);
            *j = Job {
                running: true,
                stoppable: true,
                stage: format!("Running script {label}"),
                repo: Some(p.repo.clone()),
                ..Default::default()
            };
        }
        let ctx = ctx.clone();
        let game_dir = self.saved.game_dir.clone();
        std::thread::spawn(move || {
            stage(
                &job,
                &ctx,
                &format!(
                    "Running {}",
                    script_path
                        .file_name()
                        .and_then(|n| n.to_str())
                        .unwrap_or("script")
                ),
            );
            let ws = workspace();
            let shared = sdk::shared_status(&ws);
            let resolved = sdk::resolve_project_sdk(Some(&effective_project_root(&p)), &shared);
            let mut cmd = if ext == "ps1" {
                let mut c = Command::new("powershell");
                c.args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-File"]);
                c.arg(&script_path);
                c
            } else {
                let mut c = Command::new("cmd");
                c.arg("/C").arg(&script_path);
                c
            };
            cmd.current_dir(&script_dir).stdin(Stdio::null());
            if !game_dir.trim().is_empty() {
                cmd.env("VICTORY_GAME_DIR", game_dir.trim());
            }
            if let Some(dir) = resolved.dlss_dir {
                cmd.env("VICTORY_STREAMLINE_DIR", dir);
            }
            if let Some(dir) = resolved.fsr_dir {
                cmd.env("VICTORY_FIDELITYFX_DIR", dir);
            }
            let result = run_with(&job, &ctx, &mut cmd, |pid| {
                job.lock().unwrap().pid = Some(pid);
            });
            let mut j = job.lock().unwrap();
            j.running = false;
            j.pid = None;
            j.stoppable = false;
            if j.stopped {
                j.stage = "Stopped".into();
            } else if let Err(error) = result {
                j.failed = true;
                j.stage = "Script failed (see the log)".into();
                j.log.push(format!("ERROR: {error}"));
            } else {
                j.stage = "Script finished".into();
            }
            ctx.request_repaint();
        });
        Ok(())
    }

    pub(crate) fn start_sdk_job(
        &mut self,
        ctx: &Ctx,
        p: Project,
        kind: &str,
    ) -> Result<(), String> {
        if !matches!(kind, "dlss" | "fsr") {
            return Err(format!("Unknown SDK {kind}."));
        }
        let extra_roots: Vec<PathBuf> = self
            .all_projects()
            .into_iter()
            .filter(|q| {
                q.local_exe.is_some() || q.local_source.is_some() || project_installed_for(q)
            })
            .map(|q| effective_project_root(&q))
            .collect();
        let script = sdk::find_ps1_installer(Some(&effective_project_root(&p)), &extra_roots, kind)
            .ok_or_else(|| {
                format!(
                    "No {} installer script found in your local or installed builds.",
                    if kind == "dlss" {
                        "NVIDIA DLSS (scripts/get-nvidia-sdks.ps1)"
                    } else {
                        "AMD FSR 3 (scripts/get-amd-fsr.ps1)"
                    }
                )
            })?;
        let job = self.job.clone();
        {
            let mut j = job.lock().unwrap();
            if j.running {
                return Err(msg_str!("Wait for the current job to finish.").into());
            }
            *j = Job {
                running: true,
                stoppable: true,
                stage: format!(
                    "Installing {} SDK",
                    if kind == "dlss" {
                        "NVIDIA DLSS"
                    } else {
                        "AMD FSR 3"
                    }
                ),
                repo: Some(p.repo.clone()),
                ..Default::default()
            };
        }
        let ctx = ctx.clone();
        let kind = kind.to_owned();
        std::thread::spawn(move || {
            let ws = workspace();
            let target = if kind == "dlss" {
                sdk::shared_nvidia_root(&ws)
            } else {
                sdk::shared_amd_bin(&ws)
            };
            stage(
                &job,
                &ctx,
                &format!(
                    "Installing {} into shared cache {}",
                    if kind == "dlss" {
                        "NVIDIA DLSS"
                    } else {
                        "AMD FSR 3"
                    },
                    target.display()
                ),
            );
            let prep = std::fs::create_dir_all(&target)
                .map_err(|e| format!("Could not create {}: {e}", target.display()));
            let result = prep.and_then(|()| {
                let mut cmd = Command::new("powershell");
                cmd.args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-File"]);
                cmd.arg(&script).arg("-To").arg(&target);
                if let Some(dir) = script.parent().and_then(|d| d.parent()) {
                    cmd.current_dir(dir);
                }
                cmd.stdin(Stdio::null());
                run_with(&job, &ctx, &mut cmd, |pid| {
                    job.lock().unwrap().pid = Some(pid);
                })?;
                let verified = sdk::shared_status(&ws);
                if (kind == "dlss" && !verified.dlss_ready)
                    || (kind == "fsr" && !verified.fsr_ready)
                {
                    return Err("SDK files are still incomplete after running installer.".into());
                }
                Ok(())
            });
            let mut j = job.lock().unwrap();
            j.running = false;
            j.pid = None;
            j.stoppable = false;
            if j.stopped {
                j.stage = "Stopped".into();
            } else if let Err(error) = result {
                j.failed = true;
                j.stage = "SDK install failed (see the log)".into();
                j.log.push(format!("ERROR: {error}"));
            } else {
                j.stage = "SDK ready (shared cache)".into();
                j.log
                    .push(format!("Shared SDK ready in {}", target.display()));
            }
            ctx.request_repaint();
        });
        Ok(())
    }
}

/// The output read for known problems after the game stopped: the lines that named one
/// earlier in the session (telemetry keeps them), then the last 400. A cause that scrolled
/// out of the last lines still decides the advice and the fix, as it does the session's
/// telemetry (#328: Windows' commit ran short long before the end, and only the card's
/// memory fix was offered).
fn known_problem_lines(j: &Job) -> Vec<String> {
    let tail: Vec<String> = j.log.iter().rev().take(400).rev().cloned().collect();
    let mut lines: Vec<String> = j
        .telemetry
        .as_ref()
        .map(|telemetry| {
            telemetry
                .kept()
                .iter()
                .filter(|line| !tail.contains(line))
                .cloned()
                .collect()
        })
        .unwrap_or_default();
    lines.extend(tail);
    lines
}

#[cfg(test)]
#[test]
fn the_whole_sessions_known_problems_decide_the_advice() {
    // #328: Windows' commit ran short early; the end shows only a refusal and the lost device.
    let early = "WARN victory_gpu::memguard: allocation found 112 MB left to commit (RAM and page file) size=268435456".to_string();
    let mut job = Job {
        telemetry: Some(crate::telemetry::Observer::new(
            crate::telemetry::Context::default(),
        )),
        ..Default::default()
    };
    let mut log = vec![early.clone()];
    log.extend((0..500).map(|n| format!("INFO title: streaming {n}")));
    log.push(r#"WARN victory_gpu::pipeline::refused: host pipeline failed (logged once per key) key="37e19ccb4f889f63" stage="compute" hr=0x8007000e lacks="" reason="compute 0x8007000e""#.into());
    log.push("ERROR victory_gpu::device: DXGI_ERROR_DEVICE_REMOVED 0x887A0005".into());
    for line in &log {
        job.telemetry.as_mut().unwrap().observe(line);
    }
    job.log = log;
    let lines = known_problem_lines(&job);
    assert_eq!(lines.len(), 401, "the kept early line, then the last 400");
    assert_eq!(lines[0], early);
    let found = diagnose::from_log(&lines);
    assert!(found
        .iter()
        .any(|f| f.fix == Some(diagnose::FIX_COMMIT_MEMORY)));
    assert!(!found
        .iter()
        .any(|f| f.fix == Some(diagnose::FIX_GRAPHICS_MEMORY)));
    // The last lines alone offered the card's memory fix.
    assert!(diagnose::from_log(&lines[1..])
        .iter()
        .any(|f| f.fix == Some(diagnose::FIX_GRAPHICS_MEMORY)));
}

impl App {
    /// Installs what is missing (winget on Windows, rustup elsewhere), then looks again.
    pub(crate) fn start_tools(&mut self, ctx: &Ctx) {
        if self.builds.running() > 0 {
            return;
        }
        let job = self.job.clone();
        {
            let mut j = job.lock().unwrap();
            if j.running {
                return;
            }
            *j = Job {
                running: true,
                stage: if cfg!(windows) {
                    msg_str!("Installing tools (Windows will ask for permission)")
                } else {
                    msg_str!("Setting up the missing tools")
                }
                .into(),
                ..Default::default()
            };
        }
        let ctx = ctx.clone();
        std::thread::spawn(move || {
            let result = install_missing_tools(&job, &ctx);
            let now = tools::detect();
            let mut j = job.lock().unwrap();
            j.running = false;
            match result {
                Ok(()) if now.ready() => {
                    j.stage = msg_str!("Tools installed: ready to install projects").into()
                }
                Ok(()) => {
                    j.failed = true;
                    j.stage = msg!(
                        "Still missing: {tools}. A restart of Windows can help.",
                        tools = now.missing().join(", ")
                    );
                }
                Err(e) => {
                    j.failed = true;
                    j.stage = msg_str!("Tools not installed (see the log)").into();
                    j.log.push(format!("ERROR: {e}"));
                }
            }
            ctx.request_repaint();
        });
    }

    /// A new install folder: asks first if projects are installed in the old one.
    pub(crate) fn choose_install_dir(&mut self, new: PathBuf) {
        let old = workspace();
        if new == old {
            return;
        }
        if has_projects(&old) {
            self.pending_move = Some((old, new));
        } else {
            self.apply_install_dir(&new);
        }
    }

    pub(crate) fn apply_install_dir(&mut self, new: &Path) {
        self.saved.install_dir = if new == default_workspace() {
            String::new()
        } else {
            new.display().to_string()
        };
        set_install_dir(&self.saved.install_dir);
        // What is installed where is looked at again.
        self.repos.lock().unwrap().clear();
        self.last_auto_check = None;
    }

    /// Moves every installed project from `old` to `new`, then uses `new`.
    pub(crate) fn start_move(&mut self, ctx: &Ctx, old: PathBuf, new: PathBuf) {
        if self.builds.running() > 0 {
            return;
        }
        let job = self.job.clone();
        {
            let mut j = job.lock().unwrap();
            if j.running {
                return;
            }
            *j = Job {
                running: true,
                stage: msg_str!("Moving installed projects").into(),
                ..Default::default()
            };
        }
        let (ctx, repos) = (ctx.clone(), self.repos.clone());
        std::thread::spawn(move || {
            let log = |line: String| {
                job.lock().unwrap().log.push(line);
                ctx.request_repaint();
            };
            let mut result = Ok(());
            for part in PROJECT_PARTS {
                log(format!("moving {}", old.join(part).display()));
                if let Err(e) = move_dir(&old.join(part), &new.join(part), &log) {
                    result = Err(format!("could not move {}: {e}", old.join(part).display()));
                    break;
                }
            }
            let mut j = job.lock().unwrap();
            j.running = false;
            match result {
                Ok(()) => j.stage = msg_str!("Moved: projects are in the new folder").into(),
                Err(e) => {
                    j.failed = true;
                    j.stage = msg_str!("Failed").into();
                    j.log.push(format!("ERROR: {e}"));
                }
            }
            repos.lock().unwrap().clear();
            ctx.request_repaint();
        });
    }

    /// At start and every 15 minutes: every installed project is checked for
    /// a newer version online (no download; `git ls-remote`).
    pub(crate) fn auto_check(&mut self, ctx: &Ctx) {
        let listed = self.projects.lock().unwrap().is_some();
        let due = match self.last_auto_check {
            None => listed || self.started.elapsed().as_secs_f64() > 10.0,
            Some(at) => at.elapsed().as_secs_f64() > AUTO_CHECK_SECS,
        };
        if !due {
            return;
        }
        self.last_auto_check = Some(Instant::now());
        for p in self.all_projects() {
            if p.is_git() && project_installed(&p.repo) {
                self.check_repo(ctx, &p);
            }
        }
    }
}

#[cfg(test)]
mod windows_only_hint_tests {
    use super::windows_only_hint;

    #[test]
    fn a_windows_only_crate_error_explains_the_failed_build_off_windows() {
        // The log from the Linux reports: the project uses windows_sys without a Windows guard.
        let lines = vec![
            "error[E0433]: cannot find module or crate `windows_sys` in this scope".to_string(),
            "error: could not compile `victory-loader` (lib) due to 8 previous errors".to_string(),
        ];
        assert!(windows_only_hint(&lines, false).is_some());
        // On Windows the same text is not a hint; the build fails for another reason.
        assert!(windows_only_hint(&lines, true).is_none());
        // An ordinary build failure gets no hint.
        let other = vec!["error[E0425]: cannot find function `host_resource`".to_string()];
        assert!(windows_only_hint(&other, false).is_none());
        // #255: other rustc wordings, and the `windows` crate.
        for line in [
            "error[E0432]: unresolved import `windows_sys`",
            "error[E0432]: unresolved import `windows::Win32::Graphics::Direct3D12`",
            "error[E0433]: failed to resolve: use of undeclared crate or module `windows_sys`",
            "error[E0433]: failed to resolve: use of unresolved module or unlinked crate `windows`",
            "error[E0433]: failed to resolve: could not find `Win32` in `windows_sys`",
        ] {
            assert!(
                windows_only_hint(&[line.to_string()], false).is_some(),
                "{line}"
            );
        }
        // A crate whose name only starts like one of them is not one.
        let similar = vec!["error[E0432]: unresolved import `windows_shim`".to_string()];
        assert!(windows_only_hint(&similar, false).is_none());
        // Naming the crate without an error is not one either.
        let fine = vec!["   Compiling windows-sys v0.59.0 (`windows_sys`)".to_string()];
        assert!(windows_only_hint(&fine, false).is_none());
    }

    #[test]
    fn vesper_s_failed_build_off_windows_gets_the_hint_and_on_windows_does_not() {
        // #345: Vesper's loader imports windows_sys unguarded, so off Windows (its report's
        // cargo is `<home>/.cargo/bin/cargo`, no `.exe`) the crate is missing and every
        // constant after it is too. The same lines on Windows would be another failure.
        let lines: Vec<String> = [
            "error[E0433]: failed to resolve: use of unresolved module or unlinked crate `windows_sys`",
            "  --> crates/vesper-loader/src/crash.rs:14:5",
            "error[E0408]: variable `PAGE_EXECUTE_READ` is not bound in all patterns",
            "    |         variable not in all patterns",
            "help: if you meant to match on a unit struct, unit variant or a `const` item, consider making the path in the pattern qualified: `path::to::ModOrType::PAGE_EXECUTE_READ`",
            "Some errors have detailed explanations: E0408, E0433.",
            "error: could not compile `vesper-loader` (lib) due to 16 previous errors",
        ]
        .map(str::to_string)
        .to_vec();
        assert!(windows_only_hint(&lines, false).is_some());
        assert!(windows_only_hint(&lines, true).is_none());
        // Only the E0408 tail, as the issue's last 16 lines show it, names no missing crate.
        assert!(windows_only_hint(&lines[2..], false).is_none());
    }
}

#[test]
fn a_launcher_goes_by_its_own_name_without_what_the_release_adds() {
    assert_eq!(launcher_name("VesperLauncher.exe"), "VesperLauncher");
    assert_eq!(launcher_name("XSEmuLauncher-windows.zip"), "XSEmuLauncher");
    assert_eq!(launcher_name("XSEmuLauncher.exe"), "XSEmuLauncher");
    // A name whose first part is not the launcher keeps every part.
    assert_eq!(
        launcher_name("Open-Scarlett_Launcher.exe"),
        "Open-Scarlett_Launcher"
    );
}

#[test]
fn a_drive_dropping_out_mid_build_is_named() {
    let log: Vec<String> = [
        r"error: failed to load metadata for path `D:\x\target\p\release\.fingerprint\strsim-1\invoked.timestamp`",
        "Caused by:",
        "  A device which does not exist was specified. (os error 433)",
        "error: could not compile `syn` (lib) due to 1 previous error",
    ]
    .map(String::from)
    .to_vec();
    assert!(drive_dropped(&log));
    assert!(build_failure_hint(&log).unwrap().contains("disconnected"));
    // Path errors alone are not a drive going away.
    let other = vec!["The system cannot find the path specified. (os error 3)".to_owned()];
    assert!(!drive_dropped(&other));
    assert!(!drive_dropped(&["  (os error 4331)".to_owned()]));
}

/// The folder ReShade goes in for `p` (reshade.rs): its program's, for a build started through
/// a launch profile (larp, which loads `dxgi.dll` from beside it), on Windows only. None for
/// every other build: VIctory is not known to load a `dxgi.dll` from beside its program.
pub(crate) fn reshade_dir(p: &Project) -> Option<PathBuf> {
    if !cfg!(windows) {
        return None;
    }
    let exe = project_exe(p).ok()?;
    crate::launch_profile::for_program(&exe)?;
    exe.parent().map(Path::to_path_buf)
}

/// The launcher's own folder for a build's ReShade: its record and a copy of every file it put
/// beside the program. Inside the build's target folder, so Uninstall takes it too.
pub(crate) fn reshade_store(repo: &str) -> PathBuf {
    target_dir(repo).join("reshade")
}

/// After a job that may have replaced the program folder (an update, a reinstall, a restore),
/// and before Play: ReShade's files go back from the launcher's copy (reshade.rs, `follow`).
fn follow_reshade(job: &Arc<Mutex<Job>>, p: &Project) {
    let Some(dir) = reshade_dir(p) else {
        return;
    };
    if let Some(line) = crate::reshade::follow(&dir, &reshade_store(&p.repo)) {
        job.lock().unwrap().log.push(line);
    }
}
