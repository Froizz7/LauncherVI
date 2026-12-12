// The launcher's snapshot, as src-tauri/src/launcher/view.rs sends it.

export type OutputResolution = "Default" | "P720" | "P936" | "P1080" | "P1440" | "P2160" | "Screen"
export type MemorySaver = "Normal" | "Light" | "VeryLight"

export interface Graphics {
  series_s: boolean
  render_scale: number
  fix_8gb: boolean
  bright_shadows: boolean
  fullscreen: boolean
  output: OutputResolution
  memory: MemorySaver
  runtime?: RuntimeOptions
}

export interface RuntimeOptions {
  frame_rate: number | null
  stream_budget: boolean
  skip_intro: boolean
}

export interface ControllerControl {
  id: string
  label: string
  default_key: number
  key: number
}

export interface ControllerKeys {
  on: boolean
  controls: ControllerControl[]
}

export interface AddonView {
  id: string
  name: string
  summary: string
  warning: string
  source: string
  source_url: string | null
  guide_url: string | null
  base: string | null
  switches: string[]
  on?: boolean
  active?: boolean
  fits: boolean | null
}

export interface ScriptOptions {
  ray_tracing: boolean
  probe_rays: boolean
  hooks: boolean
}

export interface LaunchPreset {
  name: string
  args: string
  switches: string | null
  script_options: ScriptOptions | null
  projects?: string[]
  repo_script?: string | null
}

/** The player's PC, as the launcher found it (src-tauri/src/system.rs). */
export interface SystemInfo {
  gpus: { name: string; vendor: "NVIDIA" | "AMD" | "Intel" | "Apple" | "Other"; vram_gb: number | null }[]
  ram_gb: number | null
  cpu: string | null
  cpu_cores: number | null
  os?: string | null
  windows_build?: number | null
  hags?: boolean | null
  avx2?: boolean | null
  vc_redist?: boolean | null
  translated?: boolean
  commit_limit_gb?: number | null
  commit_used_gb?: number | null
  os_version?: string | null
  graphics?: { mesh_shaders: boolean | null; upload_heaps: boolean | null; shader_model: string | null; windows_build: number | null } | null
}

export interface SdkStatus {
  dlss_ready: boolean
  dlss_shared: boolean
  dlss_script: boolean
  dlss_present: number
  dlss_total: number
  fsr_ready: boolean
  fsr_shared: boolean
  fsr_script: boolean
  fsr_present: number
  fsr_total: number
  cache_dir: string
}

export interface AdviceItem {
  id: string
  switch: string
  summary: string
  source: string
  recommended: boolean
}

export interface Project {
  name: string
  repo: string
  owner: string | null
  gpu: string[]
  fps: number | null
  personal_fps: number | null
  playtime: string | null
  sessions: SessionRecord[]
  favorite: boolean
  watched: boolean
  build_job: Snapshot["job"] | null
  branch: string | null
  branch_chosen: boolean
  /** Another git repo this build's updates come from, when the player chose one. */
  update_url?: string | null
  advice: AdviceItem[]
  render: number | null
  verified: boolean
  summary: string
  /** What works, from the tracker. */
  highlights: string[]
  /** What still stops it, from the tracker. */
  blockers: string[]
  listing: {
    id: string | null
    /** Why VIPortLive took it down, when it did. */
    nuked: string | null
    tier: string | null
    stars: number | null
    commits7d: number | null
    pushed_at: string | null
    created_at: string | null
    forks: number | null
    open_issues: number | null
    verification: string | null
    mirror: string | null
    stage: string | null
    story: number | null
    stability: number | null
  }
  /** Memory the author reported it using, read from the summary; null when not said. */
  reported: { ram_gb: number | null; vram_gb: number | null; commit_gb?: number | null }
  commit_short?: boolean | null
  custom: boolean
  kind: "git" | "zip" | "local" | "local_src"
  binary?: "windows" | "native" | "script" | "unknown" | null
  web_url: string | null
  local_path: string | null
  local_target: string | null
  compiled_path: string | null
  sdk: SdkStatus
  installed: boolean
  checking: boolean
  built: string | null
  version: string | null
  update: string | null
  /** The build before the last update, when it can be restored: its commit ("" if not recorded). */
  previous_build: string | null
  release?: {
    tag: string
    asset: string
    kind: "zip" | "program" | "setup" | "msi" | "repo" | "source"
    source?: DownloadSource | null
  } | null
  own_launcher?: { name: string; ready: boolean } | null
  standalone: boolean
  is_darner: boolean
  is_larp?: boolean
  hidden?: boolean
  image?: string | null
  engine?: string | null
  settings_path?: string | null
  runnable: boolean
  launch_profile?: string | null
  /** ReShade beside the program of a build with a launch profile, on Windows (src-tauri/src/reshade.rs). */
  reshade: ReshadeView | null
  /** The build's preset in Vice Mods VI (src-tauri/src/vicemods_bridge.rs), on Windows. */
  vicemods?: ViceModsBuild | null
  activity: {
    updated_ago: string
    updated_when?: string
    pending: string | null
    new_install: boolean
    last_run: string | null
    warm_up?: boolean
  } | null
  addons?: AddonView[]
  launch: {
    args: string | null
    switches: string | null
    script_options: ScriptOptions | null
    script_state: ScriptOptions
    selected_preset: string | null
    graphics: Graphics
    graphics_override: boolean
    external_console: boolean | null
    notes: string
    keep_game_settings: boolean
  }
}

