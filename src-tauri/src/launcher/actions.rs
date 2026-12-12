//! Everything the window can ask the launcher to do. Each action answers
//! with a value (often nothing) or a message for the player when it can't.

use super::presets::{self, PlayPresetPicker};
use super::*;
use crate::addons;
use crate::i18n::localize;
use crate::save_zip;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub(crate) enum Action {
    Select {
        repo: Option<String>,
    },
    RefreshProjects,
    /// The PortWatch VI community data (its main bar and race), as JSON.
    PortStatus,
    /// Sets NVIDIA's shader heap for the project's program (`larp.exe nv-profile --mb 2048`).
    LarpNvProfile {
        repo: String,
    },
    /// Reads one of Larp's own files (`controls.ini`, `menu_style.ini`) from its package.
    ReadLarpFile {
        repo: String,
        name: String,
    },
    /// Writes one of Larp's own files (`controls.ini`, `menu_style.ini`) in its package.
    WriteLarpFile {
        repo: String,
        name: String,
        text: String,
    },
    /// Copies Larp's own files from an older Larp folder, keeping the ones already there.
    ImportLarpFiles {
        repo: String,
        source_path: String,
    },
    /// The displays this PC has, to move the game window onto one.
    GameMonitors,
    /// Moves the running game's window onto the display at (`x`, `y`).
    MoveGameToMonitor {
        x: i32,
        y: i32,
    },
    ResetPersonalFps {
        repo: String,
    },
    SetIncludeExact60Fps {
        include: bool,
    },
    SetGpuFilter {
        value: usize,
    },
    SetListOptions {
        show_nuked: bool,
        sort: usize,
        tier: usize,
    },
    SetSpec {
        ram_gb: Option<f64>,
        vram_gb: Option<f64>,
    },
    Report {
        repo: String,
    },
    /// The plain-text diagnostic summary for a bug report (report.rs).
    DiagnosticSummary {
        repo: String,
    },
    /// Settings › Developer: what the launcher runs on, as name/value pairs.
    EnvironmentInfo,
    /// Settings › Developer: a full diagnostic report as text, cleaned of private text.
    DiagnosticReport,
    /// Settings › Developer: the same report, written to `path`.
    SaveDiagnosticReport {
        path: String,
    },
    /// Settings › Developer: tries `proxy` (empty: none) on `url`, answering its code and time.
    TestProxy {
        proxy: String,
        url: Option<String>,
    },
    /// Settings › Developer: writes the settings to `path`.
    ExportSettings {
        path: String,
    },
    /// Settings › Developer: applies a settings file, keeping builds and play stats.
    ImportSettings {
        path: String,
    },
    /// Settings › Developer: every preference back to its default, keeping builds and play stats.
    ResetSettings,
    /// Settings › Developer: clears the caches that can be rebuilt (update notes, shaders).
    ClearCaches,
    OpenLink {
        url: String,
    },
    CheckRepo {
        repo: String,
    },
    /// Install, update or reinstall.
    Install {
        repo: String,
    },
    Later {
        repo: String,
        remote: String,
    },
    /// The same job for several projects, one after another (bulk.rs).
    StartBulk {
        kind: super::bulk::BulkKind,
        repos: Vec<String>,
    },
    /// Drops the projects still waiting; after the end, drops the summary.
    StopBulk,
    /// Moves a project waiting in the queue one place up (sooner) or down.
    MoveQueued {
        repo: String,
        up: bool,
    },
    /// Takes a project out of the queue before it starts.
    Unqueue {
        repo: String,
    },
    /// Play on open is done with: its countdown was cancelled, or the game was started.
    CancelAutoplay,
    /// Adds a project to the favourites, or takes it off.
    SetFavorite {
        repo: String,
        on: bool,
    },
    /// Adds a project to the watched ones, or takes it off.
    SetWatched {
        repo: String,
        on: bool,
    },
    /// The first step of Play: answers what to ask before the game starts.
    Play {
        repo: String,
        #[serde(default)]
        safe: bool,
    },
    /// A launch preset picked (or none: the current settings), then on to the saves.
    ConfirmPreset {
        repo: String,
        index: Option<usize>,
        #[serde(default)]
        safe: bool,
    },
    StartWithSave {
        repo: String,
        choice: SaveChoice,
        #[serde(default)]
        safe: bool,
    },
    Warm {
        repo: String,
    },
    /// Open the project's own launcher (Vesper's VesperLauncher), fetching it first if needed.
    OpenOwnLauncher {
        repo: String,
    },
    /// Run one of Darner's own download commands on a Darner build: `get-dlss` or `get-fsr`.
    DarnerTool {
        repo: String,
        command: String,
    },
    /// Check the installed build for known problems, fix what can be fixed and verify it.
    Fix {
        repo: String,
    },
    /// The player's opt-in: delete the project's shader cache and check it is empty.
    ClearShaderCache {
        repo: String,
    },
    /// Swap the installed build with the one before the last update.
    Rollback {
        repo: String,
    },
    /// Install a version from the Changes tab's list (versions.rs).
    InstallVersion {
        repo: String,
        version: String,
    },
    /// Show the warning before an update (false: from now on, not again).
    SetUpdateWarning {
        show: bool,
    },
    /// Turns the keyboard-as-controller keys on or off (controller_keys.rs).
    SetControllerKeys {
        on: bool,
    },
    /// Turns the PS4/PS5 controller bridge on or off (pad_bridge.rs). On applies at the next
    /// Play; off takes the bridge away from every project at once.
    SetPsPads {
        on: bool,
    },
    /// Gives a controller control another key; `key` None goes back to the layer's own.
    SetControllerKey {
        control: String,
        key: Option<u16>,
    },
    /// Let AI agents help with builds (off by default; turning it on needs the "agent-access" warning first).
    SetSaveProtection {
        enabled: bool,
    },
    SetAgentAccess {
        enabled: bool,
    },
    /// Developer mode's "Run in console": one start of an installed build the way Play does it,
    /// with its command saved as a script and its output kept live (dev_run.rs).
    DevRun {
        repo: String,
    },
    /// Developer mode's test harness (harness.rs): one run of an installed build under a
    /// scenario, its verdict written to `logs/harness/`. Needs the harness on.
    HarnessRun {
        repo: String,
        scenario: String,
        /// Minutes to run instead of the scenario's timeout (a soak's length).
        #[serde(default)]
        minutes: Option<u32>,
    },
    /// The test harness scenarios a project can run, and the scenario files that were skipped.
    HarnessScenarios {
        repo: String,
    },
    /// The newest test harness verdicts (`last`, 10 by default) of a project, or of all of them.
    HarnessResults {
        #[serde(default)]
        repo: Option<String>,
        #[serde(default)]
        last: Option<usize>,
    },
    /// Opens one verdict file, by its name in `logs/harness/`.
    HarnessOpen {
        file: String,
    },
    /// Settings › Developer › Test harness: on or off.
    SetHarness {
        on: bool,
    },
    /// Developer mode: what builds need around them on this PC, and the libraries a build's
    /// program links (runtime_deps.rs). Returns the report.
    RuntimeDeps {
        #[serde(default)]
        repo: Option<String>,
    },
    /// Settings › Developer › Tools: installs a recommended or optional tool (dev_tools.rs).
    /// Only in Developer mode.
    InstallDevTool {
        id: String,
    },
    /// Settings › Developer › Tools: opens a tool's page from the catalog.
    OpenDevToolPage {
        id: String,
    },
    /// Settings › Developer › AI agents: copies the agent kit's Claude Code skill to
    /// `~/.claude/skills/palmetto` (dev_kit.rs). Only in Developer mode. Returns the folder.
    InstallAgentSkill,
    /// Settings › Developer › Agent runner (agent_runner.rs): its switch, and which agent runs.
    SetAgentRunner {
        #[serde(default)]
        on: Option<bool>,
        #[serde(default)]
        agent: Option<String>,
        /// Approve every changing step without asking (the window shows the "agent-auto-approve"
        /// warning before each turn on). Needs agent access.
        #[serde(default)]
        auto_approve: Option<bool>,
    },
    /// Starts the chosen agent on a project's clone with the player's description of the
    /// problem. One run at a time; needs Developer mode, agent access and the runner on.
    AgentStart {
        repo: String,
        prompt: String,
    },
    /// Stops the agent's run: the agent and every program it started.
    AgentStop,
    /// The player's answer to a changing step the agent asked for (its MCP request).
    AgentApprove {
        id: String,
        approved: bool,
    },
    /// Settings › Developer: Developer mode and its options. Turning Developer mode on needs the
    /// "dev-mode" warning first; turning it off turns agent access off too.
    SetDeveloper {
        #[serde(default)]
        developer_mode: Option<bool>,
        #[serde(default)]
        keep_log_history: Option<bool>,
        #[serde(default)]
        verbose_builds: Option<bool>,
        #[serde(default)]
        diagnostics_builds: Option<bool>,
        #[serde(default)]
        review_before_build: Option<bool>,
    },
    /// The community benchmark's issue for one recorded session (bench.rs): the payload and
    /// the link. Nothing is sent; the window opens the link.
    BenchShare {
        repo: String,
        at: u64,
        log: bool,
    },
    /// Saves the session's Play log, scrubbed, to drag into the issue, and shows it. Only the
    /// newest session (`at`) has one.
    BenchSaveLog {
        repo: String,
        at: u64,
    },
    /// "Players with a card like yours" for a project, from the published aggregate.
    BenchCommunity {
        repo: String,
    },
    /// No question when a session ends.
    SetNeverAskShare {
        value: bool,
    },
    /// The player accepted one of the responsibility warnings (only the known ids are kept).
    Acknowledge {
        id: String,
    },
    /// The player trusts this project's author: asked once per project, before its first install.
    TrustProject {
        repo: String,
    },
    Uninstall {
        repo: String,
    },
    /// Disk use per project and in total, for the Storage section of Settings.
    StorageScan,
    /// "Get NVIDIA's files": downloads and checks NVIDIA's Streamline files for DLSS (only on the player's press).
    GetNvidiaFiles,
    /// Sets (or clears, with none) the FSR upscaler DLL the title's FidelityFX path uses.
    SetFsrDll {
        path: Option<String>,
    },
    /// Windows builds on a Mac: the runner, and DLSS through MetalFX (runner.rs).
    SetMacRunner {
        runner: crate::runner::Choice,
    },
    /// Deletes a project's shader cache. Its saves and sources stay.
    ClearCache {
        repo: String,
    },
    /// Deletes the build kept for rollback, if there is one.
    ClearPrevious {
        repo: String,
    },
    /// Keeps the newest `keep` automatic checkpoints; 0 removes them all. Favourites stay.
    PruneCheckpoints {
        keep: usize,
    },
    /// Back to a first start: the workspace, cache, shared saves and settings are deleted.
    ResetEverything,
    Stop,
    RemoveCustom {
        repo: String,
    },
    RenameCustom {
        repo: String,
        name: String,
    },
    UpdateCustom {
        repo: String,
        name: String,
        path: Option<String>,
        home_url: Option<String>,
        gpu: Vec<String>,
        summary: String,
        #[serde(default)]
        version: Option<String>,
        #[serde(default)]
        fps: Option<f64>,
        #[serde(default)]
        render: Option<f64>,
        #[serde(default)]
        verified: Option<bool>,
        #[serde(default)]
        image: Option<String>,
        #[serde(default)]
        engine: Option<String>,
        #[serde(default)]
        settings_path: Option<String>,
    },
    SetHidden {
        repo: String,
        value: bool,
    },
    SetShowHidden {
        value: bool,
    },
    /// The build's kind, from the "général" tab: `larp`, `larpcity`, `vodka`, `cnf` or `darner`.
    SetBuildEngine {
        repo: String,
        engine: Option<String>,
    },
    ReplaceLocalExe {
        repo: String,
        file_path: String,
    },
    ExportProfile {
        repo: String,
        dest_zip: String,
    },
    ImportProfile {
        repo: String,
        src_zip: String,
    },
    CheckLocalRuntime {
        repo: String,
    },
    /// The Vodka build's `launcher-config.json`, read the way Vodka reads it: beside `vodka.exe`
    /// (or the game), with every missing field filled from Vodka's own defaults.
    ReadVodkaConfig {
        repo: String,
    },
    /// Writes one field of the Vodka build's config, creating the file with Vodka's defaults
    /// when the build never ran its own launcher.
    WriteVodkaConfig {
        repo: String,
        key: String,
        value: String,
    },
    /// The runtimes Vodka installs (its Runtimes tab), with what the build has of each now.
    VodkaRuntimes {
        repo: String,
    },
    /// Installs one of them (or every missing one when `id` is absent), verified before it lands.
    InstallVodkaRuntime {
        repo: String,
        id: Option<String>,
    },
    ImportStandaloneSaves {
        repo: String,
        source_path: String,
    },
    AddRepoLink {
        link: String,
    },
    ScanLocalFolder {
        path: String,
    },
    ImportLocalProjects {
        items: Vec<LocalImportItem>,
    },
    ProjectFiles {
        repo: String,
    },
    /// A build added by link: takes its description, picture and site from its repository's
    /// page (GitHub or a Gitea/Forgejo host), when they are not set yet.
    FetchRepoInfo {
        repo: String,
    },
    ReadProjectFile {
        repo: String,
        rel_path: String,
    },
    RunProjectScript {
        repo: String,
        rel_path: String,
    },
    InstallSdk {
        repo: String,
        kind: String,
    },
    /// Adds a download link (download.rs) and installs it: `file` is the file chosen in the
    /// dialog (its manifest key or name), `name` the name the link gives.
    AddDownload {
        link: String,
        #[serde(default)]
        file: Option<String>,
        #[serde(default)]
        name: Option<String>,
    },
    ImportBuildZip {
        path: String,
    },
    DismissImportError,
    InstallTools,
    SetGameDir {
        path: String,
    },
    FindGameFiles,
    SetSettings {
        patch: SettingsPatch,
    },
    SetDefaultGraphics {
        graphics: GraphicsSettings,
    },
    SetProjectGraphics {
        repo: String,
        graphics: Option<GraphicsSettings>,
    },
    /// Keeps the game's own F1 settings for resolution, render scale and upscaler (see launcher.rs).
    SetProjectKeepGameSettings {
        repo: String,
        value: bool,
    },
    SetKeepGameSettings {
        repo: String,
        value: bool,
    },
    SetExternalConsole {
        repo: String,
        enabled: Option<bool>,
    },
    InspectRuntime,
    ReadVictoryLog {
        path: String,
    },
    ResetVictorySettings,
    InspectVictoryHome,
    SaveVictorySettings {
        text: String,
    },
    SaveVictoryBindings {
        text: String,
    },
    ClearVictoryCache,
    DeployToGameDir {
        repo: String,
    },
    SetProjectArgs {
        repo: String,
        value: Option<String>,
    },
    /// The branch a git project is built from; `None` goes back to the feed's branch.
    SetProjectBranch {
        repo: String,
        value: Option<String>,
    },
    /// Another git repo a build's updates come from (a fork); `None` goes back to its own.
    SetUpdateSource {
        repo: String,
        url: Option<String>,
    },
    SetProjectSwitches {
        repo: String,
        value: Option<String>,
    },
    /// The player pressed Apply on a piece of advice: sets its one switch on the project.
    ApplyAdvice {
        repo: String,
        id: String,
    },
    /// The add-ons the player can turn on for a project, with whether each is on and
    /// whether its patches were made for this project.
    Addons {
        repo: String,
    },
    /// Turns an add-on on or off for a project. Turning on needs `confirmed`.
    AddonSet {
        repo: String,
        id: String,
        on: bool,
        #[serde(default)]
        confirmed: bool,
    },
    SetScriptOption {
        repo: String,
        option: String,
        enabled: bool,
    },
    SetProjectNotes {
        repo: String,
        notes: String,
    },
    SavePreset {
        repo: String,
        name: String,
        include_switches: bool,
    },
    ApplyPreset {
        repo: String,
        name: Option<String>,
    },
    DeletePreset {
        repo: String,
        name: String,
    },
    ImportPresetFile {
        repo: String,
        path: String,
    },
    ImportPresetText {
        repo: String,
        text: String,
    },
    ExportPreset {
        name: String,
        path: String,
    },
    PresetText {
        name: String,
    },
    DetectedPreset {
        repo: String,
    },
    ChooseInstallDir {
        path: String,
    },
    UseDefaultInstallDir,
    /// Settings: Shader cache folder. Each build keeps its own folder inside.
    ChooseCacheDir {
        path: String,
    },
    UseDefaultCacheDir,
    /// Settings: Saves folder, shared by every build.
    ChooseSavesDir {
        path: String,
    },
    UseDefaultSavesDir,
    /// The answer to "move the installed projects?": "move", "keep" or "cancel".
    ConfirmMove {
        answer: String,
    },
    Open {
        what: String,
        repo: Option<String>,
    },
    ExportLog {
        path: String,
        repo: Option<String>,
    },
    /// Writes the player's own text (a session record) to a file they chose.
    ExportText {
        path: String,
        text: String,
    },
    CheckUpdate,
    DownloadUpdate,
    RestartToUpdate,
    /// Swaps the launcher's window for the update screen, which downloads the update and restarts.
    UpdateNow,
    /// Leaves the update screen for the launcher's window; a download goes on in the background.
    LeaveUpdate,
    SavesList {
        repo: String,
    },
    Checkpoint {
        name: String,
        source: String,
    },
    ImportSaveZip {
        path: String,
    },
    BundledSavesList,
    ImportBundledSave {
        id: String,
    },
    /// Lists the slots of an Xbox connected-storage folder the player chose (save_wgs.rs).
    SaveWgsScan {
        repo: String,
        folder: String,
    },
    /// Imports those slots into the build's active save, after a backup (`at`: its time).
    SaveWgsImport {
        repo: String,
        folder: String,
        names: Vec<String>,
        at: Option<u64>,
    },
    SaveBackups {
        repo: String,
    },
    SaveRestore {
        repo: String,
        id: String,
        at: Option<u64>,
    },
    /// The saves another launcher keeps (save_transfer.rs), or the ones in a folder the player
    /// picked.
    SaveTransferScan {
        repo: String,
        folder: Option<String>,
    },
    /// Copies the saves in a source's title folder into the build's active save, after a
    /// backup (`at`: its time).
    SaveTransferImport {
        repo: String,
        path: String,
        at: Option<u64>,
    },
    /// The slots of the build's active save.
    SaveSlots {
        repo: String,
    },
    /// Gives a slot of the build's active save another name, after a backup.
    SaveRename {
        repo: String,
        slot: String,
        name: String,
        at: Option<u64>,
    },
    /// The picture a slot keeps, as a `data:` address, or null.
    SavePicture {
        repo: String,
        slot: String,
    },
    /// Copies a DLL/ASI into a runtime's mods folder (mods.rs), on.
    ModAdd {
        path: String,
        #[serde(default)]
        runtime: Option<String>,
    },
    /// Turns a mod in the mods folder on or off, by its name there (`x.dll` or `x.dll.off`).
    ModSetOn {
        entry: String,
        on: bool,
        #[serde(default)]
        runtime: Option<String>,
    },
    /// Deletes a mod from the mods folder, by its name there.
    ModRemove {
        entry: String,
        #[serde(default)]
        runtime: Option<String>,
    },
    /// ReShade (reshade.rs): looks up reshade.me's newest version and ReShade's package list,
    /// once a start, or again when `again`.
    ReshadeCheck {
        #[serde(default)]
        again: bool,
    },
    /// Installs ReShade beside a larp build's program, or updates it to the newest.
    ReshadeInstall {
        repo: String,
    },
    ReshadeSetOn {
        repo: String,
        on: bool,
    },
    /// Takes out every file the launcher put there for ReShade.
    ReshadeRemove {
        repo: String,
    },
    ReshadePackage {
        repo: String,
        name: String,
        on: bool,
    },
    ReshadeLook {
        repo: String,
        look: String,
    },
    /// Copies missing mod DLLs/ASIs into `runtime` from the other local runtimes.
    ModSync {
        runtime: String,
    },
    /// Copies mods from `from` runtime to `to` runtime.
    ModCopyTo {
        from: String,
        to: String,
    },
    /// Sets the mod load priority order (earliest entry wins on overlapping files).
    SetModOrder {
        order: Vec<String>,
    },
    /// Checks enabled mods and ScriptHook VI compatibility for `repo`.
    CheckModConflicts {
        repo: String,
    },
    /// Sets the in-game overlay hotkey (default "F8").
    SetOverlayHotkey {
        hotkey: String,
    },
    /// Configures Discord Rich Presence.
    SetDiscordRpc {
        enabled: bool,
        show_build: bool,
    },
    /// Reads `<runtime>/mods/<mod_id>.cfg`.
    GetModConfig {
        mod_id: String,
        #[serde(default)]
        runtime: Option<String>,
    },
    /// Writes `<runtime>/mods/<mod_id>.cfg`.
    SetModConfig {
        mod_id: String,
        values: std::collections::BTreeMap<String, String>,
        #[serde(default)]
        runtime: Option<String>,
    },
    /// Downloads and installs a modding framework (`viper` or `scripthook-vi`).
    InstallModFramework {
        framework: String,
        #[serde(default)]
        repo: Option<String>,
    },
    /// Downloads a runner tool (`mfg-unlocker` or `worldsmith-trainer`) into the mods folder
    /// of `runtime` (victory, darner or larp).
    InstallRunnerTool {
        tool: String,
        #[serde(default)]
        runtime: Option<String>,
    },
    /// Sends a line of text to the running foreground process's stdin.
    SendJobInput {
        text: String,
    },
    /// The Mods page: the mod catalog (mod_catalog.rs), asked for again when `refresh`.
    ModCatalog {
        #[serde(default)]
        refresh: bool,
    },
    /// The Mods page's Vice Mods VI panel (vice_mods.rs): the app, where the player stands with
    /// it, and the installed builds with their presets.
    ViceMods {
        #[serde(default)]
        refresh: bool,
    },
    /// Downloads and starts Vice Mods VI's setup (after the player agreed).
    ViceModsInstall,
    /// Opens Vice Mods VI.
    ViceModsOpen,
    /// Sends a link to Vice Mods VI (`vicemods://`, vicemods_bridge.rs).
    ViceModsSend {
        link: crate::vicemods_bridge::Link,
    },
    /// The preset a build plays with (None: clean Play).
    ViceModsPreset {
        repo: String,
        preset: Option<String>,
    },
    /// Opens the folder Vice Mods VI deploys this build's mods into.
    ViceModsFolder {
        repo: String,
    },
    ExportSave {
        source: String,
        path: String,
    },
    DeleteSave {
        path: String,
    },
    /// The player agreed to the legal notice.
    AcceptNotice,
    /// The window's language: a tag ("en", "ja", "zh-CN"), or none to follow the system.
    SetLanguage {
        language: Option<String>,
    },
    /// The system's languages in order of preference (the window's `navigator.languages`).
    SetSystemLanguages {
        languages: Vec<String>,
    },
}

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub(crate) enum SaveChoice {
    Continue,
    Fresh,
    Copy { path: String },
}

