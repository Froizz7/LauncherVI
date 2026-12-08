import { toast } from "sonner"
import { create } from "zustand"
import { setLocale } from "@/i18n"
import { act as send, getBackend } from "./api"
import type { Lang } from "./labels"
import type { Action, BulkKind, PlayChoice, Project, Snapshot } from "./types"

export type View = "dashboard" | "library" | "build" | "tools" | "storage" | "settings"
export type LibraryMode = "browse" | "detail"
export type ProjectTab = "overview" | "files" | "graphics" | "launch" | "notes" | "changes" | "activity"
export type UiMode = "simple" | "advanced"

const UI_MODE_KEY = "launchervi.uiMode"
const UI_SCALE_KEY = "launchervi.uiScale"
const WIDE_LAYOUT_KEY = "launchervi.wideLayout"
const SIMPLE_BG_KEY = "launchervi.simpleBg"
const SIMPLE_BG_SHUFFLE_KEY = "launchervi.simpleBgShuffle"

export const SIMPLE_BACKGROUNDS = [
  { label: "Vice Aurora", url: "/backdrops/vice-aurora.svg" },
  { label: "Cyber Coast", url: "/backdrops/cyber-coast.svg" },
  { label: "Midnight Peaks", url: "/backdrops/midnight-peaks.svg" },
  { label: "Sunset Silk", url: "/backdrops/sunset-silk.svg" },
  { label: "Violet Bay", url: "/backdrops/violet-bay.svg" },
  { label: "Emerald Grid", url: "/backdrops/emerald-grid.svg" },
]

function loadUiScale(): number {
  try {
    const n = Number(localStorage.getItem(UI_SCALE_KEY))
    return Number.isFinite(n) && n >= 0.75 && n <= 1.5 ? n : 1
  } catch {
    return 1
  }
}

function loadWideLayout(): boolean {
  try {
    return localStorage.getItem(WIDE_LAYOUT_KEY) === "1"
  } catch {
    return false
  }
}

function applyDisplayPrefs(scale: number, wide: boolean) {
  if (typeof document === "undefined") return
  document.documentElement.style.zoom = ""
  document.documentElement.style.fontSize = scale === 1 ? "" : `${scale * 16}px`
  if (wide) document.documentElement.setAttribute("data-wide", "1")
  else document.documentElement.removeAttribute("data-wide")
}

applyDisplayPrefs(loadUiScale(), loadWideLayout())

function loadUiMode(): UiMode {
  try {
    const v = localStorage.getItem(UI_MODE_KEY)
    // Profiles saved with the removed "minimalist" mode fall back to Essential (simple).
    if (v === "advanced" || v === "minimalist") return v === "minimalist" ? "simple" : v
    return "simple"
  } catch {
    return "simple"
  }
}

function loadSimpleBgShuffle(): boolean {
  try {
    return localStorage.getItem(SIMPLE_BG_SHUFFLE_KEY) === "1"
  } catch {
    return false
  }
}

function loadSimpleBg(): string {
  try {
    if (loadSimpleBgShuffle()) {
      const idx = Math.floor(Math.random() * SIMPLE_BACKGROUNDS.length)
      return SIMPLE_BACKGROUNDS[idx]?.url ?? "/backdrops/vice-aurora.svg"
    }
    return localStorage.getItem(SIMPLE_BG_KEY) || "/backdrops/vice-aurora.svg"
  } catch {
    return "/backdrops/vice-aurora.svg"
  }
}

export interface NavEntry {
  view: View
  libraryMode: LibraryMode
  repo: string | null
}

export type Dialog =
  | { kind: "import" }
  | { kind: "properties"; repo: string }
  | { kind: "uninstall"; repo: string }
  | { kind: "update"; repo: string }
  | { kind: "bulk"; action: BulkKind; repos: string[] }
  | { kind: "setup"; repo: string }
  | { kind: "trust"; repo: string }
  | { kind: "saves"; repo: string }
  | { kind: "presets"; repo: string; choice: PlayChoice }
  | { kind: "quickSetup" }
  | { kind: "notice" }
  | null

const PINNED_KEY = "launchervi.pinned"
const LANG_KEY = "launchervi.lang"
const MAX_HISTORY = 50

function loadPinned(): string[] {
  try {
    const raw = localStorage.getItem(PINNED_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : []
  } catch {
    return []
  }
}

function loadLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY)
    if (saved === "en" || saved === "fr") return saved
    return navigator.language.toLowerCase().startsWith("fr") ? "fr" : "en"
  } catch {
    return "en"
  }
}

function sameNav(a: NavEntry, b: NavEntry) {
  return a.view === b.view && a.libraryMode === b.libraryMode && a.repo === b.repo
}