export interface ModEntry {
  file: string
  entry: string
  on: boolean
  bytes: number
}

export interface RuntimeModsView {
  id: string
  label: string
  folder: string
  items: ModEntry[]
}

export interface FileConflict {
  file: string
  mods: string[]
  winner: string
}

export interface ModConflictReport {
  file_conflicts: FileConflict[]
  scripthook_warning: string | null
}

export interface ModsView {
  folder: string
  items: ModEntry[]
  bindings: boolean
  runtimes?: RuntimeModsView[]
  order?: string[]
  conflicts?: ModConflictReport
}

export interface CatalogRuntime {
  id: string
  name: string
  repos: string[]
}

export interface CatalogMod {
  id: string
  name: string
  version: string
  summary: string
  authors: { name: string; github?: string | null }[]
  license: string | null
  source: string | null
  tags: string[]
  kind: string
  language: string | null
  runtimes: string[]
  requires: string[]
  delivery: "files" | "source"
  size: number
  icon: string | null
  translations: Record<string, { name?: string | null; summary?: string | null }>
  installed: boolean
  catalog: "vil" | "feed" | "portwatch"
  file?: string | null
  grade: string | null
  thumbnail: string | null
}

export interface CatalogView {
  status: "ready" | "loading" | "offline" | "newer"
  fetching: boolean
  failed: boolean
  generated: string | null
  repo: string
  contribute: string
  runtimes: CatalogRuntime[]
  mods: CatalogMod[]
  /** PortWatch's catalogue answered: its categories can be offered. */
  portwatch: boolean
  /** The categories PortWatch actually has, in display order. */
  categories: string[]
}

/** Where a build stands with Vice Mods VI: the one next step the window shows. */
export type ViceModsStep = "missing" | "signed_out" | "not_linked" | "ready" | "unknown"

export type ViceModsInstall =
  | { state: "idle" }
  | { state: "downloading"; got: number; total: number }
  | { state: "started" }
  | { state: "failed"; error: string }

export interface ViceModsOfferView {
  version: string
  size: number
}

export type ViceModsProblem =
  | { kind: "folder_missing"; folder: string }
  | { kind: "no_loader" }
  | { kind: "moved" }
  | { kind: "preset_gone" }

export interface ViceModsPresetMod {
  ref: string
  name: string
  version: string
  on: boolean
  /** Its loaders include this build's runtime (or the app did not say). */
  works: boolean
}

export interface ViceModsPreset {
  id: string
  name: string
  count: number
  mods: ViceModsPresetMod[]
}

export interface ViceModsFolder {
  path: string
  kind: "loader" | "mods" | "game"
}

export interface ViceModsBuild {
  repo: string
  name: string
  id: string
  runtime: string
  loader: boolean
  step: ViceModsStep
  presets_known: boolean
  supports: string[]
  install: string | null
  preset: string | null
  preset_name: string | null
  count: number
  presets: ViceModsPreset[]
  mods: ViceModsPresetMod[]
  own_saves: "one_drive" | "link" | null
  problem: ViceModsProblem | null
  folder: ViceModsFolder | null
}

export type ViceModsLink =
  | { kind: "detect" }
  | { kind: "profile"; profile: string }
  | { kind: "profile_new"; install: string; name: string }

export interface ViceModsView {
  available: boolean
  installed: boolean
  version: string | null
  offer: ViceModsOfferView | null
  install: ViceModsInstall
  download_page: string
  state: ViceModsStep
  builds: ViceModsBuild[]
}

export interface UpdateNotes {
  base: string
  head: string
  url: string
  total: number
  files: number
  partial: boolean
  category: "maintenance" | "other"
  commits: { sha: string; title: string; parent_count: number }[]
}

export interface SessionRecord {
  at: number
  b: string | null
  os: string
  osb: string | null
  run: string | null
  gpu: string | null
  gvend: "nvidia" | "amd" | "intel" | "apple" | "other" | string
  drv: string | null
  vram: number | null
  ram: number | null
  cpu: string | null
  cfg: {
    rt: boolean | null
    up: string | null
    fg: boolean | null
    preset: string | null
    scale: number | null
    ss: boolean | null
    msav: string | null
  }
  fps: {
    n: number
    t0: number
    t1: number
    avg: number
    med: number
    p5: number
    p1: number
    bands: number[]
    iv: number | null
  } | null
  len: number
  exit: "ok" | "crash" | "stopped" | "killed" | "unknown"
  code: number | null
  signal: number | null
  starts: number
  mem: { ram: number | null; vram: number | null; vlim: boolean | null }
  tel: {
    rv: string | null
    ttff: number | null
    shp: number | null
    pmade: number | null
    ploaded: number | null
    prej: number | null
    prefused: number | null
    mguard: number | null
    devrm: number | null
    dips: number | null
  } | null
  diag: { kp: string[] | null; fix: string[] | null; agi: string | null; sw: number | null } | null
}

