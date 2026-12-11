#![cfg(test)]

use super::*;

#[cfg(test)]
pub(crate) fn listed_project(repo: &str) -> Project {
    Project {
        custom: false,
        repo: repo.into(),
        ..test_project()
    }
}

#[test]
pub(crate) fn a_taken_down_or_missing_project_stays_in_the_list_marked_down() {
    // As VIPortLive lists them on 2026-12-01: a taken-down repo is also `missing`.
    let body = serde_json::json!({ "efforts": [
        { "repo": "owner/live", "name": "Live", "stats": { "missing": false } },
        { "repo": "owner/nuked", "name": "Nuked",
          "nuked": { "at": "2026-12-01", "note": "Disabled by a DMCA notice.", "show": true },
          "stats": { "missing": true, "archived": false } },
        { "repo": "owner/missing", "name": "Missing", "stats": { "missing": true } },
        { "repo": "owner/archived", "name": "Archived", "stats": { "archived": true } },
        { "repo": "owner/mirrored", "name": "Mirrored",
          "stats": { "missing": true, "missingStatus": 451 },
          "mirror": "git.example.org/github/owner--mirrored", "nuked": null },
    ]});
    let list = parse_list("VIPortLive", &body).unwrap();
    let note = |repo: &str| {
        list.iter()
            .find(|p| p.repo == repo)
            .map(|p| p.listing.nuked.clone())
    };
    assert_eq!(note("owner/live"), Some(None));
    assert_eq!(
        note("owner/nuked"),
        Some(Some("Disabled by a DMCA notice.".into()))
    );
    assert_eq!(note("owner/missing"), Some(Some(MISSING_NOTE.into())));
    // An archived repo still downloads, but the list leaves it out as before.
    assert_eq!(note("owner/archived"), None);
    // Gone from GitHub but mirrored: listed as available, cloned and linked from the mirror.
    assert_eq!(note("owner/mirrored"), Some(None));
    let mirrored = list.iter().find(|p| p.repo == "owner/mirrored").unwrap();
    let link = "https://git.example.org/github/owner--mirrored";
    assert_eq!(mirrored.listing.mirror.as_deref(), Some(link));
    assert_eq!(mirrored.clone_url(), link);
    assert_eq!(mirrored.web_url(), link);
    assert!(mirrored.off_github());
    // A download that found the GitHub repo gone does not mark a mirrored project down.
    let mut projects = vec![mirrored.clone()];
    let gone = [project_key("owner/mirrored")].into_iter().collect();
    mark_taken_down(&mut projects, &gone);
    assert!(projects[0].listing.nuked.is_none());
}

#[test]
pub(crate) fn an_installed_project_stays_when_the_list_drops_or_takes_it_down() {
    let installed = |repo: &str| repo != "owner/uninstalled";
    let list = [
        listed_project("owner/kept"),
        listed_project("owner/uninstalled"),
    ];
    // First look: only the installed one is kept, as the list has it.
    let first = keep_installed(&[], &list, installed);
    assert_eq!(first.len(), 1);
    assert_eq!(first[0].repo, "owner/kept");
    assert!(first[0].listing.nuked.is_none());
    // VIPortLive drops it: the copy stays, marked removed, so it can be played but not updated.
    let dropped = keep_installed(&first, &[], installed);
    assert_eq!(dropped.len(), 1);
    assert_eq!(dropped[0].repo, "owner/kept");
    assert_eq!(dropped[0].listing.nuked.as_deref(), Some(REMOVED_NOTE));
    // It is listed again: the list's own entry replaces the copy.
    let back = keep_installed(&dropped, &[listed_project("owner/kept")], installed);
    assert_eq!(back.len(), 1);
    assert!(back[0].listing.nuked.is_none());
    // Uninstalled: nothing is kept any more.
    let gone = keep_installed(&dropped, &[], |_| false);
    assert!(gone.is_empty());
}

#[cfg(test)]
pub(crate) fn test_project() -> Project {
    Project {
        listing: Listing::default(),
        name: "Test".into(),
        repo: "owner/test".into(),
        branch: None,
        gpu: Vec::new(),
        fps: None,
        render: None,
        verified: false,
        summary: String::new(),
        local_exe: None,
        local_source: None,
        archive_exe: None,
        home_url: None,
        update_url: None,
        download: None,
        custom: true,
        highlights: Vec::new(),
        blockers: Vec::new(),
    }
}