#[derive(Deserialize, Default)]
#[serde(default)]
pub(crate) struct SettingsPatch {
    proxy_url: Option<String>,
    warm_before_play: Option<bool>,
    #[serde(alias = "auto_play")]
    play_on_open: Option<bool>,
    warm_pipelines: Option<bool>,
    ingame_bar: Option<bool>,
    launch_args: Option<String>,
    extra_env: Option<String>,
    auto_update: Option<bool>,
    auto_checkpoint: Option<bool>,
    checkpoint_keep: Option<usize>,
}

/// What an action may ask of the window itself.
pub(crate) enum Outcome {
    Value(Value),
    /// The update is in place: close so the new version runs.
    Exit,
    /// Swap the launcher's window for the update screen.
    OpenUpdateScreen,
    /// Swap the update screen back for the launcher's window.
    CloseUpdateScreen,
}

impl App {
    pub(crate) fn act(&mut self, action: Action) -> Result<Outcome, String> {
        let ctx = self.ctx.clone();
        // A job writes to the install, cache and saves folders: none starts while one of their
        // drives is unplugged (an external SSD), whatever else the job checks.
        let starts_job = matches!(
            action,
            Action::Install { .. }
                | Action::StartBulk { .. }
                | Action::Play { .. }
                | Action::ConfirmPreset { .. }
                | Action::StartWithSave { .. }
                | Action::Warm { .. }
                | Action::Fix { .. }
                | Action::ClearShaderCache { .. }
                | Action::Rollback { .. }
                | Action::InstallVersion { .. }
                | Action::DevRun { .. }
                | Action::HarnessRun { .. }
        );
        if starts_job {
            if let Some(why) = self.saved.offline_block() {
                return Err(why);
            }
        }
        let value = match action {
            Action::Select { repo } => {
                self.saved.selected = repo;
                Value::Null
            }
            Action::RefreshProjects => {
                self.refresh_projects(&ctx);
                Value::Null
            }
            Action::ResetPersonalFps { repo } => {
                self.project(&repo)?;
                self.saved.play_stats.reset_fps(&project_key(&repo));
                Value::Null
            }
            Action::SetIncludeExact60Fps { include } => {
                self.saved.include_exact_60_fps = include;
                Value::Null
            }
            Action::SetGpuFilter { value } => {
                self.saved.gpu_filter = value.min(2);
                Value::Null
            }
            Action::OpenLink { url } => {
                open_link(&url)?;
                Value::Null
            }
            Action::Report { repo } => {
                // Nothing is sent: the report is text, and the links open GitHub's issue form.
                let p = self.project(&repo)?;
                let (stage, log) = {
                    self.project_job(&repo)
                        .map(|job| {
                            let job = job.lock().unwrap();
                            (job.stage.clone(), job.log.clone())
                        })
                        .unwrap_or_default()
                };
                let system = self.system.lock().unwrap().clone().unwrap_or_default();
                let report = crate::report::make(&crate::report::Facts {
                    project: &p.name,
                    repo: &p.repo,
                    stage: &stage,
                    log: &log,
                    gpus: system.gpus.iter().map(|g| g.name.clone()).collect(),
                    cpu: system.cpu.clone(),
                    ram_gb: system.ram_gb,
                    private: self.private_text(),
                });
                serde_json::to_value(report).map_err(|error| error.to_string())?
            }
            Action::DiagnosticSummary { repo } => {
                // Nothing is probed here: only what the launcher already knows, and the
                // project's last job log (already scrubbed when it was written).
                let p = self.project(&repo)?;
                let system = self.system.lock().unwrap().clone().unwrap_or_default();
                let (_, switches) = self.saved.launch_overrides(&p.repo);
                let text = crate::report::diagnostic_summary(&crate::report::SummaryFacts {
                    launcher_version: env!("CARGO_PKG_VERSION"),
                    project: &p.name,
                    slug: &slug(&p.repo),
                    commit: std::fs::read_to_string(built_file(&p.repo))
                        .ok()
                        .map(|commit| commit.trim().to_string())
                        .filter(|commit| !commit.is_empty()),
                    switches: &switches,
                    gpus: system.gpus.clone(),
                    ram_gb: system.ram_gb,
                    log_tail: crate::job_log::read_tail(&workspace(), &slug(&p.repo), 200),
                    private: self.private_text(),
                });
                serde_json::to_value(text).map_err(|error| error.to_string())?
            }
            Action::EnvironmentInfo => {
                let system = self.system.lock().unwrap().clone().unwrap_or_default();
                json!({
                    "launcher": env!("CARGO_PKG_VERSION"),
                    "profile": if cfg!(debug_assertions) { "debug" } else { "release" },
                    "system": format!("{} {}", std::env::consts::OS, std::env::consts::ARCH),
                    "osVersion": system.os_version.clone().unwrap_or_default(),
                    "cpu": system.cpu.clone().unwrap_or_default(),
                    "gpu": system.gpus.iter().map(|gpu| gpu.name.clone()).collect::<Vec<_>>().join(", "),
                    "ram": system.ram_gb.map(|gb| format!("{gb:.0} GB")).unwrap_or_default(),
                    "webview2": crate::platform::webview2_version(),
                    "node": program_version("node", &["--version"]),
                    "pnpm": program_version("pnpm", &["--version"]),
                    "rustc": program_version("rustc", &["--version"]),
                    "cargo": program_version("cargo", &["--version"]),
                })
            }
            Action::DiagnosticReport => Value::String(self.diagnostic_report()),
            Action::SaveDiagnosticReport { path } => {
                std::fs::write(&path, self.diagnostic_report())
                    .map_err(|error| format!("Could not write {path}: {error}"))?;
                json!(path)
            }
            Action::TestProxy { proxy, url } => {
                let url = url
                    .map(|url| url.trim().to_owned())
                    .filter(|url| !url.is_empty())
                    .unwrap_or_else(|| "https://github.com".into());
                if !(url.starts_with("http://") || url.starts_with("https://")) {
                    return Err(msg_str!("Only http and https links can be tried.").into());
                }
                let mut builder = ureq::AgentBuilder::new()
                    .timeout_connect(std::time::Duration::from_secs(6))
                    .timeout_read(std::time::Duration::from_secs(10))
                    .user_agent(crate::brand::USER_AGENT);
                let proxy = proxy.trim();
                if !proxy.is_empty() {
                    if !crate::proxy::valid(proxy) {
                        return Err(msg_str!("Enter http://host:port.").into());
                    }
                    builder =
                        builder.proxy(ureq::Proxy::new(proxy).map_err(|error| error.to_string())?);
                }
                let agent = builder.build();
                let started = std::time::Instant::now();
                let answer = agent.get(&url).call();
                let ms = started.elapsed().as_millis() as u64;
                match answer {
                    Ok(response) => json!({ "ok": true, "status": response.status(), "ms": ms }),
                    Err(ureq::Error::Status(code, _)) => {
                        json!({ "ok": false, "status": code, "ms": ms })
                    }
                    Err(error) => json!({
                        "ok": false,
                        "status": serde_json::Value::Null,
                        "ms": ms,
                        "error": error.to_string(),
                    }),
                }
            }
            Action::ExportSettings { path } => {
                let text = serde_json::to_string_pretty(&self.saved)
                    .map_err(|error| format!("Could not write the settings: {error}"))?;
                std::fs::write(&path, text)
                    .map_err(|error| format!("Could not write {path}: {error}"))?;
                json!(path)
            }
            Action::ImportSettings { path } => {
                let text = std::fs::read_to_string(&path)
                    .map_err(|error| format!("Could not read {path}: {error}"))?;
                let mut next: Saved = serde_json::from_str(&text)
                    .map_err(|error| format!("That is not a settings file: {error}"))?;
                // Builds, their kept copies and play stats are not "settings": they stay.
                next.custom = self.saved.custom.clone();
                next.kept = self.saved.kept.clone();
                next.play_stats = self.saved.play_stats.clone();
                self.saved = next;
                Value::Null
            }
            Action::ResetSettings => {
                // Builds, their kept copies and play stats are not "settings": they stay.
                self.saved = Saved {
                    custom: self.saved.custom.clone(),
                    kept: self.saved.kept.clone(),
                    play_stats: self.saved.play_stats.clone(),
                    ..Saved::default()
                };
                Value::Null
            }
            Action::ClearCaches => {
                if self.job_running().0 {
                    return Err(msg_str!("Wait for the current job to finish.").into());
                }
                let root = cache_root();
                if root.exists() {
                    std::fs::remove_dir_all(&root).map_err(|error| {
                        format!(
                            "Could not clear the shader cache at {}: {error}",
                            root.display()
                        )
                    })?;
                }
                crate::update_notes::clear_cache();
                Value::Null
            }
            Action::SetListOptions {
                show_nuked,
                sort,
                tier,
            } => {
                self.saved.show_nuked = show_nuked;
                self.saved.list_sort = sort.min(5);
                self.saved.list_tier = tier.min(2);
                Value::Null
            }
            Action::SetSpec { ram_gb, vram_gb } => {
                // Only plausible amounts are kept; anything else goes back to what the launcher found.
                let keep = |v: Option<f64>| v.filter(|g| g.is_finite() && *g > 0.0 && *g <= 1024.0);
                self.saved.spec_ram_gb = keep(ram_gb);
                self.saved.spec_vram_gb = keep(vram_gb);
                Value::Null
            }
            Action::CheckRepo { repo } => {
                let p = self.project(&repo)?;
                self.check_repo(&ctx, &p);
                Value::Null
            }
            Action::Install { repo } => {
                let p = self.project(&repo)?;
                if self.bulk.as_ref().is_some_and(|bulk| bulk.holds(&p.repo)) {
                    // Already waiting (or at work): pressing again changes nothing.
                    return Ok(Outcome::Value(Value::Null));
                }
                if self.should_queue(&p) {
                    install_allowed(&self.saved, &p)?;
                    let kind = if self.installed_on_disk(&p) {
                        super::bulk::BulkKind::Update
                    } else {
                        super::bulk::BulkKind::Install
                    };
                    self.enqueue_build(p.repo, kind);
                } else {
                    self.start_install(p)?;
                }
                Value::Null
            }
            Action::Later { repo, remote } => {
                self.saved.later.retain(|(r, _)| r != &repo);
                self.saved.later.push((repo, remote));
                Value::Null
            }
            Action::StartBulk { kind, repos } => {
                self.start_bulk(kind, repos)?;
                Value::Null
            }
            Action::StopBulk => {
                self.stop_bulk();
                Value::Null
            }
            Action::MoveQueued { repo, up } => {
                if !self
                    .bulk
                    .as_mut()
                    .is_some_and(|bulk| bulk.move_waiting(&repo, up))
                {
                    return Err(msg_str!("It is not waiting in the queue.").into());
                }
                Value::Null
            }
            Action::Unqueue { repo } => {
                if !self
                    .bulk
                    .as_mut()
                    .is_some_and(|bulk| bulk.remove_waiting(&repo))
                {
                    return Err(msg_str!("It is not waiting in the queue.").into());
                }
                Value::Null
            }
            Action::CancelAutoplay => {
                self.autoplay = super::autoplay::Autoplay::Off;
                Value::Null
            }
            Action::SetFavorite { repo, on } => {
                self.project(&repo)?;
                mark(&mut self.saved.favorites, &repo, on);
                Value::Null
            }
            Action::SetWatched { repo, on } => {
                self.project(&repo)?;
                mark(&mut self.saved.watched, &repo, on);
                Value::Null
            }
            Action::Play { repo, safe } => {
                let p = self.project(&repo)?;
                if self.job_running().0 {
                    return Err(msg_str!("Wait for the current job to finish.").into());
                }
                if self.vicemods_needs_sign_in(&p) {
                    return Err(msg_str!(
                        "Sign in to Vice Mods VI to play this build with its preset."
                    )
                    .into());
                }
                self.pending_safe_launch = safe;
                let launch = self.saved.project_launch.get(&project_key(&p.repo));
                match PlayPresetPicker::for_project(&p, &self.saved.launch_presets, launch) {
                    Some(picker) => json!({ "next": "presets", "choice": picker.describe() }),
                    None => self.continue_play(&p),
                }
            }
            Action::ConfirmPreset { repo, index, safe } => {
                let p = self.project(&repo)?;
                if self.job_running().0 {
                    return Err(msg_str!("Wait for the current job to finish.").into());
                }
                if safe {
                    self.pending_safe_launch = true;
                }
                let launch = self.saved.project_launch.get(&project_key(&p.repo));
                let preset = PlayPresetPicker::for_project(&p, &self.saved.launch_presets, launch)
                    .and_then(|picker| index.and_then(|i| picker.options.into_iter().nth(i)));
                let key = project_key(&p.repo);
                let launch = self.saved.project_launch.entry(key.clone()).or_default();
                if let Some(preset) = preset {
                    presets::apply_to_profile(&mut self.saved.launch_presets, launch, &key, preset)
                        .map_err(|error| msg!("Could not apply the launch preset: {error}"))?;
                }
                launch.preset_choice_confirmed = true;
                self.continue_play(&p)
            }
            Action::StartWithSave { repo, choice, safe } => {
                let p = self.project(&repo)?;
                if self.job_running().0 {
                    return Err(msg_str!("Wait for the current job to finish.").into());
                }
                if safe {
                    self.pending_safe_launch = true;
                }
                // Looked at right now: the drive may have been unplugged since the last check.
                self.files_checked = None;
                self.check_files();
                if !self.files_ok() {
                    if self.unplugged {
                        return Err(msg_str!("The drive with your game files is not connected. Plug it in and press Play again.").into());
                    }
                    return Err(msg_str!("Choose the folder with your game files first.").into());
                }
                let choice = match choice {
                    SaveChoice::Continue => saves::LaunchSave::Continue,
                    SaveChoice::Fresh => saves::LaunchSave::Fresh,
                    SaveChoice::Copy { path } => saves::LaunchSave::Copy(PathBuf::from(path)),
                };
                self.start(&ctx, p, Kind::Play(choice));
                Value::Null
            }
            Action::Warm { repo } => {
                let p = self.project(&repo)?;
                self.start(&ctx, p, Kind::Warm);
                Value::Null
            }
            Action::OpenOwnLauncher { repo } => {
                let p = self.project(&repo)?;
                if self.job_running().0 {
                    return Err(msg_str!("Wait for the current job to finish.").into());
                }
                self.start(&ctx, p, Kind::OwnLauncher);
                Value::Null
            }
            Action::DarnerTool { repo, command } => {
                if !matches!(command.as_str(), "get-dlss" | "get-fsr") {
                    return Err(format!("Unknown Darner command: {command}"));
                }
                let p = self.project(&repo)?;
                if self.job_running().0 {
                    return Err(msg_str!("Wait for the current job to finish.").into());
                }
                self.start(&ctx, p, Kind::DarnerTool(command));
                Value::Null
            }
            Action::Rollback { repo } => {
                let p = self.project(&repo)?;
                if self.job_running().0 {
                    return Err(msg_str!("Wait for the current job to finish.").into());
                }
                if previous::previous_commit(&previous_dir(&p.repo)).is_none() {
                    return Err(msg_str!(
                        "There is no previous build to restore for this project."
                    )
                    .into());
                }
                self.start(&ctx, p, Kind::Rollback);
                Value::Null
            }
            Action::InstallVersion { repo, version } => {
                self.install_version(&repo, &version)?;
                Value::Null
            }
            Action::SetUpdateWarning { show } => {
                self.saved.skip_update_warning = !show;
                Value::Null
            }
            Action::SetControllerKeys { on } => {
                self.saved.controller_keys_on = on;
                crate::controller_keys::configure(on, &self.saved.controller_key_bindings);
                Value::Null
            }
            Action::SetPsPads { on } => {
                self.saved.ps_pads_on = on;
                crate::pad_bridge::configure(on);
                if !on {
                    crate::pad_bridge::remove_placed(&super::workspace(), &[]);
                }
                Value::Null
            }
            Action::SetControllerKey { control, key } => {
                if crate::controller_keys::control(&control).is_none() {
                    return Err(format!("There is no controller control {control}."));
                }
                match key {
                    Some(key) => {
                        crate::controller_keys::check_key(
                            &self.saved.controller_key_bindings,
                            &control,
                            key,
                        )?;
                        self.saved.controller_key_bindings.insert(control, key);
                    }
                    None => {
                        self.saved.controller_key_bindings.remove(&control);
                    }
                }
                crate::controller_keys::configure(
                    self.saved.controller_keys_on,
                    &self.saved.controller_key_bindings,
                );
                Value::Null
            }
            Action::SetSaveProtection { enabled } => {
                self.saved.save_protection = enabled;
                Value::Null
            }
            Action::SetAgentAccess { enabled } => {
                // Agents live in Developer mode: letting them in turns it on.
                if enabled {
                    self.saved.developer_mode = true;
                }
                self.saved.agent_access = enabled;
                self.saved.agent_gates_changed();
                if !enabled {
                    crate::agent_runner::stop()?;
                }
                Value::Null
            }
            Action::SetAgentRunner {
                on,
                agent,
                auto_approve,
            } => {
                if !self.saved.developer() {
                    return Err(msg_str!("Turn on Developer mode first.").into());
                }
                if let Some(agent) = agent {
                    if !crate::agent_runner::AGENTS.iter().any(|a| a.id == agent) {
                        return Err(format!("There is no agent {agent}."));
                    }
                    self.saved.agent_runner_agent = Some(agent);
                }
                if let Some(auto) = auto_approve {
                    if auto && !self.saved.agent_access {
                        return Err(msg_str!(
                            "The agent runner needs Developer mode, agent access and its own switch on."
                        )
                        .into());
                    }
                    self.saved.agent_runner_auto_approve = auto;
                    self.saved.agent_gates_changed();
                }
                if let Some(on) = on {
                    self.saved.agent_runner_on = on;
                    if !on {
                        crate::agent_runner::stop()?;
                    }
                }
                Value::Null
            }
            Action::AgentStart { repo, prompt } => {
                self.agent_runner_allowed()?;
                self.saved.agent_gates_changed();
                let p = self.project(&repo)?;
                crate::agent_runner::start(crate::agent_runner::Start {
                    agent: self.saved.agent_runner_agent.as_deref(),
                    repo: &p.repo,
                    prompt: &prompt,
                    workspace: &workspace(),
                    clone: repo_dir(&p.repo),
                    slug: slug(&p.repo),
                    private: self.private_text(),
                    ctx: ctx.clone(),
                })?;
                Value::Null
            }
            Action::AgentStop => {
                crate::agent_runner::stop()?;
                Value::Null
            }
            Action::AgentApprove { id, approved } => {
                // A no is always allowed; a yes needs everything a start needs.
                if approved {
                    self.agent_runner_allowed()?;
                }
                crate::agent_runner::answer(&id, approved)?;
                Value::Null
            }
            Action::DevRun { repo } => {
                if !self.saved.developer() {
                    return Err(msg_str!("Turn on Developer mode first.").into());
                }
                let p = self.project(&repo)?;
                if self.job_running().0 {
                    return Err(msg_str!("Wait for the current job to finish.").into());
                }
                self.start(&ctx, p, Kind::DevRun);
                Value::Null
            }
            Action::HarnessRun {
                repo,
                scenario,
                minutes,
            } => {
                if !self.saved.developer() {
                    return Err(msg_str!("Turn on Developer mode first.").into());
                }
                if !self.saved.harness_on {
                    return Err(msg_str!(
                        "Turn on the test harness first (Settings › Developer › Test harness)."
                    )
                    .into());
                }
                let p = self.project(&repo)?;
                if self.job_running().0 {
                    return Err(msg_str!("Wait for the current job to finish.").into());
                }
                let found = crate::harness::scenarios(&repo_dir(&p.repo), &workspace());
                let chosen = found
                    .get(&scenario)
                    .cloned()
                    .ok_or_else(|| msg!("No test harness scenario is named {scenario}."))?;
                let chosen = match minutes {
                    Some(minutes) => crate::harness::with_minutes(chosen, minutes),
                    None => chosen,
                };
                self.start(&ctx, p, Kind::Harness(Box::new(chosen)));
                Value::Null
            }
            Action::HarnessScenarios { repo } => {
                let p = self.project(&repo)?;
                let found = crate::harness::scenarios(&repo_dir(&p.repo), &workspace());
                serde_json::to_value(found).map_err(|e| e.to_string())?
            }
            Action::HarnessResults { repo, last } => {
                let slug = match repo {
                    Some(repo) => Some(slug(&self.project(&repo)?.repo)),
                    None => None,
                };
                let last = last.unwrap_or(10).clamp(1, crate::harness::KEEP);
                let list = crate::harness::results(&workspace(), slug.as_deref(), last)
                    .into_iter()
                    .map(|(file, verdict)| {
                        let mut value = serde_json::to_value(verdict).unwrap_or(Value::Null);
                        if let Value::Object(map) = &mut value {
                            map.insert("file".into(), Value::String(file));
                        }
                        value
                    })
                    .collect();
                Value::Array(list)
            }
            Action::HarnessOpen { file } => {
                if !crate::harness::is_file_name(&file) {
                    return Err(msg_str!("No such verdict.").into());
                }
                let path = crate::harness::dir(&workspace()).join(&file);
                if !path.is_file() {
                    return Err(msg_str!("No such verdict.").into());
                }
                // The system's own app for JSON (Explorer, open, xdg-open take a file too).
                open_folder(&path)?;
                Value::Null
            }
            Action::SetHarness { on } => {
                self.saved.harness_on = on;
                Value::Null
            }
            Action::RuntimeDeps { repo } => {
                let program = match repo {
                    Some(repo) => dev_program(&self.project(&repo)?),
                    None => None,
                };
                let report = crate::runtime_deps::report(program.as_deref());
                let private = crate::report::private_text(&workspace(), self.saved.chosen_dirs());
                let text = serde_json::to_string(&report).map_err(|e| e.to_string())?;
                serde_json::from_str(&crate::report::scrub(&text, &private))
                    .map_err(|e: serde_json::Error| e.to_string())?
            }
            Action::InstallDevTool { id } => {
                if !self.saved.developer() {
                    return Err(msg_str!("Turn on Developer mode first.").into());
                }
                crate::dev_tools::start_install(&id, &ctx)?;
                Value::Null
            }
            Action::OpenDevToolPage { id } => {
                let page = crate::dev_tools::page(&id).ok_or_else(|| msg!("Unknown tool: {id}"))?;
                open_link(page)?;
                Value::Null
            }
            Action::InstallAgentSkill => {
                if !self.saved.developer() {
                    return Err(msg_str!("Turn on Developer mode first.").into());
                }
                let to = crate::dev_kit::install_skill(&workspace())?;
                Value::String(to.display().to_string())
            }
            Action::SetDeveloper {
                developer_mode,
                keep_log_history,
                verbose_builds,
                diagnostics_builds,
                review_before_build,
            } => {
                if let Some(on) = developer_mode {
                    self.saved.developer_mode = on;
                    if !on {
                        self.saved.agent_access = false;
                        self.saved.agent_gates_changed();
                        crate::agent_runner::stop()?;
                    }
                }
                if let Some(v) = keep_log_history {
                    self.saved.keep_log_history = v;
                }
                if let Some(v) = verbose_builds {
                    self.saved.verbose_builds = v;
                }
                if let Some(v) = diagnostics_builds {
                    self.saved.diagnostics_builds = v;
                }
                if let Some(v) = review_before_build {
                    self.saved.review_before_build = v;
                }
                Value::Null
            }
            Action::BenchShare { repo, at, log } => {
                let p = self.project(&repo)?;
                let sessions = self.saved.play_stats.sessions(&project_key(&p.repo));
                let newest_at = sessions.last().map(|r| r.at);
                let record = sessions
                    .into_iter()
                    .find(|r| r.at == at)
                    .ok_or(msg_str!("That session is no longer recorded."))?;
                // Only the newest session's log is kept (each Play overwrites it).
                let log_ready =
                    crate::bench::log_ready(&workspace(), &slug(&p.repo), at, newest_at);
                let log = log && log_ready;
                let (session, pc) = crate::bench::from_record(&record).ok_or(msg_str!(
                    "This session's build was not recorded, so it cannot be shared."
                ))?;
                let key = crate::bench::project_key(&p.repo, !p.custom);
                let payload = crate::bench::payload(&session, &pc, &key, log, &self.private_text());
                // The same rules the benchmark's Action applies: a payload it would refuse
                // is not offered (a measurement bug, not the player's doing).
                let text = serde_json::to_string(&payload).map_err(|error| error.to_string())?;
                if let Err(refusal) = crate::bench::validate_text(&text) {
                    let reason = refusal.detail;
                    return Err(msg!("This session can't be shared: {reason}."));
                }
                let mut share = crate::bench::share(&payload);
                share.log_ready = log_ready;
                serde_json::to_value(share).map_err(|error| error.to_string())?
            }
            Action::BenchSaveLog { repo, at } => {
                let p = self.project(&repo)?;
                let newest_at = self
                    .saved
                    .play_stats
                    .sessions(&project_key(&p.repo))
                    .last()
                    .map(|r| r.at);
                let path = crate::bench::save_log(
                    &workspace(),
                    &slug(&p.repo),
                    at,
                    newest_at,
                    &self.private_text(),
                )?;
                // Shown in the file manager, ready to drag into the issue.
                let _ = reveal(&path);
                Value::String(path.display().to_string())
            }
            Action::BenchCommunity { repo } => {
                let p = self.project(&repo)?;
                let sessions = self.saved.play_stats.sessions(&project_key(&p.repo));
                let last = sessions.last();
                let wanted = crate::bench::Wanted {
                    rt: last.and_then(|r| r.cfg.rt),
                    up: last.and_then(|r| r.cfg.up.clone()),
                    fg: last.and_then(|r| r.cfg.fg),
                    run: last.and_then(|r| r.run.clone()),
                };
                let build = build_identity(&p).or_else(|| last.and_then(|r| r.b.clone()));
                let gpu = self
                    .system
                    .lock()
                    .unwrap()
                    .as_ref()
                    .and_then(|s| crate::system::main_gpu(&s.gpus).map(|g| g.name.clone()));
                let ctx = self.ctx.clone();
                let (aggregate, fetching) =
                    crate::bench::aggregate(&workspace().join("bench"), move || {
                        ctx.request_repaint()
                    });
                let mut view = crate::bench::community(
                    aggregate.as_deref(),
                    &crate::bench::project_key(&p.repo, !p.custom),
                    build.as_deref(),
                    gpu.as_deref(),
                    &wanted,
                    std::env::consts::OS,
                );
                view.fetching = fetching;
                serde_json::to_value(view).map_err(|error| error.to_string())?
            }
            Action::SetNeverAskShare { value } => {
                self.saved.never_ask_share = value;
                Value::Null
            }
            Action::Acknowledge { id } => {
                let id = known_responsibility(&id).ok_or_else(|| msg!("Unknown warning: {id}"))?;
                if !self.saved.acknowledged.iter().any(|a| a == id) {
                    self.saved.acknowledged.push(id.to_string());
                }
                Value::Null
            }
            Action::TrustProject { repo } => {
                let p = self.project(&repo)?;
                if !self.saved.trusted.contains(&p.repo) {
                    self.saved.trusted.push(p.repo);
                }
                Value::Null
            }
            Action::Fix { repo } => {
                let p = self.project(&repo)?;
                self.start(&ctx, p, Kind::Fix);
                Value::Null
            }
            Action::ClearShaderCache { repo } => {
                let p = self.project(&repo)?;
                if self.job_running().0 {
                    return Err(msg_str!("Wait for the current job to finish.").into());
                }
                self.start(&ctx, p, Kind::ClearCache);
                Value::Null
            }
            Action::Uninstall { repo } => {
                let p = self.project(&repo)?;
                self.start(&ctx, p, Kind::Uninstall);
                Value::Null
            }
            Action::StorageScan => {
                let ws = workspace();
                let projects = self.all_projects();
                let slugs: Vec<String> = projects.iter().map(|p| slug(&p.repo)).collect();
                let mut view = crate::storage::scan(&ws, &cache_root(), &slugs);
                for (row, p) in view.projects.iter_mut().zip(&projects) {
                    row.repo = p.repo.clone();
                    row.label = p.name.clone();
                }
                view.free_bytes = free_bytes(&ws);
                view.settings = crate::storage::dir_size(&crate::settings_store::folder());
                serde_json::to_value(view).map_err(|error| error.to_string())?
            }
            Action::PruneCheckpoints { keep } => {
                if self.job_running().0 {
                    return Err(msg_str!("Wait for the current job to finish first.").into());
                }
                crate::saves::prune_automatic(&workspace().join("checkpoints"), keep)
                    .map_err(|error| msg!("Could not remove the old checkpoints: {error}"))?;
                Value::Null
            }
            Action::ResetEverything => {
                if self.job_running().0 {
                    return Err(msg_str!("Close the game and wait for the current job to finish first.").into());
                }
                let ws = workspace();
                let failed = crate::storage::wipe(
                    &ws,
                    &cache_root(),
                    shared_saves().as_deref(),
                    &crate::settings_store::folder(),
                );
                // Fresh settings, written at once: the first-start migration must not bring
                // the old launcher's settings back.
                self.saved = Saved::default();
                set_install_dir("");
                set_cache_dir("");
                set_saves_dir("");
                self.refresh_projects(&ctx);
                if !failed.is_empty() {
                    return Err(msg!("Some folders could not be removed: {list}", list = failed.join("; ")));
                }
                Value::Null
            }
            Action::ClearCache { repo } => {
                let p = self.project(&repo)?;
                self.clear_folder(&p, "cache")?;
                Value::Null
            }
            Action::GetNvidiaFiles => {
                crate::streamline::start(&self.streamline, &ctx, crate::streamline::default_dir());
                Value::Null
            }
            Action::SetFsrDll { path } => {
                let path = path.map(|p| p.trim().to_string()).filter(|p| !p.is_empty());
                if let Some(path) = &path {
                    let file = std::path::Path::new(path);
                    if !file.is_file() {
                        return Err(msg!("The upscaler DLL {path} is not a file."));
                    }
                    if !file
                        .extension()
                        .is_some_and(|ext| ext.eq_ignore_ascii_case("dll"))
                    {
                        return Err(msg_str!("The upscaler must be a .dll file.").into());
                    }
                }
                self.saved.fsr_dll = path;
                Value::Null
            }
            Action::SetMacRunner { runner } => {
                self.saved.mac_runner = runner;
                crate::runner::apply(&self.saved.mac_runner);
                Value::Null
            }
            Action::ClearPrevious { repo } => {
                let p = self.project(&repo)?;
                self.clear_folder(&p, "previous")?;
                Value::Null
            }
            Action::Stop => {
                self.stop_job();
                Value::Null
            }
            Action::RemoveCustom { repo } => {
                if self
                    .builds
                    .get(&repo)
                    .is_some_and(|job| job.lock().unwrap().running)
                {
                    return Err(msg_str!("Wait for the current job to finish.").into());
                }
                self.builds.0.remove(&ProjectBuilds::key(&repo));
                crate::pad_bridge::remove_placed(
                    &super::workspace(),
                    &super::pad_bridge_roots(&repo),
                );
                self.saved.custom.retain(|q| q.repo != repo);
                mark(&mut self.saved.favorites, &repo, false);
                mark(&mut self.saved.watched, &repo, false);
                if self.saved.selected.as_deref() == Some(repo.as_str()) {
                    self.saved.selected = None;
                }
                Value::Null
            }
            Action::RenameCustom { repo, name } => {
                let clean = name.trim();
                if clean.is_empty() {
                    return Err("Enter a project name.".into());
                }
                let p = self
                    .saved
                    .custom
                    .iter_mut()
                    .find(|q| q.repo == repo)
                    .ok_or("Only custom or local builds can be renamed.")?;
                let old_builds = builds_dir(p);
                p.name = clean.to_owned();
                let new_builds = builds_dir(p);
                if old_builds != new_builds && old_builds.is_dir() && !new_builds.exists() {
                    let _ = std::fs::rename(&old_builds, &new_builds);
                }
                Value::Null
            }
            Action::UpdateCustom {
                repo,
                name,
                path,
                home_url,
                gpu,
                summary,
                version,
                fps,
                render,
                verified,
                image,
                engine,
                settings_path,
            } => {
                let clean_name = name.trim();
                if clean_name.is_empty() {
                    return Err("Enter a project name.".into());
                }
                let idx = self
                    .saved
                    .custom
                    .iter()
                    .position(|q| q.repo == repo)
                    .ok_or("Only custom or local builds can be edited.")?;
                let mut next = self.saved.custom[idx].clone();
                let old_builds = builds_dir(&next);
                next.name = clean_name.to_owned();
                let new_builds = builds_dir(&next);
                if old_builds != new_builds && old_builds.is_dir() && !new_builds.exists() {
                    let _ = std::fs::rename(&old_builds, &new_builds);
                }
                if let Some(raw_path) = path.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
                    let target = Path::new(raw_path);
                    if next.local_exe.is_some() {
                        let resolved = if target.is_dir() {
                            pick_dir_exe(target).ok_or_else(|| {
                                format!("No executable (.exe) found inside {}", target.display())
                            })?
                        } else if target.is_file() {
                            target.to_path_buf()
                        } else {
                            return Err(format!("Path does not exist: {}", target.display()));
                        };
                        next.local_exe = Some(resolved.display().to_string());
                    } else if next.local_source.is_some() {
                        if !target.is_dir() {
                            return Err(format!("Folder does not exist: {}", target.display()));
                        }
                        if !target.join("Cargo.toml").is_file() {
                            return Err(format!("No Cargo.toml found in {}", target.display()));
                        }
                        next.local_source = Some(target.to_path_buf());
                    }
                }
                next.home_url = home_url
                    .as_deref()
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(|u| {
                        if u.starts_with("http://") || u.starts_with("https://") {
                            u.to_owned()
                        } else {
                            format!("https://github.com/{}", u.trim_start_matches('/'))
                        }
                    });
                next.gpu = gpu;
                next.summary = summary.trim().to_owned();
                if let Some(f) = fps {
                    next.fps = (f > 0.0).then_some(f);
                }
                if let Some(r) = render {
                    next.render = (r > 0.0 && r <= 2.0).then_some(r);
                }
                if let Some(v) = verified {
                    next.verified = v;
                }
                self.saved.custom[idx] = next;
                if let Some(ver) = version {
                    let clean_ver = ver.trim();
                    self.launch_mut(&repo).version_override =
                        (!clean_ver.is_empty()).then(|| clean_ver.to_owned());
                    self.tidy_launch(&repo);
                }
                let key = project_key(&repo);
                if image.is_some() || engine.is_some() || settings_path.is_some() {
                    let meta = self.saved.custom_meta.entry(key.clone()).or_default();
                    if let Some(img) = image.as_deref().map(str::trim) {
                        if img.is_empty() {
                            meta.image = None;
                        } else {
                            let src = Path::new(img);
                            if src.is_file() {
                                let pics_dir = workspace().join("pictures");
                                let _ = std::fs::create_dir_all(&pics_dir);
                                let ext = src.extension().and_then(|e| e.to_str()).unwrap_or("png");
                                let slug = key.replace(['/', ':', '\\'], "_");
                                let dst = pics_dir.join(format!("custom-{slug}.{ext}"));
                                if src != dst {
                                    std::fs::copy(src, &dst)
                                        .map_err(|e| format!("Could not copy image: {e}"))?;
                                }
                                meta.image = Some(dst.display().to_string());
                            } else {
                                return Err(format!("Image file not found: {}", src.display()));
                            }
                        }
                    }
                    if let Some(eng) = engine.as_deref().map(str::trim) {
                        meta.engine = match eng {
                            "darner" | "victory" | "leonida" | "larp" | "larpcity" | "vodka"
                            | "cnf" => Some(eng.to_owned()),
                            _ => None,
                        };
                    }
                    if let Some(sp) = settings_path.as_deref().map(str::trim) {
                        meta.settings_path = (!sp.is_empty()).then(|| sp.to_owned());
                    }
                    if meta.image.is_none() && meta.engine.is_none() && meta.settings_path.is_none()
                    {
                        self.saved.custom_meta.remove(&key);
                    }
                }
                self.installed_cache.lock().unwrap().remove(&repo);
                self.repos.lock().unwrap().remove(&repo);
                Value::Null
            }
            Action::SetHidden { repo, value } => {
                let key = project_key(&repo);
                if value {
                    if !self.saved.hidden.contains(&key) {
                        self.saved.hidden.push(key);
                    }
                } else {
                    self.saved.hidden.retain(|k| k != &key);
                }
                Value::Null
            }
            Action::SetShowHidden { value } => {
                self.saved.show_hidden = value;
                Value::Null
            }
            Action::SetBuildEngine { repo, engine } => {
                let key = project_key(&repo);
                let tag = engine.as_deref().map(str::trim).filter(|s| !s.is_empty());
                let tag = match tag {
                    Some("larp" | "larpcity" | "vodka" | "cnf" | "darner" | "victory") => tag,
                    Some(_) => return Err("Unknown build type.".into()),
                    None => None,
                };
                let mut meta = self.saved.custom_meta.get(&key).cloned().unwrap_or_default();
                meta.engine = tag.map(str::to_owned);
                if meta.image.is_none() && meta.engine.is_none() && meta.settings_path.is_none() {
                    self.saved.custom_meta.remove(&key);
                } else {
                    self.saved.custom_meta.insert(key, meta);
                }
                Value::Null
            }
            Action::ReplaceLocalExe { repo, file_path } => {
                let p = self.project(&repo)?;
                let src = Path::new(file_path.trim());
                if !src.is_file() {
                    return Err(format!("File not found: {}", src.display()));
                }
                let target_exe = p
                    .local_exe
                    .as_deref()
                    .map(PathBuf::from)
                    .or_else(|| p.archive_program())
                    .or_else(|| rust_install(&p.repo).and_then(|i| i.executable))
                    .ok_or("No existing executable found for this build.")?;
                if target_exe.is_file() {
                    let backup_dir = previous_dir(&p.repo);
                    std::fs::create_dir_all(&backup_dir)
                        .map_err(|e| format!("Could not create backup folder: {e}"))?;
                    if let Some(name) = target_exe.file_name() {
                        let _ = std::fs::copy(&target_exe, backup_dir.join(name));
                    }
                }
                if let Some(parent) = target_exe.parent() {
                    std::fs::create_dir_all(parent)
                        .map_err(|e| format!("Could not create target folder: {e}"))?;
                }
                let is_archive = crate::build_zip::is_archive(src);
                let (files, detected_version) = if is_archive {
                    let is_zip = src
                        .extension()
                        .and_then(|e| e.to_str())
                        .is_some_and(|e| e.eq_ignore_ascii_case("zip"));
                    if is_zip {
                        apply_local_zip(src, &target_exe)?
                    } else {
                        apply_local_archive(src, &target_exe)?
                    }
                } else {
                    std::fs::copy(src, &target_exe)
                        .map_err(|e| format!("Could not replace {}: {e}", target_exe.display()))?;
                    (1usize, None)
                };
                if let Some(ref ver) = detected_version {
                    self.launch_mut(&repo).version_override = Some(ver.clone());
                    self.tidy_launch(&repo);
                    let key = project_key(&repo);
                    if let Some(custom) = self
                        .saved
                        .custom
                        .iter_mut()
                        .find(|c| project_key(&c.repo) == key)
                    {
                        custom.name = replace_version_tag(&custom.name, ver);
                        custom.summary = replace_version_tag(&custom.summary, ver);
                    }
                    if let Some(profile) = crate::launch_profile::for_program(&target_exe) {
                        let cache = run_cache(&repo, Path::new(&self.saved.game_dir));
                        let _ = profile.clear_for_version(&cache, ver);
                    }
                }
                self.installed_cache.lock().unwrap().remove(&repo);
                self.repos.lock().unwrap().remove(&repo);
                json!({
                    "path": target_exe.display().to_string(),
                    "files": files,
                    "version": detected_version,
                })
            }
            Action::ExportProfile { repo, dest_zip } => {
                use std::io::Write;
                let p = self.project(&repo)?;
                let key = project_key(&repo);
                let launch = self.saved.project_launch.get(&key);
                let meta = self.saved.custom_meta.get(&key);
                let darner = match meta.and_then(|m| m.engine.as_deref()) {
                    Some("darner") => true,
                    Some("victory") | Some("leonida") => false,
                    _ => is_darner_project(&p, None),
                };
                let profile_json = serde_json::to_string_pretty(&json!({
                    "name": p.name,
                    "repo": p.repo,
                    "engine": meta.and_then(|m| m.engine.as_deref()),
                    "gpu": p.gpu,
                    "fps": p.fps,
                    "args": launch.and_then(|l| l.args.as_deref()),
                    "switches": launch.and_then(|l| l.switches.as_deref()),
                    "graphics": launch.and_then(|l| l.graphics.as_ref()),
                    "notes": launch.map(|l| l.notes.as_str()).unwrap_or(""),
                }))
                .map_err(|e| e.to_string())?;
                let file = std::fs::File::create(dest_zip.trim())
                    .map_err(|e| format!("Could not create ZIP: {e}"))?;
                let mut zw = zip::ZipWriter::new(file);
                let opts = zip::write::SimpleFileOptions::default();
                zw.start_file("profile.json", opts)
                    .map_err(|e| e.to_string())?;
                zw.write_all(profile_json.as_bytes())
                    .map_err(|e| e.to_string())?;
                if let Some(menu_path) = victory_menu_file_for(darner) {
                    if let Ok(bytes) = std::fs::read(&menu_path) {
                        let fname = menu_path
                            .file_name()
                            .and_then(|n| n.to_str())
                            .unwrap_or("settings.txt");
                        zw.start_file(fname, opts).map_err(|e| e.to_string())?;
                        zw.write_all(&bytes).map_err(|e| e.to_string())?;
                    }
                    if let Some(home) = menu_path.parent() {
                        let bindings = home.join("bindings.ini");
                        if let Ok(bytes) = std::fs::read(&bindings) {
                            zw.start_file("bindings.ini", opts)
                                .map_err(|e| e.to_string())?;
                            zw.write_all(&bytes).map_err(|e| e.to_string())?;
                        }
                    }
                }
                if let Some(home) = crate::mods::victory_home() {
                    let mods_dir = home.join("mods");
                    for m in crate::mods::list(&mods_dir) {
                        if m.on {
                            if let Ok(bytes) = std::fs::read(mods_dir.join(&m.file)) {
                                zw.start_file(format!("mods/{}", m.file), opts)
                                    .map_err(|e| e.to_string())?;
                                zw.write_all(&bytes).map_err(|e| e.to_string())?;
                            }
                        }
                    }
                }
                zw.finish().map_err(|e| e.to_string())?;
                json!({ "path": dest_zip.trim() })
            }
            Action::ImportProfile { repo, src_zip } => {
                let p = self.project(&repo)?;
                let file = std::fs::File::open(src_zip.trim())
                    .map_err(|e| format!("Could not open ZIP: {e}"))?;
                let mut arch =
                    zip::ZipArchive::new(file).map_err(|e| format!("Invalid ZIP archive: {e}"))?;
                let mut imported_mods = 0usize;
                let key = project_key(&repo);
                for i in 0..arch.len() {
                    let mut entry = arch.by_index(i).map_err(|e| e.to_string())?;
                    if entry.is_dir() {
                        continue;
                    }
                    let name = entry.name().map_err(|e| e.to_string())?.into_owned();
                    if name == "profile.json" {
                        let mut text = String::new();
                        std::io::Read::read_to_string(&mut entry, &mut text)
                            .map_err(|e| e.to_string())?;
                        let v: Value = serde_json::from_str(&text).map_err(|e| e.to_string())?;
                        {
                            let l = self.launch_mut(&repo);
                            if let Some(a) = v.get("args").and_then(Value::as_str) {
                                l.args = (!a.trim().is_empty()).then(|| a.to_owned());
                            }
                            if let Some(s) = v.get("switches").and_then(Value::as_str) {
                                l.switches = (!s.trim().is_empty()).then(|| s.to_owned());
                            }
                            if let Some(n) = v.get("notes").and_then(Value::as_str) {
                                l.notes = n.to_owned();
                            }
                            if let Some(g) = v.get("graphics") {
                                if !g.is_null() {
                                    if let Ok(gs) =
                                        serde_json::from_value::<GraphicsSettings>(g.clone())
                                    {
                                        l.graphics = Some(gs);
                                    }
                                }
                            }
                        }
                        if let Some(eng) = v.get("engine").and_then(Value::as_str) {
                            let meta = self.saved.custom_meta.entry(key.clone()).or_default();
                            meta.engine = matches!(eng, "darner" | "victory" | "leonida" | "larp")
                                .then(|| eng.to_owned());
                        }
                    } else if name == "darner-settings.txt" || name == "victory-settings.txt" {
                        let darner = name.starts_with("darner") || is_darner_project(&p, None);
                        if let Some(dest) = victory_menu_file_for(darner) {
                            if let Some(parent) = dest.parent() {
                                let _ = std::fs::create_dir_all(parent);
                            }
                            let mut out = std::fs::File::create(&dest)
                                .map_err(|e| format!("Could not write {name}: {e}"))?;
                            std::io::copy(&mut entry, &mut out).map_err(|e| e.to_string())?;
                        }
                    } else if name == "bindings.ini" {
                        if let Some(home) = victory_menu_file_for(is_darner_project(&p, None))
                            .and_then(|f| f.parent().map(Path::to_path_buf))
                        {
                            let _ = std::fs::create_dir_all(&home);
                            let mut out = std::fs::File::create(home.join("bindings.ini"))
                                .map_err(|e| format!("Could not write bindings.ini: {e}"))?;
                            std::io::copy(&mut entry, &mut out).map_err(|e| e.to_string())?;
                        }
                    } else if let Some(dll) = name.strip_prefix("mods/") {
                        if let Some(file_name) = Path::new(dll).file_name() {
                            if let Some(home) = crate::mods::victory_home() {
                                let mods_dir = home.join("mods");
                                let _ = std::fs::create_dir_all(&mods_dir);
                                let mut out = std::fs::File::create(mods_dir.join(file_name))
                                    .map_err(|e| format!("Could not write mod: {e}"))?;
                                std::io::copy(&mut entry, &mut out).map_err(|e| e.to_string())?;
                                imported_mods += 1;
                            }
                        }
                    }
                }
                self.tidy_launch(&repo);
                json!({ "mods": imported_mods })
            }
            Action::CheckLocalRuntime { repo } => {
                let p = self.project(&repo)?;
                let exe = p
                    .local_exe
                    .as_deref()
                    .map(PathBuf::from)
                    .or_else(|| p.archive_program())
                    .or_else(|| rust_install(&p.repo).and_then(|i| i.executable));
                let exe_dir = exe.as_deref().and_then(Path::parent);
                let game_dir = Path::new(self.saved.game_dir.trim());
                let game_ok = game_dir.join(EXE_NAME).is_file();
                let d3d12_ok = exe_dir
                    .is_some_and(|d| d.join("D3D12").join("D3D12Core.dll").is_file())
                    || game_dir.join("D3D12").join("D3D12Core.dll").is_file();
                let sl_dir = crate::streamline::default_dir();
                let dlss_ok = exe_dir.is_some_and(|d| {
                    d.join("sl.interposer.dll").is_file() || d.join("nvngx_dlss.dll").is_file()
                }) || crate::streamline::missing(
                    &sl_dir,
                    &crate::streamline::needed(true, true),
                )
                .is_none();
                let engine = self
                    .saved
                    .custom_meta
                    .get(&project_key(&p.repo))
                    .and_then(|m| m.engine.as_deref());
                let darner =
                    engine.map_or_else(|| is_darner_project(&p, exe.as_deref()), |e| e == "darner");
                let larp =
                    engine.map_or_else(|| is_larp_project(&p, exe.as_deref()), |e| e == "larp");
                let d3d12_ok = d3d12_ok
                    || (larp
                        && exe_dir.is_some_and(|d| {
                            d.join("bin").join("D3D12").join("D3D12Core.dll").is_file()
                        }));
                let dlss_ok = dlss_ok
                    || (larp
                        && (exe_dir.is_some_and(|d| {
                            d.join("dlss").join("nvngx_dlss.dll").is_file()
                                || d.join("bin").join("dlss").join("nvngx_dlss.dll").is_file()
                        }) || crate::streamline::default_dir()
                            .join("nvngx_dlss.dll")
                            .is_file()));
                let cfg_name = if darner {
                    "darner-settings.txt"
                } else if larp {
                    "settings.ini / options.ini"
                } else {
                    "victory-settings.txt"
                };
                let cfg_ok = if larp {
                    // The game keeps settings.ini in its save profile, not at the home root.
                    crate::sdk::settings_home(&self.active_build_home(), "settings.ini")
                        .join("settings.ini")
                        .is_file()
                        || exe_dir.is_some_and(|d| {
                            d.join("options.ini").is_file()
                                || d.join("..").join("options.ini").is_file()
                        })
                } else {
                    victory_menu_file_for(darner).is_some_and(|f| f.is_file())
                };
                let mut items = vec![
                    json!({ "name": "Game dump (game_scarlett_master.exe)", "ok": game_ok }),
                    json!({ "name": "Agility SDK (D3D12Core.dll)", "ok": d3d12_ok }),
                    json!({ "name": "NVIDIA Streamline / DLSS", "ok": dlss_ok }),
                    json!({ "name": cfg_name, "ok": cfg_ok }),
                ];
                if larp {
                    let sr_ok = exe_dir.is_some_and(|d| {
                        d.join("shader-replace").is_dir()
                            || d.join("bin").join("shader-replace").is_dir()
                    }) || p
                        .source_dir()
                        .join("target")
                        .join("shader-replace")
                        .is_dir()
                        || p.source_dir().join("shader-replace").is_dir();
                    items.push(json!({ "name": "CNF shader-replace\\", "ok": sr_ok }));
                }
                let ok = game_ok && d3d12_ok;
                json!({ "ok": ok, "items": items })
            }
            Action::ReadVodkaConfig { repo } => {
                let p = self.project(&repo)?;
                let exe = p
                    .local_exe
                    .as_deref()
                    .map(PathBuf::from)
                    .or_else(|| p.archive_program())
                    .or_else(|| rust_install(&p.repo).and_then(|i| i.executable));
                let root = crate::vodka_config::root(exe.as_deref());
                let config = root
                    .as_deref()
                    .map(crate::vodka_config::read)
                    .unwrap_or_else(|| crate::vodka_config::read(Path::new(".")));
                let runtimes = root
                    .as_deref()
                    .map(crate::vodka_runtime::list)
                    .unwrap_or_default();
                // The game's own settings live in its save profile, not in the launcher JSON.
                let home = self.active_build_home();
                let settings_dir = crate::sdk::settings_home(&home, "settings.ini");
                let settings_path = settings_dir.join("settings.ini");
                json!({
                    "path": root.as_deref().map(|r| r.join(crate::vodka_config::FILE).display().to_string()),
                    "exists": root.as_deref().is_some_and(|r| r.join(crate::vodka_config::FILE).is_file()),
                    "settingsPath": settings_path.display().to_string(),
                    "settingsExists": settings_path.is_file(),
                    "config": config,
                    "rows": crate::vodka_config::rows(&config),
                    "components": crate::vodka_config::components(root.as_deref()),
                    "runtimes": runtimes,
                })
            }
            Action::WriteVodkaConfig { repo, key, value } => {
                let p = self.project(&repo)?;
                let exe = p
                    .local_exe
                    .as_deref()
                    .map(PathBuf::from)
                    .or_else(|| p.archive_program())
                    .or_else(|| rust_install(&p.repo).and_then(|i| i.executable));
                let root = crate::vodka_config::root(exe.as_deref())
                    .ok_or("Install the build first: the config sits beside its vodka.exe.")?;
                let mut config = crate::vodka_config::read(&root);
                crate::vodka_config::set_field(&mut config, &key, &value)?;
                let path = crate::vodka_config::write(&root, &config)?;
                json!({
                    "path": path.display().to_string(),
                    "config": config,
                    "rows": crate::vodka_config::rows(&config),
                })
            }
            Action::VodkaRuntimes { repo } => {
                let p = self.project(&repo)?;
                let root = vodka_root(&p)?;
                json!(crate::vodka_runtime::list(&root))
            }
            Action::InstallVodkaRuntime { repo, id } => {
                let p = self.project(&repo)?;
                let root = vodka_root(&p)?;
                crate::vodka_runtime::install(&root, id.as_deref())?;
                json!(crate::vodka_runtime::list(&root))
            }
            Action::ImportStandaloneSaves { repo, source_path } => {
                let src = Path::new(source_path.trim());
                if !src.is_dir() {
                    return Err(format!("Saves folder not found: {}", src.display()));
                }
                let data = project_data(&repo);
                let dest = data.join("7952987A").join("saves");
                crate::saves::copy_tree(src, &dest)
                    .map_err(|e| format!("Could not copy saves: {e}"))?;
                json!({ "path": dest.display().to_string() })
            }
            Action::AddRepoLink { link } => {
                let parsed = parse_git_link(&link).ok_or(msg_str!(
                    "Enter an HTTPS, HTTP, SSH or Git clone link without a password in it."
                ))?;
                let repo = parsed.repo.clone();
                self.add_custom(repo.clone(), parsed.branch);
                // Its description, picture and site, when the host says them (best effort).
                let _ = self.fill_repo_info(&repo);
                json!(repo)
            }
            Action::FetchRepoInfo { repo } => {
                if !self.saved.custom.iter().any(|p| p.repo == repo) {
                    return Err(msg_str!(
                        "Only a build added by link can take its details from its repository."
                    )
                    .into());
                }
                self.fill_repo_info(&repo)
            }
            Action::ScanLocalFolder { path } => {
                let feed = self
                    .projects
                    .lock()
                    .unwrap()
                    .as_ref()
                    .and_then(|r| r.as_ref().ok())
                    .cloned()
                    .unwrap_or_default();
                let found = scan_local_folder(Path::new(path.trim()), &self.saved.custom, &feed)?;
                serde_json::to_value(found).map_err(|e| e.to_string())?
            }
            Action::ImportLocalProjects { items } => {
                let added = self.import_local_projects(items);
                json!(added)
            }
            Action::ProjectFiles { repo } => {
                let p = self.project(&repo)?;
                serde_json::to_value(inspect_project_files(&p)).map_err(|e| e.to_string())?
            }
            Action::ReadProjectFile { repo, rel_path } => {
                let p = self.project(&repo)?;
                serde_json::to_value(read_project_text_file(&p, &rel_path)?)
                    .map_err(|e| e.to_string())?
            }
            Action::RunProjectScript { repo, rel_path } => {
                let p = self.project(&repo)?;
                self.start_script_job(&ctx, p, &rel_path)?;
                Value::Null
            }
            Action::InstallSdk { repo, kind } => {
                let p = self.project(&repo)?;
                self.start_sdk_job(&ctx, p, &kind)?;
                Value::Null
            }
            Action::AddDownload { link, file, name } => {
                let repo = crate::download::checked(&link)?.to_string();
                if self.job.lock().unwrap().running {
                    return Err(msg_str!("Wait for the current job to finish.").into());
                }
                self.add_custom(repo.clone(), None);
                if let Some(added) = self.saved.custom.first_mut() {
                    added.download = Some(file.unwrap_or_default());
                    let name: String = name
                        .unwrap_or_default()
                        .chars()
                        .filter(|c| !c.is_control())
                        .take(80)
                        .collect();
                    if !name.trim().is_empty() {
                        added.name = name.trim().to_owned();
                    }
                }
                let p = self.project(&repo)?;
                self.start(&ctx, p, Kind::Install);
                json!(repo)
            }
            Action::ImportBuildZip { path } => {
                self.import_build_zip(&ctx, PathBuf::from(path));
                Value::Null
            }
            Action::DismissImportError => {
                self.job.lock().unwrap().import_error = None;
                Value::Null
            }
            Action::InstallTools => {
                self.start_tools(&ctx);
                Value::Null
            }
            Action::SetGameDir { path } => {
                self.saved.game_dir = path;
                self.files.clear();
                Value::Null
            }
            Action::FindGameFiles => {
                self.find_error = None;
                *self.finding.lock().unwrap() = Some(None);
                let (slot, notify) = (self.finding.clone(), ctx.clone());
                std::thread::spawn(move || {
                    let r = search_drives();
                    *slot.lock().unwrap() = Some(Some(r));
                    notify.request_repaint();
                });
                Value::Null
            }
            Action::SetSettings { patch } => {
                if let Some(value) = patch.proxy_url {
                    let value = value.trim();
                    if !value.is_empty() && !crate::proxy::valid(value) {
                        return Err(msg_str!("Enter an HTTP proxy URL with a host and port, such as http://127.0.0.1:7890, without credentials.").into());
                    }
                    self.saved.proxy_url = value.to_string();
                }
                if let Some(v) = patch.warm_before_play {
                    self.saved.warm_before_play = v;
                }
                if let Some(v) = patch.play_on_open {
                    self.saved.play_on_open = v;
                }
                if let Some(v) = patch.warm_pipelines {
                    self.saved.warm_pipelines = v;
                }
                if let Some(v) = patch.ingame_bar {
                    self.saved.ingame_bar = v;
                }
                if let Some(v) = patch.launch_args {
                    self.saved.launch_args = v;
                }
                if let Some(v) = patch.extra_env {
                    self.saved.extra_env = v;
                }
                if let Some(v) = patch.auto_update {
                    self.saved.auto_update = v;
                }
                if let Some(v) = patch.auto_checkpoint {
                    self.saved.auto_checkpoint = v;
                }
                if let Some(v) = patch.checkpoint_keep {
                    self.saved.checkpoint_keep = v.min(999);
                }
                Value::Null
            }
            Action::SetDefaultGraphics { graphics } => {
                self.saved.set_default_graphics(graphics);
                Value::Null
            }
            Action::SetProjectGraphics { repo, graphics } => {
                self.launch_mut(&repo).graphics = graphics;
                self.tidy_launch(&repo);
                Value::Null
            }
            Action::SetProjectBranch { repo, value } => {
                let value = value.map(|v| v.trim().to_owned()).filter(|v| !v.is_empty());
                if let Some(branch) = &value {
                    if !crate::launcher::valid_branch(branch) {
                        return Err(msg_str!("That is not a branch name.").into());
                    }
                }
                self.saved.branches.retain(|(saved, _)| {
                    crate::launcher::project_key(saved) != crate::launcher::project_key(&repo)
                });
                if let Some(branch) = value {
                    self.saved.branches.push((repo, branch));
                }
                Value::Null
            }
            Action::SetUpdateSource { repo, url } => {
                let parsed = match url.as_deref().map(str::trim).filter(|v| !v.is_empty()) {
                    Some(raw) => {
                        let parsed = super::listing::parse_git_link(raw).ok_or(msg_str!(
                            "Enter an HTTPS, HTTP, SSH or Git clone link without a password in it."
                        ))?;
                        if parsed.repo.contains('#') {
                            return Err(msg_str!(
                                "Link the whole repository, not one folder of it."
                            )
                            .into());
                        }
                        Some(parsed.repo)
                    }
                    None => None,
                };
                self.saved.update_sources.retain(|(saved, _)| {
                    crate::launcher::project_key(saved) != crate::launcher::project_key(&repo)
                });
                if let Some(source) = parsed {
                    self.saved.update_sources.push((repo, source));
                }
                Value::Null
            }
            Action::SetProjectKeepGameSettings { repo, value }
            | Action::SetKeepGameSettings { repo, value } => {
                self.launch_mut(&repo).keep_game_settings = value;
                self.tidy_launch(&repo);
                Value::Null
            }
            Action::SetExternalConsole { repo, enabled } => {
                self.launch_mut(&repo).external_console = enabled;
                self.tidy_launch(&repo);
                Value::Null
            }
            Action::PortStatus => {
                const URLS: [&str; 2] = [
                    "https://portwatch-vi.xyz/data/community.json",
                    "https://raw.githubusercontent.com/4lwayz/portwatch-vi/main/data/community.json",
                ];
                let mut last = String::new();
                let mut body = None;
                for url in URLS {
                    match crate::download::agent().get(url).call() {
                        Ok(response) => {
                            let mut text = String::new();
                            let mut reader =
                                std::io::Read::take(response.into_reader(), 4 * 1024 * 1024);
                            match std::io::Read::read_to_string(&mut reader, &mut text) {
                                Ok(_) => {
                                    body = Some(text);
                                    break;
                                }
                                Err(error) => last = error.to_string(),
                            }
                        }
                        Err(error) => last = error.to_string(),
                    }
                }
                let text =
                    body.ok_or_else(|| format!("PortWatch VI could not be reached: {last}"))?;
                serde_json::from_str::<Value>(&text)
                    .map_err(|error| format!("Invalid PortWatch VI data: {error}"))?
            }

            Action::LarpNvProfile { repo } => {
                let p = self.project(&repo)?;
                let exe = project_exe(&p)?;
                let mut command = std::process::Command::new(&exe);
                command.args(["nv-profile", "--mb", "2048"]);
                #[cfg(windows)]
                {
                    use std::os::windows::process::CommandExt as _;
                    command.creation_flags(0x08000000);
                }
                let out = command
                    .output()
                    .map_err(|error| format!("Could not run {}: {error}", exe.display()))?;
                let text = format!(
                    "{}{}",
                    String::from_utf8_lossy(&out.stdout),
                    String::from_utf8_lossy(&out.stderr)
                );
                if !out.status.success() {
                    return Err(format!("nv-profile: {}", text.trim()));
                }
                json!({ "output": text })
            }

            Action::ReadLarpFile { repo, name } => {
                const LARP_FILES: [&str; 3] = ["controls.ini", "menu_style.ini", "options.ini"];
                if !LARP_FILES.contains(&name.as_str()) {
                    return Err(format!("Not a Larp file the launcher edits: {name}"));
                }
                let p = self.project(&repo)?;
                let exe = project_exe(&p)?;
                let dir = exe.parent().ok_or("The program has no folder.")?;
                // The package root: the folder with options.ini, beside the program or one up (bin).
                let root = if dir.join("options.ini").is_file() {
                    dir.to_path_buf()
                } else if dir
                    .parent()
                    .is_some_and(|parent| parent.join("options.ini").is_file())
                {
                    dir.parent().unwrap_or(dir).to_path_buf()
                } else {
                    dir.to_path_buf()
                };
                let path = root.join(&name);
                let text = std::fs::read_to_string(&path).unwrap_or_default();
                json!({ "path": path.display().to_string(), "text": text, "exists": path.is_file() })
            }

            Action::WriteLarpFile { repo, name, text } => {
                const LARP_FILES: [&str; 3] = ["controls.ini", "menu_style.ini", "options.ini"];
                if !LARP_FILES.contains(&name.as_str()) {
                    return Err(format!("Not a Larp file the launcher edits: {name}"));
                }
                if text.len() > 256 * 1024 {
                    return Err("The file exceeds 256 KB.".to_owned());
                }
                let p = self.project(&repo)?;
                let exe = project_exe(&p)?;
                let dir = exe.parent().ok_or("The program has no folder.")?;
                let root = if dir.join("options.ini").is_file() {
                    dir.to_path_buf()
                } else if dir
                    .parent()
                    .is_some_and(|parent| parent.join("options.ini").is_file())
                {
                    dir.parent().unwrap_or(dir).to_path_buf()
                } else {
                    dir.to_path_buf()
                };
                let path = root.join(&name);
                std::fs::write(&path, text)
                    .map_err(|error| format!("Could not write {}: {error}", path.display()))?;
                json!({ "path": path.display().to_string() })
            }

            Action::ImportLarpFiles { repo, source_path } => {
                let src = Path::new(source_path.trim());
                if !src.is_dir() {
                    return Err(format!("Larp folder not found: {}", src.display()));
                }
                let p = self.project(&repo)?;
                let exe = project_exe(&p)?;
                let dir = exe.parent().ok_or("The program has no folder.")?;
                let root = if dir.join("options.ini").is_file() {
                    dir.to_path_buf()
                } else if dir
                    .parent()
                    .is_some_and(|parent| parent.join("options.ini").is_file())
                {
                    dir.parent().unwrap_or(dir).to_path_buf()
                } else {
                    dir.to_path_buf()
                };
                let mut copied = Vec::new();
                let mut kept = Vec::new();
                for name in [
                    "controls.ini",
                    "menu_style.ini",
                    "options.ini",
                    "user.env",
                    "user.ps1",
                    "game-dir.txt",
                ] {
                    let from = src.join(name);
                    if !from.is_file() {
                        continue;
                    }
                    let to = root.join(name);
                    if to.exists() {
                        kept.push(name);
                        continue;
                    }
                    std::fs::copy(&from, &to)
                        .map_err(|error| format!("Could not copy {name}: {error}"))?;
                    copied.push(name);
                }
                json!({ "copied": copied, "kept": kept, "folder": root.display().to_string() })
            }

            Action::GameMonitors => {
                let job = self.job.lock().unwrap();
                let saved = job.repo.as_deref().and_then(saved_monitor);
                json!({
                    "monitors": crate::fullscreen::monitors()
                        .into_iter()
                        .map(|(name, x, y, width, height, primary)| {
                            let (hdr, peak_nits, sdr_nits) = crate::fullscreen::hdr_nits(x, y);
                            json!({
                                "name": name, "x": x, "y": y, "width": width, "height": height,
                                "primary": primary, "hdr": hdr, "peak_nits": peak_nits,
                                "sdr_nits": sdr_nits
                            })
                        })
                        .collect::<Vec<_>>(),
                    "saved": saved.map(|(x, y)| format!("{x},{y}")),
                })
            }

            Action::MoveGameToMonitor { x, y } => {
                let job = self.job.lock().unwrap();
                if let Some(repo) = job.repo.as_deref() {
                    save_monitor(repo, x, y);
                }
                let moved = job
                    .pid
                    .is_some_and(|pid| crate::fullscreen::move_game_to_monitor(pid, x, y));
                json!({ "moved": moved, "saved": true })
            }

            Action::InspectRuntime => {
                let ws = workspace();
                let game_dir = self.saved.game_dir.trim();
                let game_free = (!game_dir.is_empty())
                    .then(|| free_bytes(Path::new(game_dir)))
                    .flatten();
                let view = crate::sdk::runtime_tools_view(&ws, free_bytes(&ws), game_free);
                serde_json::to_value(view).map_err(|e| e.to_string())?
            }
            Action::ReadVictoryLog { path } => json!(crate::sdk::read_victory_log_file(&path)?),
            Action::ResetVictorySettings => json!(crate::sdk::reset_victory_settings()?),
            Action::InspectVictoryHome => {
                let view = crate::sdk::victory_home_view_for(
                    &self.active_build_home(),
                    self.active_build_engine(),
                );
                serde_json::to_value(view).map_err(|e| e.to_string())?
            }
            Action::SaveVictorySettings { text } => {
                crate::sdk::save_victory_settings_for(
                    &self.active_build_home(),
                    self.active_build_engine(),
                    &text,
                )?;
                Value::Null
            }
            Action::SaveVictoryBindings { text } => {
                crate::sdk::save_victory_bindings_in(&self.active_build_home(), &text)?;
                Value::Null
            }
            Action::ClearVictoryCache => {
                if self.job_running().0 {
                    return Err(msg_str!("Wait for the current job to finish.").into());
                }
                crate::sdk::clear_victory_cache_in(&self.active_build_home())?;
                Value::Null
            }
            Action::DeployToGameDir { repo } => {
                let p = self.project(&repo)?;
                let dest = deploy_exe_to_game_dir(&p, Path::new(&self.saved.game_dir))?;
                json!(dest)
            }
            Action::SetProjectArgs { repo, value } => {
                self.launch_mut(&repo).args = value;
                self.tidy_launch(&repo);
                Value::Null
            }
            Action::ApplyAdvice { repo, id } => {
                self.apply_advice(&repo, &id)?;
                Value::Null
            }
            Action::SetProjectSwitches { repo, value } => {
                let launch = self.launch_mut(&repo);
                if value.is_none() {
                    launch.script_options = None;
                }
                launch.switches = value;
                self.tidy_launch(&repo);
                Value::Null
            }
            Action::Addons { repo } => json!(self.addons_for(&repo)?),
            Action::AddonSet {
                repo,
                id,
                on,
                confirmed,
            } => {
                self.set_addon(&repo, &id, on, confirmed)?;
                Value::Null
            }
            Action::SetScriptOption {
                repo,
                option,
                enabled,
            } => {
                use script_preset::{set_enabled, HOOKS, PROBE_RAYS, RAY_TRACING};
                let global = self.saved.extra_env.clone();
                let launch = self.launch_mut(&repo);
                let options = launch.script_options.unwrap_or_default();
                let mut switches = launch.switches.clone().unwrap_or(global);
                match option.as_str() {
                    "ray_tracing" => {
                        set_enabled(&mut switches, RAY_TRACING, enabled);
                        if enabled && options.probe_rays {
                            set_enabled(&mut switches, PROBE_RAYS, false);
                        }
                    }
                    "probe_rays" => set_enabled(&mut switches, PROBE_RAYS, enabled),
                    "hooks" => set_enabled(&mut switches, HOOKS, enabled),
                    _ => return Err(msg!("Unknown switch {option}.")),
                }
                launch.switches = Some(switches);
                Value::Null
            }
            Action::SetProjectNotes { repo, notes } => {
                self.launch_mut(&repo).notes = notes;
                self.tidy_launch(&repo);
                Value::Null
            }
            Action::SavePreset {
                repo,
                name,
                include_switches,
            } => {
                let p = self.project(&repo)?;
                let standalone = p.runs_standalone();
                let key = project_key(&repo);
                let (global_args, global_switches) =
                    (self.saved.launch_args.clone(), self.saved.extra_env.clone());
                let launch = self.saved.project_launch.get(&key);
                let inherited_args = if standalone {
                    String::new()
                } else {
                    global_args
                };
                let include_switches = include_switches && !standalone;
                let preset = LaunchPreset {
                    name: name.trim().to_owned(),
                    args: launch
                        .and_then(|l| l.args.clone())
                        .unwrap_or(inherited_args),
                    switches: include_switches.then(|| {
                        launch
                            .and_then(|l| l.switches.clone())
                            .unwrap_or(global_switches)
                    }),
                    script_options: if include_switches {
                        launch.and_then(|l| l.script_options)
                    } else {
                        None
                    },
                    projects: vec![key],
                    repo_script: None,
                };
                let index = presets::store(&mut self.saved.launch_presets, preset)?;
                json!(self.saved.launch_presets[index].name)
            }
            Action::ApplyPreset { repo, name } => {
                let p = self.project(&repo)?;
                let key = project_key(&repo);
                if matches!(
                    name.as_deref(),
                    Some(
                        "__builtin_default"
                            | "__builtin_darner"
                            | "__builtin_victory_nvidia"
                            | "__builtin_leonida"
                            | "__builtin_larp"
                    )
                ) {
                    let tag = name.as_deref().unwrap();
                    let (label, switches) = match tag {
                        "__builtin_default" => ("Default", None),
                        "__builtin_darner" => (
                            "Darner (Pareto Residency)",
                            Some(
                                "DARNER_AMBIENT_AIR=1.5\nDARNER_TEXTURE_NO_WAIT=1\nDARNER_RELAY=2\nDARNER_WIDE_BACK=1\nDARNER_CARD_REHASH_RUNS=1\nDARNER_JOIN_COPIES=1\nDARNER_INDIRECT_WINDOW=1\nDARNER_RELAY_COPY=1\nDARNER_CARD_STEPS=2\nDARNER_INDIRECT_BATCH=2\nDARNER_MAP_THREADS=1\nDARNER_CARD_AWAKE=0\nDARNER_SHOW_AFTER=1\nDARNER_AMBIENT=0.8\nDARNER_THIN=1\nDARNER_JOIN_PARTS=8\nDARNER_UPLOAD_AHEAD=1\nDARNER_LEVELS_ON_DEMAND=1\nDARNER_CARD_BUFFERS_MIN_KB=64"
                                    .to_owned(),
                            ),
                        ),
                        "__builtin_victory_nvidia" => (
                            "Vodka",
                            Some(
                                "VICTORY_AMBIENT=0.8\nVICTORY_AMBIENT_AIR=1.5\nVICTORY_TEXTURE_NO_WAIT=1\nVICTORY_WIDE_BACK=1\nVICTORY_INDIRECT_BATCH=2\nVICTORY_INDIRECT_WINDOW=1\nVICTORY_CARD_STEPS=2\nVICTORY_THIN=1\nVICTORY_UPLOAD_AHEAD=1\nVICTORY_LEVELS_ON_DEMAND=auto"
                                    .to_owned(),
                            ),
                        ),
                        "__builtin_larp" => (
                            "LarpCity",
                            Some(
                                "LARP_CONTROLS=auto\nLARP_PROMPTS=auto\nLARP_DS_TRIGGERS=1\nLARP_PIPELINE_WAIT_MS=8\nLARP_FG_HUDLESS=1\nLARP_DARK_TITLE=auto"
                                    .to_owned(),
                            ),
                        ),
                        _ => (
                            "Leonida",
                            Some("LEONIDA_OWN_UPSCALER=1\nLEONIDA_RENDER_SCALE=0.75".to_owned()),
                        ),
                    };
                    let launch = self.saved.project_launch.entry(key).or_default();
                    launch.switches = switches;
                    launch.args = None;
                    launch.selected_preset = Some(label.to_owned());
                    json!(label)
                } else {
                    let preset = match name {
                        Some(name) => self
                            .saved
                            .launch_presets
                            .iter()
                            .find(|x| x.name == name)
                            .cloned(),
                        None => presets::detected_preset(&p),
                    }
                    .ok_or(msg_str!("That preset is gone."))?;
                    let launch = self.saved.project_launch.entry(key.clone()).or_default();
                    let applied = presets::apply_to_profile(
                        &mut self.saved.launch_presets,
                        launch,
                        &key,
                        preset,
                    )?;
                    json!(applied)
                }
            }
            Action::DeletePreset { repo, name } => {
                self.saved
                    .launch_presets
                    .retain(|preset| preset.name != name);
                if let Some(launch) = self.saved.project_launch.get_mut(&project_key(&repo)) {
                    if launch.selected_preset.as_deref() == Some(&name) {
                        launch.selected_preset = None;
                    }
                }
                Value::Null
            }
            Action::ImportPresetFile { repo, path } => {
                let imported = presets::import_file(Path::new(&path));
                json!(self.accept_import(&repo, imported)?)
            }
            Action::ImportPresetText { repo, text } => {
                let imported = presets::decode(&text);
                json!(self.accept_import(&repo, imported)?)
            }
            Action::ExportPreset { name, path } => {
                let preset = self
                    .saved
                    .launch_presets
                    .iter()
                    .find(|p| p.name == name)
                    .ok_or(msg_str!("That preset is gone."))?;
                let json = presets::encode(preset)?;
                std::fs::write(&path, json)
                    .map_err(|error| msg!("Could not export the preset: {error}"))?;
                Value::Null
            }
            Action::PresetText { name } => {
                let preset = self
                    .saved
                    .launch_presets
                    .iter()
                    .find(|p| p.name == name)
                    .ok_or(msg_str!("That preset is gone."))?;
                json!(presets::encode(preset)?)
            }
            Action::DetectedPreset { repo } => {
                let p = self.project(&repo)?;
                let key = project_key(&repo);
                let detected = (!p.runs_standalone())
                    .then(|| presets::detected_preset(&p))
                    .flatten()
                    .filter(|candidate| {
                        !self.saved.launch_presets.iter().any(|saved| {
                            saved.repo_script == candidate.repo_script
                                && saved.projects.contains(&key)
                        })
                    });
                json!(detected.map(|d| d.name))
            }
            Action::ChooseInstallDir { path } => {
                if self.job_running().0 {
                    return Err(msg_str!("Wait for the current job to finish.").into());
                }
                self.choose_install_dir(PathBuf::from(path).join(brand::FOLDER));
                Value::Null
            }
            Action::UseDefaultInstallDir => {
                self.choose_install_dir(default_workspace());
                Value::Null
            }
            Action::ChooseCacheDir { path } => {
                refuse_while_job(self.job_running().0)?;
                self.saved.cache_dir = path.trim().to_string();
                set_cache_dir(&self.saved.cache_dir);
                Value::Null
            }
            Action::UseDefaultCacheDir => {
                refuse_while_job(self.job_running().0)?;
                self.saved.cache_dir.clear();
                set_cache_dir("");
                Value::Null
            }
            Action::ChooseSavesDir { path } => {
                refuse_while_job(self.job_running().0)?;
                self.saved.saves_dir = path.trim().to_string();
                set_saves_dir(&self.saved.saves_dir);
                Value::Null
            }
            Action::UseDefaultSavesDir => {
                refuse_while_job(self.job_running().0)?;
                self.saved.saves_dir.clear();
                set_saves_dir("");
                Value::Null
            }
            Action::ConfirmMove { answer } => {
                if self.job_running().0 {
                    return Err(msg_str!("Wait for the current job to finish.").into());
                }
                if let Some((old, new)) = self.pending_move.take() {
                    match answer.as_str() {
                        "move" => {
                            self.apply_install_dir(&new);
                            self.start_move(&ctx, old, new);
                        }
                        "keep" => self.apply_install_dir(&new),
                        _ => {}
                    }
                }
                Value::Null
            }
            Action::Open { what, repo } => {
                let mut ensure_dir = true;
                let path = match (what.as_str(), repo.as_deref()) {
                    ("project_folder", Some(repo)) => {
                        let p = self.project(repo)?;
                        if p.local_source.is_some() {
                            ensure_dir = false;
                            effective_project_root(&p)
                        } else {
                            p.local_exe
                                .as_deref()
                                .and_then(|exe| Path::new(exe).parent())
                                .map_or_else(|| repo_dir(&p.repo), Path::to_path_buf)
                        }
                    }
                    ("build_dir", Some(repo)) => {
                        let p = self.project(repo)?;
                        if let Ok(Some(staged)) = stage_compiled_build(&p) {
                            staged
                        } else {
                            builds_dir(&p)
                        }
                    }
                    ("sdk_dir", _) => crate::sdk::sdk_root(&workspace()),
                    ("victory_home", _) => self.active_build_home(),
                    ("victory_data", _) => {
                        let home = self.active_build_home();
                        let data_dir = if home.join("data").is_dir() {
                            home.join("data")
                        } else if home.join("profiles").is_dir() || home.join("7952987A").is_dir() {
                            home.clone()
                        } else {
                            home.join("data")
                        };
                        let title_data = data_dir.join("7952987A");
                        if title_data.is_dir() {
                            title_data
                        } else {
                            data_dir
                        }
                    }
                    ("victory_saves", _) => {
                        let home = self.active_build_home();
                        let native_data = if home.join("data").is_dir() {
                            home.join("data")
                        } else {
                            home
                        };
                        crate::saves::save_folder(&native_data).unwrap_or(native_data)
                    }
                    ("victory_cache", _) => self.active_build_home().join("cache"),
                    ("victory_logs", _) => self.active_build_home().join("logs"),
                    ("victory_crashes", _) => {
                        ensure_dir = false;
                        crate::sdk::crashes_log_file()
                            .parent()
                            .map(Path::to_path_buf)
                            .unwrap_or_else(crate::sdk::victory_home)
                    }
                    ("config_dir", _) => crate::settings_store::folder(),
                    ("app_dir", _) => {
                        ensure_dir = false;
                        std::env::current_exe()
                            .ok()
                            .and_then(|p| p.parent().map(Path::to_path_buf))
                            .ok_or("Palmetto Launcher install folder not found.")?
                    }
                    ("game_dir", _) => {
                        ensure_dir = false;
                        let g = self.saved.game_dir.trim();
                        if g.is_empty() {
                            return Err("No game folder selected yet.".into());
                        }
                        PathBuf::from(g)
                    }
                    ("saves_dir", Some(repo)) => project_data(repo),
                    ("screenshots", _) => workspace().join("screenshots"),
                    ("saves_dir", None) => {
                        shared_saves().unwrap_or_else(|| workspace().join("data"))
                    }
                    ("save_slot", Some(slot_path)) => {
                        ensure_dir = false;
                        resolve_allowed_save_slot(slot_path)?
                    }
                    ("backgrounds", _) => crate::backgrounds::folder(),
                    ("workspace", _) => workspace(),
                    // Settings › Developer: the job logs, their history and the agent tool's record.
                    ("logs", _) => workspace().join("logs"),
                    ("agent_kit", _) => crate::dev_kit::folder(&workspace()),
                    ("dev_runs", _) => workspace().join("logs").join("devrun"),
                    ("harness", _) => crate::harness::dir(&workspace()),
                    ("cache", _) => cache_root(),
                    ("saves", _) => shared_saves().unwrap_or_else(|| workspace().join("data")),
                    ("mods", rt) => self.mods_target(rt)?,
                    ("mods_home", _) => crate::mods::victory_home().ok_or(NO_MODS)?,
                    // The game's own mouse and keyboard keys: its file is shown where it is.
                    ("bindings", _) => {
                        let home = crate::mods::victory_home().ok_or(NO_MODS)?;
                        let file = home.join("bindings.ini");
                        if file.is_file() {
                            reveal(&file)?;
                            return Ok(Outcome::Value(Value::Null));
                        }
                        home
                    }
                    ("update", _) => match &self.updater.state {
                        updater::State::Downloaded(update) => update
                            .path
                            .parent()
                            .map(Path::to_path_buf)
                            .ok_or(msg_str!("No update folder."))?,
                        _ => return Err(msg_str!("No update has been downloaded.").into()),
                    },
                    _ => return Err(msg!("Nothing to open for {what}.")),
                };
                if ensure_dir {
                    let _ = std::fs::create_dir_all(&path);
                }
                // A build's folder opens with its program selected where the
                // system can (Finder); everything else opens the folder itself.
                match repo.as_deref().and_then(|repo| self.project(repo).ok()) {
                    Some(p) if what == "project_folder" => match p.local_exe.as_deref() {
                        Some(exe) if Path::new(exe).is_file() => reveal(Path::new(exe))?,
                        _ => open_folder(&path)?,
                    },
                    _ => open_folder(&path)?,
                }
                Value::Null
            }
            Action::ExportLog { path, repo } => {
                std::fs::write(&path, self.whole_log(repo.as_deref()))
                    .map_err(|error| msg!("Could not export the log: {error}"))?;
                Value::Null
            }
            Action::ExportText { path, text } => {
                std::fs::write(&path, text)
                    .map_err(|error| msg!("Could not export the file: {error}"))?;
                Value::Null
            }
            Action::CheckUpdate => {
                self.updater.check(&ctx);
                Value::Null
            }
            Action::DownloadUpdate => {
                if self.job_running().0 {
                    return Err(msg_str!("Close the game and wait for the current job to finish before updating Palmetto Launcher. Nothing was changed.").into());
                }
                self.updater.download(&ctx);
                Value::Null
            }
            // Linux updates from the release's page (updater::SELF_UPDATE).
            Action::UpdateNow if !updater::SELF_UPDATE => {
                let page = match &self.updater.release {
                    Some(release) => format!("{}/tag/{}", updater::RELEASES, release.tag_name),
                    None => format!("{}/latest", updater::RELEASES),
                };
                crate::platform::open_url(&page)?;
                Value::Null
            }
            Action::UpdateNow => {
                if self.job_running().0 {
                    return Err(msg_str!("Close the game and wait for the current job to finish before updating Palmetto Launcher. Nothing was changed.").into());
                }
                match &self.updater.state {
                    updater::State::Available(_)
                    | updater::State::Failed(_)
                    | updater::State::Limited(_)
                        if self.updater.release.is_some() =>
                    {
                        self.updater.download(&ctx)
                    }
                    updater::State::Downloading | updater::State::Downloaded(_) => {}
                    _ => return Err(msg_str!("No update is ready.").into()),
                }
                return Ok(Outcome::OpenUpdateScreen);
            }
            Action::LeaveUpdate => return Ok(Outcome::CloseUpdateScreen),
            Action::RestartToUpdate => {
                if self.job_running().0 {
                    return Err(msg_str!("Close the game and wait for the current job to finish before updating Palmetto Launcher. Nothing was changed.").into());
                }
                let updater::State::Downloaded(update) = &self.updater.state else {
                    return Err(msg_str!("No update is ready.").into());
                };
                match updater::restart_with(update) {
                    Ok(()) => return Ok(Outcome::Exit),
                    Err(error) => {
                        self.updater.restart_error = Some(error.clone());
                        return Err(error);
                    }
                }
            }
            Action::SavesList { repo } => {
                let p = self.project(&repo)?;
                let builds = self.all_projects();
                saves_list(&p, &builds)
            }
            Action::Checkpoint { name, source } => {
                let root = workspace().join("checkpoints");
                saves::checkpoint(&root, &name, Path::new(&source))
                    .map_err(|error| msg!("Could not save the checkpoint: {error}"))?;
                Value::Null
            }
            Action::ImportSaveZip { path } => {
                let root = workspace().join("checkpoints");
                let (name, _) = save_zip::import(&root, Path::new(&path))
                    .map_err(|error| msg!("Could not import the save: {error}"))?;
                json!(name)
            }
            Action::BundledSavesList => json!(crate::bundled_saves::list()),
            Action::ImportBundledSave { id } => {
                let root = workspace().join("checkpoints");
                let name = crate::bundled_saves::import(&id, &root)?;
                json!(name)
            }
            Action::SaveWgsScan { repo, folder } => {
                let p = self.project(&repo)?;
                save_import::scan(&p.repo, Path::new(&folder))?
            }
            Action::SaveWgsImport {
                repo,
                folder,
                names,
                at,
            } => {
                let p = self.project(&repo)?;
                refuse_while_job(self.job_running().0)?;
                save_import::import(&p.repo, Path::new(&folder), &names, at)?
            }
            Action::SaveBackups { repo } => {
                let p = self.project(&repo)?;
                save_import::backups(&p.repo)
            }
            Action::SaveRestore { repo, id, at } => {
                let p = self.project(&repo)?;
                refuse_while_job(self.job_running().0)?;
                save_import::restore(&p.repo, &id, at)?
            }
            Action::SaveTransferScan { repo, folder } => {
                let p = self.project(&repo)?;
                save_import::transfer_scan(&p.repo, folder.as_deref().map(Path::new))?
            }
            Action::SaveTransferImport { repo, path, at } => {
                let p = self.project(&repo)?;
                refuse_while_job(self.job_running().0)?;
                save_import::transfer_import(&p.repo, Path::new(&path), at)?
            }
            Action::SaveSlots { repo } => {
                let p = self.project(&repo)?;
                save_import::slots(&p.repo)?
            }
            Action::SaveRename {
                repo,
                slot,
                name,
                at,
            } => {
                let p = self.project(&repo)?;
                refuse_while_job(self.job_running().0)?;
                save_import::rename(&p.repo, &slot, &name, at)?
            }
            Action::SavePicture { repo, slot } => {
                let p = self.project(&repo)?;
                save_import::picture(&p.repo, &slot)?
            }
            Action::ModAdd { path, runtime } => {
                let folder = self.mods_target(runtime.as_deref())?;
                json!(crate::mods::add(&folder, Path::new(&path))?)
            }
            Action::ModSetOn { entry, on, runtime } => {
                let folder = self.mods_target(runtime.as_deref())?;
                crate::mods::set_on(&folder, &entry, on)?;
                Value::Null
            }
            Action::ModRemove { entry, runtime } => {
                let folder = self.mods_target(runtime.as_deref())?;
                crate::mods::remove(&folder, &entry)?;
                Value::Null
            }
            Action::ReshadeCheck { again } => {
                self.reshade_check(again);
                Value::Null
            }
            Action::ReshadeInstall { repo } => {
                self.reshade_install(&repo)?;
                Value::Null
            }
            Action::ReshadeSetOn { repo, on } => {
                self.reshade_set_on(&repo, on)?;
                Value::Null
            }
            Action::ReshadeRemove { repo } => {
                self.reshade_remove(&repo)?;
                Value::Null
            }
            Action::ReshadePackage { repo, name, on } => {
                self.reshade_set_package(&repo, &name, on)?;
                Value::Null
            }
            Action::ReshadeLook { repo, look } => {
                self.reshade_set_look(&repo, &look)?;
                Value::Null
            }
            Action::ModSync { runtime } => {
                json!(crate::mods::sync_to(&runtime)?)
            }
            Action::ModCopyTo { from, to } => {
                json!(crate::mods::copy_between(&from, &to)?)
            }
            Action::SetModOrder { order } => {
                self.saved.mod_load_order = order;
                Value::Null
            }
            Action::CheckModConflicts { repo } => {
                let p = self.project(&repo)?;
                let target = p
                    .local_exe
                    .as_deref()
                    .and_then(|e| Path::new(e).parent().map(Path::to_path_buf))
                    .unwrap_or_else(|| target_dir(&p.repo));
                let built_ms = std::fs::metadata(built_file(&p.repo))
                    .and_then(|m| m.modified())
                    .ok()
                    .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                    .map(|d| d.as_millis() as u64);
                let report = crate::mods::victory_home()
                    .map(|h| {
                        crate::mods::detect_conflicts(
                            &h.join("mods"),
                            target.is_dir().then_some(target.as_path()),
                            built_ms,
                            &self.saved.mod_load_order,
                        )
                    })
                    .unwrap_or_default();
                json!(report)
            }
            Action::SetOverlayHotkey { hotkey } => {
                let clean = hotkey.trim();
                self.saved.overlay_hotkey = if clean.is_empty() {
                    "F8".to_owned()
                } else {
                    clean.to_owned()
                };
                crate::ingame_bar::set_hotkey(&self.saved.overlay_hotkey);
                Value::Null
            }
            Action::SetDiscordRpc {
                enabled,
                show_build,
            } => {
                self.saved.discord_rpc = enabled;
                self.saved.discord_rpc_show_build = show_build;
                crate::discord_rpc::configure(enabled, show_build);
                Value::Null
            }
            Action::GetModConfig { mod_id, runtime } => {
                let folder = self.mods_target(runtime.as_deref())?;
                json!(crate::mods::read_mod_config(&folder, &mod_id)?)
            }
            Action::SetModConfig {
                mod_id,
                values,
                runtime,
            } => {
                let folder = self.mods_target(runtime.as_deref())?;
                crate::mods::write_mod_config(&folder, &mod_id, &values)?;
                Value::Null
            }
            Action::InstallModFramework { framework, repo } => {
                let dest = repo
                    .as_deref()
                    .and_then(|r| self.project(r).ok())
                    .and_then(|p| {
                        p.local_exe
                            .as_deref()
                            .and_then(|exe| Path::new(exe).parent().map(Path::to_path_buf))
                            .or_else(|| {
                                let t = target_dir(&p.repo);
                                t.is_dir().then_some(t)
                            })
                    })
                    .unwrap_or_else(|| workspace().join("tools").join(&framework));
                let res = crate::mods::install_framework(&framework, &dest)?;
                let _ = open_folder(&dest);
                json!(res)
            }
            Action::InstallRunnerTool { tool, runtime } => {
                let folder = crate::mods::runtime_folder(runtime.as_deref()).ok_or(NO_MODS)?;
                let res = crate::mods::install_framework(&tool, &folder)?;
                // The bridge loads before the mods that hook through it.
                if tool == "scripthook-vi" {
                    self.saved
                        .mod_load_order
                        .retain(|file| !file.eq_ignore_ascii_case("ScriptHookVI.dll"));
                    self.saved
                        .mod_load_order
                        .insert(0, "ScriptHookVI.dll".to_owned());
                }
                json!(res)
            }
            Action::SendJobInput { text } => {
                let stdin = {
                    let job = self.job.lock().unwrap();
                    if !job.running {
                        return Err("No running process.".into());
                    }
                    job.stdin.clone()
                }
                .ok_or_else(|| "This process does not accept console input.".to_owned())?;
                use std::io::Write as _;
                let mut guard = stdin.lock().unwrap();
                writeln!(guard, "{text}")
                    .and_then(|()| guard.flush())
                    .map_err(|e| format!("Failed to send input: {e}"))?;
                self.job.lock().unwrap().log.push(format!("> {text}"));
                Value::Null
            }
            Action::ModCatalog { refresh } => {
                // The DLLs in VIctory-NVIDIA's mods folder, on or off, to mark what is there.
                let installed: Vec<String> = crate::mods::folder()
                    .map(|dir| {
                        crate::mods::list(&dir)
                            .into_iter()
                            .map(|m| m.file)
                            .collect()
                    })
                    .unwrap_or_default();
                // The Builds page's projects: a build in the mod feed is not listed as a mod.
                let builds: Vec<String> = self.all_projects().into_iter().map(|p| p.repo).collect();
                let ctx = self.ctx.clone();
                let view = crate::mod_catalog::view(
                    &workspace().join("mod-catalog"),
                    refresh,
                    &installed,
                    &builds,
                    move || ctx.request_repaint(),
                );
                serde_json::to_value(view).map_err(|error| error.to_string())?
            }
            Action::ViceMods { refresh } => {
                let ctx = self.ctx.clone();
                let status = crate::vicemods_status::cached();
                let builds = self.vicemods_build_views(status.as_deref());
                let view = crate::vice_mods::view(refresh, builds, status.as_deref(), move || {
                    ctx.request_repaint()
                });
                serde_json::to_value(view).map_err(|error| error.to_string())?
            }
            Action::ViceModsInstall => {
                let ctx = self.ctx.clone();
                crate::vice_mods::install(
                    &workspace().join("downloads").join("vice-mods"),
                    move || ctx.request_repaint(),
                )?;
                Value::Null
            }
            Action::ViceModsOpen => {
                crate::vice_mods::open_app()?;
                Value::Null
            }
            Action::ViceModsSend { link } => {
                self.send_vicemods_link(&link)?;
                Value::Null
            }
            Action::ViceModsPreset { repo, preset } => {
                self.set_vicemods_preset(&repo, preset)?;
                Value::Null
            }
            Action::ViceModsFolder { repo } => {
                let path = self.vicemods_folder(&repo)?;
                open_folder(&path)?;
                Value::Null
            }
            Action::ExportSave { source, path } => {
                let destination = PathBuf::from(path);
                let destination = if destination.extension().is_none() {
                    destination.with_extension("zip")
                } else {
                    destination
                };
                save_zip::export(Path::new(&source), &destination)
                    .map_err(|error| msg!("Could not export the save: {error}"))?;
                json!(destination.display().to_string())
            }
            Action::AcceptNotice => {
                self.saved.notice_accepted = NOTICE_VERSION;
                Value::Null
            }
            Action::SetLanguage { language } => {
                if let Some(tag) = &language {
                    let locale = crate::i18n::Locale::from_tag(tag)
                        .ok_or_else(|| msg!("Unknown language: {tag}"))?;
                    self.saved.language = Some(locale.tag().to_owned());
                } else {
                    self.saved.language = None;
                }
                self.apply_language();
                Value::Null
            }
            Action::SetSystemLanguages { languages } => {
                self.system_languages = languages.into_iter().take(16).collect();
                self.apply_language();
                Value::Null
            }
            Action::DeleteSave { path } => {
                saves::delete_save(&workspace(), shared_saves().as_deref(), Path::new(&path))
                    .map_err(|error| msg!("Could not delete the save: {error}"))?;
                Value::Null
            }
        };
        ctx.request_repaint();
        Ok(Outcome::Value(value))
    }

    /// Shows the window in the player's language: their choice, else the system's.
    pub(crate) fn apply_language(&self) {
        crate::i18n::set_current(crate::i18n::resolve(
            self.saved.language.as_deref(),
            &self.system_languages,
        ));
    }

    /// Deletes `p`'s folder under the workspace's `part` folder (`cache` or `previous`).
    /// Saves (`data`) and sources are never touched.
    fn clear_folder(&self, p: &Project, part: &str) -> Result<(), String> {
        if self.job_running().0 {
            return Err(msg_str!("Wait until the current job finishes.").into());
        }
        // The shader cache can be in a folder of its own (Settings: Shader cache folder).
        let root = if part == "cache" {
            cache_root()
        } else {
            workspace().join(part)
        };
        let dir = root.join(slug(&p.repo));
        let inside = if part == "cache" {
            crate::shader_cache::is_inside(&root, &dir)
        } else {
            crate::storage::may_clear(&workspace(), &dir)
        };
        if !inside {
            return Err(msg_str!("That folder is outside the install folder.").into());
        }
        if !dir.exists() {
            return Ok(());
        }
        remove_tree_forcibly(&dir, &|_: String| {})
            .map_err(|error| msg!("Could not clear it: {error}"))
    }

    /// The project with this repo, listed or added.
    /// Text that must not leave the PC in a report: the user's name and folders.
    /// The agent runner may start or go on: Developer mode, agent access and its own switch.
    fn agent_runner_allowed(&self) -> Result<(), String> {
        if self.saved.developer() && self.saved.agent_access && self.saved.agent_runner_on {
            Ok(())
        } else {
            Err(msg_str!(
                "The agent runner needs Developer mode, agent access and its own switch on."
            )
            .into())
        }
    }

    /// The full diagnostic report (Settings › Developer): what the launcher runs on, the
    /// builds, and the newest log, cleaned of the player's private text.
    fn diagnostic_report(&self) -> String {
        let system = self.system.lock().unwrap().clone().unwrap_or_default();
        let mut lines = vec![
            format!(
                "Palmetto Launcher {} ({} build)",
                env!("CARGO_PKG_VERSION"),
                if cfg!(debug_assertions) {
                    "debug"
                } else {
                    "release"
                }
            ),
            format!(
                "System: {} {} ({})",
                crate::report::plain(&system.os_version.clone().unwrap_or_default()),
                std::env::consts::OS,
                std::env::consts::ARCH
            ),
            format!("CPU: {}", system.cpu.clone().unwrap_or_default()),
            format!(
                "GPU: {}",
                system
                    .gpus
                    .iter()
                    .map(|gpu| gpu.name.clone())
                    .collect::<Vec<_>>()
                    .join(", ")
            ),
            format!(
                "Memory: {}",
                system
                    .ram_gb
                    .map(|gb| format!("{gb:.0} GB"))
                    .unwrap_or_default()
            ),
            format!("WebView2: {}", crate::platform::webview2_version()),
            format!(
                "Node: {} · pnpm: {} · Rust: {}",
                program_version("node", &["--version"]),
                program_version("pnpm", &["--version"]),
                program_version("rustc", &["--version"])
            ),
            format!(
                "{} languages · in-game bar: {} · save protection: {}",
                crate::i18n::Locale::ALL.len(),
                if self.saved.ingame_bar { "on" } else { "off" },
                if self.saved.save_protection {
                    "on"
                } else {
                    "off"
                }
            ),
        ];
        let projects = self.all_projects();
        let installed = projects
            .iter()
            .filter(|p| project_installed(&p.repo))
            .count();
        lines.push(String::new());
        lines.push(format!(
            "Builds: {} known, {installed} installed",
            projects.len()
        ));
        for p in &projects {
            let built = std::fs::read_to_string(built_file(&p.repo))
                .ok()
                .and_then(|text| crate::ingame_bar::build_label(Some(&text)))
                .unwrap_or_default();
            lines.push(format!(
                "- {} ({}): {}{}{}",
                p.name,
                p.repo,
                if project_installed(&p.repo) {
                    "installed"
                } else {
                    "not installed"
                },
                if built.is_empty() { "" } else { ", " },
                built
            ));
        }
        lines.push(String::new());
        lines.push("Last log:".into());
        lines.extend(newest_log_tail(80));
        let private = self.private_text();
        crate::report::scrub(&lines.join("\n"), &private)
    }

    pub(crate) fn private_text(&self) -> Vec<String> {
        crate::report::private_text(&workspace(), self.saved.chosen_dirs())
    }

    pub(super) fn project(&self, repo: &str) -> Result<Project, String> {
        self.all_projects()
            .into_iter()
            .find(|p| p.repo == repo)
            .ok_or_else(|| msg_str!("That project is no longer in the list.").to_owned())
    }

    /// The add-ons for a project, as the Launch tab lists them. The shipped add-ons' texts
    /// are translated; a player's own manifest shows as its author wrote it.
    fn addons_for(&self, repo: &str) -> Result<Vec<AddonView>, String> {
        let p = self.project(repo)?;
        let dir = repo_dir(&p.repo);
        let launch = self.saved.project_launch.get(&project_key(repo));
        let (catalog, _) = addons::catalog(&workspace().join("add-ons"));
        Ok(catalog
            .into_iter()
            .map(|addon| AddonView {
                on: launch.is_some_and(|launch| launch.addons.contains_key(&addon.id)),
                fits: addons::fits(&dir, &addon),
                name: localize(&addon.name),
                summary: localize(&addon.summary),
                warning: localize(&addon.warning),
                source: addon.source.repo.clone(),
                source_url: addons::source_page(&addon, None),
                guide_url: addon
                    .guide
                    .as_deref()
                    .and_then(|guide| addons::source_page(&addon, Some(guide))),
                base: addon.patches.as_ref().and_then(|p| p.base.clone()),
                switches: addon
                    .switches
                    .iter()
                    .map(|(key, value)| format!("{key}={value}"))
                    .collect(),
                id: addon.id,
            })
            .collect())
    }

    /// Turns an add-on on or off for a project (addons.rs). Turning on runs the add-on's
    /// patches on the project's code, so it needs the player's confirmation.
    fn set_addon(&mut self, repo: &str, id: &str, on: bool, confirmed: bool) -> Result<(), String> {
        if self.job_running().0 {
            return Err(msg_str!("Wait for the current job to finish.").into());
        }
        let p = self.project(repo)?;
        let dir = repo_dir(&p.repo);
        let key = project_key(repo);
        let turned_on = self
            .saved
            .project_launch
            .get(&key)
            .is_some_and(|launch| launch.addons.contains_key(id));
        if on {
            if turned_on {
                return Ok(());
            }
            let (catalog, _) = addons::catalog(&workspace().join("add-ons"));
            let addon = catalog
                .into_iter()
                .find(|a| a.id == id)
                .ok_or_else(|| msg!("There is no add-on {id}."))?;
            if !confirmed {
                let warning = &addon.warning;
                return Err(msg!("{warning} Confirm to turn it on."));
            }
            if !dir.join(".git").is_dir() {
                return Err(msg_str!("Install the project first.").into());
            }
            let source =
                addons::fetch_source(&addon, &workspace().join("add-on-sources").join(id))?;
            let mut applied = addons::apply(&dir, &addon, &source)?;
            // Remember what the player had, so turning the add-on off gives it back.
            let switches = self.effective_switches(repo);
            let args = self.effective_args(repo);
            let words: Vec<&str> = args.split_whitespace().collect();
            applied.added_args = addon
                .args
                .iter()
                .filter(|arg| !words.contains(&arg.as_str()))
                .cloned()
                .collect();
            applied.prior = addon
                .switches
                .keys()
                .map(|key| (key.clone(), addons::switch_value(&switches, key)))
                .collect();
            let new_switches = addons::with_switches(&switches, &addon.switches, true);
            let new_args = addons::with_args(&args, &applied.added_args, true);
            let launch = self.launch_mut(repo);
            launch.switches = Some(new_switches);
            if !applied.added_args.is_empty() {
                launch.args = Some(new_args);
            }
            launch.addons.insert(id.to_string(), applied);
        } else {
            if !turned_on {
                return Ok(());
            }
            let applied = self
                .launch_mut(repo)
                .addons
                .get(id)
                .cloned()
                .unwrap_or_default();
            addons::remove(&dir, &applied)?;
            let switches = self.effective_switches(repo);
            let args = self.effective_args(repo);
            let new_switches = addons::restore_switches(&switches, &applied.prior);
            let new_args = addons::with_args(&args, &applied.added_args, false);
            let launch = self.launch_mut(repo);
            launch.switches = Some(new_switches);
            if !applied.added_args.is_empty() {
                launch.args = Some(new_args);
            }
            launch.addons.remove(id);
            self.tidy_launch(repo);
        }
        Ok(())
    }

    /// What the launcher knows about this PC, for advice (unknown when it has not looked yet).
    pub(crate) fn hardware(&self) -> crate::known_problems::Hardware {
        self.system
            .lock()
            .unwrap()
            .as_ref()
            .map(|system| crate::known_problems::Hardware::from_system(system, cfg!(windows)))
            .unwrap_or_default()
    }

    /// Sets one advice switch on the project. Only that switch changes; the advice must still
    /// apply to this PC and the project, and no job may be running.
    fn apply_advice(&mut self, repo: &str, id: &str) -> Result<(), String> {
        refuse_while_job(self.job_running().0)?;
        self.project(repo)?;
        let manifest = crate::known_problems::shipped()?;
        let effective = self.effective_switches(repo);
        let entry =
            crate::known_problems::advice_for(&manifest, repo, &self.hardware(), &effective)
                .into_iter()
                .find(|entry| entry.id == id)
                .ok_or_else(|| msg!("That setting does not apply to this PC any more."))?;
        let Some(advice) = &entry.advice else {
            return Err(msg!("That setting does not apply to this PC any more."));
        };
        let text = with_advice_switch(&effective, &advice.switch)?;
        self.launch_mut(repo).switches = Some(text);
        Ok(())
    }

    /// The switches a project launches with: its own, else the shared ones.
    fn effective_switches(&self, repo: &str) -> String {
        self.saved
            .project_launch
            .get(&project_key(repo))
            .and_then(|launch| launch.switches.clone())
            .unwrap_or_else(|| self.saved.extra_env.clone())
    }

    /// The launch arguments a project uses: its own, else the shared ones.
    fn effective_args(&self, repo: &str) -> String {
        self.saved
            .project_launch
            .get(&project_key(repo))
            .and_then(|launch| launch.args.clone())
            .unwrap_or_else(|| self.saved.launch_args.clone())
    }

    fn launch_mut(&mut self, repo: &str) -> &mut ProjectLaunch {
        self.saved
            .project_launch
            .entry(project_key(repo))
            .or_default()
    }

    /// A project's settings that hold nothing are dropped, so it follows the global ones.
    fn tidy_launch(&mut self, repo: &str) {
        let key = project_key(repo);
        if self.saved.project_launch.get(&key).is_some_and(|launch| {
            launch.args.is_none()
                && launch.switches.is_none()
                && launch.graphics.is_none()
                && launch.external_console.is_none()
                && launch.version_override.is_none()
                && launch.notes.is_empty()
                && launch.addons.is_empty()
                && !launch.keep_game_settings
                && !launch.has_confirmed_preset()
        }) {
            self.saved.project_launch.remove(&key);
        }
    }

    /// The mods folder a mod action should use: the Vodka build's own, else the runtime's.
    fn mods_target(&self, runtime: Option<&str>) -> Result<PathBuf, String> {
        if let Some(repo) = runtime.filter(|r| !r.is_empty()) {
            if let Ok(p) = self.project(repo) {
                let engine = self
                    .saved
                    .custom_meta
                    .get(&project_key(&p.repo))
                    .and_then(|m| m.engine.as_deref());
                if engine == Some("vodka") {
                    if let Some(folder) = vodka_mods_folder(&p) {
                        return Ok(folder);
                    }
                }
            }
        }
        crate::mods::runtime_folder(runtime).ok_or_else(|| NO_MODS.to_owned())
    }

    /// The mods folder of the selected build when it is a Vodka one, so the Mods page reads it.
    pub(crate) fn selected_mods_folder(&self) -> Option<PathBuf> {
        let repo = self.saved.selected.as_deref()?;
        let p = self.project(repo).ok()?;
        let engine = self
            .saved
            .custom_meta
            .get(&project_key(&p.repo))
            .and_then(|m| m.engine.as_deref());
        if engine == Some("vodka") {
            vodka_mods_folder(&p)
        } else {
            None
        }
    }

    fn active_build_engine(&self) -> Option<&'static str> {
        let repo = self.saved.selected.as_deref()?;
        let p = self.project(repo).ok()?;
        let engine = self
            .saved
            .custom_meta
            .get(&project_key(&p.repo))
            .and_then(|m| m.engine.as_deref());
        match engine {
            Some("darner") => Some("darner"),
            Some("larp") => Some("larp"),
            Some("larpcity") => Some("larp"),
            Some("cnf") => Some("larp"),
            Some("vodka") => Some("vodka"),
            Some("victory") => Some("victory"),
            Some("leonida") => Some("leonida"),
            // Vodka first: it is a LarpCity fork, so the larp check would swallow it.
            _ if is_vodka_project(&p, None) => Some("vodka"),
            _ if is_darner_project(&p, None) => Some("darner"),
            _ if is_larp_project(&p, None) => Some("larp"),
            _ if is_leonida_source(&p.source_dir()) => Some("leonida"),
            _ => None,
        }
    }

    fn active_build_home(&self) -> PathBuf {
        if let Some(repo) = self.saved.selected.as_deref() {
            if let Ok(p) = self.project(repo) {
                if let Some(custom_path) = self
                    .saved
                    .custom_meta
                    .get(&project_key(&p.repo))
                    .and_then(|m| m.settings_path.as_deref())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                {
                    return PathBuf::from(custom_path);
                }
                let engine = self.active_build_engine();
                if engine == Some("darner") {
                    if let Some(custom) = std::env::var_os("DARNER_HOME").filter(|v| !v.is_empty())
                    {
                        return PathBuf::from(custom);
                    }
                    return crate::brand::local_base().join("darner");
                }
                if engine == Some("larp") {
                    if let Some(custom) = std::env::var_os("LARP_HOME").filter(|v| !v.is_empty()) {
                        return PathBuf::from(custom);
                    }
                    let data_dir = project_data(&p.repo);
                    if data_dir.is_dir() {
                        return data_dir;
                    }
                    if let Some(exe) = p.local_exe.as_deref() {
                        let exe_path = Path::new(exe);
                        if let Some(dir) = exe_path.parent() {
                            if dir.join("settings.ini").is_file() {
                                return dir.to_path_buf();
                            }
                            if let Some(parent) = dir.parent() {
                                if parent.join("settings.ini").is_file() {
                                    return parent.to_path_buf();
                                }
                            }
                        }
                    }
                    return crate::brand::local_base().join("larp");
                }
                if engine == Some("leonida") {
                    let ws_data = workspace().join("data").join(slug(&p.repo));
                    if ws_data.exists() {
                        return ws_data;
                    }
                    if let Some(local) = std::env::var_os("LOCALAPPDATA") {
                        return PathBuf::from(local).join("Leonida").join("d3d12");
                    }
                    return ws_data;
                }
                if !p.repo.eq_ignore_ascii_case("trustno1-coder/VIctory-NVIDIA") {
                    let ws_data = workspace().join("data").join(slug(&p.repo));
                    if ws_data.exists() {
                        return ws_data;
                    }
                }
            }
        }
        crate::sdk::victory_home()
    }

    fn import_local_projects(&mut self, items: Vec<LocalImportItem>) -> usize {
        let mut count = 0usize;
        let mut first_repo = None;
        for item in items {
            let path = PathBuf::from(&item.path);
            let norm = item.path.to_ascii_lowercase();
            let exists = self.saved.custom.iter().any(|p| {
                if item.kind == "exe" {
                    p.local_exe
                        .as_deref()
                        .is_some_and(|e| e.to_ascii_lowercase() == norm)
                } else {
                    p.local_source
                        .as_deref()
                        .is_some_and(|s| s.to_string_lossy().to_ascii_lowercase() == norm)
                }
            });
            if exists {
                continue;
            }
            let base_slug: String = item
                .name
                .chars()
                .map(|c| {
                    if c.is_ascii_alphanumeric() {
                        c.to_ascii_lowercase()
                    } else {
                        '-'
                    }
                })
                .collect();
            let base_slug = base_slug.trim_matches('-');
            let base_slug = if base_slug.is_empty() {
                "local"
            } else {
                base_slug
            };
            let mut repo = format!("local://{base_slug}");
            let mut n = 2usize;
            while self.saved.custom.iter().any(|p| p.repo == repo) {
                repo = format!("local://{base_slug}-{n}");
                n += 1;
            }
            let (local_exe, local_source) = if item.kind == "exe" {
                (Some(item.path.clone()), None)
            } else {
                (None, Some(path))
            };
            if first_repo.is_none() {
                first_repo = Some(repo.clone());
            }
            self.saved.custom.insert(
                0,
                Project {
                    name: item.name,
                    repo,
                    branch: None,
                    gpu: item.gpu,
                    fps: None,
                    render: None,
                    verified: false,
                    summary: item.summary,
                    custom: true,
                    home_url: item.home_url,
                    update_url: None,
                    local_exe,
                    local_source,
                    archive_exe: None,
                    download: None,
                    highlights: Vec::new(),
                    blockers: Vec::new(),
                    listing: Default::default(),
                },
            );
            count += 1;
        }
        if let Some(repo) = first_repo {
            self.saved.selected = Some(repo);
        }
        count
    }

    /// After the preset question: a standalone program starts; a game build asks for a save first.
    fn continue_play(&mut self, p: &Project) -> Value {
        if p.runs_standalone() {
            let ctx = self.ctx.clone();
            self.start(&ctx, p.clone(), Kind::Play(saves::LaunchSave::Continue));
            json!({ "next": "started" })
        } else {
            json!({ "next": "saves" })
        }
    }

    fn accept_import(
        &mut self,
        repo: &str,
        imported: Result<LaunchPreset, String>,
    ) -> Result<String, String> {
        let mut preset = imported?;
        preset.projects = vec![project_key(repo)];
        preset.repo_script = None;
        let index = presets::store(&mut self.saved.launch_presets, preset)?;
        Ok(self.saved.launch_presets[index].name.clone())
    }

    /// Whether Install or Update of `p` waits in the queue instead of starting now (#334):
    /// while a queue runs, or while another project compiles. A project that downloads a
    /// ready-made program compiles nothing, so it starts beside the builds when nothing
    /// else (a game, a warm-up) runs.
    pub(crate) fn should_queue(&self, p: &Project) -> bool {
        if !self.job.lock().unwrap().running && !may_compile(p) {
            return false;
        }
        if self.bulk.as_ref().is_some_and(super::bulk::Bulk::running) {
            return true;
        }
        let key = ProjectBuilds::key(&p.repo);
        self.builds.0.iter().any(|(other, job)| {
            other != &key && {
                let job = job.lock().unwrap();
                job.running
                    && job
                        .repo
                        .as_deref()
                        .and_then(|repo| self.project(repo).ok())
                        .is_none_or(|other| may_compile(&other))
            }
        })
    }

    /// Starts the install or update of `p` now, with its own checks.
    pub(crate) fn start_install(&mut self, p: Project) -> Result<(), String> {
        install_allowed(&self.saved, &p)?;
        if self.job.lock().unwrap().running
            || self
                .builds
                .get(&p.repo)
                .is_some_and(|job| job.lock().unwrap().running)
        {
            return Err(msg_str!("Wait for the current job to finish.").into());
        }
        let ctx = self.ctx.clone();
        self.start(&ctx, p, Kind::Install);
        Ok(())
    }

    /// Ends the running warm-up (its process and the workers it started).
    fn stop_job(&self) {
        let (pid, repo) = {
            let mut j = self.job.lock().unwrap();
            j.stopped = true;
            (j.pid, j.repo.clone())
        };
        // A git the job runs ends with the programs it started, not left working on its own.
        if let Some(repo) = &repo {
            crate::git_locks::stop_for(repo);
        }
        if let Some(pid) = pid {
            // A close first, so the game can save; forced only if it is still running later.
            crate::platform::stop_program(pid);
            // On a Mac the pid is the runner's: the game is a Windows program in its bottle or prefix.
            // Still there after the close and the forced stop: end what runs there.
            let through_runner = self.job.lock().unwrap().through_runner;
            if let (true, Some(runner)) = (through_runner, crate::runner::current()) {
                let job = self.job.clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(10));
                    if job.lock().unwrap().pid == Some(pid) {
                        runner.end_all();
                    }
                });
            }
        }
    }

    /// Fills a custom project's empty description, site and picture from its repository's page
    /// (GitHub or a Gitea/Forgejo host). The picture is saved in `pictures\`, where the window
    /// can show it; nothing the player already set is replaced. Answers the values it set.
    fn fill_repo_info(&mut self, repo: &str) -> Value {
        let Some(info) = super::listing::repo_info(repo) else {
            return Value::Null;
        };
        let mut summary = None;
        let mut home_url = None;
        if let Some(p) = self.saved.custom.iter_mut().find(|p| p.repo == repo) {
            if p.summary.trim().is_empty() {
                if let Some(text) = info.description {
                    p.summary = text.clone();
                    summary = Some(text);
                }
            }
            if p.home_url.is_none() {
                if let Some(site) = info.website {
                    p.home_url = Some(site.clone());
                    home_url = Some(site);
                }
            }
        }
        let key = project_key(repo);
        let mut image = None;
        let known = self
            .saved
            .custom_meta
            .get(&key)
            .is_some_and(|m| m.image.is_some());
        if !known {
            if let Some(avatar) = info.avatar {
                if let Some(path) = save_picture(&key, &avatar) {
                    self.saved.custom_meta.entry(key).or_default().image = Some(path.clone());
                    image = Some(path);
                }
            }
        }
        json!({ "summary": summary, "image": image, "home_url": home_url })
    }

    /// Puts a repo added by link at the top of the list and picks it.
    fn add_custom(&mut self, repo: String, branch: Option<String>) {
        // A link to one folder of a repo is named after that folder.
        let name = repo
            .rsplit_once('#')
            .map_or(repo.as_str(), |(_, folder)| folder)
            .split('/')
            .next_back()
            .unwrap_or(&repo)
            .trim_end_matches(".git")
            .to_string();
        self.saved.custom.retain(|p| p.repo != repo);
        self.saved.custom.insert(
            0,
            Project {
                name,
                repo: repo.clone(),
                branch,
                gpu: Vec::new(),
                fps: None,
                render: None,
                verified: false,
                summary: String::new(),
                custom: true,
                local_exe: None,
                local_source: None,
                archive_exe: None,
                home_url: None,
                update_url: None,
                download: None,
                highlights: Vec::new(),
                blockers: Vec::new(),
                listing: Default::default(),
            },
        );
        self.saved.selected = Some(repo);
    }
}

