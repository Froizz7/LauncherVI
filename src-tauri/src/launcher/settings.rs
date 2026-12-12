//! The player's settings: Saved, presets, the graphics switches, MemorySaver and OutputResolution.

use super::*;

/// Extra per-project metadata for custom/local builds (stored outside `Project` to keep
/// catalog entries and test fixtures untouched).
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub(crate) struct CustomMeta {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub image: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub engine: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub settings_path: Option<String>,
}

/// What is kept between runs.
#[derive(Default, Serialize, Deserialize)]
#[serde(default)]
pub(crate) struct Saved {
    pub(crate) game_dir: String,
    /// Optional HTTP proxy for network access, applied when the launcher starts.
    pub(crate) proxy_url: String,
    /// "8 GB graphics card fix": smaller textures and a grey stand-in for missing ones.
    pub(crate) fix_8gb: bool,
    /// "Brighter shadows": a constant ambient light where ray tracing does not run.
    pub(crate) bright_shadows: bool,
    /// Whether the defaults above were set once.
    pub(crate) defaults_set: bool,
    /// The FSR upscaler DLL the player chose (Settings › Graphics), for the title's FidelityFX path.
    pub(crate) fsr_dll: Option<String>,
    /// Windows builds on a Mac: the compatibility runner and MetalFX (runner.rs).
    pub(crate) mac_runner: crate::runner::Choice,
    /// Play in borderless fullscreen (off: a normal window). Off by default.
    pub(crate) fullscreen: bool,
    /// Default output resolution for projects without their own graphics settings.
    pub(crate) output: OutputResolution,
    /// Default memory saver for projects without their own graphics settings.
    pub(crate) memory: MemorySaver,
    /// Default launch-profile options (launch_profile.rs) for projects without their own.
    pub(crate) runtime: crate::launch_profile::Options,
    /// Where projects are downloaded and built (empty: the default folder).
    pub(crate) install_dir: String,
    /// Where the shader and pipeline caches go, one folder per build (empty: `<install folder>\cache`).
    pub(crate) cache_dir: String,
    /// One saves folder every build plays from (empty: each build its own, `<install folder>\data\<build>`).
    pub(crate) saves_dir: String,
    /// Updates put off with "Later": (repo, the new version's commit).
    pub(crate) later: Vec<(String, String)>,
    /// The branch a git project is built from when the player chose one (repo, branch).
    /// Without one, the project's own branch from the feed is used.
    pub(crate) branches: Vec<(String, String)>,
    /// The in-game bar's size: 0 is 100 %, 1 is 125 %, 2 is 150 %.
    pub(crate) bar_scale: usize,
    /// Checkpoint the current save before each Play (Settings › Developer).
    pub(crate) auto_checkpoint: bool,
    /// How many automatic checkpoints to keep: 0 keeps them all.
    #[serde(default = "default_checkpoint_keep")]
    pub(crate) checkpoint_keep: usize,
    /// Another git repo a build's updates come from (a fork), chosen in Properties
    /// (repo, clone source). Installs, updates and the version check use it.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub(crate) update_sources: Vec<(String, String)>,
    pub(crate) selected: Option<String>,
    /// Favourite projects, by `project_key`: a group at the top of the sidebar.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub(crate) favorites: Vec<String>,
    /// Projects the player watches (to install later, say), by `project_key`: a group
    /// under the favourites.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub(crate) watched: Vec<String>,
    pub(crate) custom: Vec<Project>,
    /// Installed projects as the list last had them, kept after VIPortLive drops or takes them down.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub(crate) kept: Vec<Project>,
    pub(crate) series_s: bool,
    pub(crate) render_scale: f32,
    pub(crate) extra_env: String,
    pub(crate) gpu_filter: usize,
    /// Show the projects VIPortLive took down. Off: hidden; on: listed, and they open VIPortLive's page.
    pub(crate) show_nuked: bool,
    /// The list's order: catalog, name, reported FPS, stars, recent commits, personal FPS.
    pub(crate) list_sort: usize,
    /// Which projects to list: 0 all, 1 tracked, 2 watchlist.
    pub(crate) list_tier: usize,
    /// The player's PC, where it differs from what the launcher found (advanced "By PC spec"): GB.
    pub(crate) spec_ram_gb: Option<f64>,
    pub(crate) spec_vram_gb: Option<f64>,
    /// Translate the shaders into the cache (`victory translate --cache`) before each Play.
    pub(crate) warm_before_play: bool,
    /// When the launcher opens, play the game played last (or the only one installed), after
    /// a countdown the player can cancel (#313). Off by default.
    #[serde(alias = "auto_play")]
    pub(crate) play_on_open: bool,
    /// The in-game bar over the game while it plays (ingame_bar.rs). Off by default.
    pub(crate) ingame_bar: bool,
    /// With the warm-up, also build the GPU pipelines (`--pipelines`; can take hours).
    pub(crate) warm_pipelines: bool,
    /// Extra arguments for `victory run`; the game's own go after `--`.
    pub(crate) launch_args: String,
    pub(crate) project_launch: std::collections::BTreeMap<String, ProjectLaunch>,
    pub(crate) launch_presets: Vec<LaunchPreset>,
    pub(crate) play_stats: crate::play_stats::History,
    pub(crate) include_exact_60_fps: bool,
    /// The version of the legal notice the player agreed to (0: not yet).
    pub(crate) notice_accepted: u32,
    /// Skip the warning shown before an update replaces a build (off: it is shown).
    pub(crate) skip_update_warning: bool,
    /// Automatically download launcher updates when detected (off by default).
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub(crate) auto_update: bool,
    pub(crate) save_protection: bool,
    /// Let AI agents read logs and, when the player confirms each step, apply patches. Off by default.
    pub(crate) agent_access: bool,
    /// Developer mode (Settings › Developer): the tools for people who build, test and debug
    /// projects. Off by default; turning it off turns agent access off too.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub(crate) developer_mode: bool,
    /// Developer mode: each job's log is also kept in `logs/history/<slug>/` (the newest
    /// [`crate::job_log::HISTORY_KEEP`]), not only overwritten in `logs/<slug>.log`.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub(crate) keep_log_history: bool,
    /// Developer mode: Cargo's verbose output in builds, and full Rust backtraces in builds and at Play.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub(crate) verbose_builds: bool,
    /// Developer mode: a project with a `diag` profile and a `diagnostics` feature (VIctory-NVIDIA
    /// and its forks) is built with them: `--profile diag --features diagnostics`.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub(crate) diagnostics_builds: bool,
    /// Developer mode: Install/Update stops once the source is downloaded, so it can be read
    /// before a second press builds it. Off by default.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub(crate) review_before_build: bool,
    /// Developer mode: the agent runner in Settings › Developer (agent_runner.rs). Off by default.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub(crate) agent_runner_on: bool,
    /// The agent the runner starts ("claude", "codex", "gemini"); none: the first one installed.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) agent_runner_agent: Option<String>,
    /// The agent runner approves every changing step itself, without asking ("agent-auto-approve"
    /// warning, each time it is turned on). Off by default; off again with agent access or
    /// Developer mode.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub(crate) agent_runner_auto_approve: bool,
    /// Developer mode's test harness (harness.rs): runs from the window, the CLI and agents. Off
    /// by default; the CLI and the agent tools refuse while it is off.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub(crate) harness_on: bool,
    /// No question when a session ends whether to share it (sharing stays a click). Off by default.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub(crate) never_ask_share: bool,
    /// Keyboard keys drive the game's controller controls (controller_keys.rs). Off by default.
    pub(crate) controller_keys_on: bool,
    /// The key the player chose for a controller control, by control id; absent: the layer's own.
    pub(crate) controller_key_bindings: std::collections::BTreeMap<String, u16>,
    /// PS4 and PS5 pads play as Xbox pads through the launcher's XInput bridge (pad_bridge.rs).
    /// Off by default.
    pub(crate) ps_pads_on: bool,
    /// Ids of the responsibility warnings the player accepted ("import-repo", "agent-access", "agent-patch").
    pub(crate) acknowledged: Vec<String>,
    /// Projects (repo) the player said they trust before their first install: the launcher
    /// builds and runs their code, and does not vouch for it.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub(crate) trusted: Vec<String>,
    /// The window's language as a tag ("en", "es", "fr", "ja", "zh-CN"); none: the system's.
    pub(crate) language: Option<String>,
    /// Projects hidden from the main library/sidebar list (`project_key`).
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub(crate) hidden: Vec<String>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub(crate) show_hidden: bool,
    /// Per-project image & engine overrides keyed by `project_key`.
    #[serde(default, skip_serializing_if = "std::collections::BTreeMap::is_empty")]
    pub(crate) custom_meta: std::collections::BTreeMap<String, CustomMeta>,
    /// Hotkey to toggle the in-game overlay menu (default "F8").
    #[serde(default = "default_overlay_hotkey")]
    pub(crate) overlay_hotkey: String,
    /// Discord Rich Presence while playing.
    #[serde(default = "default_true")]
    pub(crate) discord_rpc: bool,
    /// Show the active build name in Discord Rich Presence.
    #[serde(default = "default_true")]
    pub(crate) discord_rpc_show_build: bool,
    /// Priority order for mods (earliest wins on conflicting files).
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub(crate) mod_load_order: Vec<String>,
    /// The Vice Mods VI profile ("preset") each build plays with, by `project_key`; absent plays
    /// clean (vicemods_bridge.rs).
    #[serde(default, skip_serializing_if = "std::collections::BTreeMap::is_empty")]
    pub(crate) vicemods_presets: std::collections::BTreeMap<String, String>,
}

