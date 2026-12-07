//! Shader translation ahead of the run and the pipeline book.

use super::*;

/// The mark of the last translation ahead, in the project's cache: the [`shader_stamp`] it was made for.
pub(crate) const SHADERS_AHEAD_MARK: &str = "shaders-ahead.txt";
/// The pipelines runs wrote down (`VICTORY_PIPELINE_BOOK=1`), and the mark of the last `victory warm`
/// that made them, both in the cache's `pipelines` folder (where `victory warm` keeps its own files).
pub(crate) const PIPELINE_BOOK: &str = "known-pipelines.bin";
pub(crate) const PIPELINES_WARMED_MARK: &str = "warmed.txt";

/// The preparation KLBF Lab's play.ps1 does before each start, for any build that offers its commands:
/// the game's shaders translated ahead once per translator (`victory shaders`), then the pipelines earlier
/// runs wrote down made ahead into the driver's cache (`victory warm`), only when runs wrote down new ones.
/// Without it the game translates and compiles while it plays: stutter, and on KLBF Lab black screens.
/// A step that fails or is missing is logged and Play goes on; the player's Stop stops Play.
pub(crate) fn prepare_ahead(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    p: &Project,
    l: &Launch,
    exe: &Path,
) -> Result<(), String> {
    let cache = run_cache(&p.repo, &l.game_dir);
    let rpf = l.game_dir.join("shaders.rpf");
    // The player's own warm-up (Settings) translated them already for this Play.
    if !l.warm_first && rpf.is_file() && victory_help(exe, "shaders").is_some() {
        let mut command = Command::new(exe);
        command.arg("shaders").arg(&rpf);
        victory_env(&mut command, p, l);
        let stamp = shader_stamp(exe, &command);
        let mark = cache.join(SHADERS_AHEAD_MARK);
        let have = std::fs::read_to_string(&mark).unwrap_or_default();
        if stamp.as_deref() != Some(have.trim()) {
            stage(
                job,
                ctx,
                msg_str!("Preparing the game's shaders for this build (once per build)"),
            );
            let began = std::time::Instant::now();
            let ran = run_stoppable(job, ctx, &mut command);
            shader_prep_took(job, began);
            match ran? {
                Ok(()) => {
                    if let Some(stamp) = stamp {
                        let _ = std::fs::create_dir_all(&cache);
                        let _ = std::fs::write(&mark, stamp);
                    }
                }
                Err(error) => job.lock().unwrap().log.push(format!(
                    "Translating the shaders ahead failed ({error}); they are translated while playing instead."
                )),
            }
        }
    }
    let pipelines = cache.join("pipelines");
    if warm_needed(
        &pipelines.join(PIPELINE_BOOK),
        &pipelines.join(PIPELINES_WARMED_MARK),
    ) && victory_help(exe, "warm").is_some()
    {
        stage(
            job,
            ctx,
            msg_str!("Preparing the pipelines of earlier runs (only new ones)"),
        );
        let mut command = Command::new(exe);
        command.arg("warm");
        victory_env(&mut command, p, l);
        prepare_pipeline_cache(&command)?;
        let began = std::time::Instant::now();
        let ran = run_stoppable(job, ctx, &mut command);
        shader_prep_took(job, began);
        match ran? {
            Ok(()) => {
                // Only its time counts (warm_needed).
                let _ = std::fs::write(pipelines.join(PIPELINES_WARMED_MARK), "warmed\n");
            }
            Err(error) => job.lock().unwrap().log.push(format!(
                "Making the pipelines ahead stopped early ({error}); the rest are made while playing."
            )),
        }
    }
    Ok(())
}

/// Adds the time since `began` to this Play's shader preparation (the benchmark's `shp`).
pub(crate) fn shader_prep_took(job: &Arc<Mutex<Job>>, began: std::time::Instant) {
    if let Some(telemetry) = job.lock().unwrap().telemetry.as_mut() {
        telemetry.add_shader_prep(began.elapsed().as_secs_f64());
    }
}

