// A stand-in launcher for working on the UI in a plain browser (pnpm dev).
// Never part of the app: api.ts loads it only outside the Tauri window.
// ?state=fresh (nothing set up) · ready (set up, one installed) · job (a build running).

import type { Action, Graphics, LogView, Project, ProjectVersions, ResponsibilityId, Snapshot, StorageView, UpdateNotes } from "@/lib/types"

const CONTROLLER_CONTROLS: { id: string; label: string; default_key: number }[] = [
  { id: "menu", label: "Menu", default_key: 0x1b }, { id: "view", label: "View", default_key: 0x09 },
  { id: "a", label: "A", default_key: 0x0d }, { id: "b", label: "B", default_key: 0x08 },
  { id: "x", label: "X", default_key: 0x58 }, { id: "y", label: "Y", default_key: 0x59 },
  { id: "up", label: "D-pad up", default_key: 0x26 }, { id: "down", label: "D-pad down", default_key: 0x28 },
  { id: "left", label: "D-pad left", default_key: 0x25 }, { id: "right", label: "D-pad right", default_key: 0x27 },
  { id: "left_shoulder", label: "Left shoulder", default_key: 0x51 }, { id: "right_shoulder", label: "Right shoulder", default_key: 0x45 },
  { id: "left_stick_click", label: "Left stick click", default_key: 0x46 }, { id: "right_stick_click", label: "Right stick click", default_key: 0x48 },
  { id: "left_stick_up", label: "Left stick up", default_key: 0x57 }, { id: "left_stick_left", label: "Left stick left", default_key: 0x41 },
  { id: "left_stick_down", label: "Left stick down", default_key: 0x53 }, { id: "left_stick_right", label: "Left stick right", default_key: 0x44 },
  { id: "right_stick_up", label: "Right stick up", default_key: 0x49 }, { id: "right_stick_left", label: "Right stick left", default_key: 0x4a },
  { id: "right_stick_down", label: "Right stick down", default_key: 0x4b }, { id: "right_stick_right", label: "Right stick right", default_key: 0x4c },
  { id: "left_trigger", label: "Left trigger", default_key: 0x5a }, { id: "right_trigger", label: "Right trigger", default_key: 0x43 },
]