export interface BenchShare {
  title: string
  payload: string
  pretty: string
  url: string
  in_link: boolean
  log_ready: boolean
}

export interface BenchBucket {
  build: string
  yours: boolean
  cfg: { rt: boolean | null; up: string | null; fg: boolean | null; run: string | null; os: string | null }
  gpu: string
  n: number
  pcs: number
  level: "none" | "early" | "full"
  fps: { med: number; iqr: [number, number]; p1: number; n: number } | null
  hours: number | null
  crashes_per_hour: number | null
  mem: { ram_med: number | null; ram_p90: number | null; vram_med: number | null; vram_p90: number | null; vram_limit_share: number | null } | null
  tel: { ttff_med: number | null; pcache_hit_med: number | null; prefused_share: number | null; devrm_per_hour: number | null; dips_per_hour_med: number | null } | null
  kp: Record<string, number> | null
}

export interface CommunityView {
  status: "missing" | "ready"
  fetching: boolean
  generated: string | null
  threshold: { early: number; accounts: number; pcs: number }
  your_class: string | null
  matched: "model" | "tier" | null
  yours: number | null
  classes: { gpu: string; rows: BenchBucket[] }[]
}

export interface BenchCommunityView {
  status: "ready" | "loading" | "offline" | string
  fetching: boolean
  bucket: BenchBucket | null
  buckets: BenchBucket[]
}

export type RunnerKind = "none" | "crossover" | "wine" | "proton"

export interface MacRunnerChoice {
  kind: RunnerKind
  bottle: string
  wine: string
  proton?: string
  prefix: string
  metalfx: boolean
  streamline_dir: string
}

export interface MacRunner extends MacRunnerChoice {
  problem: string | null
  crossover: boolean
  bottles: string[]
  found_wine: string | null
  protons?: { path: string; name: string }[]
  streamline_ok: boolean
}

export interface Snapshot {
  version: string
  locale: string
  notice_accepted: boolean
  mods?: ModsView | null
  brand: { name: string; team: string; site: string; site_label: string; source: string; platform: "windows" | "macos" | string }
  list: { status: "loading" | "error" | "ready"; error: string | null; items: Project[] }
  custom: Project[]
  selected: string | null
  settings: {
    proxy_url: string
    game_dir: string
    workspace: string
    app_dir: string
    config_dir: string
    install_dir_custom: boolean
    cache_dir: string
    cache_dir_custom: boolean
    saves_dir: string
    saves_shared: boolean
    warm_before_play: boolean
    play_on_open: boolean
    auto_play: boolean
    ingame_bar?: boolean
    overlay_hotkey?: string
    discord_rpc?: boolean
    discord_rpc_show_build?: boolean
    warm_pipelines: boolean
    launch_args: string
    extra_env: string
    graphics: Graphics
    nvidia: { busy: boolean; status: string | null; ready: boolean; got_mb: number; total_mb: number; dir: string }
    fsr_dll: string | null
    fsr_ok: boolean
    mac_runner: MacRunner
    gpu_filter: number
    show_nuked: boolean
    show_hidden?: boolean
    hidden_count?: number
    /** 0 VIPortLive's order, 1 name, 2 frame rate, 3 stars, 4 recent commits. */
    list_sort: number
    include_exact_60_fps: boolean
    /** 0 all, 1 tracked, 2 watchlist. */
    list_tier: number
    spec_ram_gb: number | null
    spec_vram_gb: number | null
    backgrounds_dir: string
    skip_update_warning: boolean
    auto_update: boolean
    /** Off by default. Turning it on needs the "agent-access" warning first. */
    save_protection: boolean
    /** Checkpoint the active save before each Play. */
    auto_checkpoint: boolean
    /** Automatic checkpoints to keep: 0 keeps them all. */
    checkpoint_keep: number
    agent_access: boolean
    developer: DeveloperView
    /** Off by default: the keyboard drives the game's controller controls while victory.exe is in front. */
    controller_keys: ControllerKeys
    mods: ModsView | null
    ps_pads: { on: boolean; available: boolean }
    /** Warnings the player accepted. */
    acknowledged: ResponsibilityId[]
    trusted: string[]
    language: string | null
    never_ask_share: boolean
  }
  offline: OfflineFolder[]
  files: {
    chosen: boolean
    ok: boolean
    empty: boolean
    unplugged: boolean
    missing: string[]
    searching: boolean
    find_error: string | null
  }
  tools: { ready: boolean; git?: boolean; cargo?: boolean; msvc?: boolean; missing: string[] } | null
  job: {
    running: boolean
    generation?: number
    repo: string | null
    stage: string
    stage_kind: StageKind
    failed: boolean
    stoppable: boolean
    can_send_input?: boolean
    progress?: JobProgress | null
    log_lines: number
    import_error: string | null
  }
  active_builds: number
  bulk: {
    kind: BulkKind
    running: boolean
    total: number
    done: number
    waiting: string[]
    current: string | null
    failed: { repo: string; reason: string | null }[]
  } | null
  updater: {
    state: "idle" | "checking" | "current" | "available" | "downloading" | "downloaded" | "failed"
    tag: string | null
    error: string | null
    restart_error: string | null
    releases: string
    self_update: boolean
    got: number
    total: number
    limited_until: number | null
  }
  pending_move: [string, string] | null
  presets: LaunchPreset[]
  backgrounds: string[]
  /** The in-game screenshots taken so far (their files), newest first. */
  screenshots: string[]
  /** Null while the launcher is still looking. */
  system: SystemInfo | null
  autoplay: string | null
}