/// The responsibility warnings the player can accept. Anything else is refused.
const RESPONSIBILITY_IDS: [&str; 5] = [
    "import-repo",
    "agent-access",
    "agent-patch",
    "dev-mode",
    "agent-auto-approve",
];

/// The id as the fixed list spells it, or None for an unknown id.
fn known_responsibility(id: &str) -> Option<&'static str> {
    RESPONSIBILITY_IDS
        .iter()
        .copied()
        .find(|known| *known == id)
}

/// The folder a Vodka build keeps `launcher-config.json` and its runtimes in: beside `vodka.exe`,
/// else wherever the launcher installed it.
fn vodka_root(p: &Project) -> Result<PathBuf, String> {
    let exe = p
        .local_exe
        .as_deref()
        .map(PathBuf::from)
        .or_else(|| p.archive_program())
        .or_else(|| rust_install(&p.repo).and_then(|i| i.executable));
    crate::vodka_config::root(exe.as_deref())
        .ok_or_else(|| "Install the build first: Vodka's files sit beside its vodka.exe.".to_owned())
}

/// `mods` beside a Vodka build's `vodka.exe`, which is where it loads them.
fn vodka_mods_folder(p: &Project) -> Option<PathBuf> {
    let exe = p
        .local_exe
        .as_deref()
        .map(PathBuf::from)
        .or_else(|| p.archive_program())
        .or_else(|| rust_install(&p.repo).and_then(|i| i.executable));
    crate::mods::folder_beside(exe.as_deref()).or_else(|| crate::mods::runtime_folder(Some("vodka")))
}