pub(crate) fn default_overlay_hotkey() -> String {
    "F8".to_owned()
}

/// Every automatic checkpoint is kept until the player picks a number to keep.
pub(crate) fn default_checkpoint_keep() -> usize {
    0
}

pub(crate) fn default_true() -> bool {
    true
}

impl Saved {
    /// Developer mode is on. Agent access from before Developer mode existed counts as on.
    pub(crate) fn developer(&self) -> bool {
        self.developer_mode || self.agent_access
    }

    /// After agent access or Developer mode changed: auto-approve stays on only while both are
    /// on, and the agent runner is told whether it may approve on its own.
    pub(crate) fn agent_gates_changed(&mut self) {
        if !(self.developer() && self.agent_access) {
            self.agent_runner_auto_approve = false;
        }
        crate::agent_runner::set_auto_approve(crate::agent_runner::auto_approves(
            self.agent_runner_auto_approve,
            self.developer(),
            self.agent_access,
        ));
    }

    /// The saved proxy, which `main` sets for the whole process before any thread starts.
    pub(crate) fn proxy_url(&self) -> &str {
        &self.proxy_url
    }

    /// The folders the player chose (install, cache, saves, game), for
    /// [`crate::report::private_text`]: none of them leaves the PC.
    pub(crate) fn chosen_dirs(&self) -> Vec<String> {
        vec![
            self.install_dir.clone(),
            self.cache_dir.clone(),
            self.saves_dir.clone(),
            self.game_dir.clone(),
        ]
    }
}

