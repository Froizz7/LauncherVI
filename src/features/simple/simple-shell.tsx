import { convertFileSrc } from "@tauri-apps/api/core"
import { Check, CheckCircle2, Eye, FolderOpen, Gamepad2, PanelLeftClose, PanelLeftOpen, Play, Plus, Radiation, RefreshCw, Search, SlidersHorizontal, Sparkles, Star, Trash2 } from "lucide-react"
import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { avatarUrl, githubAvatarUrl, ProjectAvatar } from "@/components/art/project-avatar"
import { GitHubIcon, SmoothBackdrop } from "@/components/art/smooth-backdrop"
import { JobCard } from "@/components/shell/job-card"
import { WindowControls } from "@/components/shell/window-controls"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { MoreMenu } from "@/features/library/hero"
import { GalleryView } from "@/features/gallery/gallery-view"
import { PortwatchView } from "@/features/portwatch/portwatch-view"
import { PrimaryAction, startPlay } from "@/features/library/primary-action"
import { UpdateButton } from "@/features/library/update-button"
import { ProjectTabs } from "@/features/library/project-tabs"
import { hasVersions } from "@/features/library/versions-list"
import { LauncherUpdate } from "@/features/shared/launcher-update"
import { act, openUrl, pickFile } from "@/lib/api"
import { useBackdrop } from "@/lib/backdrops"
import { assess, hardwareFitScore, sortProjects, withSpec } from "@/lib/compat"
import { formatBytes, fps } from "@/lib/format"
import { useGamepadNavigation } from "@/lib/gamepad"
import { useT } from "@/i18n"
import { sortLabel, stageLabel } from "@/lib/labels"
import { allProjects, run, useAlias, useSelected, useStore } from "@/lib/store"
import type { CatalogView, Project } from "@/lib/types"
import { cn } from "@/lib/utils"

type SimplePage = "home" | "builds" | "mods" | "ports" | "gallery" | "settings"
type SimpleFilter = "all" | "installed" | "fit" | "custom"

const SettingsView = lazy(() => import("@/features/settings/settings-view").then((m) => ({ default: m.SettingsView })))
type SimpleGpu = "all" | "nvidia" | "amd" | "intel"

