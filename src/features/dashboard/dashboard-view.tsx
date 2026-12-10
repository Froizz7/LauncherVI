import { convertFileSrc } from "@tauri-apps/api/core"
import {
  Activity,
  BadgeCheck,
  Bookmark,
  Download,
  FolderOpen,
  HardDrive,
  Play,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  Star,
  Terminal,
  Wrench,
} from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { ProjectAvatar } from "@/components/art/project-avatar"
import { SmoothBackdrop } from "@/components/art/smooth-backdrop"
import { Button } from "@/components/ui/button"
import { Segmented } from "@/components/ui/segmented"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { MoreMenu } from "@/features/library/hero"
import { FitBadge } from "@/features/library/fit-badge"
import { startPlay } from "@/features/library/primary-action"
import { UpdateButton } from "@/features/library/update-button"
import { LauncherUpdate } from "@/features/shared/launcher-update"
import { act, pickFile, pickFolder, saveFile } from "@/lib/api"
import { useBackdrop } from "@/lib/backdrops"
import { assess, mainGpu, withSpec } from "@/lib/compat"
import { formatBytes, formatSaveSlotTitle, fps, gpuText, graphicsMode, withMode } from "@/lib/format"
import { useT, useLocale } from "@/i18n"
import { shortStageT } from "@/lib/labels"
import { allProjects, run, useAlias, useStore } from "@/lib/store"
import type { Project, SaveChoice, SaveOption, SavesList } from "@/lib/types"
import { cn } from "@/lib/utils"

// i18n-ignore: save archive name.
const SAVE_EXPORT_FILE = "LauncherVI-Save.zip"