const SAMPLE: { name: string; repo: string; gpu: string[]; fps: number | null; render: number | null; verified: boolean; summary: string }[] = [{"name":"Kelvaroq","repo":"stellarr-studio/kelvaroq","gpu":["NVIDIA"],"fps":10,"render":0.25,"verified":false,"summary":"Kelvaroq is a public Rust runtime built on VIctory and victory-fork. It adds rendering patches and measured submission improvements, and runs the game through the prologue and first mission."},{"name":"victory-scarlett-4060lp","repo":"miaohaixiang1-netizen/victory-scarlett-4060lp","gpu":["NVIDIA"],"fps":15,"render":null,"verified":false,"summary":"Scarlett translation-layer fork tuned for NVIDIA laptop GPUs with 8 GB of VRAM, particularly the RTX 4060 Laptop GPU (forked from Yaekai/victory-scarlett-3070, scarlett-fox branch). Tested on a PC with Core i9-14900HX, RTX 4060 Laptop, 32 GB RAM; uses 8 GB VRAM and averages ~10 FPS in heavy scenes and 18-20 FPS in lighter scenes."},{"name":"Belobug","repo":"Belobug/VIctory-Belobug-AMD","gpu":["AMD"],"fps":22,"render":0.8,"verified":true,"summary":"Belobug's VIctory fork runs on AMD Radeon and is now very playable: about 22 fps on average with no crashes, using about 30 GB of RAM and 12 GB of video memory. Its lit open world plays through missions, with story progress rated 80%, level with CGBJ, and its picture is rated just below DexNom's. Its README hasn't caught up yet: it still reports 5-7 fps."},{"name":"DexNom","repo":"DexNom/VIctory","gpu":["AMD"],"fps":3,"render":0.85,"verified":true,"summary":"DexNom Runtime, a fork of VIctory for AMD Radeon, tested on a Radeon RX 7900 XTX. It builds on ZSlayerHQ's victory-world-runtime with its own fixes for shaders, texture streaming and GPU memory. PortWatch has seen it running with ray-traced lighting working, the first AMD build on our board to get it. Its picture is the best-rated on our board, though lighting and materials still have problems, and it plays through missions at about 3-4 fps (about 1 fps with ray tracing on), rarely crashing."},{"name":"Uilian","repo":"uiliannn/VItoriaBr","gpu":["NVIDIA"],"fps":4,"render":0.2,"verified":false,"summary":"Uilian's VItoriaBr, built on hyphennn's victory-fork with his own NVIDIA work and streamed live on YouTube. On stream it reaches Jason's first mission, \"Gone Fishing\", with poor rendering, up to 4 fps and few crashes."},{"name":"AvatarManz","repo":"avatarmanz/VIctory-7900XTX","gpu":["AMD"],"fps":16,"render":0.7,"verified":true,"summary":"AvatarManz's fork of VIctory, tuned for speed on an AMD Radeon RX 7900 XTX. It brings victory-fork's, DexNom's and Belobug's work together on VIctory and adds its own speed-ups: the game's draw calls translated on eight threads of its own, frames prepared on a separate thread, and textures uploaded on their own queue. PortWatch has verified it: the game runs at about 16 fps on average in game, with sound, as far into the story as the leading builds. Its README measures 13-22 fps indoors and on the first boat mission, and a 41-minute session without a crash."},{"name":"hyphennn","repo":"fxceless/victory-fork","gpu":["NVIDIA"],"fps":3,"render":0.7,"verified":false,"summary":"hyphennn's fork of VIctory (formerly victory-gta6), with his own rendering and speed fixes. On his Rumble streams the prologue plays with ray-traced lighting, detailed textures and hair at about 3 fps; the README still lists shadows as black. Self-reported."},{"name":"VIctory","repo":"Marvisak/VIctory","gpu":["AMD"],"fps":1,"render":0,"verified":false,"summary":"Marvis's Rust layer runs the game natively. The owner reports controlled gameplay is now reachable, though the build remains unstable; the README still says it is not playable and reports about 1 fps in the world."},{"name":"xbox-emulator","repo":"omonkeyz/xbox-emulator","gpu":[],"fps":0,"render":0,"verified":false,"summary":"Rust runtime that runs dumped Xbox Series builds as normal Windows processes, continuing the TomBox project. It reports Trackmania races driving at about 60 fps and Terraria reaching its world, plus Fortnite's lobby. Self-reported."},{"name":"XCL","repo":"xcl-dev/xcl","gpu":["AMD","NVIDIA"],"fps":0,"render":0,"verified":false,"summary":"Wine-style layer running game code natively. On its main branch the game gets past its menus into the world for several testers, but the screen stays on a loading spinner and a GPU watchdog ends the run. Unverified."},{"name":"ScarlettX","repo":"Freminet/ScarlettX","gpu":[],"fps":0,"render":0,"verified":false,"summary":"Clean-room high-level emulator of the Scarlett OS and GDK runtime. It reports two retail Xbox Series games, Concept Destruction and Unicorn Overlord, playable on Windows."},{"name":"TuxBox","repo":"brcly/TuxBox","gpu":["NVIDIA"],"fps":0,"render":0,"verified":false,"summary":"Native-first layer for unpacked Xbox Series games, tested mostly on Linux through Proton. the game reported its own state as \"Game Running\" in the story intro before crashing after about ten minutes, but no picture past the player-selection prompt is shown. Self-reported."},{"name":"OpenScarlett","repo":"californiaAlmonds/OpenScarlett","gpu":["NVIDIA","Intel"],"fps":0,"render":0,"verified":false,"summary":"MIT-licensed C++20 translation layer targeting D3D12 and Vulkan. It now claims 17 boot stops cleared on a retail title it doesn't name, with no run record or frame shown, so no the game milestone yet."},{"name":"scarlett-layer","repo":"jadeowaowa/scarlett-layer","gpu":["NVIDIA"],"fps":0,"render":0,"verified":false,"summary":"Loader plus injected hook DLL that redirects console-only calls to Windows shims, with its own d3d12_xs wrapper and shader lifter. It reports Terraria's GDK build rendering its menus with audio; no gameplay yet."},{"name":"Xbox2Windows","repo":"R0Y00/Xbox2Windows","gpu":["NVIDIA","AMD","Intel"],"fps":0,"render":0,"verified":false,"summary":"Static recompilation research turning Xbox Series code and shaders into Windows C++ and DXIL, with over 50 contributors. Footage the project shared shows the game's menus, unstable. Its README now reports a modified diagnostic exe playing the intro and setup text; the original exe and the menus remain unverified."}]

const params = new URLSearchParams(location.search)
const mode = params.get("state") ?? "ready"
const listeners = new Set<() => void>()
const changed = () => listeners.forEach((l) => l())