/// Opens an https link in the player's browser. Only plain https links are accepted, and no shell
/// is involved: the link is passed to Explorer as one argument.
fn open_link(url: &str) -> Result<(), String> {
    let plain = url.len() <= 2048
        && url.starts_with("https://")
        && !url.chars().any(|c| c.is_control() || c.is_whitespace());
    if !plain {
        return Err(msg_str!("Only https links can be opened from the launcher.").into());
    }
    crate::platform::open_url(url)
}

/// VIctory-NVIDIA loads its mods with LoadLibrary: there is a mods folder on Windows only.
const NO_MODS: &str = msg_str!("Mods are loaded on Windows only: this PC has no mods folder.");

/// Downloads a repository's picture into `pictures\` (the window can only show files there)
/// and returns its path. At most 2 MB, and only a real PNG, JPEG or WebP.
fn save_picture(key: &str, url: &str) -> Option<String> {
    use std::io::Read as _;

    let mut bytes = Vec::new();
    crate::download::agent()
        .get(url)
        .call()
        .ok()?
        .into_reader()
        .take(2 * 1024 * 1024)
        .read_to_end(&mut bytes)
        .ok()?;
    let ext = if bytes.starts_with(b"\x89PNG") {
        "png"
    } else if bytes.starts_with(b"\xff\xd8") {
        "jpg"
    } else if bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP") {
        "webp"
    } else {
        return None;
    };
    let pics = workspace().join("pictures");
    std::fs::create_dir_all(&pics).ok()?;
    let path = pics.join(format!(
        "custom-{}.{ext}",
        key.replace(['/', ':', '\\'], "_")
    ));
    std::fs::write(&path, bytes).ok()?;
    Some(path.display().to_string())
}