export function SimpleShell() {
  const snap = useStore((s) => s.snap)!
  const screenshot = useStore((s) => s.screenshot)
  const open = useStore((s) => s.open)
  const t = useT()
  const alias = useAlias()
  const customBgUrls = useMemo(() => snap.backgrounds.map((p) => convertFileSrc(p)), [snap.backgrounds])
  const backdrop = useBackdrop(customBgUrls)
  const [page, setPage] = useState<SimplePage>("home")
  const [query, setQuery] = useState("")
  const [filterMode, setFilterMode] = useState<SimpleFilter>("all")
  const [gpuFilter, setGpuFilter] = useState<SimpleGpu>("all")
  const [folded, setFolded] = useState(false)
  const selected = useSelected()
  const sortIdx = snap.settings.list_sort ?? 0
  const system = useMemo(() => withSpec(snap.system, snap.settings), [snap.system, snap.settings])
  const setSortIdx = (sort: number) =>
    void run({ type: "set_list_options", show_nuked: snap.settings.show_nuked, sort, tier: snap.settings.list_tier ?? 0 })

  const all = useMemo(
    () =>
      allProjects(snap).filter(
        (p) => (snap.settings.show_nuked || !p.listing.nuked) && (snap.settings.show_hidden || !p.hidden),
      ),
    [snap],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const items = all.filter((p) => {
      if (filterMode === "installed" && !p.installed) return false
      if (filterMode === "custom" && !p.custom) return false
      if (filterMode === "fit") {
        const lvl = assess(p, system).level
        if (lvl !== "good" && lvl !== "close") return false
      }
      if (gpuFilter !== "all" && !p.gpu.some((g) => g.toLowerCase().includes(gpuFilter))) return false
      if (!q) return true
      return alias(p).name.toLowerCase().includes(q) || p.repo.toLowerCase().includes(q)
    })
    const ordered = sortIdx === 0
      ? items
      : sortProjects(items, sortIdx)
    return [...ordered].sort((a, b) => {
      const favDiff = Number(b.favorite) - Number(a.favorite)
      if (favDiff !== 0) return favDiff
      const watchDiff = Number(b.watched) - Number(a.watched)
      if (watchDiff !== 0) return watchDiff
      return sortIdx === 0 ? Number(b.installed) - Number(a.installed) : 0
    })
  }, [all, alias, filterMode, gpuFilter, query, sortIdx, system])

  const active = selected ?? filtered[0] ?? null
  const activeFit = active ? assess(active, system) : null
  const activeScore = activeFit ? hardwareFitScore(activeFit) : null
  const fitVerdict = (fit: ReturnType<typeof assess>) =>
    fit.gpu.level === "concern"
      ? t("library.badges.mismatch")
      : fit.level === "close" || fit.level === "concern"
        ? t("library.badges.limits")
        : t("library.badges.match")
  const scoreTip = (fit: ReturnType<typeof assess>, score: number) =>
    `${t("library.badges.fit")} ${score} · ${fitVerdict(fit)}\n${t("library.badges.scoreGuide")}`
  const bgSrc = backdrop.src
  const bgPos = customBgUrls.length > 0 ? "50% 50%" : `${backdrop.anchor * 100}% ${backdrop.ty * 100}%`
  const hasUpdateNotice = snap.updater.state === "available" || snap.updater.state === "downloaded"
  const filterActive = filterMode !== "all" || gpuFilter !== "all" || sortIdx !== 0
  const stage = active ? stageLabel(active.listing.stage, t) : null

  const padName = useGamepadNavigation({
    onBack: () => {
      const store = useStore.getState()
      if (store.dialog) {
        store.open(null)
      } else if (page !== "home") {
        setPage("home")
      }
    },
    onShoulder: (dir) => {
      // An open dialog keeps LB/RB for itself (its tabs), not the page behind it.
      if (useStore.getState().dialog) return
      const pages: SimplePage[] = ["home", "builds", "mods", "ports", ...(snap.screenshots.length > 0 ? (["gallery"] as const) : []), "settings"]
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
      {page !== "settings" && (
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

          {!folded && (
            <div className="px-3 pb-2">
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-fg-3" />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t("legacy.filterPlaceholder")}
                    className="h-9 border-white/10 bg-white/[0.04] pl-9 text-[13px]"
                  />
                </div>
                <Menu>
                  <MenuTrigger asChild>
                    <button
                      type="button"
                      title={t("shell.filter.sort")}
                      className={cn(
                        "grid size-9 shrink-0 cursor-pointer place-items-center rounded-md border transition-colors",
                        filterActive ? "border-accent/50 bg-accent/20 text-accent-fg" : "border-white/10 bg-white/[0.04] text-fg-3 hover:text-white",
                      )}
                    >
                      <SlidersHorizontal className="size-4" />
                    </button>
                  </MenuTrigger>
                  <MenuContent align="end" className="w-60">
                    <p className="px-2.5 py-1 text-[11px] font-semibold tracking-wider text-fg-3 uppercase">{t("legacy.filterLabel")}</p>
                    {([
                      ["all", t("legacy.allTab")],
                      ["installed", t("legacy.installedTab")],
                      ["fit", t("legacy.fitsPcTab")],
                      ["custom", t("legacy.customTab")],
                    ] as const).map(([id, label]) => (
                      <MenuItem key={id} onSelect={() => setFilterMode(id)}>
                        <Check className={cn("size-3.5", filterMode === id ? "opacity-100 text-accent-fg" : "opacity-0")} />
                        {label}
                      </MenuItem>
                    ))}
                    <MenuSeparator />
                    <p className="px-2.5 py-1 text-[11px] font-semibold tracking-wider text-fg-3 uppercase">GPU</p>
                    {([
                      ["all", t("legacy.allGpu")],
                      ["nvidia", "NVIDIA"],
                      ["amd", "AMD"],
                      ["intel", "Intel"],
                    ] as const).map(([id, label]) => (
                      <MenuItem key={id} onSelect={() => setGpuFilter(id)}>
                        <Check className={cn("size-3.5", gpuFilter === id ? "opacity-100 text-accent-fg" : "opacity-0")} />
                        {label}
                      </MenuItem>
                    ))}
                    <MenuSeparator />
                    <p className="px-2.5 py-1 text-[11px] font-semibold tracking-wider text-fg-3 uppercase">{t("shell.filter.sort")}</p>
                    {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
                      <MenuItem key={idx} onSelect={() => setSortIdx(idx)}>
                        <Check className={cn("size-3.5", sortIdx === idx ? "opacity-100 text-accent-fg" : "opacity-0")} />
                        {sortLabel(idx, t)}
                      </MenuItem>
                    ))}
                    <MenuSeparator />
                    <MenuItem
                      onSelect={() =>
                        void run({
                          type: "set_list_options",
                          show_nuked: !snap.settings.show_nuked,
                          sort: sortIdx,
                          tier: snap.settings.list_tier ?? 0,
                        })
                      }
                    >
                      <Check className={cn("size-3.5", snap.settings.show_nuked ? "opacity-100 text-accent-fg" : "opacity-0")} />
                      <Radiation className="size-3.5 text-fg-3" />
                      {t("shell.filter.showTakenDown")}
                    </MenuItem>
                    <MenuItem onSelect={() => void run({ type: "set_show_hidden", value: !snap.settings.show_hidden })}>
                      <Check className={cn("size-3.5", snap.settings.show_hidden ? "opacity-100 text-accent-fg" : "opacity-0")} />
                      {t("legacy.showHiddenLabel")}
                    </MenuItem>
                  </MenuContent>
                </Menu>
              </div>
              <p className="mt-3 px-1 text-[11px] font-semibold tracking-wider text-fg-3 uppercase">
                {filterMode === "installed" ? t("legacy.installedTab") : filterMode === "fit" ? t("legacy.fitsPcTab") : filterMode === "custom" ? t("legacy.customTab") : t("legacy.allTab")} ({filtered.length})
              </p>
            </div>
          )}

          <div className="flex-1 space-y-1 overflow-y-auto px-2 py-1">
            {filtered.map((p, idx) => {
              const isSel = active?.repo === p.repo && page === "builds"
              const f = fps(p)
              const showCatalogDivider = idx > 0 && filtered[idx - 1].installed && !p.installed
              return (
                <div key={p.repo}>
                  {showCatalogDivider && <div className="mx-2 my-2 border-t border-white/12" />}
                  <button
                    type="button"
                    title={alias(p).name}
                    onClick={() => {
                      void run({ type: "select", repo: p.repo })
                      setPage("builds")
                    }}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors",
                      folded && "justify-center px-0",
                      isSel ? "bg-white/12 text-white" : "text-fg-2 hover:bg-white/[0.06] hover:text-white",
                    )}
                  >
                    <ProjectAvatar project={p} owner={alias(p).owner} size={32} />
                    {!folded && (
                      <>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-medium leading-tight">{alias(p).name}</p>
                          <p className="mt-0.5 truncate text-[12px] text-fg-3">
                            {f != null ? `${f} fps` : "—"}
                            {p.gpu.length ? ` · ${p.gpu.join("/")}` : ""}
                            {p.listing.mirror ? ` · ${t("shell.row.mirror")}` : ""}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {p.favorite && <Star className="size-3.5 fill-amber-400 text-amber-400" />}
                          {!p.favorite && p.watched && <Eye className="size-3.5 text-fg-3" />}
                          {p.installed && <span className="size-2 rounded-full bg-ok" />}
                        </div>
                      </>
                    )}
                  </button>
                </div>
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
      )}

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
              onClick={() => setPage("home")}
              className={cn("cursor-pointer transition-colors", page === "home" ? "text-white" : "text-white/55 hover:text-white/85")}
            >
              {t("shell.nav.home")}
            </button>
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

        {page === "home" ? (
          <HomePage project={active} backdropSrc={bgSrc} backdropPos={bgPos} onOpenBuilds={() => setPage("builds")} screenshot={screenshot} />
        ) : page === "builds" ? (
          <div className="relative flex-1 overflow-y-auto">
            <div className="relative flex min-h-[78vh] w-full flex-col justify-end overflow-hidden">
              <SmoothBackdrop src={bgSrc} objectPosition={bgPos} />
              {/* Edge vignette only behind text/bottom seam — keeps the artwork crisp with zero blur */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#0e0e11] via-[#0e0e11]/65 to-transparent" />
              <div
                className="pointer-events-none absolute inset-0"
                style={{ background: "radial-gradient(62% 72% at 14% 88%, rgb(14 14 17 / 0.82) 0%, rgb(14 14 17 / 0.25) 55%, transparent 100%)" }}
              />

              {active && (
                <div className="relative z-10 max-w-2xl px-11 pt-28 pb-12">
                  <div className="flex items-center gap-4">
                    <ProjectAvatar project={active} owner={alias(active).owner} size={52} />
                    <div className="min-w-0">
                      <h1 className="font-display text-[44px] font-bold leading-none tracking-[-0.025em] text-white">
                        {alias(active).name}
                      </h1>
                      {active.version && !screenshot && (
                        <span className="mt-2 inline-block rounded bg-white/12 px-2 py-0.5 font-mono text-[12px] text-white/85">
                          {active.version}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-white/85">
                    {screenshot ? t("legacy.descriptionHidden") : active.summary}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <PrimaryAction project={active} />
                    <MoreMenu project={active} />
                    {!snap.files.chosen && !all.some((p) => p.installed) && !screenshot && (
                      <Button size="md" variant="secondary" onClick={() => open({ kind: "quickSetup" })}>
                        <Sparkles /> {t("shell.simple.quickSetup")}
                      </Button>
                    )}
                    {hasVersions(active) && (
                      <Button
                        size="md"
                        variant="secondary"
                        onClick={() => {
                          useStore.getState().setTab("changes")
                          document.getElementById("simple-project-tabs")?.scrollIntoView({ behavior: "smooth" })
                        }}
                      >
                        {t("shell.simple.versions")}
                      </Button>
                    )}
                  </div>
                  <div className="mt-3.5 flex items-center gap-2 text-[13px] text-white/80">
                    {active.installed ? (
                      <>
                        <CheckCircle2 className="size-4 text-ok" />
                        <span>{t("legacy.installed")}</span>
                      </>
                    ) : (
                      <span>{t("library.details.notYet")}</span>
                    )}
                    {active.favorite && (
                      <>
                        <span className="text-white/40">·</span>
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <Star className="size-3.5 fill-current" /> {t("shell.simple.favorite")}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="mt-6 flex flex-wrap gap-9 border-t border-white/15 pt-4 text-[13px]">
                    <div>
                      <p className="text-[19px] font-semibold text-white">{active.fps != null ? `${fps(active)} fps` : "—"}</p>
                      <p className="text-white/60">{t("library.hero.average")}</p>
                    </div>
                    <div>
                      <p className="text-[19px] font-semibold text-white">{active.render != null ? `${Math.round(active.render * 100)}%` : "—"}</p>
                      <p className="text-white/60">{t("library.hero.accuracy")}</p>
                    </div>
                    {stage && (
                      <div>
                        <p className="text-[19px] font-semibold text-white">{stage}</p>
                        <p className="text-white/60">{t("legacy.statProgress")}</p>
                      </div>
                    )}
                    {active.gpu.length > 0 && (
                      <div>
                        <p className="text-[19px] font-semibold text-white">{active.gpu.join(", ")}</p>
                        <p className="text-white/60">{t("library.hero.madeFor")}</p>
                      </div>
                    )}
                    {active.personal_fps != null && (
                      <div>
                        <p className="text-[19px] font-semibold text-white">{active.personal_fps.toFixed(1)} fps</p>
                        <p className="text-white/60">{t("legacy.personalFpsLabel")}</p>
                      </div>
                    )}
                    {activeScore != null && activeFit && (
                      <div title={scoreTip(activeFit, activeScore)}>
                        <p
                          className={cn(
                            "text-[19px] font-semibold tabular-nums",
                            activeFit.level === "concern" ? "text-bad" : activeFit.level === "close" ? "text-warn" : activeFit.level === "good" ? "text-ok" : "text-white",
                          )}
                        >
                          {activeScore}
                        </p>
                        <p className="text-white/60">{t("library.badges.fit")}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {active && (
              <div id="simple-project-tabs" className="bg-[#0e0e11] pt-6">
                <ProjectTabs project={active} />
              </div>
            )}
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

/** Play and Update in one pinned row on Home, whatever the build's state. */
function QuickPlay({ project: p }: { project: Project }) {
  const snap = useStore((s) => s.snap)!
  const t = useT()
  const busy = snap.job.running || !!p.build_job?.running
  const button =
    "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-6 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        className={cn(button, "bg-accent text-white hover:bg-accent-hover")}
        disabled={!p.installed || busy || !p.runnable}
        onClick={() => void startPlay(p.repo)}
      >
        <Play className="size-[18px] fill-current" /> {t("common.play")}
      </button>
      {p.update && (
        <UpdateButton
          repo={p.repo}
          className={cn(button, "bg-white/10 text-white hover:bg-white/15")}
          disabled={!p.installed || busy}
        >
          <RefreshCw className="size-[18px]" /> {t("common.update")}
        </UpdateButton>
      )}
    </div>
  )
}

/** Home: the selected build and its Quick Play, the first thing the window shows. */
function HomePage({
  project: p,
  backdropSrc,
  backdropPos,
  onOpenBuilds,
  screenshot,
}: {
  project: Project | null
  backdropSrc: string
  backdropPos: string
  onOpenBuilds(): void
  screenshot: boolean
}) {
  const t = useT()
  const alias = useAlias()
  return (
    <div className="relative flex-1 overflow-y-auto bg-[#0e0e11]">
      <div className="relative flex min-h-full flex-col overflow-hidden">
        <SmoothBackdrop src={backdropSrc} objectPosition={backdropPos} />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0e0e11] via-[#0e0e11]/70 to-[#0e0e11]/25" />
        <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-5 px-10 py-16">
          <p className="text-[12px] font-semibold tracking-[0.24em] text-white/55 uppercase">{t("shell.nav.home")}</p>
          {p && (
            <section className="rounded-2xl border border-white/12 bg-black/55 p-8 backdrop-blur-md">
              <div className="flex items-center gap-4">
                <ProjectAvatar project={p} owner={alias(p).owner} size={64} />
                <div className="min-w-0 flex-1">
                  <h1 className="truncate font-display text-4xl font-bold tracking-[-0.02em] text-white">{alias(p).name}</h1>
                  <p className="mt-0.5 truncate text-[13px] text-white/60">
                    {p.gpu.length ? p.gpu.join(" / ") : "—"}
                    {p.version ? ` · ${p.version}` : ""}
                  </p>
                </div>
                <span className={cn("size-2.5 shrink-0 rounded-full", p.installed ? "bg-ok" : "bg-white/25")} />
              </div>
              <p className="mt-4 line-clamp-2 text-[14px] leading-relaxed text-white/80">
                {screenshot ? t("legacy.descriptionHidden") : p.summary}
              </p>
              {!screenshot && (
                <div className="mt-7">
                  <p className="mb-2.5 text-[11px] font-semibold tracking-[0.18em] text-white/50 uppercase">{t("shell.simple.quickPlay")}</p>
                  <QuickPlay project={p} />
                </div>
              )}
              <div className="mt-7 grid grid-cols-3 gap-4 border-t border-white/10 pt-5">
                <div>
                  <p className="text-[19px] font-semibold text-white">{fps(p) != null ? `${fps(p)} fps` : "—"}</p>
                  <p className="text-[12px] text-white/50">{t("library.hero.average")}</p>
                </div>
                <div>
                  <p className="text-[19px] font-semibold text-white">{p.render != null ? `${Math.round(p.render * 100)}%` : "—"}</p>
                  <p className="text-[12px] text-white/50">{t("library.hero.accuracy")}</p>
                </div>
                <div>
                  <p className="text-[19px] font-semibold text-white">{stageLabel(p.listing.stage, t)}</p>
                  <p className="text-[12px] text-white/50">{t("legacy.statProgress")}</p>
                </div>
              </div>
              <div className="mt-6">
                <Button size="sm" variant="secondary" onClick={onOpenBuilds}>
                  {t("shell.nav.builds")}
                </Button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}

const TOOL_KINDS = ["tool", "utility", "menu", "framework", "script"]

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
  const [modFilter, setModFilter] = useState<"all" | "vil" | "portwatch" | "tool">("all")
  const selectedRepo = useStore((s) => s.snap?.selected ?? null)
  const selectedProject = useMemo(
    () => (selectedRepo ? allProjects(snap).find((p) => p.repo === selectedRepo) ?? null : null),
    [snap, selectedRepo],
  )
  const activeRuntime =
    selectedProject?.is_larp || selectedProject?.engine === "larp"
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
      if (modFilter === "vil" && m.catalog !== "vil") return false
      if (modFilter === "portwatch" && m.catalog !== "portwatch") return false
      if (modFilter === "tool" && !TOOL_KINDS.includes(m.kind)) return false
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
    if (path) await run({ type: "mod_add", path })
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
              <FolderOpen /> {t("mods.openFolder")} ({activeRuntime})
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
                    <Switch checked={mod.on} onCheckedChange={(on) => void run({ type: "mod_set_on", entry: mod.entry, on })} aria-label={mod.file} />
                    <Button size="sm" variant="ghost" onClick={() => void run({ type: "mod_remove", entry: mod.entry })}>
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
                  // i18n-ignore: product names
                  ["vil", `ViL-mods (${catalog.mods.filter((m) => m.catalog === "vil").length})`],
                  // i18n-ignore: product name
                  ["portwatch", `PortWatch (${catalog.mods.filter((m) => m.catalog === "portwatch").length})`],
                  ["tool", `${t("mods.filterTools")} (${catalog.mods.filter((m) => TOOL_KINDS.includes(m.kind)).length})`],
                ] as const)
                  .filter(([id]) => id !== "vil" || catalog.mods.some((m) => m.catalog === "vil"))
                  .filter(([id]) => id !== "portwatch" || catalog.mods.some((m) => m.catalog === "portwatch"))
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