export type BulkKind = "install" | "update" | "warm" | "uninstall"

export interface JobProgress {
  phase: ProgressPhase
  done: number
  total: number | null
  failed: number
}

export type ProgressPhase = "receiving" | "resolving" | "checking_out" | "compiling" | "translating" | "pipelines" | "storing"

export type StageKind =
  | "update_failed"
  | "failed"
  | "none"
  | "playing"
  | "downloading"
  | "building"
  | "warming"
  | "installing_tools"
  | "uninstalling"
  | "moving"
  | "importing"
  | "checking"
  | "queued"
  | "other"

export interface LogView {
  from: number
  lines: string[]
  omitted: number
}

export interface SaveOption {
  title: string
  detail: string
  kind: "continue" | "fresh" | "copy"
  path: string | null
  source: string | null
}

export interface SaveSlot {
  id: string
  name: string
  kind: "autosave" | "slot" | "profile" | "settings" | string
  path: string
  size: number
  modified: number
  modified_text: string | null
}

export interface SavesList {
  has_current: boolean
  this_build: SaveOption[]
  other_builds: SaveOption[]
  favorites: SaveOption[]
  slots: SaveSlot[]
}

export interface WgsSlot {
  name: string
  display: string
  modified: number | null
  bytes: number
  replaces: boolean
}

export interface WgsScan {
  folder: string
  slots: WgsSlot[]
  skipped: { name: string; reason: "missing" | "damaged" | "unsupported" }[]
}

export interface SaveBackup {
  id: string
  at: number
  reason: "import" | "restore" | "rename"
  bytes: number
}

/** The saves another launcher keeps, or the ones in a folder the player picked. */
export interface SaveTransferSource {
  /** Its title folder (`…952987A`), sent back to import from it. */
  path: string
  kind: "larp" | "larp_env" | "darner" | "ignition" | "fork" | "folder"
  /** The folder's own name, for a larp fork or a picked folder. */
  name: string
  saves: number
  newest: number | null
  bytes: number
  /** How many of its slots replace one of this build's. */
  replaces: number
  /** It has a `storage` folder, copied with the saves. */
  storage: boolean
}

/** A slot of this build's active save, as the game lists it. */
export interface SaveTransferSlot {
  /** Its folder below `saves`, sent back to rename it or read its picture. */
  id: string
  /** The name the game shows. */
  display: string
  modified: number | null
  bytes: number
}

export interface ProjectVersions {
  kind: "commits" | "releases"
  versions: {
    id: string
    commit: string | null
    tag: string | null
    title: string
    date: string | null
    prerelease: boolean
  }[]
}

export interface PlayChoice {
  options: { title: string; detail: string }[]
  recommended: number | null
}

export type PlayNext = { next: "presets"; choice: PlayChoice } | { next: "saves" } | { next: "started" }

export type SaveChoice = { kind: "continue" } | { kind: "fresh" } | { kind: "copy"; path: string }

/** Everything the window can ask the launcher to do (src-tauri/src/launcher/actions.rs). */
/** A problem report: the GitHub issue links and the full text (src-tauri/src/report.rs). */
export interface ReportView {
  title: string
  text: string
  launcher_url: string
  build_url: string | null
}

/** Disk use of the workspace (src-tauri/src/storage.rs). Sizes are in bytes. */
export interface StorageView {
  total_bytes: number
  other_bytes: number
  free_bytes: number | null
  /** `<workspace>\checkpoints`: the player's favourites and the automatic ones. */
  checkpoints: {
    count: number
    /** The launcher's own, before an update or a Play: safe to prune. */
    automatic: number
    bytes: number
  }
  /** Launcher releases downloaded and not installed. */
  updates: number
  /** `%APPDATA%\Palmetto`: settings. */
  settings: number
  projects: {
    slug: string
    /** The repo to pass back to clear_cache / clear_previous. */
    repo: string
    label: string
    sources: number
    builds: number
    previous: number
    cache: number
    /** Saves and profiles: kept, never cleared. */
    saves: number
  }[]
}

export interface DownloadSource {
  link: string
  host: string
  file: string
  key: string | null
  sha256: string | null
}

export type GpuMaker = "nvidia" | "amd" | "intel"

export interface DownloadClue {
  vendor: GpuMaker
  kind: "dll" | "program" | "cargo" | "name" | "key" | "text"
  detail: string
}