fn open_folder(path: &Path) -> Result<(), String> {
    crate::platform::open_folder(path)
}

fn reveal(path: &Path) -> Result<(), String> {
    crate::platform::reveal(path)
}

/// The saves a project can start from: this build's, other builds' and the favourites.
fn saves_list(project: &Project, builds: &[Project]) -> Value {
    let ws = workspace();
    // Builds' own saves stay in `<workspace>\data`; with a shared saves folder this
    // build plays from that one, and the builds' own saves are offered to copy from.
    let data = ws.join("data");
    let project_data = project_data(&project.repo);
    let checkpoint_root = ws.join("checkpoints");
    let current = saves::save_folder(&project_data);
    // The details, and the titles the launcher makes itself, in the player's language.
    // Other builds' and checkpoints' names are shown as they are.
    let option =
        |title: String, detail: &str, kind: &str, path: Option<&Path>, source: Option<&Path>| {
            json!({
                "title": title,
                "detail": localize(detail),
                "kind": kind,
                "path": path.map(|p| p.display().to_string()),
                "source": source.map(|p| p.display().to_string()),
            })
        };
    let mut this_build = vec![
        option(
            localize(msg_str!("Continue")),
            msg_str!("Use this build's active save."),
            "continue",
            None,
            current.as_deref(),
        ),
        option(
            localize(msg_str!("Start fresh")),
            msg_str!("Begin a new game in a separate save profile."),
            "fresh",
            None,
            None,
        ),
    ];
    for (name, path) in saves::previous_saves(&project_data) {
        this_build.push(option(
            localize(&name),
            msg_str!("Starts from a copy of an earlier save."),
            "copy",
            Some(&path),
            Some(&path),
        ));
    }
    let mut other_builds = Vec::new();
    // With a shared saves folder, this build plays from it and its own `<data>\<build>` still
    // exists: it must not be offered as another build. A clone link's folder is a hash
    // (`git-<hex>`), so such a build is shown by its name.
    let own_state = project_state(&project.repo);
    for entry in std::fs::read_dir(&data).into_iter().flatten().flatten() {
        let path = entry.path();
        if path == project_data || path == own_state {
            continue;
        }
        if let Some(save) = saves::save_folder(&path) {
            let folder = entry.file_name().to_string_lossy().into_owned();
            let name = builds
                .iter()
                .find(|b| slug(&b.repo) == folder)
                .map(|b| b.name.trim().to_owned())
                .filter(|name| !name.is_empty())
                .unwrap_or_else(|| folder.replacen('_', "/", 1));
            other_builds.push((name, save));
        }
    }
    for (label, env_key, folder) in [
        ("Darner (standalone)", "DARNER_HOME", "darner"),
        ("VIctory (standalone)", "VICTORY_HOME", "victory"),
        ("CNF / Larp (standalone)", "LARP_HOME", "larp"),
    ] {
        let home = std::env::var_os(env_key)
            .filter(|v| !v.is_empty())
            .map(PathBuf::from)
            .or_else(|| crate::brand::local_base().join(folder).into());
        if let Some(base) = home {
            let native_data = base.join("data");
            if native_data != project_data {
                if let Some(path) = saves::save_folder(&native_data) {
                    other_builds.push((label.to_owned(), path));
                }
            }
        }
    }
    other_builds.sort();
    let mut favorites = Vec::new();
    for entry in std::fs::read_dir(&checkpoint_root)
        .into_iter()
        .flatten()
        .flatten()
    {
        let filename = entry.file_name();
        if let Some(name) = filename
            .to_str()
            .and_then(|name| name.strip_prefix("Checkpoint - "))
        {
            if entry.path().is_dir() {
                favorites.push((name.to_owned(), entry.path()));
            }
        }
    }
    favorites.sort();
    let slots = current
        .as_deref()
        .map(crate::saves::scan_save_slots)
        .unwrap_or_default();
    json!({
        "has_current": current.is_some(),
        "this_build": this_build,
        "other_builds": other_builds.iter().map(|(n, p)| option(n.clone(), msg_str!("Copies this build's active save."), "copy", Some(p), Some(p))).collect::<Vec<_>>(),
        "favorites": favorites.iter().map(|(n, p)| option(n.clone(), msg_str!("Starts from a copy of this checkpoint."), "copy", Some(p), None)).collect::<Vec<_>>(),
        "slots": slots,
    })
}