interface State {
  snap: Snapshot | null
  view: View
  libraryMode: LibraryMode
  lang: Lang
  uiMode: UiMode
  uiScale: number
  wideLayout: boolean
  simpleBg: string
  simpleBgShuffle: boolean
  search: string
  tab: ProjectTab
  screenshot: boolean
  dialog: Dialog
  pinned: string[]
  picked: string[]
  pick(repo: string): void
  pickMany(repos: string[], on: boolean): void
  clearPicks(): void
  navHistory: NavEntry[]
  navIndex: number
  setView(view: View): void
  setLibraryMode(mode: LibraryMode): void
  navigate(patch: Partial<NavEntry>): void
  openProject(repo: string, tab?: ProjectTab): void
  goBack(): boolean
  goForward(): boolean
  setLang(lang: Lang): void
  setUiMode(mode: UiMode): void
  setUiScale(scale: number): void
  setWideLayout(wide: boolean): void
  setSimpleBg(bg: string): void
  setSimpleBgShuffle(on: boolean): void
  setSearch(search: string): void
  setTab(tab: ProjectTab): void
  setScreenshot(on: boolean): void
  togglePin(repo: string): void
  open(dialog: Dialog): void
  refresh(): Promise<void>
}

export const useStore = create<State>((set, get) => ({
  snap: null,
  view: "dashboard",
  libraryMode: "browse",
  lang: loadLang(),
  uiMode: loadUiMode(),
  uiScale: loadUiScale(),
  wideLayout: loadWideLayout(),
  simpleBg: loadSimpleBg(),
  simpleBgShuffle: loadSimpleBgShuffle(),
  search: "",
  tab: "overview",
  screenshot: false,
  dialog: null,
  pinned: loadPinned(),
  picked: [],
  pick: (repo) =>
    set((s) => ({
      picked: s.picked.includes(repo) ? s.picked.filter((r) => r !== repo) : [...s.picked, repo],
    })),
  pickMany: (repos, on) =>
    set((s) => ({
      picked: on
        ? [...new Set([...s.picked, ...repos])]
        : s.picked.filter((r) => !repos.includes(r)),
    })),
  clearPicks: () => set({ picked: [] }),
  navHistory: [{ view: "dashboard", libraryMode: "browse", repo: null }],
  navIndex: 0,
  navigate: (patch) =>
    set((s) => {
      const currentRepo = s.navHistory[s.navIndex]?.repo ?? s.snap?.selected ?? null
      const next: NavEntry = {
        view: patch.view ?? s.view,
        libraryMode: patch.libraryMode ?? s.libraryMode,
        repo: patch.repo !== undefined ? patch.repo : currentRepo,
      }
      const cur = s.navHistory[s.navIndex]
      if (cur && sameNav(cur, next)) {
        return { view: next.view, libraryMode: next.libraryMode }
      }
      const sliced = s.navHistory.slice(0, s.navIndex + 1)
      const pushed = [...sliced, next].slice(-MAX_HISTORY)
      return {
        view: next.view,
        libraryMode: next.libraryMode,
        navHistory: pushed,
        navIndex: pushed.length - 1,
      }
    }),
  setView: (view) => get().navigate({ view }),
  setLibraryMode: (libraryMode) => get().navigate({ libraryMode }),
  openProject: (repo, tab = "overview") => {
    void run({ type: "select", repo })
    set({ tab })
    get().navigate({ view: "library", libraryMode: "detail", repo })
  },
  goBack: () => {
    const { navIndex, navHistory, snap } = get()
    if (navIndex <= 0) return false
    const target = navHistory[navIndex - 1]
    set({ navIndex: navIndex - 1, view: target.view, libraryMode: target.libraryMode })
    if (target.repo && target.repo !== snap?.selected) {
      void run({ type: "select", repo: target.repo })
    }
    return true
  },
  goForward: () => {
    const { navIndex, navHistory, snap } = get()
    if (navIndex >= navHistory.length - 1) return false
    const target = navHistory[navIndex + 1]
    set({ navIndex: navIndex + 1, view: target.view, libraryMode: target.libraryMode })
    if (target.repo && target.repo !== snap?.selected) {
      void run({ type: "select", repo: target.repo })
    }
    return true
  },
  setLang: (lang) => {
    try {
      localStorage.setItem(LANG_KEY, lang)
    } catch {
      // ignore
    }
    setLocale(lang)
    void run({ type: "set_language", language: lang })
    set({ lang })
  },
  setUiMode: (uiMode) => {
    try {
      localStorage.setItem(UI_MODE_KEY, uiMode)
    } catch {
      // ignore
    }
    set({ uiMode })
  },
  setUiScale: (uiScale) => {
    try {
      localStorage.setItem(UI_SCALE_KEY, String(uiScale))
    } catch {
      // ignore
    }
    applyDisplayPrefs(uiScale, get().wideLayout)
    set({ uiScale })
  },
  setWideLayout: (wideLayout) => {
    try {
      localStorage.setItem(WIDE_LAYOUT_KEY, wideLayout ? "1" : "0")
    } catch {
      // ignore
    }
    applyDisplayPrefs(get().uiScale, wideLayout)
    set({ wideLayout })
  },
  setSimpleBg: (simpleBg) => {
    try {
      localStorage.setItem(SIMPLE_BG_KEY, simpleBg)
    } catch {
      // ignore
    }
    set({ simpleBg })
  },
  setSimpleBgShuffle: (simpleBgShuffle) => {
    try {
      localStorage.setItem(SIMPLE_BG_SHUFFLE_KEY, simpleBgShuffle ? "1" : "0")
    } catch {
      // ignore
    }
    if (simpleBgShuffle) {
      const idx = Math.floor(Math.random() * SIMPLE_BACKGROUNDS.length)
      const bg = SIMPLE_BACKGROUNDS[idx]?.url ?? "/backdrops/vice-aurora.svg"
      set({ simpleBgShuffle, simpleBg: bg })
    } else {
      set({ simpleBgShuffle })
    }
  },
  setSearch: (search) => set({ search }),
  setTab: (tab) => set({ tab }),
  setScreenshot: (screenshot) => set({ screenshot }),
  togglePin: (repo) =>
    set((s) => {
      const next = s.pinned.includes(repo) ? s.pinned.filter((r) => r !== repo) : [...s.pinned, repo]
      try {
        localStorage.setItem(PINNED_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      return { pinned: next }
    }),
  open: (dialog) => set({ dialog }),
  refresh: async () => {
    const fresh = await (await getBackend()).snapshot()
    if (fresh.locale) {
      setLocale(fresh.locale)
    }
    const snap = keepUnchanged(get().snap, fresh)
    if (snap !== get().snap) set({ snap })
  },
}))

/**
 * `next`, with every part that equals the same part of `prev` replaced by
 * `prev`'s own object; `prev` itself when nothing changed.
 */
function keepUnchanged<T>(prev: T, next: T): T {
  if (Object.is(prev, next)) return prev
  if (typeof prev !== "object" || typeof next !== "object" || prev === null || next === null) return next
  if (Array.isArray(prev) !== Array.isArray(next)) return next
  if (Array.isArray(prev)) {
    const a = next as unknown[]
    let same = a.length === prev.length
    const out = a.map((item, i) => {
      const kept = i < prev.length ? keepUnchanged(prev[i], item) : item
      if (kept !== prev[i]) same = false
      return kept
    })
    return (same ? prev : out) as T
  }
  const p = prev as Record<string, unknown>
  const n = next as Record<string, unknown>
  const keys = Object.keys(n)
  let same = keys.length === Object.keys(p).length
  const out: Record<string, unknown> = {}
  for (const k of keys) {
    out[k] = k in p ? keepUnchanged(p[k], n[k]) : n[k]
    if (out[k] !== p[k]) same = false
  }
  return (same ? prev : out) as T
}

let queued = false
export function scheduleRefresh() {
  if (queued) return
  queued = true
  requestAnimationFrame(() => {
    queued = false
    void useStore.getState().refresh()
  })
}

export async function run<T = unknown>(action: Action, success?: string): Promise<T | undefined> {
  try {
    const value = await send<T>(action)
    if (success) toast.success(success)
    scheduleRefresh()
    return value
  } catch (error) {
    toast.error(String(error))
    scheduleRefresh()
    return undefined
  }
}

export function allProjects(snap: Snapshot): Project[] {
  return [...snap.custom, ...snap.list.items]
}

export function useSelected(): Project | null {
  return useStore((s) => {
    if (!s.snap) return null
    const all = allProjects(s.snap)
    return all.find((p) => p.repo === s.snap!.selected) ?? null
  })
}

export function useJob() {
  return useStore((s) => {
    const snap = s.snap
    if (!snap) return null
    if (snap.job.running || !snap.selected) return snap.job
    return allProjects(snap).find((p) => p.repo === snap.selected)?.build_job ?? snap.job
  })
}

export function useAlias() {
  const screenshot = useStore((s) => s.screenshot)
  const snap = useStore((s) => s.snap)
  return (p: Project) => {
    if (!screenshot || !snap) return { name: p.name, repo: p.repo, owner: p.owner }
    const index = allProjects(snap).findIndex((q) => q.repo === p.repo) + 1
    const n = String(index).padStart(2, "0")
    return { name: `Example project ${n}`, repo: `example/project-${n}`, owner: null }
  }
}