export interface DownloadFile {
  key: string | null
  name: string
  url: string
  size: number | null
  sha256: string | null
  format: "zip" | "program" | "setup" | "msi"
  version: string | null
  extra: boolean
  clues: DownloadClue[]
  leans: GpuMaker | null
}

export type LinkProbe =
  | { kind: "git" }
  | {
      kind: "download"
      name: string
      version: string | null
      host: string
      link: string
      files: DownloadFile[]
      chosen: number | null
      decision: "only" | "matched" | "neutral" | "unsure" | "system"
      vendor: GpuMaker | null
    }

export type DevToolInstall = { state: "running" } | { state: "done" } | { state: "failed"; error: string }

export interface DevToolView {
  id: string
  name: string
  tier: "recommended" | "optional"
  found: boolean
  installable: boolean
  page: string
  install: DevToolInstall | null
}

export interface OfflineFolder {
  what: "install" | "cache" | "saves" | "game"
  path: string
  drive: string
}

export interface VodkaConfigRow {
  key: string
  value: string | number | boolean | null
}

export interface VodkaComponent {
  id: string
  name: string
  detail: string
  folder: string
  found: boolean
  directx: boolean
}

export interface VodkaRuntime {
  id: string
  name: string
  detail: string
  folder: string
  status: "verified" | "installed" | "missing"
  missing: string[]
  mismatched: string[]
}

export interface VodkaConfigView {
  path: string | null
  exists: boolean
  settingsPath: string
  settingsExists: boolean
  config: Record<string, unknown>
  rows: VodkaConfigRow[]
  components: VodkaComponent[]
  runtimes?: VodkaRuntime[]
}

export interface RuntimeReport {
  system: "windows" | "macos" | "linux"
  deps: { id: string; name: string; found: boolean; detail: string | null; required: boolean }[]
  program: string | null
  program_kind: "windows" | "native" | null
  libraries: { name: string; path: string | null }[]
  notes: string[]
}

export type AgentEvent =
  | { kind: "text"; text: string }
  | { kind: "tool"; name: string; args: string }
  | { kind: "result"; text: string; error: boolean }
  | { kind: "approval"; id: string; tool: string; args: string; summary: string; detail: string | null }
  | { kind: "answer"; id: string; approved: boolean; note: string | null }
  | { kind: "error"; text: string }
  | { kind: "done"; code: number | null; stopped: boolean }

export interface AgentRunnerView {
  on: boolean
  agent: string | null
  agents: { id: string; name: string }[]
  auto_approve: boolean
  run: {
    repo: string
    agent: string
    running: boolean
    events: number
    pending: string[]
  } | null
}

export interface AgentEventsView {
  from: number
  events: AgentEvent[]
  omitted: number
}

export interface DeveloperView {
  on: boolean
  keep_log_history: boolean
  verbose_builds: boolean
  diagnostics_builds: boolean
  review_before_build: boolean
  logs_dir: string
  kit_dir: string | null
  tools: DevToolView[]
  agent_runner?: AgentRunnerView | null
  harness_on: boolean
  harness_last: HarnessSummary | null
}

export type HarnessResult = "pass" | "fail" | "error"

export interface HarnessSummary {
  file: string
  repo: string
  scenario: string
  result: HarnessResult
  finished_at: number
  duration_s: number
  reasons: string[]
}

export interface HarnessScenario {
  name: string
  description: string
  timeout_s: number
  min_alive_s: number
  pass_markers: string[]
  fail_markers: string[]
  env: Record<string, string>
  args: string[]
  source: "builtin" | "repo" | "workspace"
}

export interface HarnessScenarios {
  scenarios: HarnessScenario[]
  problems: string[]
}

/** The warnings a player must accept before a risky step. Mirrors the Rust whitelist. */
export type ResponsibilityId = "import-repo" | "agent-access" | "agent-patch" | "dev-mode" | "agent-auto-approve"