/// Runs `command` as a step the player may stop. The outer error is the player's Stop (Play ends
/// there); the inner one is the step's own failure.
pub(crate) fn run_stoppable(
    job: &Arc<Mutex<Job>>,
    ctx: &Ctx,
    command: &mut Command,
) -> Result<Result<(), String>, String> {
    job.lock().unwrap().stoppable = true;
    let result = run_with(job, ctx, command, |pid| job.lock().unwrap().pid = Some(pid));
    let stopped = {
        let mut j = job.lock().unwrap();
        j.stoppable = false;
        j.pid = None;
        j.stopped
    };
    if stopped {
        return Err("stopped".into());
    }
    Ok(result)
}

/// What the translations ahead depend on, as KLBF Lab's play.ps1 keys them: the build's translator
/// (`victory shader-fingerprint` where the build has it, else the program's size and time), and the two
/// switches that change what is translated. `None` when the program cannot be read.
pub(crate) fn shader_stamp(exe: &Path, command: &Command) -> Option<String> {
    let translator = victory_output(exe, &["shader-fingerprint"])
        .map(|out| out.trim().to_owned())
        .filter(|id| {
            (1..=64).contains(&id.len()) && id.bytes().all(|byte| byte.is_ascii_hexdigit())
        })
        .map(|id| format!("translator|{id}"))
        .or_else(|| {
            let meta = std::fs::metadata(exe).ok()?;
            let modified = meta
                .modified()
                .ok()?
                .duration_since(std::time::UNIX_EPOCH)
                .ok()?;
            Some(format!("{}|{}", meta.len(), modified.as_nanos()))
        })?;
    let switch = |name: &str| {
        command
            .get_envs()
            .find(|(key, _)| *key == name)
            .and_then(|(_, value)| value)
            .map(|value| value.to_string_lossy().into_owned())
            .unwrap_or_default()
    };
    Some(format!(
        "{translator}|probe={}|rays={}",
        switch("VICTORY_PROBE_RAYS"),
        switch("VICTORY_BVH_BUILDER")
    ))
}

/// Whether `victory warm` has work: runs wrote down pipelines (`book`) after the last warm (`mark`).
pub(crate) fn warm_needed(book: &Path, mark: &Path) -> bool {
    let modified = |path: &Path| std::fs::metadata(path).and_then(|meta| meta.modified());
    match (modified(book), modified(mark)) {
        (Err(_), _) => false,
        (Ok(_), Err(_)) => true,
        (Ok(book), Ok(mark)) => book > mark,
    }
}

/// The output of `exe args`, when it ran and succeeded. No window.
pub(crate) fn victory_output(exe: &Path, args: &[&str]) -> Option<String> {
    let mut command = Command::new(exe);
    command.args(args).stdin(Stdio::null());
    crate::runner::adapt(&mut command);
    hide_window(&mut command);
    let output = command.output().ok()?;
    output
        .status
        .success()
        .then(|| String::from_utf8_lossy(&output.stdout).into_owned())
}

#[cfg(test)]
#[test]
pub(crate) fn pipelines_are_made_ahead_only_after_runs_wrote_new_ones() {
    let dir = std::env::temp_dir().join(format!("vilauncher-warm-needed-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let (book, mark) = (dir.join(PIPELINE_BOOK), dir.join(PIPELINES_WARMED_MARK));
    assert!(!warm_needed(&book, &mark), "no book: nothing to make");
    std::fs::write(&book, b"1").unwrap();
    assert!(warm_needed(&book, &mark), "a book never warmed");
    std::fs::write(&mark, b"1").unwrap();
    let later = std::time::SystemTime::now() + std::time::Duration::from_secs(60);
    std::fs::File::options()
        .write(true)
        .open(&mark)
        .unwrap()
        .set_modified(later)
        .unwrap();
    assert!(!warm_needed(&book, &mark), "warmed after the book");
    std::fs::File::options()
        .write(true)
        .open(&book)
        .unwrap()
        .set_modified(later + std::time::Duration::from_secs(60))
        .unwrap();
    assert!(warm_needed(&book, &mark), "runs wrote new pipelines since");
    std::fs::remove_dir_all(dir).unwrap();
}