/// The legal notice's version: raised when its text changes in a way that needs a new yes.
pub(crate) const NOTICE_VERSION: u32 = 2;

#[derive(Clone, Serialize, Deserialize)]
pub(crate) struct LaunchPreset {
    pub(crate) name: String,
    pub(crate) args: String,
    pub(crate) switches: Option<String>,
    #[serde(default)]
    pub(crate) script_options: Option<script_preset::Options>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub(crate) projects: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) repo_script: Option<String>,
}

impl LaunchPreset {
    pub(crate) fn apply(&self, launch: &mut ProjectLaunch) {
        launch.args = Some(self.args.clone());
        if let Some(switches) = &self.switches {
            launch.switches = Some(switches.clone());
            launch.script_options = self.script_options;
        }
    }
}

#[derive(Default, Serialize, Deserialize)]
#[serde(default)]
pub(crate) struct ProjectLaunch {
    pub(crate) args: Option<String>,
    pub(crate) switches: Option<String>,
    pub(crate) script_options: Option<script_preset::Options>,
    pub(crate) selected_preset: Option<String>,
    pub(crate) preset_choice_confirmed: bool,
    /// Records a custom script accepted by an earlier build.
    pub(crate) confirmed_repo_script: Option<String>,
    pub(crate) graphics: Option<GraphicsSettings>,
    pub(crate) notes: String,
    /// Keep the game's own F1 settings for resolution, render scale and upscaler: the
    /// launcher then does not send those settings on each start (they would overwrite F1).
    #[serde(default)]
    pub(crate) keep_game_settings: bool,
    /// Add-ons turned on for this project, with what turning them off puts back (addons.rs).
    #[serde(default, skip_serializing_if = "std::collections::BTreeMap::is_empty")]
    pub(crate) addons: std::collections::BTreeMap<String, crate::addons::Applied>,
    /// Whether to show the console window on Play (`None`: follow `play` support).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) external_console: Option<bool>,
    /// Manual version/tag override shown in the library sidebar & Command Hub.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) version_override: Option<String>,
}