#[test]
pub(crate) fn auto_approve_goes_off_with_agent_access_or_developer_mode() {
    let mut s: Saved = serde_json::from_str(
        r#"{"developer_mode":true,"agent_access":true,"agent_runner_auto_approve":true}"#,
    )
    .unwrap();
    s.agent_gates_changed();
    assert!(s.agent_runner_auto_approve);
    s.agent_access = false;
    s.agent_gates_changed();
    assert!(!s.agent_runner_auto_approve);
    s.agent_access = true;
    s.agent_runner_auto_approve = true;
    s.developer_mode = false;
    // Agent access alone still counts as Developer mode (settings from before it existed).
    s.agent_gates_changed();
    assert!(s.agent_runner_auto_approve);
    s.agent_access = false;
    s.agent_gates_changed();
    assert!(!s.agent_runner_auto_approve);
    assert!(!Saved::default().agent_runner_auto_approve);
    crate::agent_runner::set_auto_approve(false);
}

#[test]
pub(crate) fn existing_settings_default_to_unprotected_saves() {
    let settings: Saved = serde_json::from_str(r#"{"agent_access":true}"#).unwrap();
    assert!(!settings.save_protection);
    assert!(!Saved::default().save_protection);
}

#[test]
pub(crate) fn build_changes_only_read_the_active_save_when_enabled() {
    // Install and shared save folders are process-wide settings.
    const CHILD: &str = "PALMETTO_TEST_SAVE_PROTECTION";
    if std::env::var_os(CHILD).is_none() {
        let root =
            std::env::temp_dir().join(format!("vilauncher-save-opt-in-{}", std::process::id()));
        std::fs::create_dir(&root).unwrap();
        let result = Command::new(std::env::current_exe().unwrap())
            .env(CHILD, &root)
            .args([
                "--exact",
                "launcher::fixtures::build_changes_only_read_the_active_save_when_enabled",
                "--nocapture",
            ])
            .output()
            .unwrap();
        std::fs::remove_dir_all(root).unwrap();
        assert!(
            result.status.success() && String::from_utf8_lossy(&result.stdout).contains("1 passed"),
            "{}",
            String::from_utf8_lossy(&result.stderr)
        );
        return;
    }
    let root = PathBuf::from(std::env::var_os(CHILD).unwrap());
    set_install_dir(root.to_str().unwrap());
    let project = Project {
        repo: "archive://fixture".into(),
        ..test_project()
    };
    let data = project_data(&project.repo);
    std::fs::create_dir_all(&data).unwrap();
    std::fs::write(data.join("active-save"), b"invalid").unwrap();
    let ctx = Ctx::new(|| {});
    let job = Arc::new(Mutex::new(Job::default()));
    let mut launch = test_launch(root.join("no-game"));
    for enabled in [false, true] {
        launch.save_protection = enabled;
        let update = install(&job, &ctx, &project, true, &mut launch).unwrap_err();
        let revert = rollback(&job, &ctx, &project, enabled).unwrap_err();
        if enabled {
            assert!(update.contains("Invalid active save profile"), "{update}");
            assert_eq!(update, revert);
        } else {
            assert!(
                update.contains("imported source folder is missing"),
                "{update}"
            );
            assert_eq!(revert, "No previous build is kept for this project.");
        }
    }
    assert!(!root.join("checkpoints").exists());
}

#[cfg(test)]
pub(crate) fn test_launch(dir: PathBuf) -> Launch {
    Launch {
        save_protection: false,
        game_dir: dir,
        keep_game_settings: false,
        series_s: true,
        scale: 0.5,
        output: OutputResolution::Default,
        extra: String::new(),
        use_script_defaults: false,
        foxhound_preset: false,
        script_switches: false,
        fullscreen: false,
        warm_first: false,
        pipelines: false,
        ingame_bar: false,
        review_before_build: false,
        bar_scale: 0,
        bar_offset: None,
        safe_launch: false,
        vicemods_preset: None,
        args: Vec::new(),
        program_args: Vec::new(),
        graphics: GraphicsSettings {
            series_s: true,
            render_scale: 0.5,
            fix_8gb: true,
            bright_shadows: true,
            fullscreen: false,
            output: OutputResolution::Default,
            memory: MemorySaver::Normal,
            runtime: Default::default(),
        },
        gpu_vendor: Some("nvidia"),
        hardware: Default::default(),
        vram_gb: None,
        fsr_dll: None,
        metalfx: None,
        log_history: false,
        verbose: false,
        diagnostics: false,
        external_console: None,
        engine_override: None,
    }
}

#[test]
pub(crate) fn the_game_folder_is_found_again_with_every_file() {
    let root = std::env::temp_dir().join(format!("vilauncher-find-game-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&root);
    let real = root.join("real");
    std::fs::create_dir_all(&real).unwrap();
    for name in REQUIRED {
        std::fs::write(real.join(name), b"file").unwrap();
    }
    let mut launch = test_launch(root.clone());
    assert!(!game_files_ok(&launch.game_dir));
    fix_game_files(&mut launch, &|_| {}).unwrap();
    assert_eq!(launch.game_dir, real);
    assert!(game_files_ok(&launch.game_dir));
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
pub(crate) fn a_partial_copy_does_not_hide_the_whole_game_folder() {
    // #213, #218, #240: a folder with the program but not every file came first and stopped
    // the search; the log now says which files the chosen folder lacks.
    let root = std::env::temp_dir().join(format!("vilauncher-partial-game-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&root);
    let partial = root.join("a-partial");
    let real = root.join("b-real");
    std::fs::create_dir_all(&partial).unwrap();
    std::fs::create_dir_all(&real).unwrap();
    std::fs::write(partial.join(EXE_NAME), b"file").unwrap();
    for name in REQUIRED {
        std::fs::write(real.join(name), b"file").unwrap();
    }
    assert_eq!(missing_game_files(&real), Vec::<&str>::new());
    assert_eq!(missing_game_files(&partial).len(), REQUIRED.len() - 1);
    let mut launch = test_launch(partial.clone());
    let lines = Mutex::new(Vec::new());
    let error =
        fix_game_files_in(&mut launch, &[], &|line| lines.lock().unwrap().push(line)).unwrap_err();
    assert!(lines.lock().unwrap()[0].contains("shaders.rpf"));
    // Nothing whole was found: the message names the partial copy and what it lacks.
    assert!(error.contains(&partial.display().to_string()));
    assert!(error.contains("shaders.rpf"));
    let mut launch = test_launch(root.clone());
    fix_game_files(&mut launch, &|_| {}).unwrap();
    assert_eq!(launch.game_dir, real);
    std::fs::remove_dir_all(root).unwrap();
}

#[test]
pub(crate) fn an_out_of_memory_fix_lowers_and_records_the_settings() {
    let job = Arc::new(Mutex::new(Job::default()));
    let p = test_project();
    let mut launch = test_launch(PathBuf::from("x"));
    launch.graphics.series_s = false;
    launch.graphics.fix_8gb = false;
    launch.graphics.render_scale = 0.75;
    launch.graphics.output = OutputResolution::P2160;
    launch.series_s = false;
    launch.scale = 0.75;
    launch.output = OutputResolution::P2160;

    fix_graphics(&job, &p, &mut launch, true).unwrap();
    assert_eq!(launch.graphics.render_scale, 0.25);
    assert!(launch.graphics.fix_8gb && launch.graphics.series_s);
    assert_eq!(launch.graphics.output, OutputResolution::P1080);
    assert!(launch.extra.contains("VICTORY_TEXTURE_DROP_MIPS"));
    let saved = job.lock().unwrap().adjusted_graphics.take();
    assert_eq!(saved.map(|(_, g)| g.render_scale), Some(0.25));
}

#[test]
pub(crate) fn a_repo_switch_replaces_a_players_value_and_keeps_other_lines() {
    let merged = merge_switches(
        "VICTORY_OTHER=1\nVICTORY_BVH_BUILDER=1\nVICTORY_LAST=2",
        &[("VICTORY_BVH_BUILDER".into(), "0".into())],
    );
    assert_eq!(
        merged,
        "VICTORY_OTHER=1\nVICTORY_BVH_BUILDER=0\nVICTORY_LAST=2"
    );
    assert!(merged.contains("VICTORY_OTHER=1"));
}

#[test]
pub(crate) fn a_broken_cache_is_deleted_and_checked() {
    let p = Project {
        repo: format!("test/broken-cache-{}", std::process::id()),
        ..test_project()
    };
    let dir = workspace().join("cache").join(slug(&p.repo));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(dir.join("pipelines")).unwrap();
    std::fs::write(dir.join("pipelines").join("host-pipelines.bin"), b"bad").unwrap();
    let job = Arc::new(Mutex::new(Job::default()));

    let done = fix_cache(&p, &job, Path::new("")).unwrap();
    assert!(done.contains("Deleted"));
    assert!(!dir.exists());
}
