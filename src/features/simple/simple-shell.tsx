import { convertFileSrc } from "@tauri-apps/api/core"
import { Check, FolderOpen, Gamepad2, PanelLeftClose, PanelLeftOpen, Play, Plus, RefreshCw, Search, ShieldCheck, Trash2, X } from "lucide-react"
import { Suspense, Fragment, lazy, useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { avatarUrl, githubAvatarUrl, ProjectAvatar } from "@/components/art/project-avatar"
import { GitHubIcon, SmoothBackdrop } from "@/components/art/smooth-backdrop"
import { JobCard } from "@/components/shell/job-card"
import { WindowControls } from "@/components/shell/window-controls"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  RightClickMenu,
  RightClickMenuContent,
  RightClickMenuItem,
  RightClickMenuSeparator,
  RightClickMenuTrigger,
} from "@/components/ui/menu"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { GalleryView } from "@/features/gallery/gallery-view"
import { PortwatchView } from "@/features/portwatch/portwatch-view"
import { startPlay } from "@/features/library/primary-action"
import { RunnerLaunch } from "./runner-launch"
import { LauncherUpdate } from "@/features/shared/launcher-update"
import { act, openUrl, pickFile } from "@/lib/api"
import { useBackdrop } from "@/lib/backdrops"
import { formatBytes } from "@/lib/format"
import { useGamepadNavigation } from "@/lib/gamepad"
import { type Key, useT } from "@/i18n"
import { allProjects, run, useAlias, useSelected, useStore } from "@/lib/store"
import type { CatalogView, Project } from "@/lib/types"
import { cn } from "@/lib/utils"

type SimplePage = "builds" | "mods" | "ports" | "gallery" | "settings"

type BuildFilter = "all" | "installed"

const matchesBuildQuery = (name: string, summary: string, query: string) => {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return name.toLowerCase().includes(q) || summary.toLowerCase().includes(q)
}

const matchesBuildFilter = (p: Project, filter: BuildFilter) => filter === "all" || p.installed

const SettingsView = lazy(() => import("@/features/settings/settings-view").then((m) => ({ default: m.SettingsView })))