fn resolve_allowed_save_slot(slot_path: &str) -> Result<PathBuf, String> {
    let target = std::fs::canonicalize(Path::new(slot_path.trim()))
        .map_err(|e| format!("Save folder not found: {e}"))?;
    let ws_data = std::fs::canonicalize(workspace().join("data")).ok();
    let native_data = std::fs::canonicalize(crate::sdk::victory_home().join("data")).ok();
    let allowed = [ws_data.as_deref(), native_data.as_deref()]
        .into_iter()
        .flatten()
        .any(|root| target.starts_with(root));
    if !allowed || !target.is_dir() {
        return Err("Save folder is outside known save roots.".into());
    }
    Ok(target)
}

/// Refuses an Apply while a job runs (the window shows the same rule).
fn refuse_while_job(running: bool) -> Result<(), String> {
    if running {
        Err(msg!("Wait for the current job to finish."))
    } else {
        Ok(())
    }
}

/// The project's switch text with the one advice switch set (its line replaced, or added).
/// Every other line is kept as it is.
fn with_advice_switch(current: &str, switch: &str) -> Result<String, String> {
    let (name, value) = switch
        .split_once('=')
        .ok_or_else(|| msg!("The advice switch is not NAME=value."))?;
    let mut pairs = std::collections::BTreeMap::new();
    pairs.insert(name.to_string(), value.to_string());
    Ok(addons::with_switches(current, &pairs, true))
}

