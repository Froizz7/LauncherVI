import { toast } from "sonner"
import { t } from "@/i18n"
import { setBackdrop, setBackdropRotateSec, useBackdropChoice, useBackdropRotateSec, type BackdropChoice } from "@/lib/backdrops"
import { allProjects, run, useStore, type UiMode } from "@/lib/store"
import { setTheme, useTheme, type Theme } from "@/lib/theme"
import type { Graphics, LocalImportItem, Project, Snapshot } from "@/lib/types"

type Lang = "en" | "fr"

// i18n-ignore: exported profile file name.
const PROFILE_FILE = "launchervi-profile.json"

interface LocalBuildExport {
  name: string
  kind: "exe" | "cargo"
  path: string
  gpu: string[]
  home_url?: string | null
  engine?: string | null
  settings_path?: string | null
  image?: string | null
}

interface ProjectOverrideExport {
  repo: string
  name: string
  switches: string | null
  args: string | null
  graphics: Graphics | null
  external_console: boolean | null
  notes: string
  engine?: string | null
  settings_path?: string | null
}

export interface LauncherProfileExport {
  version: 2
  exported_at: string
  appearance: {
    uiMode: UiMode
    uiScale: number
    wideLayout: boolean
    theme: Theme
    backdrop: BackdropChoice
    backdropRotateSec: number
    simpleBg: string
    simpleBgShuffle: boolean
    lang: Lang
    pinned: string[]
  }
  settings: {
    game_dir: string
    graphics: Graphics
    launch_args: string
    extra_env: string
    ingame_bar: boolean
    warm_before_play: boolean
    warm_pipelines: boolean
    play_on_open: boolean
    auto_play: boolean
    auto_update: boolean
    proxy_url: string
    save_protection: boolean
  }
  local_builds: LocalBuildExport[]
  project_overrides: ProjectOverrideExport[]
}

function hasOverrides(p: Project): boolean {
  return Boolean(
    p.launch.switches ||
      p.launch.args ||
      p.launch.graphics_override ||
      p.launch.external_console !== null ||
      p.launch.notes.trim() ||
      p.settings_path ||
      p.engine,
  )
}

export function exportFullProfile(
  snap: Snapshot,
  opts: { theme: Theme; backdrop: BackdropChoice; backdropRotateSec: number; fr: boolean },
) {
  const st = useStore.getState()
  const s = snap.settings
  const projects = allProjects(snap)

  const local_builds: LocalBuildExport[] = projects
    .filter((p) => (p.kind === "local" || p.kind === "local_src") && p.local_path)
    .map((p) => ({
      name: p.name,
      kind: p.kind === "local_src" ? "cargo" : "exe",
      path: p.local_path!,
      gpu: p.gpu,
      home_url: p.web_url,
      engine: p.engine ?? null,
      settings_path: p.settings_path ?? null,
      image: p.image ?? null,
    }))

  const project_overrides: ProjectOverrideExport[] = projects.filter(hasOverrides).map((p) => ({
    repo: p.repo,
    name: p.name,
    switches: p.launch.switches,
    args: p.launch.args,
    graphics: p.launch.graphics_override ? p.launch.graphics : null,
    external_console: p.launch.external_console,
    notes: p.launch.notes,
    engine: p.engine ?? null,
    settings_path: p.settings_path ?? null,
  }))

  const payload: LauncherProfileExport = {
    version: 2,
    exported_at: new Date().toISOString(),
    appearance: {
      uiMode: st.uiMode,
      uiScale: st.uiScale,
      wideLayout: st.wideLayout,
      theme: opts.theme,
      backdrop: opts.backdrop,
      backdropRotateSec: opts.backdropRotateSec,
      simpleBg: st.simpleBg,
      simpleBgShuffle: st.simpleBgShuffle,
      lang: st.lang,
      pinned: st.pinned,
    },
    settings: {
      game_dir: s.game_dir,
      graphics: s.graphics,
      launch_args: s.launch_args,
      extra_env: s.extra_env,
      ingame_bar: Boolean(s.ingame_bar),
      warm_before_play: Boolean(s.warm_before_play),
      warm_pipelines: Boolean(s.warm_pipelines),
      play_on_open: Boolean(s.play_on_open),
      auto_play: Boolean(s.auto_play),
      auto_update: Boolean(s.auto_update),
      proxy_url: s.proxy_url,
      save_protection: Boolean(s.save_protection),
    },
    local_builds,
    project_overrides,
  }

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = PROFILE_FILE
  a.click()
  URL.revokeObjectURL(url)
  toast.success(t("library.profile.exported", { file: PROFILE_FILE }))
}