export type Action =
  | { type: "select"; repo: string | null }
  | { type: "refresh_projects" }
  | { type: "port_status" }
  | { type: "larp_nv_profile"; repo: string }
  | { type: "read_larp_file"; repo: string; name: string }
  | { type: "write_larp_file"; repo: string; name: string; text: string }
  | { type: "import_larp_files"; repo: string; source_path: string }
  | { type: "game_monitors" }
  | { type: "move_game_to_monitor"; x: number; y: number }
  | { type: "set_gpu_filter"; value: number }
  | { type: "set_list_options"; show_nuked: boolean; sort: number; tier: number }
  | { type: "set_include_exact_60_fps"; include: boolean }
  | { type: "report"; repo: string }
  | { type: "diagnostic_summary"; repo: string }
  | { type: "open_link"; url: string }
  | { type: "set_spec"; ram_gb: number | null; vram_gb: number | null }
  | { type: "check_repo"; repo: string }
  | { type: "install"; repo: string }
  | { type: "later"; repo: string; remote: string }
  | { type: "start_bulk"; kind: BulkKind; repos: string[] }
  | { type: "stop_bulk" }
  | { type: "move_queued"; repo: string; up: boolean }
  | { type: "unqueue"; repo: string }
  | { type: "cancel_autoplay" }
  | { type: "play"; repo: string; safe?: boolean }
  | { type: "confirm_preset"; repo: string; index: number | null; safe?: boolean }
  | { type: "start_with_save"; repo: string; choice: SaveChoice; safe?: boolean }
  | { type: "warm"; repo: string }
  | { type: "open_own_launcher"; repo: string }
  | { type: "fix"; repo: string }
  | { type: "clear_shader_cache"; repo: string }
  | { type: "rollback"; repo: string }
  | { type: "install_version"; repo: string; version: string }
  | { type: "set_update_warning"; show: boolean }
  | { type: "set_controller_keys"; on: boolean }
  | { type: "set_controller_key"; control: string; key: number | null }
  | { type: "addons"; repo: string }
  | { type: "addon_set"; repo: string; id: string; on: boolean; confirmed?: boolean }
  | { type: "set_addon"; repo: string; id: string; on: boolean; confirmed: boolean }
  | { type: "set_agent_access"; enabled: boolean }
  | { type: "set_developer"; developer_mode?: boolean; keep_log_history?: boolean; verbose_builds?: boolean; diagnostics_builds?: boolean; review_before_build?: boolean }
  | { type: "install_dev_tool"; id: string }
  | { type: "dev_run"; repo: string }
  | { type: "harness_run"; repo: string; scenario: string; minutes?: number }
  | { type: "harness_scenarios"; repo: string }
  | { type: "harness_results"; repo?: string; last?: number }
  | { type: "harness_open"; file: string }
  | { type: "set_harness"; on: boolean }
  | { type: "runtime_deps"; repo?: string }
  | { type: "open_dev_tool_page"; id: string }
  | { type: "install_agent_skill" }
  | { type: "set_agent_runner"; on?: boolean; agent?: string; auto_approve?: boolean }
  | { type: "agent_start"; repo: string; prompt: string }
  | { type: "agent_stop" }
  | { type: "agent_approve"; id: string; approved: boolean }
  | { type: "acknowledge"; id: ResponsibilityId }
  | { type: "trust_project"; repo: string }
  | { type: "uninstall"; repo: string }
  | { type: "stop" }
  | { type: "remove_custom"; repo: string }
  | { type: "rename_custom"; repo: string; name: string }
  | {
      type: "update_custom"
      repo: string
      name: string
      path: string | null
      home_url: string | null
      gpu: string[]
      summary: string
      version?: string | null
      fps?: number | null
      render?: number | null
      verified?: boolean
      image?: string | null
      engine?: string | null
      settings_path?: string | null
    }
  | { type: "set_hidden"; repo: string; value: boolean }
  | { type: "set_show_hidden"; value: boolean }
  | { type: "set_build_engine"; repo: string; engine: string | null }
  | { type: "replace_local_exe"; repo: string; file_path: string }
  | { type: "export_profile"; repo: string; dest_zip: string }
  | { type: "import_profile"; repo: string; src_zip: string }
  | { type: "check_local_runtime"; repo: string }
  | { type: "read_vodka_config"; repo: string }
  | { type: "write_vodka_config"; repo: string; key: string; value: string }
  | { type: "vodka_runtimes"; repo: string }
  | { type: "install_vodka_runtime"; repo: string; id?: string | null }
  | { type: "import_standalone_saves"; repo: string; source_path: string }
  | { type: "add_repo_link"; link: string }
  | { type: "add_download"; link: string; file?: string | null; name?: string | null }
  | { type: "scan_local_folder"; path: string }
  | { type: "import_local_projects"; items: LocalImportItem[] }
  | { type: "project_files"; repo: string }
  | { type: "fetch_repo_info"; repo: string }
  | { type: "read_project_file"; repo: string; rel_path: string }
  | { type: "run_project_script"; repo: string; rel_path: string }
  | { type: "install_sdk"; repo: string; kind: "dlss" | "fsr" }
  | { type: "deploy_to_game_dir"; repo: string }
  | { type: "reset_personal_fps"; repo: string }
  | { type: "apply_advice"; repo: string; id: string }
  | { type: "set_project_branch"; repo: string; value: string | null }
  | { type: "set_update_source"; repo: string; url: string | null }
  | { type: "environment_info" }
  | { type: "diagnostic_report" }
  | { type: "save_diagnostic_report"; path: string }
  | { type: "test_proxy"; proxy: string; url: string | null }
  | { type: "export_settings"; path: string }
  | { type: "import_settings"; path: string }
  | { type: "reset_settings" }
  | { type: "clear_caches" }
  | { type: "set_project_keep_game_settings"; repo: string; value: boolean }
  | { type: "set_keep_game_settings"; repo: string; value: boolean }
  | { type: "inspect_runtime" }
  | { type: "read_victory_log"; path: string }
  | { type: "reset_victory_settings" }
  | { type: "inspect_victory_home" }
  | { type: "save_victory_settings"; text: string }
  | { type: "save_victory_bindings"; text: string }
  | { type: "clear_victory_cache" }
  | { type: "import_build_zip"; path: string }
  | { type: "dismiss_import_error" }
  | { type: "install_tools" }
  | { type: "set_game_dir"; path: string }
  | { type: "find_game_files" }
  | {
      type: "set_settings"
      patch: Partial<{ warm_before_play: boolean; play_on_open: boolean; ingame_bar: boolean; warm_pipelines: boolean; auto_play: boolean; auto_update: boolean; auto_checkpoint: boolean; checkpoint_keep: number; launch_args: string; extra_env: string; proxy_url: string }>
    }
  | { type: "set_default_graphics"; graphics: Graphics }
  | { type: "set_project_graphics"; repo: string; graphics: Graphics | null }
  | { type: "set_project_args"; repo: string; value: string | null }
  | { type: "set_project_switches"; repo: string; value: string | null }
  | { type: "set_external_console"; repo: string; enabled: boolean | null }
  | { type: "set_script_option"; repo: string; option: keyof ScriptOptions; enabled: boolean }
  | { type: "set_project_notes"; repo: string; notes: string }
  | { type: "save_preset"; repo: string; name: string; include_switches: boolean }
  | { type: "apply_preset"; repo: string; name: string | null }
  | { type: "delete_preset"; repo: string; name: string }
  | { type: "import_preset_file"; repo: string; path: string }
  | { type: "import_preset_text"; repo: string; text: string }
  | { type: "export_preset"; name: string; path: string }
  | { type: "preset_text"; name: string }
  | { type: "detected_preset"; repo: string }
  | { type: "choose_install_dir"; path: string }
  | { type: "use_default_install_dir" }
  | { type: "choose_cache_dir"; path: string }
  | { type: "use_default_cache_dir" }
  | { type: "choose_saves_dir"; path: string }
  | { type: "use_default_saves_dir" }
  | { type: "confirm_move"; answer: "move" | "keep" | "cancel" }
  | {
      type: "open"
      what:
        | "project_folder"
        | "build_dir"
        | "sdk_dir"
        | "workspace"
        | "saves_dir"
        | "save_slot"
        | "config_dir"
        | "app_dir"
        | "game_dir"
        | "update"
        | "victory_home"
        | "victory_data"
        | "victory_saves"
        | "victory_cache"
        | "victory_logs"
        | "victory_crashes"
        | "mods"
        | "mods_home"
        | "backgrounds"
        | "screenshots"
        | "cache"
        | "saves"
        | "bindings"
        | "logs"
        | "agent_kit"
        | "dev_runs"
        | "harness"
      repo?: string
    }
  | { type: "export_log"; path: string; repo?: string }
  | { type: "export_text"; path: string; text: string }
  | { type: "check_update" }
  | { type: "download_update" }
  | { type: "restart_to_update" }
  | { type: "saves_list"; repo: string }
  | { type: "checkpoint"; name: string; source: string }
  | { type: "import_save_zip"; path: string }
  | { type: "bundled_saves_list" }
  | { type: "import_bundled_save"; id: string }
  | { type: "save_wgs_scan"; repo: string; folder: string }
  | { type: "save_wgs_import"; repo: string; folder: string; names: string[]; at?: number }
  | { type: "save_backups"; repo: string }
  | { type: "save_restore"; repo: string; id: string; at?: number }
  | { type: "save_transfer_scan"; repo: string; folder?: string }
  | { type: "save_transfer_import"; repo: string; path: string; at?: number }
  | { type: "save_slots"; repo: string }
  | { type: "save_rename"; repo: string; slot: string; name: string; at?: number }
  | { type: "save_picture"; repo: string; slot: string }
  | { type: "activity_builds" }
  | { type: "export_save"; source: string; path: string }
  | { type: "delete_save"; path: string }
  | { type: "accept_notice" }
  | { type: "storage_scan" }
  | { type: "clear_cache"; repo: string }
  | { type: "clear_previous"; repo: string }
  | { type: "prune_checkpoints"; keep: number }
  | { type: "reset_everything" }
  | { type: "mod_add"; path: string; runtime?: string }
  | { type: "mod_set_on"; entry: string; on: boolean; runtime?: string }
  | { type: "mod_remove"; entry: string; runtime?: string }
  | { type: "mod_sync"; runtime: string }
  | { type: "mod_copy_to"; from: string; to: string }
  | { type: "set_mod_order"; order: string[] }
  | { type: "check_mod_conflicts"; repo: string }
  | { type: "set_overlay_hotkey"; hotkey: string }
  | { type: "set_discord_rpc"; enabled: boolean; show_build: boolean }
  | { type: "get_mod_config"; mod_id: string; runtime?: string }
  | { type: "set_mod_config"; mod_id: string; values: Record<string, string>; runtime?: string }
  | { type: "reshade_check"; again?: boolean }
  | { type: "reshade_install"; repo: string }
  | { type: "reshade_set_on"; repo: string; on: boolean }
  | { type: "reshade_remove"; repo: string }
  | { type: "reshade_package"; repo: string; name: string; on: boolean }
  | { type: "reshade_look"; repo: string; look: ReshadeLook }
  | { type: "install_mod_framework"; framework: "viper" | "scripthook-vi"; repo?: string }
  | { type: "install_runner_tool"; tool: "mfg-unlocker" | "worldsmith-trainer" | "scripthook-vi"; runtime?: string }
  | { type: "darner_tool"; repo: string; command: "get-dlss" | "get-fsr" }
  | { type: "install_palmetto_mod"; file?: string; runtime?: string }
  | { type: "send_job_input"; text: string }
  | { type: "mod_catalog"; refresh?: boolean }
  | { type: "vice_mods"; refresh?: boolean }
  | { type: "vice_mods_install" }
  | { type: "vice_mods_open" }
  | { type: "vice_mods_send"; link: ViceModsLink }
  | { type: "vice_mods_preset"; repo: string; preset: string | null }
  | { type: "vice_mods_folder"; repo: string }
  | { type: "get_nvidia_files" }
  | { type: "set_fsr_dll"; path: string | null }
  | { type: "set_mac_runner"; runner: MacRunnerChoice }
  | { type: "set_language"; language: string | null }
  | { type: "set_system_languages"; languages: string[] }
  | { type: "set_save_protection"; enabled: boolean }
  | { type: "trust_project"; repo: string }
  | { type: "set_ps_pads"; on: boolean }
  | { type: "update_now" }
  | { type: "leave_update" }
  | { type: "set_favorite"; repo: string; on: boolean }
  | { type: "set_watched"; repo: string; on: boolean }
  | { type: "set_never_ask_share"; value: boolean }
  | { type: "bench_share"; repo: string; at: number; log: boolean }
  | { type: "bench_save_log"; repo: string; at: number }
  | { type: "bench_community"; repo: string }