/// One add-on for the Launch tab (`addons`).
#[derive(Serialize)]
struct AddonView {
    id: String,
    name: String,
    summary: String,
    /// What turning it on changes, shown before the player confirms.
    warning: String,
    /// The source's clone address, and its page at the pinned commit (GitHub only).
    source: String,
    source_url: Option<String>,
    /// The porting guide at the pinned commit, for a project the patches don't fit.
    guide_url: Option<String>,
    /// The commit the patches were cut against.
    base: Option<String>,
    /// The switches it sets, as `NAME=value` lines.
    switches: Vec<String>,
    on: bool,
    /// Whether the project's history has `base`; null when that can't be told.
    fits: Option<bool>,
}

#[cfg(test)]
mod advice_tests {
    use super::{refuse_while_job, with_advice_switch};

    #[test]
    fn apply_writes_only_the_one_switch() {
        let current = "VICTORY_A=0\nVICTORY_B=1";
        assert_eq!(
            with_advice_switch(current, "VICTORY_INPLACE=1").unwrap(),
            "VICTORY_A=0\nVICTORY_B=1\nVICTORY_INPLACE=1"
        );
        // A switch already set is replaced; its line moves to the end (order of switches does not matter).
        assert_eq!(
            with_advice_switch(current, "VICTORY_A=1").unwrap(),
            "VICTORY_B=1\nVICTORY_A=1"
        );
        assert_eq!(
            with_advice_switch("", "VICTORY_X=2").unwrap(),
            "VICTORY_X=2"
        );
        assert!(with_advice_switch(current, "VICTORY_A").is_err());
    }