const graphics: Graphics = { series_s: true, render_scale: 0.5, fix_8gb: true, bright_shadows: true, fullscreen: false, output: "Default", memory: "Normal", runtime: { frame_rate: null, stream_budget: true, skip_intro: true } }
const state = {
  selected: (params.get("select") ?? SAMPLE[1]?.repo ?? null) as string | null,
  gpu: 0,
  showNuked: false,
  listSort: 0,
  listTier: 0,
  specRam: null as number | null,
  specVram: null as number | null,
  installed: new Set(mode === "fresh" ? [] : [SAMPLE[1]?.repo, SAMPLE[4]?.repo]),
  gameDir: mode === "fresh" ? "" : "D:\\Games\\Scarlett",
  toolsReady: mode !== "fresh",
  job: (mode === "job" ? { repo: SAMPLE[0]?.repo ?? "", stage: "Building (the first time takes several minutes)" } : null) as null | { repo: string; stage: string },
  log: mode === "job" ? Array.from({ length: 40 }, (_, i) => `   Compiling crate-${i} v0.${i}.0`) : [] as string[],
  graphics,
  overrides: new Map<string, Graphics>(),
  notes: new Map<string, string>(),
  presets: new Map<string, string>(),
  warm: false,
  bar: true,
  hotkey: "F8",
  notice: params.get("notice") !== "0",
  skipUpdateWarning: false,
  checkpointKeep: 0,
  autoCheckpoint: false,
  agentAccess: false,
  controllerKeysOn: false,
  controllerBindings: {} as Record<string, number>,
  acknowledged: [] as ResponsibilityId[],
}

// The runtimes Vodka's own launcher installs beside `vodka.exe`, as the mock shows them.
function mockVodkaRuntimes() {
  return [
    { id: "agility", name: "Direct3D 12 Agility SDK", detail: "Microsoft's Direct3D 12 runtime.", folder: "D3D12", status: "verified" as const, missing: [], mismatched: [] },
    { id: "dlss", name: "NVIDIA DLSS", detail: "DLSS upscaling for GeForce RTX.", folder: "dlss", status: "installed" as const, missing: [], mismatched: ["nvngx_dlss.dll"] },
    { id: "fsr", name: "AMD FidelityFX", detail: "FSR upscaling and frame generation.", folder: "fsr", status: "missing" as const, missing: ["amd_fidelityfx_dx12.dll"], mismatched: [] },
  ]
}

function project(s: (typeof SAMPLE)[number], index: number): Project {
  const installed = state.installed.has(s.repo)
  return {
    ...s,
    personal_fps: installed ? 37.2 : null,
    playtime: installed ? "1h 18m" : null,
    sessions: [],
    reshade: null,
    vicemods: null,
    favorite: false,
    watched: false,
    build_job: null,
    branch: "main",
    branch_chosen: false,
    advice: [],
    highlights: index === 1 ? ["Open world renders lit, with textures, people and vehicles", "Plays through story missions without crashing"] : [],
    blockers: index === 1 ? ["About 3 fps in busy streets", "Needs 30 GB of system memory"] : [],
    listing: {
      id: `mock-${index}`,
      nuked: index === 2 ? "Taken down (mock)." : null,
      tier: index % 2 ? "tracked" : "watchlist",
      stars: 100 - index,
      commits7d: index * 3,
      pushed_at: "2026-11-28T14:00:00Z",
      created_at: "2026-11-24T10:00:00Z",
      forks: 12 + index,
      open_issues: index,
      verification: index % 2 ? "portwatch" : "self-reported",
      mirror: null,
      stage: index === 1 ? "playable" : "world",
      story: index === 1 ? 0.5 : 0,
      stability: index === 1 ? 0.8 : null,
    },
    reported: index === 1 ? { ram_gb: 30, vram_gb: 12 } : { ram_gb: null, vram_gb: null },
    owner: s.repo.split("/")[0],
    custom: false,
    kind: "git",
    web_url: `https://github.com/${s.repo}`,
    local_path: null,
    local_target: null,
    compiled_path: null,
    sdk: {
      dlss_ready: false,
      dlss_shared: false,
      dlss_script: true,
      dlss_present: 0,
      dlss_total: 8,
      fsr_ready: false,
      fsr_shared: false,
      fsr_script: true,
      fsr_present: 0,
      fsr_total: 2,
      cache_dir: "C:\\Users\\you\\AppData\\Local\\Palmetto\\sdk",
    },
    installed,
    checking: false,
    built: installed ? "a1b2c3d4e5f6" : null,
    version: installed ? (index === 1 ? "v2026.11.27.7" : "a1b2c3d") : null,
    update: installed && index === 4 ? "f00dbabe1234" : null,
    previous_build: installed && index === 4 ? "9a8b7c6d5e4f" : null,
    standalone: false,
    is_darner: false,
    is_larp: index === 1,
    engine: index === 1 ? "larp" : null,
    runnable: true,
    activity: installed ? { updated_ago: "Updated 2 days ago", pending: null, new_install: false, last_run: "Yesterday, 21:14" } : null,
    addons: [],
    launch: {
      args: null,
      switches: null,
      script_options: null,
      script_state: { ray_tracing: false, probe_rays: false, hooks: false },
      selected_preset: state.presets.get(s.repo) ?? null,
      graphics: state.overrides.get(s.repo) ?? state.graphics,
      graphics_override: state.overrides.has(s.repo),
      external_console: null,
      notes: state.notes.get(s.repo) ?? "",
      keep_game_settings: false,
    },
  }
}