impl ProjectLaunch {
    pub(crate) fn has_confirmed_preset(&self) -> bool {
        self.preset_choice_confirmed
            || self.selected_preset.is_some()
            || self.confirmed_repo_script.is_some()
    }
}

#[derive(Clone, Copy, PartialEq, Serialize, Deserialize)]
pub(crate) struct GraphicsSettings {
    pub(crate) series_s: bool,
    pub(crate) render_scale: f32,
    pub(crate) fix_8gb: bool,
    pub(crate) bright_shadows: bool,
    pub(crate) fullscreen: bool,
    #[serde(default)]
    pub(crate) output: OutputResolution,
    #[serde(default)]
    pub(crate) memory: MemorySaver,
    /// A launch profile's options (launch_profile.rs): larp's frame rate, stream budget and
    /// intro videos. Other builds ignore them.
    #[serde(default)]
    pub(crate) runtime: crate::launch_profile::Options,
}

/// How hard the game is asked to give memory back (after VIctory-LITE's low-memory launcher by
/// vix0e0e, GPL-3.0, as KLBF Lab's "Memory Light" carries it). Each switch is set under both names
/// a fork may read it by: `VICTORY_` (VIctory-LITE and the forks with its code) and `KLBF_`
/// (KLBF Lab's port). A fork without them ignores them.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub(crate) enum MemorySaver {
    #[default]
    Normal,
    /// For 16 GB of RAM: idle memory given back sooner. Mostly against out-of-memory crashes.
    Light,
    /// For 8 GB of video memory too: also fewer slots and smaller texture uploads, and textures
    /// capped at 512 pixels (a softer picture).
    VeryLight,
}