    #[test]
    fn apply_is_refused_while_a_job_runs() {
        assert!(refuse_while_job(true).is_err());
        assert!(refuse_while_job(false).is_ok());
    }
}

#[cfg(test)]
mod responsibility_tests {
    use super::known_responsibility;

    #[test]
    fn only_the_fixed_warning_ids_are_accepted() {
        assert_eq!(known_responsibility("import-repo"), Some("import-repo"));
        assert_eq!(known_responsibility("agent-access"), Some("agent-access"));
        assert_eq!(known_responsibility("agent-patch"), Some("agent-patch"));
        assert_eq!(known_responsibility(""), None);
        assert_eq!(known_responsibility("Import-Repo"), None);
        assert_eq!(known_responsibility("import-repo "), None);
        assert_eq!(known_responsibility("../settings"), None);
    }

    #[test]
    fn apply_local_zip_updates_package_clears_shader_replace_and_reads_version() {
        let root = std::env::temp_dir().join(format!("lvi-local-zip-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let target_exe = root.join("Larp").join("bin").join("larp.exe");
        let sr = root.join("Larp").join("bin").join("shader-replace");
        std::fs::create_dir_all(&sr).unwrap();
        std::fs::write(&target_exe, b"old-exe").unwrap();
        std::fs::write(sr.join("stale.dxil"), b"old-dxil").unwrap();

        let zip_path = root.join("larp-v1.1.6-windows-nvidia-UPDATE.zip");
        {
            let file = std::fs::File::create(&zip_path).unwrap();
            let mut zw = zip::ZipWriter::new(file);
            let opts = zip::write::SimpleFileOptions::default();
            zw.start_file("Larp/BUILD.txt", opts).unwrap();
            std::io::Write::write_all(&mut zw, b"larp v1.1.6 (main)\n").unwrap();
            zw.start_file("Larp/bin/larp.exe", opts).unwrap();
            std::io::Write::write_all(&mut zw, b"new-exe").unwrap();
            zw.start_file("Larp/bin/shader-replace/fresh.dxil", opts)
                .unwrap();
            std::io::Write::write_all(&mut zw, b"new-dxil").unwrap();
            zw.finish().unwrap();
        }

        let (count, ver) = super::apply_local_zip(&zip_path, &target_exe).unwrap();
        assert_eq!(count, 3);
        assert_eq!(ver.as_deref(), Some("v1.1.6"));
        assert_eq!(std::fs::read(&target_exe).unwrap(), b"new-exe");
        assert!(!sr.join("stale.dxil").exists());
        assert_eq!(std::fs::read(sr.join("fresh.dxil")).unwrap(), b"new-dxil");
        assert_eq!(
            super::replace_version_tag("Larp v1.1.3 (Local)", "v1.1.6"),
            "Larp v1.1.6 (Local)"
        );
        let _ = std::fs::remove_dir_all(&root);
    }
}

/// Replaces `target_exe` (or the whole package folder aligned around it) from `src` ZIP.
/// Clears any existing `shader-replace` directory included in the archive and extracts any
/// detected version string (`vX.Y.Z` from `BUILD.txt` or the archive name).
fn apply_local_archive(src: &Path, target_exe: &Path) -> Result<(usize, Option<String>), String> {
    let tmp = std::env::temp_dir().join(format!("lvi-local-arch-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&tmp);
    let res = (|| -> Result<(usize, Option<String>), String> {
        crate::build_zip::unpack_archive_raw(src, &tmp)?;
        let mut exes: Vec<PathBuf> = Vec::new();
        let mut files: Vec<(PathBuf, Vec<String>)> = Vec::new();
        let mut stack = vec![tmp.clone()];
        while let Some(dir) = stack.pop() {
            for entry in std::fs::read_dir(&dir).map_err(|e| e.to_string())? {
                let entry = entry.map_err(|e| e.to_string())?;
                let p = entry.path();
                if p.is_dir() {
                    stack.push(p);
                } else {
                    let rel = p.strip_prefix(&tmp).unwrap_or(&p);
                    let parts: Vec<String> = rel
                        .components()
                        .filter_map(|c| match c {
                            std::path::Component::Normal(s) => s.to_str().map(str::to_owned),
                            _ => None,
                        })
                        .collect();
                    if p.extension().is_some_and(|e| e.eq_ignore_ascii_case("exe")) {
                        exes.push(p.clone());
                    }
                    files.push((p, parts));
                }
            }
        }
        let target_name = target_exe
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("")
            .to_ascii_lowercase();
        let chosen = exes
            .iter()
            .find(|p| {
                p.file_name()
                    .and_then(|n| n.to_str())
                    .is_some_and(|n| n.eq_ignore_ascii_case(&target_name))
            })
            .or_else(|| exes.first())
            .ok_or("No .exe found inside the archive.")?;
        if files.len() <= 1 {
            std::fs::copy(chosen, target_exe)
                .map_err(|e| format!("Could not write {}: {e}", target_exe.display()))?;
            let ver = src
                .file_stem()
                .and_then(|s| s.to_str())
                .and_then(extract_version_tag);
            return Ok((1, ver));
        }
        let chosen_parts: Vec<String> = chosen
            .strip_prefix(&tmp)
            .unwrap_or(chosen)
            .components()
            .filter_map(|c| match c {
                std::path::Component::Normal(s) => s.to_str().map(str::to_owned),
                _ => None,
            })
            .collect();
        let dir_parts = &chosen_parts[..chosen_parts.len().saturating_sub(1)];
        let target_parent = target_exe
            .parent()
            .ok_or("Target executable has no parent folder.")?;
        let target_comps: Vec<String> = target_parent
            .components()
            .filter_map(|c| match c {
                std::path::Component::Normal(s) => s.to_str().map(str::to_owned),
                _ => None,
            })
            .collect();
        let mut matched = 0usize;
        while matched < dir_parts.len() && matched < target_comps.len() {
            if !dir_parts[dir_parts.len() - 1 - matched]
                .eq_ignore_ascii_case(&target_comps[target_comps.len() - 1 - matched])
            {
                break;
            }
            matched += 1;
        }
        let strip_prefix = if matched > 0 {
            &dir_parts[..dir_parts.len() - matched]
        } else {
            dir_parts
        };
        let mut dest_root = target_parent.to_path_buf();
        for _ in 0..matched {
            if let Some(p) = dest_root.parent() {
                dest_root = p.to_path_buf();
            }
        }
        let mut extracted = 0usize;
        let mut build_txt: Option<String> = None;
        for (src_path, parts) in &files {
            let rel = if !strip_prefix.is_empty() && parts.starts_with(strip_prefix) {
                &parts[strip_prefix.len()..]
            } else if strip_prefix.is_empty() {
                parts.as_slice()
            } else {
                continue;
            };
            if rel.is_empty() {
                continue;
            }
            let mut out_path = dest_root.clone();
            for p in rel {
                out_path.push(p);
            }
            if let Some(parent) = out_path.parent() {
                std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
            }
            if rel
                .last()
                .is_some_and(|n| n.eq_ignore_ascii_case("BUILD.txt"))
            {
                build_txt = std::fs::read_to_string(src_path).ok();
            }
            std::fs::copy(src_path, &out_path).map_err(|e| e.to_string())?;
            extracted += 1;
        }
        let ver = build_txt
            .as_deref()
            .and_then(extract_version_tag)
            .or_else(|| {
                src.file_stem()
                    .and_then(|s| s.to_str())
                    .and_then(extract_version_tag)
            });
        Ok((extracted, ver))
    })();
    let _ = std::fs::remove_dir_all(&tmp);
    res
}

fn apply_local_zip(src: &Path, target_exe: &Path) -> Result<(usize, Option<String>), String> {
    let f = std::fs::File::open(src).map_err(|e| format!("Could not open ZIP: {e}"))?;
    let mut arch = zip::ZipArchive::new(f).map_err(|e| format!("Invalid ZIP archive: {e}"))?;
    let target_name = target_exe
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();

    let mut chosen: Option<(usize, Vec<String>)> = None;
    let mut file_entries: Vec<(usize, Vec<String>)> = Vec::new();
    for i in 0..arch.len() {
        let entry = arch.by_index(i).map_err(|e| e.to_string())?;
        if entry.is_dir() {
            continue;
        }
        let raw_name = entry.name().map_err(|e| e.to_string())?.into_owned();
        let parts: Vec<String> = crate::build_zip::entry_parts(&raw_name)
            .ok_or_else(|| format!("Unsafe path inside ZIP: {raw_name}"))?
            .into_iter()
            .map(str::to_owned)
            .collect();
        if parts.is_empty() {
            continue;
        }
        let lower = parts.last().unwrap().to_ascii_lowercase();
        if lower.ends_with(".exe") {
            let exact = !target_name.is_empty() && lower == target_name;
            let known = matches!(
                lower.as_str(),
                "darner.exe" | "victory.exe" | "leonida.exe" | "larp.exe" | "vodka.exe"
            );
            if exact || chosen.is_none() || known {
                chosen = Some((i, parts.clone()));
            }
        }
        file_entries.push((i, parts));
    }

    let (idx, chosen_parts) = chosen.ok_or("No .exe found inside the ZIP archive.")?;
    if file_entries.len() <= 1 {
        let mut entry = arch.by_index(idx).map_err(|e| e.to_string())?;
        let mut out = std::fs::File::create(target_exe)
            .map_err(|e| format!("Could not write {}: {e}", target_exe.display()))?;
        std::io::copy(&mut entry, &mut out)
            .map_err(|e| format!("Could not extract executable: {e}"))?;
        let ver = src
            .file_stem()
            .and_then(|s| s.to_str())
            .and_then(extract_version_tag);
        return Ok((1, ver));
    }

    // Align the ZIP's directory hierarchy with target_exe's parent folders.
    let zip_dir_parts = &chosen_parts[..chosen_parts.len() - 1];
    let target_parent = target_exe
        .parent()
        .ok_or("Target executable has no parent folder.")?;
    let target_comps: Vec<String> = target_parent
        .components()
        .filter_map(|c| match c {
            std::path::Component::Normal(s) => s.to_str().map(str::to_owned),
            _ => None,
        })
        .collect();
    let mut matched = 0usize;
    while matched < zip_dir_parts.len() && matched < target_comps.len() {
        let z = &zip_dir_parts[zip_dir_parts.len() - 1 - matched];
        let t = &target_comps[target_comps.len() - 1 - matched];
        if !z.eq_ignore_ascii_case(t) {
            break;
        }
        matched += 1;
    }
    let strip_prefix = if matched > 0 {
        &zip_dir_parts[..zip_dir_parts.len() - matched]
    } else {
        zip_dir_parts
    };
    let mut dest_root = target_parent.to_path_buf();
    for _ in 0..matched {
        if let Some(p) = dest_root.parent() {
            dest_root = p.to_path_buf();
        }
    }

    // Remove stale shader-replace folders replaced by this archive.
    let mut cleared_sr: std::collections::HashSet<PathBuf> = std::collections::HashSet::new();
    for (_, parts) in &file_entries {
        let rel = if !strip_prefix.is_empty() && parts.starts_with(strip_prefix) {
            &parts[strip_prefix.len()..]
        } else if strip_prefix.is_empty() {
            parts.as_slice()
        } else {
            continue;
        };
        if let Some(pos) = rel
            .iter()
            .position(|p| p.eq_ignore_ascii_case("shader-replace"))
        {
            let mut sr_dir = dest_root.clone();
            for p in &rel[..=pos] {
                sr_dir.push(p);
            }
            if cleared_sr.insert(sr_dir.clone()) && sr_dir.is_dir() {
                let _ = std::fs::remove_dir_all(&sr_dir);
            }
        }
    }

    let mut extracted = 0usize;
    let mut build_txt: Option<String> = None;
    for (i, parts) in &file_entries {
        let rel = if !strip_prefix.is_empty() && parts.starts_with(strip_prefix) {
            &parts[strip_prefix.len()..]
        } else if strip_prefix.is_empty() {
            parts.as_slice()
        } else {
            continue;
        };
        if rel.is_empty() {
            continue;
        }
        let mut out_path = dest_root.clone();
        for p in rel {
            out_path.push(p);
        }
        if let Some(parent) = out_path.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|e| format!("Could not create {}: {e}", parent.display()))?;
        }
        let mut entry = arch.by_index(*i).map_err(|e| e.to_string())?;
        if rel
            .last()
            .is_some_and(|n| n.eq_ignore_ascii_case("BUILD.txt"))
        {
            let mut text = String::new();
            let _ = std::io::Read::read_to_string(&mut entry, &mut text);
            build_txt = Some(text.clone());
            std::fs::write(&out_path, text.as_bytes())
                .map_err(|e| format!("Could not write {}: {e}", out_path.display()))?;
        } else {
            let mut out = std::fs::File::create(&out_path)
                .map_err(|e| format!("Could not write {}: {e}", out_path.display()))?;
            std::io::copy(&mut entry, &mut out)
                .map_err(|e| format!("Could not extract {}: {e}", out_path.display()))?;
        }
        extracted += 1;
    }

    let ver = build_txt
        .as_deref()
        .and_then(extract_version_tag)
        .or_else(|| {
            src.file_stem()
                .and_then(|s| s.to_str())
                .and_then(extract_version_tag)
        });
    Ok((extracted, ver))
}

fn extract_version_tag(text: &str) -> Option<String> {
    for tok in
        text.split(|c: char| !(c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_'))
    {
        let t = tok.trim_matches(|c: char| !c.is_ascii_alphanumeric());
        let rest = t
            .strip_prefix('v')
            .or_else(|| t.strip_prefix('V'))
            .unwrap_or("");
        if let Some(first) = rest.chars().next() {
            if first.is_ascii_digit() && rest.contains('.') {
                let ver_part: String = rest
                    .chars()
                    .take_while(|c| c.is_ascii_digit() || *c == '.')
                    .collect();
                if ver_part.split('.').count() >= 2 && !ver_part.ends_with('.') {
                    return Some(format!("v{ver_part}"));
                }
            }
        }
    }
    None
}

fn replace_version_tag(text: &str, new_ver: &str) -> String {
    if let Some(old) = extract_version_tag(text) {
        text.replacen(&old, new_ver, 1)
    } else {
        text.to_owned()
    }
}

/// What stops an install or update of `p` whenever it would start: a taken-down project,
/// or add-ons whose patches the update would drop.
fn install_allowed(saved: &Saved, p: &Project) -> Result<(), String> {
    // A taken-down project is not installed or updated again; its installed copy still plays.
    if p.listing.nuked.is_some() {
        return Err(msg!(
            "This project was taken down, so it cannot be installed or updated. An installed copy can still be played."
        ));
    }
    // An update resets the project's code, which would drop an add-on's patches
    // while its switches stayed on. Turn the add-ons off first.
    let on = saved
        .project_launch
        .get(&project_key(&p.repo))
        .map(|launch| launch.addons.keys().cloned().collect::<Vec<_>>())
        .unwrap_or_default();
    if !on.is_empty() {
        let addons = on.join(", ");
        return Err(msg!(
            "Turn off {addons} before updating this project: an update resets its code, and the add-on's patches would be lost."
        ));
    }
    Ok(())
}

/// A program's version line (`node --version`), or "not found".
fn program_version(program: &str, args: &[&str]) -> String {
    let mut command = std::process::Command::new(program);
    command.args(args);
    crate::platform::configure_background_command(&mut command);
    command
        .output()
        .ok()
        .map(|out| {
            String::from_utf8_lossy(&out.stdout)
                .trim()
                .lines()
                .next()
                .unwrap_or_default()
                .to_owned()
        })
        .filter(|line| !line.is_empty())
        .unwrap_or_else(|| "not found".into())
}

/// The last `count` lines of the newest log in the workspace's logs folder, if any.
fn newest_log_tail(count: usize) -> Vec<String> {
    let Ok(entries) = std::fs::read_dir(workspace().join("logs")) else {
        return Vec::new();
    };
    let newest = entries
        .flatten()
        .filter(|entry| entry.path().extension().is_some_and(|ext| ext == "log"))
        .filter_map(|entry| {
            let modified = entry.metadata().ok()?.modified().ok()?;
            Some((modified, entry.path()))
        })
        .max_by_key(|(modified, _)| *modified);
    let Some((_, path)) = newest else {
        return Vec::new();
    };
    let name = path
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default();
    let text = std::fs::read_to_string(&path).unwrap_or_default();
    let mut lines = vec![format!("({name})")];
    let tail: Vec<&str> = text.lines().rev().take(count).collect();
    lines.extend(tail.into_iter().rev().map(str::to_owned));
    lines
}