/** Launch hub: full-width active hero + 2 balanced columns (complete settings & unified build list). */
export function DashboardView() {
  const snap = useStore((s) => s.snap)!
  const screenshot = useStore((s) => s.screenshot)
  const lang = useStore((s) => s.lang)
  const setView = useStore((s) => s.setView)
  const navigate = useStore((s) => s.navigate)
  const openProject = useStore((s) => s.openProject)
  const open = useStore((s) => s.open)
  const pinned = useStore((s) => s.pinned)
  const togglePin = useStore((s) => s.togglePin)
  const t = useT()
  const alias = useAlias()
  const reduced = useReducedMotion()
  const [listFilter, setListFilter] = useState<"all" | "pinned">("all")
  const [pendingRepo, setPendingRepo] = useState<string | null>(null)

  useEffect(() => {
    if (pendingRepo && snap.selected === pendingRepo) setPendingRepo(null)
  }, [pendingRepo, snap.selected])

  const selectBuild = (repo: string) => {
    setPendingRepo(repo)
    void run({ type: "select", repo })
  }

  const system = useMemo(() => withSpec(snap.system, snap.settings), [snap.system, snap.settings])
  const gpu = mainGpu(system)
  const all = useMemo(() => allProjects(snap).filter((p) => snap.settings.show_hidden || !p.hidden), [snap])

  const quickBuilds = useMemo(() => {
    const pinnedSet = new Set(pinned)
    const pinnedList = pinned.map((repo) => all.find((p) => p.repo === repo)).filter((p): p is Project => !!p)
    const otherInstalled = all.filter((p) => p.installed && !pinnedSet.has(p.repo))
    return [...pinnedList, ...otherInstalled]
  }, [all, pinned])

  const shownBuilds = useMemo(
    () => (listFilter === "pinned" ? quickBuilds.filter((p) => pinned.includes(p.repo)) : quickBuilds),
    [listFilter, pinned, quickBuilds],
  )

  const installed = useMemo(() => quickBuilds.filter((p) => p.installed), [quickBuilds])
  const active = useMemo(() => {
    const wanted = pendingRepo ?? snap.selected
    const sel = installed.find((p) => p.repo === wanted)
    return sel ?? installed[0] ?? null
  }, [installed, pendingRepo, snap.selected])

  const openLibrary = (mode: "browse" | "detail", repo?: string) => {
    if (mode === "detail" && repo) openProject(repo)
    else navigate({ view: "library", libraryMode: mode })
  }

  const job = snap.job
  const activeAlias = active ? alias(active) : null
  const activeFps = active ? fps(active) : null
  const activeFit = active ? assess(active, system) : null
  const runningActive = active && job.running && job.repo === active.repo
  const playingActive = runningActive && job.stage === "Playing"
  const needsFiles = active && !active.standalone && !snap.files.ok
  const activePinned = active ? pinned.includes(active.repo) : false
  const mode = graphicsMode(snap.settings.graphics)
  const pinnedCount = quickBuilds.filter((p) => pinned.includes(p.repo)).length
  const backdrop = useBackdrop()
  const customBg = snap.backgrounds[0] ? convertFileSrc(snap.backgrounds[0]) : null
  const bgSrc = customBg ?? backdrop.src
  const bgPos = customBg ? "50% 50%" : `${backdrop.anchor * 100}% ${backdrop.ty * 100}%`

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-[1440px] flex-col gap-5 px-8 pt-2 pb-8">
        <LauncherUpdate />

        {/* 1. Active Build Hero (Simple-mode inspired sharp GTA VI backdrop) */}
        <section className="relative isolate overflow-hidden rounded-2xl border border-line bg-raised shadow-[var(--shadow-card)]">
          <SmoothBackdrop src={bgSrc} objectPosition={bgPos} />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, rgb(14 14 17 / 0.94) 0%, rgb(14 14 17 / 0.7) 52%, rgb(14 14 17 / 0.35) 100%), linear-gradient(180deg, transparent 40%, rgb(14 14 17 / 0.9) 100%)",
            }}
          />
          <div className="relative z-10 flex min-h-[210px] flex-col justify-between gap-5 p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-caption text-white/75">
                <span className="font-semibold tracking-[0.06em] text-accent-fg uppercase">
                  {active ? t("legacy.activeBuildEyebrow") : t("legacy.noInstalledBuilds")}
                </span>
                {active?.version && !screenshot && (
                  <>
                    <span>·</span>
                    <span className="rounded bg-white/12 px-2 py-0.5 font-mono text-[12px] text-white">
                      {active.version}
                    </span>
                  </>
                )}
                {active?.sdk && !active.standalone && (
                  <>
                    <span>·</span>
                    <span className={active.sdk.dlss_ready ? "text-ok" : "text-white/70"}>
                      DLSS {active.sdk.dlss_present}/{active.sdk.dlss_total}
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {active && (
                  <Button size="sm" variant="ghost" onClick={() => togglePin(active.repo)}>
                    <Star className={cn("size-3.5", activePinned ? "fill-accent-fg text-accent-fg" : "text-white/70")} />
                    {activePinned ? t("legacy.pinned") : t("legacy.pin")}
                  </Button>
                )}
                {!screenshot && (
                  <Button size="sm" variant="secondary" onClick={() => open({ kind: "import" })}>
                    <Plus /> {t("common.import")}
                  </Button>
                )}
              </div>
            </div>

            {active && activeAlias ? (
              <motion.div
                key={active.repo}
                initial={reduced ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-wrap items-end justify-between gap-5"
              >
                <button
                  type="button"
                  onClick={() => openLibrary("detail", active.repo)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 text-left transition-opacity hover:opacity-90"
                >
                  <ProjectAvatar project={active} owner={activeAlias.owner} size={66} className="ring-1 ring-white/15" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h1 className="truncate font-display text-[30px] leading-tight font-bold tracking-[-0.025em] text-white sm:text-[36px]">
                        {activeAlias.name}
                      </h1>
                      {active.verified && <BadgeCheck className="size-5 shrink-0 text-accent-fg" />}
                      {activeFit && <FitBadge level={activeFit.level} />}
                    </div>
                    <p className="mt-1.5 truncate text-[14px] text-white/80">
                      {[
                        active.gpu.length ? gpuText(active.gpu) : t("legacy.anyGpu"),
                        activeFps != null ? `${activeFps} fps` : null,
                        active.activity?.last_run ? `${t("library.details.lastPlayed")}: ${active.activity.last_run}` : null,
                        !active.standalone
                          ? snap.files.ok
                            ? t("hardware.value.ready")
                            : t("legacy.notReadyLabel")
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                </button>

                <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                  {playingActive ? (
                    <Button size="lg" variant="danger" onClick={() => void run({ type: "stop" })}>
                      <Square /> {t("common.stop")}
                    </Button>
                  ) : runningActive ? (
                    <Button size="lg" variant="secondary" onClick={() => setView("tools")}>
                      {shortStageT(job.stage, lang)}
                    </Button>
                  ) : (
                    <>
                      {needsFiles ? (
                        <Button size="lg" variant="primary" disabled={job.running} onClick={() => open({ kind: "setup", repo: active.repo })}>
                          <FolderOpen /> {t("legacy.browse")}
                        </Button>
                      ) : (
                        <Button size="lg" variant="primary" disabled={job.running || !active.runnable} onClick={() => void startPlay(active.repo)}>
                          <Play className="fill-current" /> {t("common.play")}
                        </Button>
                      )}
                      {active.update && (
                        <UpdateButton repo={active.repo} size="lg" variant="update" disabled={job.running}>
                          <RefreshCw /> {t("common.update")}
                        </UpdateButton>
                      )}
                    </>
                  )}
                  <MoreMenu project={active} />
                </div>
              </motion.div>
            ) : (
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0 max-w-[580px]">
                  <h1 className="font-display text-[30px] leading-tight font-bold tracking-[-0.025em] text-white">
                    {t("legacy.noInstalledBuilds")}
                  </h1>
                  <p className="mt-1.5 text-body text-white/80">{t("legacy.noInstalledHint")}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!snap.files.chosen && installed.length === 0 && !screenshot && (
                    <Button size="lg" variant="secondary" onClick={() => open({ kind: "quickSetup" })}>
                      <Sparkles /> {t("library.dashboard.quickSetup")}
                    </Button>
                  )}
                  <Button size="lg" variant="primary" onClick={() => openLibrary("browse")}>
                    <Play className="fill-current" /> {t("legacy.browseLibrary")}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 2. Clean 2-Column Area */}
        <section className="grid flex-1 items-start gap-5 lg:grid-cols-12">
          {/* Left Column (7/12): Compact Essentials + Saves */}
          <div className="space-y-4 lg:col-span-7">
            {(job.running || job.failed) && job.stage !== "Playing" && (
              <StatusRow
                icon={<Activity className={cn("size-4", job.failed ? "text-bad" : "text-accent-fg")} />}
                title={shortStageT(job.stage, lang)}
                detail={`${job.stage} · ${job.log_lines} ${t("legacy.logLines")}`}
                right={
                  <div className="flex items-center gap-2">
                    {job.stoppable && (
                      <Button size="sm" variant="danger" onClick={() => void run({ type: "stop" })}>
                        <Square /> {t("common.stop")}
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" onClick={() => setView("tools")}>
                      {t("legacy.openConsole")}
                    </Button>
                  </div>
                }
              />
            )}

            <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-fill-1">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <FolderOpen className="size-4 shrink-0 text-fg-3" />
                  <div className="min-w-0">
                    <p className="text-body font-medium text-fg">{t("settings.gameFiles.title")}</p>
                    <p className="truncate text-caption text-fg-3">
                      {screenshot
                        ? t("legacy.hiddenInScreenshot")
                        : snap.files.ok
                          ? `${snap.settings.game_dir} · ${t("legacy.allArchivesVerified")}`
                          : snap.files.unplugged
                            ? t("legacy.driveUnplugged")
                            : snap.files.chosen
                              ? `${t("legacy.missingFilesCount")}: ${snap.files.missing.slice(0, 3).join(", ")}`
                              : t("legacy.chooseGameFolder")}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {snap.files.ok ? (
                    <ReadyDot ok label={t("hardware.value.ready")} />
                  ) : !screenshot ? (
                    <>
                      <Button size="sm" variant="ghost" disabled={snap.files.searching} onClick={() => void run({ type: "find_game_files" })}>
                        <Search /> {t("common.find")}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          const d = await pickFolder(t("legacy.chooseGameFolder"))
                          if (d) void run({ type: "set_game_dir", path: d })
                        }}
                      >
                        {t("legacy.browse")}
                      </Button>
                    </>
                  ) : (
                    <ReadyDot ok={false} label={t("hardware.value.missing")} />
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Wrench className="size-4 shrink-0 text-fg-3" />
                  <div className="min-w-0">
                    <p className="text-body font-medium text-fg">{t("legacy.buildToolchain")}</p>
                    <p className="truncate text-caption text-fg-3">
                      {!snap.tools
                        ? t("common.checking")
                        : `Git: ${snap.tools.git ? "OK" : "—"} · Rust: ${snap.tools.cargo ? "OK" : "—"} · MSVC: ${snap.tools.msvc ? "OK" : "—"}`}
                    </p>
                  </div>
                </div>
                <div className="shrink-0">
                  {snap.tools?.ready ? (
                    <ReadyDot ok label={t("hardware.value.ready")} />
                  ) : snap.tools ? (
                    <Button size="sm" variant="primary" disabled={job.running} onClick={() => void run({ type: "install_tools" })}>
                      <Download /> {t("common.install")}
                    </Button>
                  ) : (
                    <span className="text-caption text-fg-3">{t("common.checking")}</span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Sparkles className="size-4 shrink-0 text-fg-3" />
                  <div className="min-w-0">
                    <p className="text-body font-medium text-fg">{t("legacy.shadersLabel")} · {t("legacy.presetLabel")}</p>
                    <p className="truncate text-caption text-fg-3">
                      {mode === "fast"
                        ? t("legacy.presetFastDetail")
                        : mode === "balanced"
                          ? t("legacy.presetBalancedDetail")
                          : mode === "best"
                            ? t("legacy.presetBestDetail")
                            : `${Math.round(snap.settings.graphics.render_scale * 100)}%`}
                      {gpu ? ` · ${gpu.name.replace(/^(NVIDIA|AMD|Intel\(R\)) /, "")}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-caption text-fg-2">
                    <span>{t("legacy.shadersLabel")}</span>
                    <Switch
                      checked={snap.settings.warm_before_play}
                      onCheckedChange={(v) => void run({ type: "set_settings", patch: { warm_before_play: v } })}
                      aria-label={t("legacy.shadersLabel")}
                    />
                  </label>
                  <Segmented
                    label={t("legacy.presetLabel")}
                    size="sm"
                    value={mode}
                    options={[
                      { value: "fast", label: t("format.mode.fast.label") },
                      { value: "balanced", label: t("format.mode.balanced.label") },
                      { value: "best", label: t("format.mode.best.label") },
                    ]}
                    onChange={(id) => void run({ type: "set_default_graphics", graphics: withMode(snap.settings.graphics, id) })}
                  />
                </div>
              </div>
            </div>

            {active && <ActiveSavesCard project={active} name={activeAlias?.name ?? ""} />}
          </div>

          {/* Right Column (5/12): Clean Vertical Installed & Pinned Build List + Quick Access */}
          <div className="space-y-3 lg:col-span-5">
            <div className="overflow-hidden rounded-xl border border-line bg-fill-1">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="text-body font-semibold text-fg">
                    {t("legacy.installedBuildsLabel")} ({installed.length})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {pinnedCount > 0 && (
                    <Segmented
                      label={t("library.dashboard.listFilter")}
                      size="sm"
                      value={listFilter}
                      options={[
                        { value: "all", label: t("legacy.allTab") },
                        { value: "pinned", label: `${t("legacy.pinned")} (${pinnedCount})` },
                      ]}
                      onChange={(v) => setListFilter(v)}
                    />
                  )}
                  <Button size="sm" variant="ghost" onClick={() => openLibrary("browse")}>
                    + {t("legacy.browseLibrary")}
                  </Button>
                </div>
              </div>

              {shownBuilds.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <p className="text-body text-fg-3">{t("legacy.noInstalledBuilds")}</p>
                </div>
              ) : (
                <div className="max-h-[380px] divide-y divide-line overflow-y-auto">
                  {shownBuilds.map((p) => {
                    const a = alias(p)
                    const selected = p.repo === active?.repo
                    const isPinned = pinned.includes(p.repo)
                    const f = fps(p)
                    return (
                      <div
                        key={p.repo}
                        role="button"
                        tabIndex={0}
                        onClick={() => (p.installed ? selectBuild(p.repo) : openLibrary("detail", p.repo))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault()
                            if (p.installed) selectBuild(p.repo)
                            else openLibrary("detail", p.repo)
                          }
                        }}
                        className={cn(
                          "group relative flex cursor-pointer items-center gap-3 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-fill-2/60",
                          !selected && isPinned && "bg-fill-2/30",
                        )}
                      >
                        {selected && (
                          <motion.span
                            layoutId="dashboard-active-build"
                            aria-hidden
                            className="pointer-events-none absolute inset-0 border-l-2 border-accent bg-accent-soft/18"
                            transition={reduced ? { duration: 0 } : { type: "spring", duration: 0.28, bounce: 0.1 }}
                          />
                        )}
                        <ProjectAvatar project={p} owner={a.owner} size={36} className="relative z-10" />
                        <div className="relative z-10 min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-body font-medium text-fg">{a.name}</p>
                            {p.version && !screenshot && (
                              <span className="shrink-0 rounded bg-fill-2 px-1.5 py-0.5 font-mono text-[10px] text-fg-2">
                                {p.version}
                              </span>
                            )}
                            {p.update && (
                              <span className="shrink-0 rounded bg-fill-3 px-1.5 py-0.5 text-[10px] font-medium text-fg">
                                {t("common.update")}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-caption text-fg-3">
                            {[p.gpu.length ? gpuText(p.gpu) : t("legacy.anyGpu"), f != null ? `${f} fps` : null, !p.installed ? t("library.details.notYet") : null]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>

                        <div
                          className="relative z-10 flex shrink-0 items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                          onKeyDown={(e) => e.stopPropagation()}
                        >
                          {!p.installed && (
                            <Button size="sm" variant="secondary" disabled={job.running} onClick={() => void run({ type: "install", repo: p.repo })}>
                              <Download />
                            </Button>
                          )}
                          <button
                            type="button"
                            onClick={() => togglePin(p.repo)}
                            aria-label={isPinned ? t("legacy.pinned") : t("legacy.pin")}
                            className={cn(
                              "grid size-7 cursor-pointer place-items-center rounded-md transition-colors hover:bg-fill-3",
                              isPinned ? "text-accent-fg" : "text-fg-4 opacity-0 group-hover:opacity-100 hover:text-fg-2",
                            )}
                          >
                            <Star className={cn("size-3.5", isPinned && "fill-current")} />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Quick Shortcuts */}
            <div className="flex flex-wrap gap-2">
              {active && !screenshot && (
                <Button
                  size="sm"
                  variant="secondary"
                  className="flex-1 justify-center"
                  onClick={() => void run({ type: "open", what: "project_folder", repo: active.repo })}
                >
                  <FolderOpen /> {t("library.menu.showInFolder")}
                </Button>
              )}
              <Button size="sm" variant="secondary" className="flex-1 justify-center" onClick={() => setView("tools")}>
                <Terminal /> {t("legacy.navTools")}
              </Button>
              <Button size="sm" variant="secondary" className="flex-1 justify-center" onClick={() => setView("storage")}>
                <HardDrive /> {t("legacy.navStorage")}
              </Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

function StatusRow({
  icon,
  title,
  detail,
  right,
  onClick,
}: {
  icon: React.ReactNode
  title: string
  detail: string
  right: React.ReactNode
  onClick?: () => void
}) {
  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                onClick()
              }
            }
          : undefined
      }
      className={cn(
        "flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-fill-1 px-4 py-3 transition-colors hover:border-line-2",
        onClick && "cursor-pointer hover:bg-fill-2/50",
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <div className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-fill-2 text-fg-2">
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-body font-semibold text-fg">{title}</p>
          <p className="truncate text-caption text-fg-3">{detail}</p>
        </div>
      </div>
      <div className="shrink-0">{right}</div>
    </div>
  )
}

function ReadyDot({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-secondary font-medium", ok ? "text-ok" : "text-fg-3")}>
      <span className={cn("size-2 rounded-full", ok ? "bg-ok" : "bg-fg-4")} />
      {label}
    </span>
  )
}

function ActiveSavesCard({ project, name }: { project: Project; name: string }) {
  const snap = useStore((s) => s.snap)!
  const screenshot = useStore((s) => s.screenshot)
  const dialogKind = useStore((s) => s.dialog?.kind ?? null)
  const open = useStore((s) => s.open)
  const lang = useLocale() === "fr" ? "fr" : "en"; const t = useT()

  const [saves, setSaves] = useState<SavesList | null>(null)
  const [tab, setTab] = useState<"this_build" | "favorites" | "other_builds">("this_build")

  const refreshSaves = useCallback(async () => {
    try {
      const next = await act<SavesList>({ type: "saves_list", repo: project.repo })
      setSaves(next)
    } catch {
      setSaves({ has_current: false, this_build: [], other_builds: [], favorites: [], slots: [] })
    }
  }, [project.repo])

  useEffect(() => {
    setSaves(null)
    setTab("this_build")
  }, [project.repo])

  useEffect(() => {
    let cancelled = false
    void act<SavesList>({ type: "saves_list", repo: project.repo })
      .then((next) => {
        if (!cancelled) setSaves(next)
      })
      .catch(() => {
        if (!cancelled) setSaves({ has_current: false, this_build: [], other_builds: [], favorites: [], slots: [] })
      })
    return () => {
      cancelled = true
    }
  }, [project.repo, dialogKind, snap.job.running])

  const activeSave = saves?.this_build.find((o) => o.kind === "continue" && o.source != null) ?? null
  const previousSaves = saves?.this_build.filter((o) => o.kind === "copy") ?? []
  const allSlots = saves?.slots ?? []
  const gameSlots = allSlots.filter((s) => s.kind === "slot" || s.kind === "autosave")
  const favorites = saves?.favorites ?? []
  const otherBuilds = saves?.other_builds ?? []
  const thisBuildCount = Math.max(gameSlots.length, activeSave ? 1 : 0) + previousSaves.length
  const canPlay = !snap.job.running && project.runnable && snap.files.ok

  const launchSave = (choice: SaveChoice) => {
    void run({ type: "start_with_save", repo: project.repo, choice })
  }

  const exportSave = async (source: string) => {
    const path = await saveFile(t("library.dashboard.exportSave"), SAVE_EXPORT_FILE, [{ name: "ZIP archive", extensions: ["zip"] }])
    if (path) void run({ type: "export_save", source, path }, t("legacy.savedToast"))
  }

  const importZip = async () => {
    const path = await pickFile(t("library.dashboard.importZip"), [{ name: "Save ZIP", extensions: ["zip"] }])
    if (!path) return
    const imported = await run<string>({ type: "import_save_zip", path })
    if (imported) {
      toast.success(imported)
      setTab("favorites")
      void refreshSaves()
    }
  }

  const copyList: SaveOption[] = tab === "favorites" ? favorites : otherBuilds

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-fill-1">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <Bookmark className="size-4 shrink-0 text-accent-fg" />
          <span className="truncate text-body font-semibold text-fg">
            {t("dialogs.saves.tabs.label")} · {name}
          </span>
          {saves?.has_current && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ok/15 px-2 py-0.5 text-[10px] font-semibold text-ok">
              <span className="size-1.5 rounded-full bg-ok" />
              {gameSlots.length > 0 ? `${gameSlots.length} ${t("saves.slotsFound")}` : t("legacy.activeSaveLabel")}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {!screenshot && (
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={t("settings.storage.savesFolder")}
              title={t("settings.storage.savesFolder")}
              onClick={() => void run({ type: "open", what: "saves_dir", repo: project.repo })}
            >
              <FolderOpen />
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => open({ kind: "saves", repo: project.repo })}>
            <SlidersHorizontal /> {t("legacy.manageSavesBtn")}
          </Button>
        </div>
      </div>

      <div className="border-b border-line px-4 py-2">
        <Segmented
          label={t("library.dashboard.activeSaves")}
          size="sm"
          className="flex w-full"
          value={tab}
          options={[
            { value: "this_build", label: `${t("dialogs.saves.tabs.thisBuild")} (${thisBuildCount})` },
            { value: "favorites", label: `${t("shell.list.sections.favorites")} (${favorites.length})` },
            { value: "other_builds", label: `${t("dialogs.saves.tabs.otherBuilds")} (${otherBuilds.length})` },
          ]}
          onChange={(v) => setTab(v)}
        />
      </div>

      {!saves ? (
        <div className="flex items-center gap-2 px-4 py-5 text-caption text-fg-3">
          <Spinner /> {t("legacy.scanning")}
        </div>
      ) : tab === "this_build" ? (
        <div className="max-h-[240px] divide-y divide-line overflow-y-auto">
          {activeSave && (
            <SaveCardRow
              title={gameSlots.length > 0 ? `${t("legacy.activeSaveLabel")} (${gameSlots.length})` : t("legacy.activeSaveLabel")}
              detail={gameSlots.length > 0 ? t("saves.slotsHint") : t("legacy.activeSaveHint")}
              playLabel={t("common.continue")}
              canPlay={canPlay}
              primary
              onPlay={() => launchSave({ kind: "continue" })}
              onExport={!screenshot && activeSave.source ? () => void exportSave(activeSave.source!) : undefined}
              exportLabel={t("common.export")}
            />
          )}
          {allSlots.map((slot, i) => (
            <div key={slot.path} className="flex items-center justify-between gap-2 bg-fill-1/40 px-4 py-2 pl-6">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-caption font-medium text-fg-2">
                    {screenshot ? t("library.dashboard.saveSlot", { n: String(i + 1).padStart(2, "0") }) : formatSaveSlotTitle(slot, lang)}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase",
                      slot.kind === "autosave"
                        ? "bg-accent-soft text-accent-fg"
                        : slot.kind === "slot"
                          ? "bg-ok/15 text-ok"
                          : "bg-fill-3 text-fg-3",
                    )}
                  >
                    {slot.kind}
                  </span>
                </div>
                <p className="truncate text-[11px] text-fg-3 tabular-nums">
                  {[slot.modified_text, formatBytes(slot.size)].filter(Boolean).join(" · ")}
                </p>
              </div>
              {!screenshot && (
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={t("common.openFolder")}
                  title={t("common.openFolder")}
                  onClick={() => void run({ type: "open", what: "save_slot", repo: slot.path })}
                >
                  <FolderOpen />
                </Button>
              )}
            </div>
          ))}
          {previousSaves.map((o, i) => (
            <SaveCardRow
              key={o.path ?? `${o.title}-${i}`}
              title={o.title}
              detail={o.detail}
              playLabel={t("common.play")}
              canPlay={canPlay && !!o.path}
              onPlay={() => o.path && launchSave({ kind: "copy", path: o.path })}
              onExport={!screenshot && o.path ? () => void exportSave(o.path!) : undefined}
              exportLabel={t("common.export")}
            />
          ))}
          {thisBuildCount === 0 && (
            <div className="px-4 py-4 text-center space-y-2">
              <p className="text-caption text-fg-3">{t("legacy.noBuildSaves")}</p>
              {!screenshot &&
                otherBuilds
                  .filter((o) => o.title.includes("(standalone)") && (o.path ?? o.source))
                  .map((o) => {
                    const src = (o.path ?? o.source)!
                    return (
                      <Button
                        key={src}
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          void run({ type: "import_standalone_saves", repo: project.repo, source_path: src }, t("legacy.standaloneImported")).then(() => {
                            void run<SavesList>({ type: "saves_list", repo: project.repo }).then((d) => d && setSaves(d))
                          })
                        }
                      >
                        <Download /> {o.title}
                      </Button>
                    )
                  })}
            </div>
          )}
        </div>
      ) : (
        <div className="max-h-[210px] divide-y divide-line overflow-y-auto">
          {copyList.length === 0 ? (
            <p className="px-4 py-4 text-center text-caption text-fg-3">
              {tab === "favorites" ? t("legacy.noFavoriteSaves") : t("legacy.noOtherBuildSaves")}
            </p>
          ) : (
            copyList.map((o, i) => {
              const source = o.path ?? o.source
              return (
                <SaveCardRow
                  key={source ?? `${o.title}-${i}`}
                  title={screenshot ? t("library.dashboard.exampleSave", { n: String(i + 1).padStart(2, "0") }) : o.title}
                  detail={o.detail}
                  playLabel={t("common.play")}
                  canPlay={canPlay && !!o.path}
                  onPlay={() => o.path && launchSave({ kind: "copy", path: o.path })}
                  onExport={!screenshot && source ? () => void exportSave(source) : undefined}
                  exportLabel={t("common.export")}
                />
              )
            })
          )}
        </div>
      )}

      {saves && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-fill-1/60 px-4 py-2">
          <Button size="sm" variant="ghost" disabled={!canPlay} onClick={() => launchSave({ kind: "fresh" })}>
            <Plus /> {t("legacy.startFreshLabel")}
          </Button>
          {!screenshot && (
            <Button size="sm" variant="ghost" onClick={() => void importZip()}>
              <Download /> {t("common.import")}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

function SaveCardRow({
  title,
  detail,
  playLabel,
  canPlay,
  primary,
  onPlay,
  onExport,
  exportLabel,
}: {
  title: string
  detail: string
  playLabel: string
  canPlay: boolean
  primary?: boolean
  onPlay: () => void
  onExport?: () => void
  exportLabel: string
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-secondary font-medium text-fg">{title}</p>
        <p className="truncate text-caption text-fg-3">{detail}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {onExport && (
          <Button size="icon-sm" variant="ghost" aria-label={exportLabel} title={exportLabel} onClick={onExport}>
            <Download />
          </Button>
        )}
        <Button size="sm" variant={primary ? "primary" : "secondary"} disabled={!canPlay} onClick={onPlay}>
          <Play className="fill-current" /> {playLabel}
        </Button>
      </div>
    </div>
  )
}