export async function importFullProfile(file: File, _fr: boolean) {
  try {
    const raw = JSON.parse(await file.text()) as Partial<LauncherProfileExport> & {
      uiMode?: UiMode
      graphics?: Graphics
      launch_args?: string
      extra_env?: string
      ingame_bar?: boolean
      save_protection?: boolean
    }

    const st = useStore.getState()
    const app = raw.appearance
    const uiMode = app?.uiMode ?? raw.uiMode
    if (uiMode === "simple" || uiMode === "advanced") st.setUiMode(uiMode)
    else if (uiMode === "minimalist") st.setUiMode("simple")
    if (typeof app?.uiScale === "number") st.setUiScale(app.uiScale)
    if (typeof app?.wideLayout === "boolean") st.setWideLayout(app.wideLayout)
    if (app?.theme) setTheme(app.theme)
    if (app?.backdrop) setBackdrop(app.backdrop)
    if (typeof app?.backdropRotateSec === "number") setBackdropRotateSec(app.backdropRotateSec)
    if (typeof app?.simpleBg === "string") st.setSimpleBg(app.simpleBg)
    if (typeof app?.simpleBgShuffle === "boolean") st.setSimpleBgShuffle(app.simpleBgShuffle)
    if (app?.lang === "en" || app?.lang === "fr") st.setLang(app.lang)

    const cfg = raw.settings ?? raw
    if ("game_dir" in cfg && typeof cfg.game_dir === "string" && cfg.game_dir.trim()) {
      await run({ type: "set_game_dir", path: cfg.game_dir.trim() })
    }
    if (cfg.graphics) {
      await run({ type: "set_default_graphics", graphics: cfg.graphics })
    }
    await run({
      type: "set_settings",
      patch: {
        ...(typeof cfg.launch_args === "string" ? { launch_args: cfg.launch_args } : {}),
        ...(typeof cfg.extra_env === "string" ? { extra_env: cfg.extra_env } : {}),
        ...(typeof cfg.ingame_bar === "boolean" ? { ingame_bar: cfg.ingame_bar } : {}),
        ...("warm_before_play" in cfg && typeof cfg.warm_before_play === "boolean" ? { warm_before_play: cfg.warm_before_play } : {}),
        ...("warm_pipelines" in cfg && typeof cfg.warm_pipelines === "boolean" ? { warm_pipelines: cfg.warm_pipelines } : {}),
        ...("play_on_open" in cfg && typeof cfg.play_on_open === "boolean" ? { play_on_open: cfg.play_on_open } : {}),
        ...("auto_play" in cfg && typeof cfg.auto_play === "boolean" ? { auto_play: cfg.auto_play } : {}),
        ...("auto_update" in cfg && typeof cfg.auto_update === "boolean" ? { auto_update: cfg.auto_update } : {}),
        ...("proxy_url" in cfg && typeof cfg.proxy_url === "string" ? { proxy_url: cfg.proxy_url } : {}),
      },
    })
    if (typeof cfg.save_protection === "boolean") {
      await run({ type: "set_save_protection", enabled: cfg.save_protection })
    }

    if (Array.isArray(raw.local_builds) && raw.local_builds.length > 0) {
      const items: LocalImportItem[] = raw.local_builds
        .filter((b) => b && typeof b.path === "string" && b.path.trim() && typeof b.name === "string")
        .map((b) => ({
          name: b.name,
          kind: b.kind === "cargo" ? "cargo" : "exe",
          path: b.path,
          gpu: Array.isArray(b.gpu) ? b.gpu : [],
          home_url: b.home_url ?? null,
        }))
      if (items.length > 0) {
        await run({ type: "import_local_projects", items })
      }
    }

    if (Array.isArray(raw.project_overrides) && raw.project_overrides.length > 0) {
      const currentSnap = useStore.getState().snap
      const currentProjects = currentSnap ? allProjects(currentSnap) : []
      for (const ov of raw.project_overrides) {
        const match = currentProjects.find((p) => p.repo === ov.repo || p.name === ov.name)
        if (!match) continue
        if (ov.switches !== undefined) {
          await run({ type: "set_project_switches", repo: match.repo, value: ov.switches })
        }
        if (ov.args !== undefined) {
          await run({ type: "set_project_args", repo: match.repo, value: ov.args })
        }
        if (ov.graphics !== undefined) {
          await run({ type: "set_project_graphics", repo: match.repo, graphics: ov.graphics })
        }
        if (ov.external_console !== undefined) {
          await run({ type: "set_external_console", repo: match.repo, enabled: ov.external_console })
        }
        if (typeof ov.notes === "string" && ov.notes.trim()) {
          await run({ type: "set_project_notes", repo: match.repo, notes: ov.notes })
        }
        if (match.custom && (ov.settings_path || ov.engine)) {
          await run({
            type: "update_custom",
            repo: match.repo,
            name: match.name,
            path: match.local_path,
            home_url: match.web_url,
            gpu: match.gpu,
            summary: match.summary,
            version: match.version,
            fps: match.fps,
            render: match.render,
            verified: match.verified,
            image: match.image ?? null,
            engine: ov.engine ?? match.engine ?? null,
            settings_path: ov.settings_path ?? match.settings_path ?? null,
          })
        }
      }
    }

    toast.success(t("library.profile.imported"))
  } catch (e) {
    toast.error(String(e))
  }
}

export function useProfileExportProps(fr: boolean) {
  const theme = useTheme()
  const backdrop = useBackdropChoice()
  const backdropRotateSec = useBackdropRotateSec()
  return { theme, backdrop, backdropRotateSec, fr }
}