export interface DetectedLocalProject {
  name: string
  kind: "exe" | "cargo"
  path: string
  gpu: string[]
  standalone: boolean
  already_added: boolean
  home_url: string | null
  summary: string
}

export interface LocalImportItem {
  name: string
  kind: "exe" | "cargo"
  path: string
  gpu: string[]
  home_url?: string | null
  summary?: string
}

export interface ProjectFileEntry {
  name: string
  rel_path: string
  is_dir: boolean
  size: number
  kind: "github" | "readme" | "doc" | "config" | "bin" | "script" | "file" | "dir"
  readable: boolean
}

export interface ProjectFilesView {
  root: string
  exists: boolean
  github_url: string | null
  readme_path: string | null
  readme_text: string | null
  entries: ProjectFileEntry[]
}

export interface ProjectFileContent {
  rel_path: string
  text: string
  truncated: boolean
}

export interface VictoryLogEntry {
  name: string
  path: string
  size: number
  modified: number
  modified_text?: string | null
}

export interface RuntimeToolsView {
  victory_home: string
  logs_dir: string
  crashes_path: string
  sdk_dir: string
  dlss_ready: boolean
  dlss_present: number
  dlss_total: number
  fsr_ready: boolean
  fsr_present: number
  fsr_total: number
  mfg_ready: boolean
  settings_exists: boolean
  crashes_exists: boolean
  game_free_bytes: number | null
  workspace_free_bytes: number | null
  logs: VictoryLogEntry[]
}