function snapshot(): Snapshot {
  return {
    version: "3.0.3",
    locale: "en",
    notice_accepted: state.notice,
    mods: null,
    brand: { name: "Palmetto Launcher", team: "Palmetto Launcher (fork of VILauncher)", site: "https://viportlive.com", site_label: "viportlive.com", source: "https://github.com/Froizz7/Palmetto-Launcher", platform: "windows" },
    list: { status: "ready", error: null, items: SAMPLE.map(project) },
    custom: [],
    selected: state.selected,
    settings: {
      game_dir: state.gameDir,
      workspace: "C:\\Users\\you\\AppData\\Local\\Palmetto Launcher",
      app_dir: "C:\\Program Files\\Palmetto Launcher",
      config_dir: "C:\\Users\\you\\AppData\\Roaming\\Palmetto Launcher",
      cache_dir: "C:\\Users\\you\\AppData\\Local\\Palmetto\\cache",
      cache_dir_custom: false,
      saves_dir: "C:\\Users\\you\\AppData\\Local\\Palmetto\\data",
      saves_shared: false,
      install_dir_custom: false,
      warm_before_play: state.warm,
      warm_pipelines: false,
      play_on_open: false,
      auto_play: false,
      ingame_bar: state.bar,
      overlay_hotkey: state.hotkey,
      launch_args: "",
      extra_env: "",
      graphics: state.graphics,
      nvidia: { busy: false, status: null, ready: false, got_mb: 0, total_mb: 0, dir: "C:\\Users\\you\\AppData\\Local\\Palmetto\\streamline" },
      fsr_dll: null,
      fsr_ok: true,
      mac_runner: { kind: "none", bottle: "", wine: "", proton: "", prefix: "", metalfx: false, streamline_dir: "", problem: null, crossover: false, bottles: [], found_wine: null, protons: [], streamline_ok: false },
      gpu_filter: state.gpu,
      show_nuked: state.showNuked ?? false,
      show_hidden: false,
      hidden_count: 0,
      list_sort: state.listSort ?? 0,
      include_exact_60_fps: false,
      list_tier: state.listTier ?? 0,
      spec_ram_gb: state.specRam ?? null,
      spec_vram_gb: state.specVram ?? null,
      backgrounds_dir: "C:\\Users\\you\\AppData\\Local\\Palmetto\\backgrounds",
      skip_update_warning: state.skipUpdateWarning,
      auto_update: false,
      auto_checkpoint: state.autoCheckpoint,
      checkpoint_keep: state.checkpointKeep,
      agent_access: state.agentAccess,
      developer: {
        on: false,
        keep_log_history: false,
        verbose_builds: false,
        diagnostics_builds: false,
        review_before_build: false,
        logs_dir: "C:\\Users\\you\\AppData\\Local\\Palmetto\\logs",
        kit_dir: null,
        tools: [],
        agent_runner: null,
        harness_on: false,
        harness_last: null,
      },
      controller_keys: {
        on: state.controllerKeysOn,
        controls: CONTROLLER_CONTROLS.map((c) => ({ ...c, key: state.controllerBindings[c.id] ?? c.default_key })),
      },
      mods: null,
      ps_pads: { on: false, available: false },
      acknowledged: state.acknowledged,
      save_protection: false,
      trusted: [],
      language: null,
      proxy_url: "",
      never_ask_share: false,
    },
    offline: [],
    files: { chosen: !!state.gameDir, ok: !!state.gameDir, empty: false, unplugged: false, missing: state.gameDir ? [] : [], searching: false, find_error: null },
    tools: { ready: state.toolsReady, git: true, cargo: true, msvc: state.toolsReady, missing: state.toolsReady ? [] : ["C++ build tools"] },
    job: {
      running: !!state.job,
      generation: 1,
      repo: state.job?.repo ?? null,
      stage: state.job?.stage ?? "",
      stage_kind: state.job ? "building" : "none",
      failed: false,
      stoppable: false,
      progress: null,
      log_lines: state.log.length,
      import_error: null,
    },
    active_builds: 0,
    bulk: null,
    updater: { state: "current", tag: null, error: null, restart_error: null, releases: "https://github.com/Froizz7/Palmetto-Launcher/releases", self_update: true, got: 0, total: 0, limited_until: null },
    pending_move: null,
    presets: [],
    backgrounds: [],
    screenshots: [],
    system: {
      gpus: [{ name: "NVIDIA GeForce RTX 4060", vendor: "NVIDIA", vram_gb: 8 }],
      ram_gb: 16,
      cpu: "AMD Ryzen 7 5800X 8-Core Processor",
      cpu_cores: 16,
    },
    autoplay: null,
  }
}