export function SimpleShell() {
  const snap = useStore((s) => s.snap)!
  const screenshot = useStore((s) => s.screenshot)
  const open = useStore((s) => s.open)
  const t = useT()
  const alias = useAlias()
  const customBgUrls = useMemo(() => snap.backgrounds.map((p) => convertFileSrc(p)), [snap.backgrounds])
  const backdrop = useBackdrop(customBgUrls)
  const [page, setPage] = useState<SimplePage>("builds")
  const [folded, setFolded] = useState(false)
  const [buildQuery, setBuildQuery] = useState("")
  const [buildFilter, setBuildFilter] = useState<BuildFilter>("all")
  const selected = useSelected()

  const all = useMemo(
    () =>
      allProjects(snap).filter(
        (p) => (snap.settings.show_nuked || !p.listing.nuked) && (snap.settings.show_hidden || !p.hidden),
      ),
    [snap],
  )

  const active = selected ?? all[0] ?? null

  const filtered = useMemo(() => {
    const rows = all.filter(
      (p) => matchesBuildFilter(p, buildFilter) && matchesBuildQuery(alias(p).name, p.summary ?? "", buildQuery),
    )
    // Installed builds sit on top so the one you play is never buried; the rest keep the list's order.
    return [...rows].sort((a, b) => Number(b.installed) - Number(a.installed))
  }, [all, alias, buildFilter, buildQuery])

  const bgSrc = backdrop.src
  const bgPos = customBgUrls.length > 0 ? "50% 50%" : `${backdrop.anchor * 100}% ${backdrop.ty * 100}%`
  const hasUpdateNotice = snap.updater.state === "available" || snap.updater.state === "downloaded"

  const padName = useGamepadNavigation({
    onBack: () => {
      const store = useStore.getState()
      if (store.dialog) {
        store.open(null)
      } else if (page !== "builds") {
        setPage("builds")
      }
    },
    onShoulder: (dir) => {
      // An open dialog keeps LB/RB for itself (its tabs), not the page behind it.
      if (useStore.getState().dialog) return
      const pages: SimplePage[] = ["builds", "mods", "ports", ...(snap.screenshots.length > 0 ? (["gallery"] as const) : []), "settings"]
      const idx = pages.indexOf(page)
      setPage(pages[(idx + dir + pages.length) % pages.length])
    },
    onPlay: () => {
      if (active && active.installed && active.runnable && !snap.job.running) {
        void startPlay(active.repo)
      }
    },
    onSafePlay: () => {
      if (active && active.installed && active.runnable && !snap.job.running) {
        void startPlay(active.repo, { safe: true })
      }
    },
  })

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#0e0e11] text-fg select-none">
      {page !== "settings" ? (
        <aside className={cn("flex shrink-0 flex-col border-r border-white/8 bg-[#121215] transition-[width] duration-150", folded ? "w-[74px]" : "w-[268px]")}>
          <div className="flex h-14 items-center justify-between px-4" data-tauri-drag-region>
            {!folded ? (
              <span className="flex items-baseline gap-1 leading-none" aria-label={snap.brand.name}>
                {/* i18n-ignore: brand name */}
                <span className="font-display text-[21px] font-extrabold tracking-[-0.02em] text-white">Palmetto</span>
                {/* i18n-ignore: brand name */}
                <span className="font-script text-[25px] text-accent-fg">Launcher</span>
              </span>
            ) : (
              <span className="font-display text-[17px] font-extrabold leading-none text-white">
                P<span className="text-accent-fg">L</span>
              </span>
            )}
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto px-2 py-1">
            {!folded && (
              <>
                <div className="relative px-0.5 pb-1.5">
                  <Search className="pointer-events-none absolute top-2 left-2.5 size-3.5 text-fg-3" />
                  <Input
                    value={buildQuery}
                    onChange={(e) => setBuildQuery(e.target.value)}
                    placeholder={t("shell.launch.searchBuilds")}
                    aria-label={t("shell.launch.searchBuilds")}
                    className="h-8 border-white/10 bg-white/[0.04] pl-8 text-caption"
                  />
                  {buildQuery && (
                    <button
                      type="button"
                      onClick={() => setBuildQuery("")}
                      title={t("shell.list.clearSearch")}
                      className="absolute top-1.5 right-1.5 grid size-5 cursor-pointer place-items-center rounded text-fg-3 hover:text-white"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
                <div className="flex gap-1 px-0.5 pb-1.5 text-[11px]">
                  {(
                    [
                      ["all", t("shell.launch.filter.all")],
                      ["installed", t("shell.launch.filter.installed")],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setBuildFilter(id)}
                      className={cn(
                        "flex-1 cursor-pointer rounded-md border px-2 py-1 font-medium transition-colors",
                        buildFilter === id
                          ? "border-accent/50 bg-accent/20 text-white"
                          : "border-white/10 bg-white/[0.03] text-fg-3 hover:text-white",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="px-2.5 pb-1 text-[11px] font-semibold tracking-wider text-fg-3 uppercase">{t("shell.nav.builds")}</p>
              </>
            )}
            {filtered.map((p, i) => {
              const on = active?.repo === p.repo
              const busy = snap.job.running
              const canPlay = p.installed && p.runnable && !busy
              // A hairline between the installed builds and the rest (the list sorts installed first).
              const divider = p.installed && filtered[i + 1] && !filtered[i + 1].installed
              return (
                <Fragment key={p.repo}>
                <RightClickMenu>
                  <RightClickMenuTrigger asChild>
                    <button
                      type="button"
                      title={alias(p).name}
                      onClick={() => void run({ type: "select", repo: p.repo })}
                      onContextMenu={() => void run({ type: "select", repo: p.repo })}
                      className={cn(
                        "flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors",
                        folded && "justify-center px-0",
                        on ? "bg-white/12 text-white" : "text-fg-2 hover:bg-white/[0.06] hover:text-white",
                      )}
                    >
                      <span className="relative shrink-0">
                        <ProjectAvatar project={p} owner={alias(p).owner} size={32} />
                        <span
                          className={cn(
                            "absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-[#121215]",
                            p.update ? "bg-warn" : p.installed ? "bg-ok" : "bg-fg-4",
                          )}
                        />
                      </span>
                      {!folded && (
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-medium leading-tight">{alias(p).name}</p>
                          <p className="mt-0.5 truncate text-[12px] text-fg-3">
                            {p.update
                              ? t("shell.launch.updateAvailable")
                              : p.installed
                                ? t("shell.launch.installed")
                                : t("shell.launch.notInstalled")}
                          </p>
                        </div>
                      )}
                      {!folded && on && <Check className="size-4 shrink-0 text-accent-fg" />}
                    </button>
                  </RightClickMenuTrigger>
                  <RightClickMenuContent>
                    <RightClickMenuItem disabled={!canPlay} onSelect={() => void startPlay(p.repo)}>
                      <Play /> {t("shell.footer.play")}
                    </RightClickMenuItem>
                    <RightClickMenuItem disabled={!canPlay} onSelect={() => void startPlay(p.repo, { safe: true })}>
                      <ShieldCheck /> {t("shell.footer.safeLaunch")}
                    </RightClickMenuItem>
                    <RightClickMenuSeparator />
                    <RightClickMenuItem
                      tone="danger"
                      disabled={!p.installed}
                      onSelect={() => void run({ type: "uninstall", repo: p.repo })}
                    >
                      <Trash2 /> {t("shell.bulk.action.uninstall")}
                    </RightClickMenuItem>
                    {(p.kind === "local" || p.kind === "local_src") && (
                      <RightClickMenuItem
                        tone="danger"
                        onSelect={() => void run({ type: "remove_custom", repo: p.repo })}
                      >
                        <Trash2 /> {t("shell.launch.deleteLocal")}
                      </RightClickMenuItem>
                    )}
                  </RightClickMenuContent>
                </RightClickMenu>
                  {divider && <div className="mx-1.5 my-1.5 border-t border-white/10" />}
                </Fragment>
              )
            })}
          </div>

          {!folded && (
            <div className="space-y-2 px-2.5 pb-2">
              <JobCard />
              <LauncherUpdate />
            </div>
          )}

          <div className="flex items-center gap-1.5 border-t border-white/8 p-2.5">
            <button
              type="button"
              onClick={() => setFolded((v) => !v)}
              className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-md text-fg-3 hover:bg-white/[0.06] hover:text-white"
              title={folded ? t("shell.list.unfold") : t("shell.list.fold")}
            >
              {folded ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            </button>
            {!folded && !screenshot && (
              <Button size="md" variant="ghost" className="flex-1 justify-start text-fg-2" onClick={() => open({ kind: "import" })}>
                <Plus /> {t("common.import")}
              </Button>
            )}
          </div>
          {!folded && (
            <p className="px-4 pb-2.5 text-[11px] text-fg-4">
              {snap.brand.name} v{snap.version}
            </p>
          )}
        </aside>
      ) : null}

      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <div data-tauri-drag-region className="drag absolute inset-x-0 top-0 z-40 flex h-7 justify-end">
          <WindowControls />
        </div>
        <header
          data-tauri-drag-region
          className={cn(
            "drag z-30 flex h-[56px] shrink-0 items-center justify-end pr-12",
            page === "builds" ? "absolute inset-x-0 top-7" : "mt-7 border-b border-white/8 bg-[#121215]",
          )}
        >
          <nav className="no-drag flex items-center gap-8 text-[13px] font-semibold tracking-[0.08em] uppercase">
            <button
              type="button"
              onClick={() => setPage("builds")}
              className={cn("cursor-pointer transition-colors", page === "builds" ? "text-white" : "text-white/55 hover:text-white/85")}
            >
              {t("shell.nav.builds")}
            </button>
            <button
              type="button"
              onClick={() => setPage("mods")}
              className={cn("cursor-pointer transition-colors", page === "mods" ? "text-white" : "text-white/55 hover:text-white/85")}
            >
              {t("shell.nav.mods")}
            </button>
            <button
              type="button"
              onClick={() => setPage("ports")}
              className={cn("cursor-pointer transition-colors", page === "ports" ? "text-white" : "text-white/55 hover:text-white/85")}
            >
              {t("shell.portwatch.title")}
            </button>
            {snap.screenshots.length > 0 && (
              <button
                type="button"
                onClick={() => setPage("gallery")}
                className={cn("cursor-pointer transition-colors", page === "gallery" ? "text-white" : "text-white/55 hover:text-white/85")}
              >
                {t("shell.nav.gallery")}
              </button>
            )}
            <button
              type="button"
              onClick={() => setPage("settings")}
              className={cn("relative cursor-pointer transition-colors", page === "settings" ? "text-white" : "text-white/55 hover:text-white/85")}
            >
              {t("settings.title")}
              {hasUpdateNotice && <span className="absolute -top-0.5 -right-2.5 size-2 rounded-full bg-accent" />}
            </button>
          </nav>
        </header>

        {page === "builds" ? (
          <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
            <SmoothBackdrop src={bgSrc} objectPosition={bgPos} />
            <div className="pointer-events-none absolute inset-0 bg-[#0e0e11]/72" />
            <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
              <RunnerLaunch project={active} />
            </div>
          </div>
        ) : page === "mods" ? (
          <ModsPage />
        ) : page === "ports" ? (
          <div className="min-h-0 flex-1 overflow-hidden bg-[#0e0e11]">
            <PortwatchView />
          </div>
        ) : page === "gallery" ? (
          <div className="min-h-0 flex-1 overflow-hidden">
            <GalleryView />
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-hidden bg-[#0e0e11]">
            <Suspense fallback={<div className="flex h-full items-center justify-center"><Spinner /></div>}>
              <SettingsView />
            </Suspense>
          </div>
        )}
        {padName && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/8 bg-[#0b0b0e]/95 px-5 py-2 text-[11.5px] text-white/75">
            <span className="inline-flex items-center gap-1.5 font-medium text-white">
              <Gamepad2 className="size-3.5 text-accent-fg" /> {padName}
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <span><kbd className="rounded bg-white/12 px-1.5 py-0.5 font-mono text-[10px]">A</kbd> {t("shell.footer.select")}</span>
              <span><kbd className="rounded bg-white/12 px-1.5 py-0.5 font-mono text-[10px]">B</kbd> {t("shell.footer.back")}</span>
              <span><kbd className="rounded bg-white/12 px-1.5 py-0.5 font-mono text-[10px]">X</kbd> {t("shell.footer.play")}</span>
              <span><kbd className="rounded bg-white/12 px-1.5 py-0.5 font-mono text-[10px]">Y</kbd> {t("shell.footer.safeLaunch")}</span>
              <span><kbd className="rounded bg-white/12 px-1.5 py-0.5 font-mono text-[10px]">LB/RB</kbd> {t("shell.footer.tabs")}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/** PortWatch's category key, in the player's language. */
function categoryLabel(t: (k: Key) => string, kind: string): string {
  switch (kind) {
    case "menus":
      return t("mods.categoryMenus")
    case "multiplayer":
      return t("mods.categoryMultiplayer")
    case "hooks":
      return t("mods.categoryHooks")
    case "graphics":
      return t("mods.categoryGraphics")
    case "fixes":
      return t("mods.categoryFixes")
    case "fun":
      return t("mods.categoryFun")
    default:
      return t("mods.categoryOther")
  }
}

const githubOwner = (url: string) => {
  try {
    return new URL(url).pathname.split("/")[1] ?? ""
  } catch {
    return ""
  }
}

/** The community mod catalog and the active runtime's installed mods (ported from 2.9.4). */
function ModsPage() {
  const snap = useStore((s) => s.snap)!
  const screenshot = useStore((s) => s.screenshot)
  const t = useT()
  const [catalog, setCatalog] = useState<CatalogView | null>(null)
  const [modQuery, setModQuery] = useState("")
  const [modFilter, setModFilter] = useState<string>("all")
  const selectedRepo = useStore((s) => s.snap?.selected ?? null)
  const selectedProject = useMemo(
    () => (selectedRepo ? allProjects(snap).find((p) => p.repo === selectedRepo) ?? null : null),
    [snap, selectedRepo],
  )
  const activeRuntime =
    selectedProject?.engine === "vodka" || selectedProject?.launch.selected_preset === "Vodka"
      ? selectedProject.repo
      : selectedProject?.is_larp || selectedProject?.engine === "larp"
        ? "larp"
        : selectedProject?.is_darner || selectedProject?.engine === "darner"
          ? "darner"
          : "victory"
  const modsView = snap.settings.mods

  const loadCatalog = useCallback(async (refresh: boolean) => {
    try {
      const next = await act<CatalogView>({ type: "mod_catalog", refresh })
      setCatalog(next)
    } catch (e) {
      toast.error(String(e))
    }
  }, [])

  useEffect(() => {
    void loadCatalog(false)
  }, [loadCatalog])

  useEffect(() => {
    if (!catalog?.fetching) return
    const id = window.setTimeout(() => void loadCatalog(false), 500)
    return () => window.clearTimeout(id)
  }, [catalog?.fetching, loadCatalog])

  const filteredMods = useMemo(() => {
    const list = catalog?.mods ?? []
    const q = modQuery.trim().toLowerCase()
    return list.filter((m) => {
      if (modFilter !== "all" && m.kind !== modFilter) return false
      if (!q) return true
      return (
        m.name.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.authors.some((a) => a.name.toLowerCase().includes(q))
      )
    })
  }, [catalog?.mods, modFilter, modQuery])

  const addDll = async () => {
    const path = await pickFile(t("mods.addDll"), [{ name: "DLL", extensions: ["dll"] }])
    if (path) await run({ type: "mod_add", path, runtime: activeRuntime })
  }

  return (
    <div className="flex-1 overflow-y-auto bg-[#0e0e11] px-8 py-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">{t("shell.nav.mods")}</h1>
            <p className="mt-1 text-caption text-fg-3">{t("mods.description")}</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => void addDll()}>
              <Plus /> {t("mods.addDll")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void run({ type: "open", what: "mods", repo: activeRuntime })}>
              <FolderOpen /> {t("mods.openFolder")} ({selectedProject?.name ?? activeRuntime})
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void loadCatalog(true)} disabled={catalog?.fetching}>
              <RefreshCw className={cn(catalog?.fetching && "animate-spin")} />
            </Button>
          </div>
        </div>

        {modsView && modsView.items.length > 0 && (
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <p className="mb-2 font-mono text-caption text-fg-3">{screenshot ? t("legacy.hiddenInScreenshot") : modsView.folder}</p>
            <div className="divide-y divide-white/10">
              {modsView.items.map((mod) => (
                <div key={mod.entry} className="flex items-center justify-between gap-3 py-2.5">
                  <p className="font-mono text-body text-white">{mod.file}</p>
                  <div className="flex items-center gap-3">
                    <Switch checked={mod.on} onCheckedChange={(on) => void run({ type: "mod_set_on", entry: mod.entry, on, runtime: activeRuntime })} aria-label={mod.file} />
                    <Button size="sm" variant="ghost" onClick={() => void run({ type: "mod_remove", entry: mod.entry, runtime: activeRuntime })}>
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!catalog || catalog.status === "loading" ? (
          <div className="flex items-center justify-center gap-2 py-16 text-secondary text-fg-3">
            <Spinner /> {t("legacy.scanning")}
          </div>
        ) : catalog.mods.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-base font-semibold text-white">{t("mods.catalogEmpty")}</p>
            <p className="mt-4 text-[11px] text-fg-3">{t("mods.buildsTitle")}</p>
            <div className="mt-2 flex max-w-md flex-wrap justify-center gap-1.5">
              {catalog.runtimes.map((r) => (
                <span key={r.id} className="rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-fg-2">
                  {r.name}
                </span>
              ))}
            </div>
            {catalog.contribute && (
              <button
                type="button"
                onClick={() => void openUrl(catalog.contribute)}
                className="mt-5 cursor-pointer text-caption text-fg-2 hover:text-white hover:underline"
              >
                {t("mods.catalogContribute")}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative max-w-xs min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-fg-3" />
                <Input
                  value={modQuery}
                  onChange={(e) => setModQuery(e.target.value)}
                  placeholder={t("mods.search")}
                  className="h-8 border-white/10 bg-white/[0.04] pl-8 text-caption"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 text-caption">
                {([
                  ["all", t("mods.all", { count: catalog.mods.length })],
                  // PortWatch's own categories, only the ones it actually has.
                  ...catalog.categories.map((kind) => [kind, `${categoryLabel(t, kind)} (${catalog.mods.filter((m) => m.kind === kind).length})`] as const),
                ] as const)
                  .map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setModFilter(id)}
                      className={cn(
                        "cursor-pointer rounded-md border px-2.5 py-1 transition-colors",
                        modFilter === id ? "border-accent/50 bg-accent/20 text-white" : "border-white/10 bg-white/[0.03] text-fg-3 hover:text-white",
                      )}
                    >
                      {label}
                    </button>
                  ))}
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filteredMods.map((m) => (
                <div key={m.id} className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] p-4 transition-colors hover:border-white/20 hover:bg-white/[0.05]">
                  {m.thumbnail && (
                    <img src={m.thumbnail} alt="" loading="lazy" className="-mx-4 -mt-4 mb-3 aspect-[2/1] w-[calc(100%+2rem)] max-w-none border-b border-white/10 bg-black/40 object-contain" />
                  )}
                  <div className="flex items-start gap-3">
                    {m.icon ? (
                      <img src={m.icon} alt="" className="size-9 shrink-0 rounded-md bg-white/10 object-cover" />
                    ) : m.source?.startsWith("https://github.com/") ? (
                      <img
                        src={avatarUrl(githubOwner(m.source!), 72)}
                        alt=""
                        onError={(e) => {
                          const img = e.currentTarget
                          if (img.dataset.github) {
                            img.style.display = "none"
                            return
                          }
                          img.dataset.github = "1"
                          img.src = githubAvatarUrl(githubOwner(m.source!), 72)
                        }}
                        className="size-9 shrink-0 rounded-md bg-white/10 object-cover"
                      />
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-body font-medium text-white">{m.name}</p>
                        {m.version && <span className="shrink-0 font-mono text-caption text-fg-3">v{m.version}</span>}
                      </div>
                      {m.authors.length > 0 && (
                        <p className="truncate text-caption text-fg-3">{t("mods.by", { authors: m.authors.map((a) => a.name).join(", ") })}</p>
                      )}
                    </div>
                  </div>
                  <p className="mt-2 line-clamp-2 text-caption text-fg-3">{m.summary}</p>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                    <span className="truncate text-caption text-fg-3">
                      {[m.kind, m.license && m.license !== "NOASSERTION" ? m.license : null, m.size > 0 ? formatBytes(m.size) : null, m.installed ? t("mods.catalogInstalled") : null].filter(Boolean).join(" · ")}
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {m.source && (
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="GitHub"
                          title={m.source}
                          onClick={() => void openUrl(m.source!)}
                        >
                          <GitHubIcon />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