export interface VictoryFolderEntry {
  id: string
  path: string
  size: number
  exists: boolean
}

export interface VictoryHomeView {
  root: string
  exists: boolean
  total_bytes: number
  cache_bytes: number
  settings_path: string
  settings_exists: boolean
  settings_text: string
  bindings_path: string
  bindings_exists: boolean
  bindings_text: string
  game_settings_path: string | null
  game_settings_text: string | null
  saves_dir: string | null
  folders: VictoryFolderEntry[]
  save_slots: SaveSlot[]
  logs: VictoryLogEntry[]
}

/** A look: a ReShade preset the launcher writes (Ignition's values), or ReShade's own preset file. */
export type ReshadeLook = "none" | "sharp" | "vivid" | "cinematic" | "own"

/** One effect package from ReShade's own list (EffectPackages.ini). */
export interface ReshadePackage {
  name: string
  description: string
  /** Its GitHub page. */
  repository: string | null
  /** ReShade's setup always installs it. */
  required: boolean
  /** ReShade's setup ticks it to start with. */
  recommended: boolean
  installed: boolean
}

/** ReShade beside a build's program (src-tauri/src/reshade.rs). */
export interface ReshadeView {
  installed: boolean
  on: boolean
  version: string | null
  /** A dxgi.dll the launcher did not put there: left alone, so ReShade can't go in. */
  foreign: boolean
  /** Installed, but gone from the build's folder (an update replaced it): put back at the next Play. */
  missing: boolean
  look: ReshadeLook
  /** The effect packages installed, by name. */
  packages: string[]
  /** reshade.me's newest version, once looked up. */
  latest: string | null
  /** `latest` is newer than the version installed. */
  update: boolean
  checked: boolean
  /** A download runs for this build: what it says. */
  busy: string | null
  /** A download runs for another build. */
  waiting: boolean
  /** Why the last change failed. */
  error: string | null
  /** ReShade's list of effect packages (with which are installed here). */
  package_list: ReshadePackage[]
}