impl MemorySaver {
    /// The switches, without a prefix ([`Self::lines`] adds both).
    pub(crate) fn switches(self) -> &'static [(&'static str, &'static str)] {
        // LITE's POOL_BLOCK_MB=4 is left out: KLBF Lab found Light crashing with it at the first
        // uploads on an RX 9070 XT.
        const LIGHT: &[(&str, &str)] = &[
            ("LIBRARY_IDLE_MS", "15000"),
            ("SNAPSHOT_POOL_MB", "128"),
            ("EXACT_TRIM", "1"),
            ("DSTORAGE_RAM_ACCOUNTING", "1"),
            ("SCRATCH_SPARE_MB", "32"),
            ("POOL_IDLE_BLOCKS", "2"),
            ("STAGING_SPARES", "2"),
            ("STAGING_PACK", "1"),
            ("TILE_IDLE_RELEASE", "1"),
            ("WINDOW_IDLE_MS", "2500"),
            ("SEND_SPARE_MB", "32"),
        ];
        const VERY_LIGHT: &[(&str, &str)] = &[
            ("LIBRARY_IDLE_MS", "15000"),
            ("SNAPSHOT_POOL_MB", "128"),
            ("EXACT_TRIM", "1"),
            ("DSTORAGE_RAM_ACCOUNTING", "1"),
            ("SCRATCH_SPARE_MB", "32"),
            ("POOL_IDLE_BLOCKS", "2"),
            ("STAGING_SPARES", "2"),
            ("STAGING_PACK", "1"),
            ("TILE_IDLE_RELEASE", "1"),
            ("WINDOW_IDLE_MS", "1500"),
            ("SEND_SPARE_MB", "16"),
            ("DYNAMIC_SLOTS", "262144"),
            ("TEXTURE_STAGE_MB", "64"),
            ("CARD_BUFFERS_MB", "128"),
            ("TEXTURE_MAX_DIM", "512"),
            ("TEXTURE_MAX_DIM_AUX", "256"),
            ("TEXTURE_PRESSURE_CAP", "1"),
            // The title buffers kept on the card (about 630 MB on an 8 GB card by default) stay in
            // the PC's memory instead: shaders read them over the bus, the card keeps the room.
            ("CARD_WINDOWS_MB", "0"),
        ];
        match self {
            Self::Normal => &[],
            Self::Light => LIGHT,
            Self::VeryLight => VERY_LIGHT,
        }
    }

    /// The switches as Launch options lines, each under both prefixes.
    pub(crate) fn lines(self) -> String {
        self.switches()
            .iter()
            .flat_map(|(name, value)| {
                crate::script_preset::SWITCH_PREFIXES
                    .iter()
                    .map(move |prefix| format!("\n{prefix}{name}={value}"))
            })
            .collect()
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
pub(crate) enum OutputResolution {
    #[default]
    Default,
    P720,
    P936,
    P1080,
    P1440,
    P2160,
    /// 16:9 at the main display's height, no wider than it: the whole height used, no stretching
    /// (5120x1440 gives 2560x1440). 1920x1080 when the display is not known.
    Screen,
}

impl OutputResolution {
    pub(crate) fn dimensions(self) -> Option<String> {
        match self {
            Self::Default => None,
            Self::P720 => Some("1280x720".into()),
            Self::P936 => Some("1664x936".into()),
            Self::P1080 => Some("1920x1080".into()),
            Self::P1440 => Some("2560x1440".into()),
            Self::P2160 => Some("3840x2160".into()),
            Self::Screen => {
                let (width, height) = screen_16_9(crate::platform::primary_screen());
                Some(format!("{width}x{height}"))
            }
        }
    }

    /// The output's height in pixels, `None` for the game's own.
    pub(crate) fn height(self) -> Option<u32> {
        let size = self.dimensions()?;
        size.split_once('x')?.1.parse().ok()
    }
}

/// A 16:9 size at the screen's height, no wider than the screen (KLBF Lab's choice for its
/// presets): 2560x1080 gives 1920x1080, 1920x1200 gives 1920x1080. No screen: 1920x1080.
pub(crate) fn screen_16_9(screen: Option<(u32, u32)>) -> (u32, u32) {
    let Some((width, height)) = screen.filter(|(w, h)| *w > 0 && *h > 0) else {
        return (1920, 1080);
    };
    let mut out = ((height as f64 * 16.0 / 9.0).round() as u32, height);
    if out.0 > width {
        out = (width, (width as f64 * 9.0 / 16.0).round() as u32);
    }
    // Even sizes: some upscalers refuse odd ones.
    (out.0 & !1, out.1 & !1)
}

#[cfg(test)]
#[test]
pub(crate) fn screen_output_fits_the_screen_height_at_16_9() {
    assert_eq!(screen_16_9(Some((1920, 1080))), (1920, 1080));
    assert_eq!(screen_16_9(Some((5120, 1440))), (2560, 1440));
    assert_eq!(screen_16_9(Some((3440, 1440))), (2560, 1440));
    assert_eq!(screen_16_9(Some((1920, 1200))), (1920, 1080));
    assert_eq!(screen_16_9(Some((1366, 768))), (1364, 768));
    assert_eq!(screen_16_9(None), (1920, 1080));
}

#[cfg(test)]
#[test]
pub(crate) fn the_memory_saver_sets_each_switch_under_both_names() {
    assert!(MemorySaver::Normal.lines().is_empty());
    let light = MemorySaver::Light.lines();
    assert!(light.contains("\nVICTORY_EXACT_TRIM=1") && light.contains("\nKLBF_EXACT_TRIM=1"));
    assert!(!light.contains("POOL_BLOCK_MB"));
    assert!(!light.contains("TEXTURE_MAX_DIM"));
    let very = MemorySaver::VeryLight.lines();
    assert!(
        very.contains("\nVICTORY_TEXTURE_MAX_DIM=512")
            && very.contains("\nKLBF_WINDOW_IDLE_MS=1500")
    );
    assert!(MemorySaver::Light < MemorySaver::VeryLight);
}

impl Saved {
    pub(crate) fn default_graphics(&self) -> GraphicsSettings {
        GraphicsSettings {
            series_s: self.series_s,
            render_scale: self.render_scale,
            fix_8gb: self.fix_8gb,
            bright_shadows: self.bright_shadows,
            fullscreen: self.fullscreen,
            output: self.output,
            memory: self.memory,
            runtime: self.runtime,
        }
    }

    pub(crate) fn set_default_graphics(&mut self, graphics: GraphicsSettings) {
        self.series_s = graphics.series_s;
        self.render_scale = graphics.render_scale;
        self.fix_8gb = graphics.fix_8gb;
        self.bright_shadows = graphics.bright_shadows;
        self.fullscreen = graphics.fullscreen;
        self.output = graphics.output;
        self.memory = graphics.memory;
        self.runtime = graphics.runtime;
    }

    pub(crate) fn graphics_for(&self, repo: &str) -> GraphicsSettings {
        self.project_launch
            .get(&project_key(repo))
            .and_then(|project| project.graphics)
            .unwrap_or_else(|| self.default_graphics())
    }

    pub(crate) fn launch_overrides(&self, repo: &str) -> (Vec<String>, String) {
        let graphics = self.graphics_for(repo);
        let project = self.project_launch.get(&project_key(repo));
        let args = project
            .and_then(|p| p.args.as_deref())
            .unwrap_or(&self.launch_args);
        let switches = project.and_then(|p| p.switches.as_deref());
        let mut extra = switches.map_or_else(|| self.extra_env.clone(), |_| String::new());
        if graphics.fix_8gb {
            extra.push_str("\nVICTORY_TEXTURE_DROP_MIPS=2\nVICTORY_NULL_COLOR=grey");
        }
        if graphics.bright_shadows {
            extra.push_str("\nVICTORY_AMBIENT=0.6");
        }
        extra.push_str(&graphics.memory.lines());
        if let Some(switches) = switches {
            extra.push('\n');
            extra.push_str(switches);
        }
        (split_args(args), extra)
    }

    /// Whether the project starts with the switches its own play script sets: its selected
    /// preset is one read from the project's scripts, and the player has not changed them.
    pub(crate) fn script_switches(&self, repo: &str) -> bool {
        let key = project_key(repo);
        let Some(launch) = self.project_launch.get(&key) else {
            return false;
        };
        let Some(name) = launch.selected_preset.as_deref() else {
            return false;
        };
        launch.switches.is_some()
            && self.launch_presets.iter().any(|preset| {
                preset.name == name
                    && preset.repo_script.is_some()
                    && preset.projects.contains(&key)
                    && preset.switches == launch.switches
            })
    }
}

#[cfg(test)]
#[test]
pub(crate) fn switches_from_the_projects_own_script_are_told_from_the_players() {
    let mut saved = Saved::default();
    let preset = LaunchPreset {
        name: "play".into(),
        args: String::new(),
        switches: Some("VICTORY_ASYNC_SUBMIT=1".into()),
        script_options: Some(script_preset::Options::default()),
        projects: Vec::new(),
        repo_script: Some("play".into()),
    };
    let mut launch = ProjectLaunch::default();
    presets::apply_to_profile(
        &mut saved.launch_presets,
        &mut launch,
        "owner/revictory",
        preset,
    )
    .unwrap();
    saved
        .project_launch
        .insert("owner/revictory".into(), launch);
    assert!(saved.script_switches("owner/revictory"));
    assert!(!saved.script_switches("owner/other"));
    // The player changed them: then they are the player's.
    saved
        .project_launch
        .get_mut("owner/revictory")
        .unwrap()
        .switches = Some("VICTORY_ASYNC_SUBMIT=1\nVICTORY_EXPERIMENT=1".into());
    assert!(!saved.script_switches("owner/revictory"));
}

#[cfg(test)]
#[test]
pub(crate) fn default_graphics_round_trip_and_respect_project_overrides() {
    // Settings written by older versions have no output field.
    let mut saved: Saved = serde_json::from_str(r#"{"fullscreen":true}"#).unwrap();
    assert_eq!(saved.default_graphics().output, OutputResolution::Default);
    assert!(saved.default_graphics().fullscreen);
    let mut graphics = saved.default_graphics();
    graphics.series_s = true;
    graphics.render_scale = 0.75;
    graphics.fix_8gb = true;
    graphics.bright_shadows = true;
    graphics.fullscreen = false;

    let mut local = graphics;
    local.output = OutputResolution::P720;
    saved.project_launch.insert(
        "owner/custom".into(),
        ProjectLaunch {
            graphics: Some(local),
            ..ProjectLaunch::default()
        },
    );

    for output in [
        OutputResolution::P720,
        OutputResolution::P936,
        OutputResolution::P1080,
        OutputResolution::P1440,
        OutputResolution::P2160,
        OutputResolution::Default,
    ] {
        graphics.output = output;
        saved.set_default_graphics(graphics);
        assert!(saved.default_graphics() == graphics);
        let json = serde_json::to_string(&saved).unwrap();
        saved = serde_json::from_str(&json).unwrap();
        assert!(saved.default_graphics() == graphics);
        assert!(saved.graphics_for("owner/inherited") == graphics);
        assert!(saved.graphics_for("Owner/Custom") == local);
    }

    saved
        .project_launch
        .get_mut("owner/custom")
        .unwrap()
        .graphics = None;
    assert!(saved.graphics_for("owner/custom") == graphics);
}

#[cfg(test)]
#[test]
pub(crate) fn the_game_program_must_start_like_a_windows_program() {
    let root = std::env::temp_dir().join(format!("vl-game-magic-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&root);
    std::fs::create_dir_all(&root).unwrap();
    assert!(
        game_program_problem(&root).is_none(),
        "a missing file is not this check's"
    );
    std::fs::write(root.join(EXE_NAME), b"PKzip archive").unwrap();
    let problem = game_program_problem(&root).expect("a zip under the game's name");
    assert!(problem.contains("not a Windows program"));
    std::fs::write(root.join(EXE_NAME), b"MZ\x90\x00").unwrap();
    assert!(game_program_problem(&root).is_none());
    std::fs::remove_dir_all(root).unwrap();
}

#[cfg(test)]
#[test]
pub(crate) fn keeping_the_game_settings_leaves_the_render_variables_unset() {
    let root = std::env::temp_dir().join(format!("vl-keep-f1-{}", std::process::id()));
    let mut launch = test_launch(root.clone());
    launch.series_s = true;
    launch.output = OutputResolution::P1080;
    let project = test_project();
    let names = |launch: &Launch| {
        let mut c = Command::new("victory");
        victory_env(&mut c, &project, launch);
        c.get_envs()
            .map(|(key, _)| key.to_string_lossy().into_owned())
            .collect::<Vec<_>>()
    };
    assert!(names(&launch)
        .iter()
        .any(|key| key == "VICTORY_RENDER_SCALE"));
    launch.keep_game_settings = true;
    let kept = names(&launch);
    assert!(!kept.iter().any(|key| key == "VICTORY_RENDER_SCALE"
        || key == "VICTORY_OUTPUT"
        || key == "VICTORY_OWN_UPSCALER"));
}

#[cfg(test)]
#[test]
pub(crate) fn a_repo_with_no_rust_source_says_so() {
    // A repo that ships only ready-made programs has no Cargo.toml to build.
    let root = std::env::temp_dir().join(format!("vl-no-cargo-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&root);
    std::fs::create_dir_all(&root).unwrap();
    std::fs::write(root.join("program.exe"), b"MZ").unwrap();
    let error = cargo_workspace(&root).unwrap_err();
    assert!(error.contains("no Rust source"), "{error}");
    std::fs::remove_dir_all(root).unwrap();
}

#[cfg(test)]
#[test]
pub(crate) fn a_chosen_branch_must_be_a_plain_git_branch_name() {
    for good in [
        "dev",
        "main",
        "feat/auto-vram",
        "release-1.2",
        "v2026.11.27",
    ] {
        assert!(valid_branch(good), "{good}");
    }
    for bad in [
        "", "-x", "a..b", "a//b", "/a", "a/", "a.lock", "a b", "a;rm", "a$b", "x.", "?",
    ] {
        assert!(!valid_branch(bad), "{bad}");
    }
}

#[cfg(test)]
#[test]
pub(crate) fn a_program_without_victory_symbols_is_not_a_victory_fork() {
    // RAZDA4A_XEN.exe exports D3D12SDKVersion and D3D12SDKPath and has a `run` command; a
    // program without them (or one that is not a program at all) is run as it always was.
    let root = std::env::temp_dir().join(format!("vl-fork-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&root);
    std::fs::create_dir_all(&root).unwrap();
    let plain = root.join("game.exe");
    std::fs::write(&plain, b"MZ\x90\x00 no symbols").unwrap();
    assert!(!is_victory_fork(&plain));
    let symbols = root.join("fork.exe");
    std::fs::write(&symbols, b"MZ\x90\x00D3D12SDKVersion\0D3D12SDKPath\0").unwrap();
    assert!(!is_victory_fork(&symbols));
    std::fs::remove_dir_all(root).unwrap();
}

#[cfg(test)]
#[test]
pub(crate) fn project_launch_overrides_are_independent_and_can_be_empty() {
    let mut saved = Saved {
        launch_args: "--strict".into(),
        extra_env: "VICTORY_GLOBAL=1".into(),
        ..Saved::default()
    };
    saved.project_launch.insert(
        "owner/test".into(),
        ProjectLaunch {
            args: Some(String::new()),
            switches: None,
            ..ProjectLaunch::default()
        },
    );
    assert_eq!(
        saved.launch_overrides("Owner/Test"),
        (Vec::new(), "VICTORY_GLOBAL=1".into())
    );
    saved.project_launch.get_mut("owner/test").unwrap().switches = Some("VICTORY_LOCAL=1".into());
    assert_eq!(
        saved.launch_overrides("owner/test"),
        (Vec::new(), "\nVICTORY_LOCAL=1".into())
    );
    assert_eq!(
        saved.launch_overrides("owner/other"),
        (vec!["--strict".into()], "VICTORY_GLOBAL=1".into())
    );
    let mut graphics = saved.default_graphics();
    graphics.series_s = true;
    graphics.render_scale = 0.5;
    graphics.fix_8gb = true;
    graphics.fullscreen = true;
    saved.project_launch.get_mut("owner/test").unwrap().graphics = Some(graphics);
    assert!(saved.graphics_for("Owner/Test").fullscreen);
    assert!(!saved.graphics_for("owner/other").fullscreen);
    assert!(saved
        .launch_overrides("owner/test")
        .1
        .contains("VICTORY_TEXTURE_DROP_MIPS=2"));
    assert!(!saved
        .launch_overrides("owner/other")
        .1
        .contains("VICTORY_TEXTURE_DROP_MIPS"));
}
