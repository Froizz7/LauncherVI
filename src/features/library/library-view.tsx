import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  Hammer,
  Pencil,
  Play,
  Plus,
  Radiation,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Square,
  Star,
  Trash2,
  Wrench,
  X,
} from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { ProjectAvatar } from "@/components/art/project-avatar"
import { Bone } from "@/components/shell/skeleton"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Segmented } from "@/components/ui/segmented"
import { Select } from "@/components/ui/select"
import { Tooltip } from "@/components/ui/tooltip"
import { assess, isLocalSource, type Level, matchesCard, sortProjects, withSpec } from "@/lib/compat"
import { fps, gpuText } from "@/lib/format"
import { shortStageT, sortLabel, stageLabel, useT } from "@/lib/i18n"
import { allProjects, run, useAlias, useSelected, useStore } from "@/lib/store"
import type { Project } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Hero } from "./hero"
import { startPlay } from "./primary-action"
import { ProjectTabs } from "./project-tabs"
import { UpdateButton } from "./update-button"

type CatalogTab = "all" | "installed" | "fit" | "custom"
type GpuFilter = "all" | "nvidia" | "amd" | "intel"
type SourceFilter = "all" | "catalog" | "local"

export function LibraryView() {
  const snap = useStore((s) => s.snap)!
  const mode = useStore((s) => s.libraryMode)
  const setLibraryMode = useStore((s) => s.setLibraryMode)
  const openProject = useStore((s) => s.openProject)
  const screenshot = useStore((s) => s.screenshot)
  const lang = useStore((s) => s.lang)
  const pinned = useStore((s) => s.pinned)
  const togglePin = useStore((s) => s.togglePin)
  const setView = useStore((s) => s.setView)
  const open = useStore((s) => s.open)
  const { t } = useT()
  const alias = useAlias()
  const project = useSelected()

  const [catalogTab, setCatalogTab] = useState<CatalogTab>("all")
  const [filterText, setFilterText] = useState("")
  const [gpuFilter, setGpuFilter] = useState<GpuFilter>("all")
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all")
  const sortIdx = snap.settings.list_sort ?? 0
  const setSortIdx = (next: number) =>
    void run({ type: "set_list_options", show_nuked: snap.settings.show_nuked, sort: next, tier: snap.settings.list_tier ?? 0 })
  const [ctxMenu, setCtxMenu] = useState<{ repo: string; x: number; y: number } | null>(null)
  const [renamingRepo, setRenamingRepo] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState("")

  const system = useMemo(() => withSpec(snap.system, snap.settings), [snap.system, snap.settings])
  const all = useMemo(
    () =>
      allProjects(snap).filter(
        (p) => (snap.settings.show_nuked || !p.listing.nuked) && (snap.settings.show_hidden || !p.hidden),
      ),
    [snap],
  )
  const gpuFiltered = useMemo(() => {
    const q = screenshot ? "" : filterText.trim().toLowerCase()
    return all.filter((p) => {
      if (q && !p.name.toLowerCase().includes(q) && !p.repo.toLowerCase().includes(q) && !(p.version?.toLowerCase().includes(q) ?? false)) return false
      if (gpuFilter !== "all" && !p.gpu.some((g) => g.toLowerCase().includes(gpuFilter))) return false
      return true
    })
  }, [all, filterText, gpuFilter, screenshot])

  const installed = useMemo(() => gpuFiltered.filter((p) => p.installed), [gpuFiltered])
  const customFiltered = useMemo(() => gpuFiltered.filter((p) => p.custom), [gpuFiltered])

  const fitCount = useMemo(() => {
    let count = 0
    for (const p of gpuFiltered) {
      const lvl = assess(p, system).level
      if (lvl === "good" || lvl === "close") count += 1
    }
    return count
  }, [gpuFiltered, system])

  const filteredCatalog = useMemo(() => {
    const base =
      catalogTab === "installed"
        ? installed
        : catalogTab === "custom"
          ? customFiltered
          : gpuFiltered

    const items = base.filter((p) => {
      if (catalogTab === "installed") {
        if (sourceFilter === "catalog" && isLocalSource(p)) return false
        if (sourceFilter === "local" && !isLocalSource(p)) return false
      }
      if (catalogTab === "fit") {
        const lvl = assess(p, system).level
        return lvl === "good" || lvl === "close"
      }
      return true
    })

    if (sortIdx === 0) {
      return [...items].sort((a, b) => {
        const rank = (p: Project) => {
          const fit = assess(p, system).level
          const fitPts = fit === "good" ? 200 : fit === "close" ? 120 : fit === "unknown" ? 40 : 0
          const gpuPts = matchesCard(p, system) === true ? 80 : 0
          const pinPts = pinned.includes(p.repo) ? 300 : 0
          return pinPts + (p.installed ? 500 : 0) + fitPts + gpuPts + (fps(p) ?? 0)
        }
        return rank(b) - rank(a)
      })
    }
    return sortProjects(items, sortIdx)
  }, [catalogTab, customFiltered, gpuFiltered, installed, pinned, sortIdx, sourceFilter, system])

  useEffect(() => {
    if (mode !== "detail" || project || snap.list.status === "loading") return
    const pick = all.find((p) => p.installed) ?? snap.list.items[0] ?? all[0]
    if (pick) void run({ type: "select", repo: pick.repo })
  }, [all, mode, project, snap.list.items, snap.list.status])

  useEffect(() => {
    if (!ctxMenu) return
    const close = () => setCtxMenu(null)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close()
    }
    window.addEventListener("mousedown", close)
    window.addEventListener("scroll", close, true)
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("mousedown", close)
      window.removeEventListener("scroll", close, true)
      window.removeEventListener("keydown", onKey)
    }
  }, [ctxMenu])

  const openDetail = (repo: string) => openProject(repo)

  const submitRename = async (repo: string) => {
    const clean = renameDraft.trim()
    if (!clean) return
    await run({ type: "rename_custom", repo, name: clean }, t.renamedToast)
    setRenamingRepo(null)
  }

  if (mode === "detail") {
    if (!project) {
      if (snap.list.status !== "error") return <LibrarySkeleton />
      return (
        <div className="relative flex h-full flex-col justify-end px-10 pb-16">
          <Button size="sm" variant="secondary" className="mb-4 w-fit" onClick={() => setLibraryMode("browse")}>
            <ArrowLeft /> {t.backToLibrary}
          </Button>
          <h1 className="font-display text-page font-bold text-fg">The project list didn&apos;t arrive</h1>
          {!screenshot && snap.list.error && (
            <p className="mt-3 text-caption text-fg-3" data-selectable>
              {snap.list.error}
            </p>
          )}
        </div>
      )
    }

    const isPinned = pinned.includes(project.repo)

    return (
      <div className="h-full overflow-y-auto" key={project.repo}>
        <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-sidebar px-8 py-2.5 backdrop-blur-xl">
          <Button size="sm" variant="ghost" onClick={() => setLibraryMode("browse")}>
            <ArrowLeft /> {t.backToLibrary}
          </Button>

          <button
            type="button"
            onClick={() => togglePin(project.repo)}
            aria-label={isPinned ? t.pinned : t.pin}
            className={cn(
              "flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-caption font-medium transition-colors",
              isPinned ? "border-warn/40 bg-warn/12 text-warn" : "border-line bg-fill-1 text-fg-2 hover:bg-fill-2 hover:text-fg",
            )}
          >
            <Star className={cn("size-3.5", isPinned && "fill-current")} />
            {isPinned ? t.pinned : t.pin}
          </button>
        </div>

        <Hero project={project} />
        <ProjectTabs project={project} />
      </div>
    )
  }

  const job = snap.job
  const ctxProject = ctxMenu ? all.find((p) => p.repo === ctxMenu.repo) ?? null : null
  const ctxRunning = ctxProject ? job.running && job.repo === ctxProject.repo : false
  const ctxPlaying = ctxRunning && job.stage === "Playing"
  const ctxNeedsTools = ctxProject ? !ctxProject.installed && (ctxProject.kind === "git" || ctxProject.kind === "local_src") && !!snap.tools && !snap.tools.ready : false
  const ctxPinned = ctxProject ? pinned.includes(ctxProject.repo) : false

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[1160px] space-y-5 px-7 pt-2 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="font-display text-page font-bold tracking-[-0.02em] text-fg">{t.buildsSectionTitle}</h1>
            <span className="rounded-full border border-line bg-fill-2 px-2.5 py-0.5 text-caption font-medium text-fg-2 tabular-nums">
              {all.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {all.filter((p) => p.installed && p.update).length > 1 && (
              <Button
                size="sm"
                variant="primary"
                disabled={snap.job.running}
                onClick={async () => {
                  for (const item of all.filter((p) => p.installed && p.update)) {
                    await run({ type: "install", repo: item.repo })
                  }
                }}
              >
                <RefreshCw /> {t.updateAllBtn} ({all.filter((p) => p.installed && p.update).length})
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              disabled={snap.list.status === "loading"}
              aria-label={t.syncFeed}
              onClick={() => void run({ type: "refresh_projects" })}
            >
              <RefreshCw className={cn(snap.list.status === "loading" && "animate-spin")} />
              {t.syncFeed}
            </Button>
            {!screenshot && (
              <Button size="sm" variant="secondary" onClick={() => open({ kind: "import" })}>
                <Plus /> {t.importBtn}
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="Catalog view"
            size="sm"
            value={catalogTab}
            options={[
              { value: "all", label: `${t.allTab} (${gpuFiltered.length})` },
              { value: "installed", label: `${t.installedTab} (${installed.length})` },
              { value: "fit", label: `${t.fitsPcTab} (${fitCount})` },
              { value: "custom", label: `${t.customTab} (${customFiltered.length})` },
            ]}
            onChange={(v) => setCatalogTab(v)}
          />

          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-fg-3" />
              <input
                value={screenshot ? "" : filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder={t.filterPlaceholder}
                spellCheck={false}
                className="h-8 w-44 rounded-md border border-line bg-fill-1 pr-2.5 pl-8 text-secondary text-fg placeholder:text-fg-3 focus-visible:border-accent/60 focus-visible:outline-none"
              />
            </label>

            <Segmented
              label="GPU filter"
              size="sm"
              value={gpuFilter}
              options={[
                { value: "all", label: t.allGpu },
                { value: "nvidia", label: "NVIDIA" },
                { value: "amd", label: "AMD" },
                { value: "intel", label: "Intel" },
              ]}
              onChange={(v) => setGpuFilter(v)}
            />

            <Select
              label="Sort builds"
              value={String(sortIdx)}
              options={[0, 1, 2, 3, 4, 5, 6].map((i) => ({ value: String(i), label: sortLabel(i, t) }))}
              onChange={(v) => setSortIdx(Number(v))}
              className="h-8 w-40"
            />
            {((snap.settings.hidden_count ?? 0) > 0 || snap.settings.show_hidden) && (
              <Button
                size="sm"
                variant={snap.settings.show_hidden ? "primary" : "secondary"}
                onClick={() => void run({ type: "set_show_hidden", value: !snap.settings.show_hidden })}
              >
                {snap.settings.show_hidden ? <Eye /> : <EyeOff />}
                {t.showHiddenFilter.replace("{count}", String(snap.settings.hidden_count ?? 0))}
              </Button>
            )}
            <Tooltip label={t.showNukedLabel}>
              <Button
                size="icon-sm"
                variant={snap.settings.show_nuked ? "primary" : "secondary"}
                aria-label={t.showNukedLabel}
                aria-pressed={snap.settings.show_nuked}
                onClick={() =>
                  void run({
                    type: "set_list_options",
                    show_nuked: !snap.settings.show_nuked,
                    sort: snap.settings.list_sort ?? 0,
                    tier: snap.settings.list_tier ?? 0,
                  })
                }
              >
                <Radiation />
              </Button>
            </Tooltip>
          </div>
        </div>

        {catalogTab === "installed" && (
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              label="Installed source filter"
              size="sm"
              value={sourceFilter}
              options={[
                { value: "all", label: `${t.sourceFilterAll} (${installed.length})` },
                { value: "catalog", label: `${t.sourceFilterCatalog} (${installed.filter((p) => !isLocalSource(p)).length})` },
                { value: "local", label: `${t.sourceFilterLocal} (${installed.filter((p) => isLocalSource(p)).length})` },
              ]}
              onChange={(v) => setSourceFilter(v)}
            />
          </div>
        )}

        {snap.list.status === "loading" && filteredCatalog.length === 0 ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <Bone key={i} className="h-[64px] rounded-xl" />
            ))}
          </div>
        ) : filteredCatalog.length === 0 ? (
          <div className="rounded-xl border border-line bg-fill-1 px-6 py-8 text-center">
            <p className="text-body font-medium text-fg">{t.noMatchingBuilds}</p>
            <p className="mt-1 text-secondary text-fg-3">{t.noMatchingHint}</p>
            <Button
              size="sm"
              variant="ghost"
              className="mt-3"
              onClick={() => {
                setCatalogTab("all")
                setFilterText("")
                setGpuFilter("all")
                setSourceFilter("all")
              }}
            >
              {t.resetFilters}
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-fill-1">
            {filteredCatalog.map((p) => {
              const a = alias(p)
              const fit = assess(p, system)
              const f = fps(p)
              const isSelected = snap.selected === p.repo
              const isPinned = pinned.includes(p.repo)
              const runningThis = (job.running && job.repo === p.repo) || !!p.build_job?.running
              const playingThis = job.running && job.repo === p.repo && job.stage === "Playing"
              const stageThis = p.build_job?.running ? p.build_job.stage : job.stage
              const needsBuildTools = !p.installed && (p.kind === "git" || p.kind === "local_src") && !!snap.tools && !snap.tools.ready
              const isRenaming = renamingRepo === p.repo
              return (
                <div
                  key={p.repo}
                  role="button"
                  tabIndex={0}
                  onClick={() => !isRenaming && openDetail(p.repo)}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    setCtxMenu({
                      repo: p.repo,
                      x: Math.min(e.clientX, window.innerWidth - 236),
                      y: Math.min(e.clientY, window.innerHeight - 310),
                    })
                  }}
                  onKeyDown={(e) => {
                    if (!isRenaming && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault()
                      openDetail(p.repo)
                    }
                  }}
                  className={cn(
                    "flex cursor-pointer flex-wrap items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-fill-2/70 focus-visible:bg-fill-2/70 focus-visible:outline-none",
                    isSelected && "bg-accent-soft/20",
                    ctxMenu?.repo === p.repo && "bg-fill-2/80",
                  )}
                >
                  <ProjectAvatar project={p} owner={a.owner} size={36} />
                  <div className="min-w-[200px] flex-1">
                    {isRenaming ? (
                      <form
                        onClick={(e) => e.stopPropagation()}
                        onSubmit={(e) => {
                          e.preventDefault()
                          void submitRename(p.repo)
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <Input
                          autoFocus
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => e.key === "Escape" && setRenamingRepo(null)}
                          placeholder={t.renamePlaceholder}
                          className="h-8 max-w-xs text-secondary"
                        />
                        <Button type="submit" size="icon-sm" variant="primary" disabled={!renameDraft.trim()} aria-label={t.saveBtn}>
                          <Check />
                        </Button>
                        <Button type="button" size="icon-sm" variant="ghost" onClick={() => setRenamingRepo(null)} aria-label={t.cancelBtn}>
                          <X />
                        </Button>
                      </form>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-body font-semibold text-fg">{a.name}</span>
                          {p.verified && <BadgeCheck className="size-3.5 shrink-0 text-accent-fg" />}
                          {p.installed && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-ok/15 px-2 py-0.5 text-[10px] font-semibold text-ok">
                              <span className="size-1.5 rounded-full bg-ok" />
                              {t.installedBadge}
                            </span>
                          )}
                          {p.version && !screenshot && (
                            <span className="rounded bg-accent-soft px-1.5 py-0.5 font-mono text-[10px] font-medium text-accent-fg">
                              {p.version}
                            </span>
                          )}
                          {p.listing.mirror && (
                            <span className="rounded bg-fill-3 px-1.5 py-0.5 text-[10px] font-medium text-fg-2">
                              Miroir
                            </span>
                          )}
                          {p.kind === "local" && <span className="rounded bg-fill-3 px-1.5 py-0.5 text-[10px] font-medium text-fg-2">EXE · {t.localBadge}</span>}
                          {p.kind === "local_src" && <span className="rounded bg-fill-3 px-1.5 py-0.5 text-[10px] font-medium text-fg-2">Cargo · {t.localBadge}</span>}
                          {p.kind === "zip" && <span className="rounded bg-fill-3 px-1.5 py-0.5 text-[10px] font-medium text-fg-2">ZIP · {t.localBadge}</span>}
                          {p.kind === "git" && <span className="rounded bg-fill-2 px-1.5 py-0.5 text-[10px] font-medium text-fg-3">{t.catalogBadge}</span>}
                          {stageLabel(p.listing.stage, t) && (
                            <span className={cn(
                              "rounded px-1.5 py-0.5 text-[10px] font-medium",
                              p.listing.stage === "playable" ? "bg-ok/12 text-ok" : "bg-fill-2 text-fg-2",
                            )}>
                              {stageLabel(p.listing.stage, t)}
                            </span>
                          )}
                          {!screenshot && p.listing.pushed_at && (
                            <span className="hidden text-[10px] text-fg-4 tabular-nums md:inline">
                              {p.listing.pushed_at.slice(0, 10)}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-caption text-fg-3">
                          {screenshot ? t.descriptionHidden : p.summary || p.repo}
                        </p>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-caption">
                    <span className="w-16 text-right font-medium text-fg-2 tabular-nums">{f != null ? `${f} fps` : "— fps"}</span>
                    <span className="hidden w-24 truncate text-fg-3 sm:inline">{p.gpu.length ? gpuText(p.gpu) : t.anyGpu}</span>
                    <FitBadge level={fit.level} />
                  </div>

                  <div
                    className="flex shrink-0 items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => togglePin(p.repo)}
                      aria-label={isPinned ? t.pinned : t.pin}
                      className={cn(
                        "grid size-8 cursor-pointer place-items-center rounded-md hover:bg-fill-3",
                        isPinned ? "text-warn" : "text-fg-4 hover:text-fg-2",
                      )}
                    >
                      <Star className={cn("size-3.5", isPinned && "fill-current")} />
                    </button>

                    {playingThis ? (
                      <Button size="sm" variant="danger" onClick={() => void run({ type: "stop" })}>
                        <Square /> {t.stop}
                      </Button>
                    ) : runningThis ? (
                      <Button size="sm" variant="secondary" onClick={() => setView("tools")}>
                        {shortStageT(stageThis, lang)}
                      </Button>
                    ) : p.installed ? (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={job.running || !p.runnable}
                          onClick={() => (p.standalone || snap.files.ok ? void startPlay(p.repo) : open({ kind: "setup", repo: p.repo }))}
                        >
                          <Play className="fill-current" /> {t.play}
                        </Button>
                        {p.update && (
                          <UpdateButton repo={p.repo} size="sm" variant="update" disabled={job.running}>
                            <RefreshCw /> {t.updateBtn}
                          </UpdateButton>
                        )}
                      </>
                    ) : needsBuildTools ? (
                      <Button size="sm" variant="secondary" disabled={job.running} onClick={() => open({ kind: "setup", repo: p.repo })}>
                        <Wrench /> {t.setUp}
                      </Button>
                    ) : (
                      <Button size="sm" variant="secondary" disabled={job.running || runningThis} onClick={() => void run({ type: "install", repo: p.repo })}>
                        {p.kind === "local_src" ? <Hammer /> : <Download />} {p.kind === "local_src" ? t.buildBtn : t.install}
                      </Button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Right-click context menu */}
      {ctxMenu && ctxProject && (
        <div
          role="menu"
          onMouseDown={(e) => e.stopPropagation()}
          style={{ left: Math.max(8, ctxMenu.x), top: Math.max(8, ctxMenu.y) }}
          className="glass fixed z-50 w-56 rounded-lg border border-line-2 p-1.5 text-secondary shadow-[var(--shadow-float)]"
        >
          <div className="truncate border-b border-line px-2.5 py-1.5 text-caption font-semibold text-fg-2">
            {alias(ctxProject).name}
          </div>

          <div className="mt-1 space-y-0.5">
            {ctxPlaying ? (
              <CtxItem
                icon={<Square />}
                danger
                label={t.stop}
                onClick={() => {
                  setCtxMenu(null)
                  void run({ type: "stop" })
                }}
              />
            ) : ctxRunning ? (
              <CtxItem
                icon={<Wrench />}
                label={t.openConsole}
                onClick={() => {
                  setCtxMenu(null)
                  setView("tools")
                }}
              />
            ) : ctxProject.installed ? (
              <CtxItem
                icon={<Play className="fill-current" />}
                label={t.play}
                disabled={job.running || !ctxProject.runnable}
                onClick={() => {
                  setCtxMenu(null)
                  void (ctxProject.standalone || snap.files.ok
                    ? startPlay(ctxProject.repo)
                    : open({ kind: "setup", repo: ctxProject.repo }))
                }}
              />
            ) : ctxNeedsTools ? (
              <CtxItem
                icon={<Wrench />}
                label={t.setUp}
                disabled={job.running}
                onClick={() => {
                  setCtxMenu(null)
                  open({ kind: "setup", repo: ctxProject.repo })
                }}
              />
            ) : (
              <CtxItem
                icon={ctxProject.kind === "local_src" ? <Hammer /> : <Download />}
                label={ctxProject.kind === "local_src" ? t.buildBtn : t.install}
                disabled={job.running}
                onClick={() => {
                  setCtxMenu(null)
                  void run({ type: "install", repo: ctxProject.repo })
                }}
              />
            )}

            {ctxProject.update && (
              <CtxItem
                icon={<RefreshCw />}
                label={t.updateBtn}
                disabled={job.running}
                onClick={() => {
                  setCtxMenu(null)
                  void run({ type: "install", repo: ctxProject.repo })
                }}
              />
            )}

              <CtxItem
                icon={<Search />}
                label={t.details}
                onClick={() => {
                  setCtxMenu(null)
                  openDetail(ctxProject.repo)
                }}
              />

              <CtxItem
                icon={ctxProject.hidden ? <Eye /> : <EyeOff />}
                label={ctxProject.hidden ? t.showBuildAction : t.hideBuildAction}
                onClick={() => {
                  setCtxMenu(null)
                  void run({ type: "set_hidden", repo: ctxProject.repo, value: !ctxProject.hidden })
                }}
              />

            {!screenshot && (ctxProject.installed || ctxProject.kind === "local_src") && (
              <CtxItem
                icon={<FolderOpen />}
                label={t.showInFolder}
                onClick={() => {
                  setCtxMenu(null)
                  void run({ type: "open", what: "project_folder", repo: ctxProject.repo })
                }}
              />
            )}

            {!screenshot && ctxProject.installed && !ctxProject.standalone && (
              <CtxItem
                icon={<Copy />}
                disabled={job.running || !snap.files.ok}
                label={t.deployToGameDir}
                onClick={() => {
                  setCtxMenu(null)
                  void run({ type: "deploy_to_game_dir", repo: ctxProject.repo }, t.deployToGameDirSuccess)
                }}
              />
            )}

            {!screenshot && ctxProject.compiled_path && (
              <CtxItem
                icon={<Hammer />}
                label={t.openCompiledBtn}
                onClick={() => {
                  setCtxMenu(null)
                  void run({ type: "open", what: "build_dir", repo: ctxProject.repo })
                }}
              />
            )}

            <CtxItem
              icon={<Star className={cn(ctxPinned && "fill-current text-warn")} />}
              label={ctxPinned ? t.pinned : t.pin}
              onClick={() => {
                setCtxMenu(null)
                togglePin(ctxProject.repo)
              }}
            />

            {ctxProject.custom && !screenshot && (
              <>
                <CtxItem
                  icon={<SlidersHorizontal />}
                  label={t.propertiesBtn}
                  onClick={() => {
                    setCtxMenu(null)
                    open({ kind: "properties", repo: ctxProject.repo })
                  }}
                />
                <CtxItem
                  icon={<Pencil />}
                  label={t.renameBtn}
                  onClick={() => {
                    setCtxMenu(null)
                    setRenamingRepo(ctxProject.repo)
                    setRenameDraft(ctxProject.name)
                  }}
                />
              </>
            )}
          </div>

          {((ctxProject.installed && ctxProject.kind !== "local") || (ctxProject.custom && ctxProject.kind !== "zip")) && (
            <div className="my-1 border-t border-line pt-1 space-y-0.5">
              {ctxProject.installed && ctxProject.kind !== "local" && (
                <CtxItem
                  icon={<Trash2 />}
                  danger
                  disabled={job.running}
                  label={t.uninstallMenu}
                  onClick={() => {
                    setCtxMenu(null)
                    open({ kind: "uninstall", repo: ctxProject.repo })
                  }}
                />
              )}
              {ctxProject.custom && ctxProject.kind !== "zip" && (
                <CtxItem
                  icon={<X />}
                  danger
                  label={t.removeFromLib}
                  onClick={() => {
                    setCtxMenu(null)
                    void run({ type: "remove_custom", repo: ctxProject.repo }, t.removedFromLib)
                  }}
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function CtxItem({
  icon,
  label,
  onClick,
  disabled,
  danger,
}: {
  icon: React.ReactNode
  label: string
  onClick: () => void
  disabled?: boolean
  danger?: boolean
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left transition-colors disabled:cursor-default disabled:opacity-40 [&_svg]:size-3.5 [&_svg]:shrink-0",
        danger ? "text-bad hover:bg-bad/15" : "text-fg-2 hover:bg-fill-3 hover:text-fg",
      )}
    >
      {icon}
      <span className="truncate">{label}</span>
    </button>
  )
}

export function FitBadge({ level }: { level: Level }) {
  const { t } = useT()
  const cfg =
    level === "good"
      ? { label: t.goodFit, cls: "border-ok/30 bg-ok/12 text-ok" }
      : level === "close"
        ? { label: t.closeFit, cls: "border-warn/30 bg-warn/12 text-warn" }
        : level === "concern"
          ? { label: t.mismatchFit, cls: "border-bad/30 bg-bad/12 text-bad" }
          : { label: t.unknownFit, cls: "border-line bg-fill-2 text-fg-3" }
  return <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium", cfg.cls)}>{cfg.label}</span>
}

export function LibrarySkeleton() {
  return (
    <div className="h-full overflow-hidden" aria-busy="true" aria-label="Loading">
      <section className="relative shrink-0" style={{ height: "clamp(420px, 60vh, 620px)" }}>
        <div className="flex h-full max-w-[1280px] items-end justify-between gap-10 px-10 pt-16 pb-10">
          <div className="min-w-0 max-w-[640px] flex-1">
            <div className="flex items-center gap-6">
              <Bone className="size-[88px] shrink-0 rounded-xl" />
              <div className="flex-1">
                <Bone className="h-3 w-28" />
                <Bone className="mt-4 h-11 w-[min(320px,80%)] rounded-md" />
              </div>
            </div>
            <Bone className="mt-6 h-3.5 w-[92%]" />
            <Bone className="mt-2 h-3.5 w-[64%]" />
          </div>
        </div>
      </section>
    </div>
  )
}