async function act(a: Action): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 120))
  switch (a.type) {
    case "select":
      state.selected = a.repo
      break
    case "apply_preset": {
      const label = a.name === "__builtin_larp" ? "LarpCity" : a.name === "__builtin_victory_nvidia" ? "Vodka" : "Default"
      state.presets.set(a.repo, label)
      return label
    }
    case "set_gpu_filter":
      state.gpu = a.value
      break
    case "set_list_options":
      state.showNuked = a.show_nuked
      state.listSort = a.sort
      state.listTier = a.tier
      break
    case "set_spec":
      state.specRam = a.ram_gb
      state.specVram = a.vram_gb
      break
    case "open_link":
      window.open(a.url, "_blank", "noopener")
      break
    case "report":
      return {
        title: `${a.repo}: mock report`,
        text: "## What happened\n\n## Log (mock)\n",
        launcher_url: "https://github.com/Froizz7/Palmetto-Launcher/issues/new",
        build_url: a.repo.split("/").length === 2 ? `https://github.com/${a.repo}/issues/new` : null,
      }
    case "install_tools":
      state.toolsReady = true
      break
    case "install_runner_tool":
      return { framework: a.tool, tag: "v1.0.0", dest: "", files: 1 }
    case "find_game_files":
    case "set_game_dir":
      state.gameDir = "D:\\Games\\Scarlett"
      break
    case "install":
      state.job = { repo: a.repo, stage: "Downloading the project" }
      state.log = ["== Downloading the project", "Cloning into 'repo'..."]
      setTimeout(() => {
        state.job = { repo: a.repo, stage: "Building (the first time takes several minutes)" }
        state.log.push("== Building", "   Compiling victory v0.1.0")
        changed()
      }, 1200)
      setTimeout(() => {
        state.job = null
        state.installed.add(a.repo)
        state.log.push("Finished release profile")
        changed()
      }, 3200)
      break
    case "mod_catalog":
      return {
        status: "ready",
        fetching: false,
        failed: false,
        generated: null,
        repo: "mock/catalog",
        contribute: "https://github.com/Froizz7/Palmetto-Launcher",
        portwatch: true,
        categories: ["menus", "graphics", "fun"],
        runtimes: [
          { id: "victory", name: "VIctory", repos: [] },
          { id: "larp", name: "larp", repos: [] },
        ],
        mods: [
          {
            id: "smooth-camera",
            name: "Smooth Camera",
            version: "1.2.0",
            summary: "Smooths the third-person camera with a configurable spring.",
            authors: [{ name: "mock" }],
            license: "MIT",
            source: "https://github.com/Froizz7/Palmetto-Launcher",
            tags: ["camera"],
            kind: "script",
            language: "lua",
            runtimes: ["victory"],
            requires: [],
            delivery: "files",
            size: 200_000,
            icon: null,
            translations: {},
            installed: false,
            catalog: "portwatch",
            grade: "A",
            thumbnail: null,
          },
          {
            id: "no-shake",
            name: "No Camera Shake",
            version: "1.0.1",
            summary: "Removes the camera shake while driving.",
            authors: [{ name: "mock" }],
            license: "MIT",
            source: "https://github.com/Froizz7/Palmetto-Launcher",
            tags: ["camera"],
            kind: "script",
            language: "lua",
            runtimes: ["victory"],
            requires: [],
            delivery: "files",
            size: 90_000,
            icon: null,
            translations: {},
            installed: false,
            catalog: "vil",
            grade: "B",
            thumbnail: null,
          },
        ],
      }
    case "play":
      return { next: "saves" }
    case "fix":
      state.job = { repo: a.repo, stage: "Fix and verify" }
      state.log = [
        "== Checking every known problem",
        "Fix and verify: **Known problem: about 30-40 s after the builder starts...**",
        "repo README.md:61 documents this problem and recommends VICTORY_BVH_BUILDER=0.",
        "Set VICTORY_BVH_BUILDER=0 from the project's own notes and read it back; saved for the next Play.",
        "Fix and verify: Some required game files are missing from the chosen folder.",
        "Searching for the game files from D:\\Games\\Scarlett onwards.",
        "Every required file is in D:\\Games\\Scarlett.",
        "Fix and verify: The D3D12 Agility SDK files are missing or not the expected version.",
        "Trying Microsoft's 1.620.2 package.",
        "checked D3D12\\D3D12Core.dll (70a6d47d…)",
        "Verified: 3 problem(s) fixed or checked; every check passed.",
      ]
      setTimeout(() => {
        state.job = null
        changed()
      }, 1600)
      break
    case "saves_list":
      return {
        has_current: true,
        this_build: [
          { title: "Continue", detail: "Use this build's active save.", kind: "continue", path: null, source: "x" },
          { title: "Start fresh", detail: "Begin a new game in a separate save profile.", kind: "fresh", path: null, source: null },
          { title: "Previous save 1", detail: "Starts from a copy of an earlier save.", kind: "copy", path: "p1", source: "p1" },
        ],
        other_builds: [],
        favorites: [{ title: "Intro complete", detail: "Starts from a copy of this checkpoint.", kind: "copy", path: "c1", source: null }],
        slots: [
          { id: "SARC0015", name: "SARC0015~mock", kind: "autosave", path: "s15", size: 306560, modified: 1795866700, modified_text: "2026-11-28 12:53" },
          { id: "SARC0000", name: "SARC0000~mock", kind: "slot", path: "s0", size: 298832, modified: 1795820000, modified_text: "2026-11-28 00:22" },
        ],
      }
    case "save_transfer_scan":
      return {
        sources: [
          { path: "C:\\Users\\you\\AppData\\Local\\larp\\data\\7952987A", kind: "larp", name: "larp", saves: 2, newest: 1795800000, bytes: 610000, replaces: 1, storage: true },
          { path: "C:\\Users\\you\\AppData\\Local\\Darner\\data\\7952987A", kind: "darner", name: "Darner", saves: 1, newest: 1795700000, bytes: 305000, replaces: 0, storage: false },
        ],
      }
    case "save_transfer_import":
      return { backup: null, imported: 2 }
    case "save_slots":
      return [
        { id: "Campaign~1a2b", display: "Campaign", modified: 1795800000, bytes: 305000 },
        { id: "Autosave~3c4d", display: "Autosave", modified: 1795866700, bytes: 306560 },
      ]
    case "save_rename":
      return { backup: null }
    case "save_picture":
      return null
    case "set_default_graphics":
      state.graphics = a.graphics
      break
    case "set_project_graphics":
      if (a.graphics) state.overrides.set(a.repo, a.graphics)
      else state.overrides.delete(a.repo)
      break
    case "set_project_notes":
      state.notes.set(a.repo, a.notes)
      break
    case "set_settings":
      if (a.patch.warm_before_play != null) state.warm = a.patch.warm_before_play
      if (a.patch.ingame_bar != null) state.bar = a.patch.ingame_bar
      if (a.patch.checkpoint_keep != null) state.checkpointKeep = a.patch.checkpoint_keep
      if (a.patch.auto_checkpoint != null) state.autoCheckpoint = a.patch.auto_checkpoint
      break
    case "set_overlay_hotkey":
      state.hotkey = a.hotkey
      break
    case "accept_notice":
      state.notice = true
      break
    case "uninstall":
      state.installed.delete(a.repo)
      break
    case "rollback":
      break
    case "set_update_warning":
      state.skipUpdateWarning = !a.show
      break
    case "set_agent_access":
      state.agentAccess = a.enabled
      break
    case "set_controller_keys":
      state.controllerKeysOn = a.on
      break
    case "set_controller_key": {
      const control = CONTROLLER_CONTROLS.find((c) => c.id === a.control)
      if (!control) throw new Error(`There is no controller control ${a.control}.`)
      if (a.key === null) {
        delete state.controllerBindings[a.control]
        break
      }
      if (a.key === 0 || a.key === 0xff) throw new Error("That key cannot be used for a controller control.")
      const other = CONTROLLER_CONTROLS.find((c) => c.id !== a.control && (state.controllerBindings[c.id] ?? c.default_key) === a.key)
      if (other) throw new Error(`${other.label} already uses that key.`)
      state.controllerBindings[a.control] = a.key
      break
    }
    case "set_addon":
      break
    case "acknowledge":
      if (!state.acknowledged.includes(a.id)) state.acknowledged = [...state.acknowledged, a.id]
      break
    case "add_repo_link":
      break
    case "fetch_repo_info":
      return { summary: "Mock repository summary.", image: null, home_url: null }
    case "scan_local_folder":
      return [
        { name: "VIctory-NVIDIA 2026-11-27", kind: "exe", path: `${a.path}\\nvidia\\VIctory-NVIDIA 2026-11-27\\victory.exe`, gpu: ["NVIDIA"], standalone: false, already_added: false },
        { name: "DexNom-Runtime", kind: "cargo", path: `${a.path}\\amd\\DexNom-VIctory\\DexNom-Runtime`, gpu: ["AMD"], standalone: false, already_added: false },
      ]
    case "import_local_projects":
      return a.items.length
    case "rename_custom":
    case "update_custom":
    case "set_hidden":
    case "set_show_hidden":
    case "set_build_engine":
      break
    case "replace_local_exe":
      return { path: "C:\\mock\\replaced.exe" }
    case "export_profile":
      return { path: a.dest_zip }
    case "import_profile":
      return { mods: 0 }
    case "check_local_runtime":
      return {
        ok: true,
        items: [
          { name: "Game dump (game_scarlett_master.exe)", ok: true },
          { name: "Agility SDK (D3D12Core.dll)", ok: true },
          { name: "NVIDIA Streamline / DLSS", ok: true },
          { name: "victory-settings.txt", ok: true },
        ],
      }
    case "import_standalone_saves":
      return { path: "C:\\mock\\saves" }
    case "read_vodka_config":
      return {
        path: "C:\\mock\\launcher-config.json",
        exists: false,
        settingsPath: "C:\\mock\\data\\profiles\\1\\7952987A\\settings.ini",
        settingsExists: false,
        config: { paths: {}, launch: {} },
        rows: [
          { key: "paths.gameDir", value: "" },
          { key: "paths.larpExe", value: "" },
          { key: "launch.console", value: "series-s" },
          { key: "launch.perfOverlay", value: false },
          { key: "launch.useMfgUnlocker", value: true },
        ],
        components: [
          { id: "agility", name: "Direct3D 12 Agility SDK", detail: "Microsoft's Direct3D 12 runtime.", folder: "D3D12", found: true, directx: true },
          { id: "dlss", name: "NVIDIA DLSS", detail: "DLSS upscaling for GeForce RTX.", folder: "dlss", found: true, directx: false },
          { id: "fsr", name: "AMD FidelityFX", detail: "FSR upscaling and frame generation.", folder: "fsr", found: false, directx: false },
        ],
        runtimes: mockVodkaRuntimes(),
      }
    case "vodka_runtimes":
      return mockVodkaRuntimes()
    case "install_vodka_runtime":
      return mockVodkaRuntimes().map((r) =>
        !a.id || r.id === a.id ? { ...r, status: "verified" as const, missing: [], mismatched: [] } : r,
      )
    case "write_vodka_config":
      return {
        path: "C:\\mock\\launcher-config.json",
        config: { paths: {}, launch: {} },
        rows: [{ key: a.key, value: a.value }],
      }
    case "project_files":
      return {
        root: `C:\\Games\\Builds\\${a.repo}`,
        exists: true,
        github_url: `https://github.com/${a.repo}`,
        readme_path: "README.md",
        readme_text: `# ${a.repo}\n\nMock local README content.`,
        entries: [
          { name: "github.txt", rel_path: "github.txt", is_dir: false, size: 128, kind: "github", readable: true },
          { name: "README.md", rel_path: "README.md", is_dir: false, size: 1024, kind: "readme", readable: true },
        ],
      }
    case "read_project_file":
      return { rel_path: a.rel_path, text: `Mock content for ${a.rel_path}`, truncated: false }
    case "run_project_script":
    case "install_sdk":
      break
    case "storage_scan": {
      const MB = 1024 * 1024
      const view: StorageView = {
        total_bytes: 9.4 * 1024 * MB,
        other_bytes: 0.2 * 1024 * MB,
        free_bytes: 212 * 1024 * MB,
        checkpoints: { count: 6, automatic: 4, bytes: 0.3 * 1024 * MB },
        updates: 0.1 * 1024 * MB,
        settings: 24 * 1024,
        projects: [
          { slug: "Kelvaroq", repo: "stellarr-studio/kelvaroq", label: "Kelvaroq", sources: 0.6 * 1024 * MB, builds: 2.1 * 1024 * MB, previous: 1.9 * 1024 * MB, cache: 3.2 * 1024 * MB, saves: 14 * MB },
          { slug: "Belobug", repo: "Belobug/VIctory-Belobug-AMD", label: "Belobug", sources: 0.4 * 1024 * MB, builds: 0.9 * 1024 * MB, previous: 0, cache: 0, saves: 3 * MB },
        ],
      }
      return view
    }
    case "clear_cache":
    case "clear_previous":
    case "prune_checkpoints":
    case "reset_everything":
    case "set_external_console":
    case "reset_victory_settings":
    case "save_victory_settings":
    case "save_victory_bindings":
    case "clear_victory_cache":
    case "deploy_to_game_dir":
      break
    case "bench_community":
      return {
        status: "ready",
        fetching: false,
        generated: "2026-12-01T10:00:00Z",
        threshold: { early: 3, accounts: 40, pcs: 40 },
        your_class: "NVIDIA GeForce RTX 4070",
        matched: "model",
        yours: 1,
        classes: [
          {
            gpu: "NVIDIA GeForce RTX 4070",
            rows: [
              {
                build: "dev",
                yours: true,
                cfg: { rt: true, up: "dlss", fg: true, run: "windows", os: "Windows 11" },
                gpu: "NVIDIA GeForce RTX 4070",
                n: 128,
                pcs: 96,
                level: "full",
                fps: { med: 74.2, iqr: [66.1, 82.4], p1: 51.3, n: 128 },
                hours: 12.4,
                crashes_per_hour: 0.08,
                mem: null,
                tel: null,
                kp: null,
              },
            ],
          },
        ],
      }
    case "inspect_victory_home":
      return {
        root: "C:\\Users\\you\\AppData\\Local\\victory",
        exists: true,
        total_bytes: 1.4 * 1024 * 1024 * 1024,
        cache_bytes: 1.2 * 1024 * 1024 * 1024,
        settings_path: "C:\\Users\\you\\AppData\\Local\\victory\\victory-settings.txt",
        settings_exists: true,
        settings_text: "VICTORY_MENU_DLSS=performance\nVICTORY_FULLSCREEN=1\n",
        bindings_path: "C:\\Users\\you\\AppData\\Local\\victory\\bindings.ini",
        bindings_exists: true,
        bindings_text: "Sensitivity = 0.135\nMoveUp = W\nMoveDown = S\n",
        game_settings_path: "C:\\Users\\you\\AppData\\Local\\victory\\data\\7952987A\\storage\\settings\\settings.xml",
        game_settings_text: "<Settings />",
        saves_dir: "C:\\Users\\you\\AppData\\Local\\victory\\data\\7952987A\\saves",
        folders: [],
        save_slots: [],
        logs: [],
      }
    case "inspect_runtime":
      return {
        victory_home: "C:\\Users\\you\\AppData\\Local\\victory",
        logs_dir: "C:\\Users\\you\\AppData\\Local\\victory\\logs",
        crashes_path: "C:\\Users\\you\\AppData\\Local\\victory\\crashes.log",
        sdk_dir: "C:\\Users\\you\\AppData\\Local\\Palmetto\\sdk",
        dlss_ready: true,
        dlss_present: 8,
        dlss_total: 8,
        fsr_ready: true,
        fsr_present: 2,
        fsr_total: 2,
        mfg_ready: true,
        settings_exists: true,
        crashes_exists: false,
        game_free_bytes: 212 * 1024 * 1024 * 1024,
        workspace_free_bytes: 212 * 1024 * 1024 * 1024,
        logs: [
          { name: "victory-nvidia-play-mock.log", path: "C:\\Users\\you\\AppData\\Local\\victory\\logs\\victory-nvidia-play-mock.log", size: 4200, modified: 1795808000 },
        ],
      }
    case "read_victory_log":
      return "Mock victory log content\nEverything looks clean."
    case "game_monitors":
      return {
        monitors: [
          { name: "\\\\.\\DISPLAY1", x: 0, y: 0, width: 2560, height: 1440, primary: true, hdr: true, peak_nits: 1000, sdr_nits: 200 },
          { name: "\\\\.\\DISPLAY2", x: 2560, y: 0, width: 1920, height: 1080, primary: false, hdr: false, peak_nits: null, sdr_nits: null },
        ],
        saved: null,
      }
    case "move_game_to_monitor":
      return { moved: true, saved: true }
    case "read_larp_file":
      return {
        path: `C:\\Games\\larp\\${a.name}`,
        text:
          a.name === "menu_style.ini"
            ? "style=classic\nsee=20\ncontrols=auto\nperf_overlay=0\npanel_scale=100\ncard_budget=8192\n"
            : "frame_rate=60\nstream_budget=4000\n",
        exists: true,
      }
    case "write_larp_file":
      return { written: true }
    case "vice_mods": {
      const preset = {
        id: "smooth",
        name: "Smooth",
        count: 2,
        mods: [
          { ref: "smooth-camera", name: "Smooth Camera", version: "1.2.0", on: true, works: true },
          { ref: "no-shake", name: "No Camera Shake", version: "1.0.1", on: true, works: true },
          { ref: "old-map", name: "Old Map", version: "0.4", on: false, works: false },
        ],
      }
      const build = (repo: string, name: string, chosen: string | null) => ({
        repo,
        name,
        id: repo.split("/")[1].toLowerCase(),
        runtime: "larp",
        loader: true,
        step: "ready" as const,
        presets_known: true,
        supports: ["profile", "profile/new", "play", "play?profile"],
        install: "D:\\Games\\Scarlett",
        preset: chosen,
        preset_name: chosen ? "Smooth" : null,
        count: chosen ? 2 : 0,
        presets: [preset],
        mods: chosen ? preset.mods : [],
        own_saves: null,
        problem: null,
        folder: { path: "D:\\Games\\Scarlett\\mods", kind: "mods" as const },
      })
      return {
        available: true,
        installed: true,
        version: "0.2.10",
        offer: null,
        install: { state: "idle" },
        download_page: "https://vicemods6.com/download",
        state: "ready",
        builds: [build(SAMPLE[0].repo, SAMPLE[0].name, "smooth"), build(SAMPLE[1].repo, SAMPLE[1].name, null)],
      }
    }
  }
  changed()
  return null
}

export const mockBackend = {
  snapshot: async () => snapshot(),
  act,
  log: async (from: number, _repo?: string | null): Promise<LogView> => ({ from, lines: state.log.slice(from), omitted: 0 }),
  probeLink: async (_link: string) => ({ kind: "git" as const }),
  agentEvents: async (from: number) => ({ from, events: [], omitted: 0 }),
  projectUpdateNotes: async (_repo: string): Promise<UpdateNotes> => ({
    base: "",
    head: "",
    url: "",
    total: 0,
    files: 0,
    partial: false,
    category: "other",
    commits: [],
  }),
  projectVersions: async (_repo: string): Promise<ProjectVersions> => ({
    kind: "commits",
    versions: [],
  }),
  onChange: async (listener: () => void) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}
