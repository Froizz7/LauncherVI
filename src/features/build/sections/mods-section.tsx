import { useState, type ReactNode } from "react"
import { Check, Download, FolderOpen, Plus, RefreshCw, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { GitHubIcon } from "@/components/art/smooth-backdrop"
import { act, openUrl } from "@/lib/api"
import { formatBytes } from "@/lib/format"
import { useT } from "@/i18n"
import { allProjects, run, useStore } from "@/lib/store"
import { cn } from "@/lib/utils"
import type { CatalogMod, ModEntry } from "@/lib/types"
import type { ModCatalogState } from "../use-mod-catalog"

interface ModsSectionProps extends ModCatalogState {
  screenshot: boolean
  activeRuntime: string
  activeModsFolder: string
  activeModItems: ModEntry[]
}

// i18n-ignore: repository name.
const LAUNCHERVI_MODS_REPO = "Froizz7/mod-launchervi"

const gradeBadgeStyles: Record<string, string> = {
  A: "bg-emerald-500/15 text-emerald-400",
  B: "bg-sky-500/15 text-sky-400",
  C: "bg-amber-500/15 text-amber-400",
  D: "bg-rose-500/15 text-rose-400",
}

function GradeBadge({ grade }: { grade: string }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold uppercase",
        gradeBadgeStyles[grade] ?? "bg-fill-3 text-fg-2",
      )}
    >
      {grade}
    </span>
  )
}

function ModIcon({ mod }: { mod: CatalogMod }) {
  const [avatarFailed, setAvatarFailed] = useState(false)
  const repoOwner = mod.icon ? null : mod.source?.match(/^https:\/\/github\.com\/([^/]+)\//)?.[1] ?? null
  const avatarUrl = repoOwner && !avatarFailed ? `https://github.com/${repoOwner}.png?size=72` : null
  if (!mod.icon && !avatarUrl) {
    return (
      <div className="grid size-9 shrink-0 place-items-center rounded-md bg-fill-3 text-sm font-semibold text-fg-2">
        {mod.name.slice(0, 1).toUpperCase()}
      </div>
    )
  }
  return (
    <img
      src={mod.icon ?? avatarUrl!}
      alt=""
      loading="lazy"
      onError={() => !mod.icon && setAvatarFailed(true)}
      className="size-9 shrink-0 rounded-md bg-fill-2 object-cover"
    />
  )
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "cursor-pointer rounded-md border px-2.5 py-1 transition-colors",
        active ? "border-accent/50 bg-accent-soft text-accent-fg" : "border-line bg-bg-1 text-fg-3 hover:text-fg",
      )}
    >
      {children}
    </button>
  )
}

export function ModsSection({
  screenshot,
  activeRuntime,
  activeModsFolder,
  activeModItems,
  addModDll,
  catalog,
  launcherviMods,
  filteredMods,
  loadCatalog,
  modQuery,
  setModQuery,
  modFilter,
  setModFilter,
  installingMod,
  setInstallingMod,
}: ModsSectionProps) {
  const t = useT()
  const snap = useStore((s) => s.snap)!
  const darnerProjects = allProjects(snap).filter((p) => p.installed && p.is_darner)
  const [darnerRepo, setDarnerRepo] = useState("")
  const [toolBusy, setToolBusy] = useState<string | null>(null)
  const darner = darnerProjects.find((p) => p.repo === darnerRepo) ?? darnerProjects[0]

  const toolEntry = (dll: string) => activeModItems.find((m) => m.file.toLowerCase() === dll)?.entry
  const installTool = async (tool: "mfg-unlocker" | "worldsmith-trainer") => {
    setToolBusy(tool)
    try {
      const res = await act<{ tag: string }>({ type: "install_runner_tool", tool, runtime: activeRuntime })
      if (res?.tag) toast.success(t("settings.mods.toolInstalled", { tag: res.tag }))
    } catch (e) {
      toast.error(String(e))
    } finally {
      setToolBusy(null)
    }
  }

  return (
    <div className="space-y-5">
      <section className="space-y-4 rounded-2xl border border-line bg-fill-1 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-body font-semibold text-fg">{t("shell.nav.mods")}</span>
              <span className="rounded-full border border-line bg-fill-2 px-2 py-0.5 text-[11px] font-medium text-fg-2 uppercase">
                {activeRuntime}
              </span>
            </div>
            {activeModsFolder && (
              <p className="mt-0.5 font-mono text-caption text-fg-3" data-selectable>
                {screenshot ? t("legacy.hiddenInScreenshot") : activeModsFolder}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => void addModDll()}>
              <Plus /> {t("mods.addDll")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void run({ type: "open", what: "mods", repo: activeRuntime })}>
              <FolderOpen /> {t("mods.openFolder")} ({activeRuntime})
            </Button>
          </div>
        </div>
        {activeModItems.length === 0 ? (
          <p className="py-4 text-center text-secondary text-fg-3">{t("mods.empty")}</p>
        ) : (
          <div className="divide-y divide-line rounded-xl border border-line bg-bg-1">
            {activeModItems.map((mod) => (
              <div key={mod.entry} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate font-mono text-body text-fg">{mod.file}</p>
                  <p className="text-caption text-fg-3">{formatBytes(mod.bytes)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <Switch
                    checked={mod.on}
                    onCheckedChange={(on) => void run({ type: "mod_set_on", entry: mod.entry, on, runtime: activeRuntime })}
                    aria-label={mod.file}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void run({ type: "mod_remove", entry: mod.entry, runtime: activeRuntime })}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className="space-y-3 rounded-2xl border border-line bg-fill-1 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-body font-semibold text-fg">{t("mods.launcherviTitle")}</span>
            <span className="rounded bg-accent-soft px-2 py-0.5 font-mono text-[11px] text-accent-fg">
              {LAUNCHERVI_MODS_REPO}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              disabled={installingMod !== null}
              onClick={async () => {
                setInstallingMod("all")
                try {
                  const res = await act<{ installed: string[]; folder: string }>({
                    type: "install_launchervi_mod",
                    runtime: activeRuntime,
                  })
                  toast.success(t("mods.installAllDone", { count: res.installed.length, runtime: activeRuntime }))
                  void loadCatalog(false)
                } catch (e) {
                  toast.error(String(e))
                } finally {
                  setInstallingMod(null)
                }
              }}
            >
              {installingMod === "all" ? <Spinner /> : <Download />} {t("mods.installAll")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void openUrl("https://github.com/Froizz7/mod-launchervi")}
            >
              GitHub ↗
            </Button>
          </div>
        </div>
        {!catalog || (catalog.status === "loading" && launcherviMods.length === 0) ? (
          <div className="flex items-center gap-2 py-3 text-secondary text-fg-3">
            <Spinner /> {t("legacy.scanning")}
          </div>
        ) : launcherviMods.length === 0 ? (
          <p className="py-2 text-secondary text-fg-3">
            {t("mods.launcherviOffline")}
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {launcherviMods.map((m) => {
              const isInstalled =
                !!m.file &&
                activeModItems.some((item) => item.file.toLowerCase() === m.file!.toLowerCase())
              return (
                <div
                  key={m.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-line bg-bg-1 p-4 transition-colors hover:border-fg-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-body font-semibold text-fg">{m.name}</p>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {m.version && (
                          <span className="font-mono text-caption text-fg-3">v{m.version}</span>
                        )}
                        {isInstalled && (
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-medium text-emerald-400">
                            {t("mods.catalogInstalled")}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="mt-1 text-caption text-fg-3">{m.summary}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="truncate font-mono text-[11px] text-fg-3">
                      {m.file ?? m.kind}
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        size="sm"
                        variant={isInstalled ? "secondary" : "primary"}
                        disabled={installingMod !== null}
                        onClick={async () => {
                          setInstallingMod(m.id)
                          try {
                            const res = await act<{ installed: string[] }>({
                              type: "install_launchervi_mod",
                              file: m.file ?? undefined,
                              runtime: activeRuntime,
                            })
                            toast.success(t("mods.installedIn", { mods: res.installed.join(", "), runtime: activeRuntime }))
                            void loadCatalog(false)
                          } catch (e) {
                            toast.error(String(e))
                          } finally {
                            setInstallingMod(null)
                          }
                        }}
                      >
                        {installingMod === m.id ? (
                          <Spinner />
                        ) : isInstalled ? (
                          t("mods.update")
                        ) : (
                          t("mods.install")
                        )}
                      </Button>
                      {m.source && (
                        <Button size="sm" variant="ghost" onClick={() => void openUrl(m.source!)}>
                          GitHub ↗
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
      <section className="space-y-3 rounded-2xl border border-line bg-fill-1 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-body font-semibold text-fg">{t("mods.catalogTitle")}</span>
          <div className="flex gap-2">
            {catalog?.contribute && (
              <Button size="sm" variant="ghost" onClick={() => void openUrl(catalog.contribute)}>
                {t("mods.catalogContribute")}
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => void loadCatalog(true)} disabled={catalog?.fetching}>
              <RefreshCw className={cn(catalog?.fetching && "animate-spin")} />
            </Button>
          </div>
        </div>
        {!catalog || catalog.status === "loading" ? (
          <div className="flex items-center gap-2 py-4 text-secondary text-fg-3">
            <Spinner /> {t("legacy.scanning")}
          </div>
        ) : catalog.mods.length === 0 ? (
          <p className="py-2 text-secondary text-fg-3">{t("mods.catalogEmpty")}</p>
        ) : (
          <div className="space-y-4">
            <div className="sticky top-0 z-10 -mx-5 -mt-3 space-y-2 border-b border-line bg-fill-1 px-5 py-3">
              <Input
                value={modQuery}
                onChange={(e) => setModQuery(e.target.value)}
                placeholder={t("mods.search")}
                className="h-8 max-w-xs text-caption"
              />
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-caption">
                <div className="flex flex-wrap gap-1.5">
                  <FilterChip active={modFilter === "all"} onClick={() => setModFilter("all")}>
                    {t("mods.all", { count: catalog.mods.length })}
                  </FilterChip>
                  <FilterChip active={modFilter === "launchervi"} onClick={() => setModFilter("launchervi")}>
                    {/* i18n-ignore: product name */}
                    {`LauncherVI (${launcherviMods.length})`}
                  </FilterChip>
                </div>
                <span className="h-4 w-px bg-line" aria-hidden />
                <div className="flex flex-wrap gap-1.5">
                  <FilterChip active={modFilter === "gradeA"} onClick={() => setModFilter("gradeA")}>
                    {t("mods.filterGradeA")}
                  </FilterChip>
                  <FilterChip active={modFilter === "gradeB"} onClick={() => setModFilter("gradeB")}>
                    {t("mods.filterGradeB")}
                  </FilterChip>
                  <FilterChip active={modFilter === "gradeC"} onClick={() => setModFilter("gradeC")}>
                    {t("mods.filterGradeC")}
                  </FilterChip>
                  <FilterChip active={modFilter === "gradeD"} onClick={() => setModFilter("gradeD")}>
                    {t("mods.filterGradeD")}
                  </FilterChip>
                </div>
                <span className="h-4 w-px bg-line" aria-hidden />
                <div className="flex flex-wrap gap-1.5">
                  <FilterChip active={modFilter === "tool"} onClick={() => setModFilter("tool")}>
                    {t("mods.filterTools")}
                  </FilterChip>
                  <FilterChip active={modFilter === "menu"} onClick={() => setModFilter("menu")}>
                    {t("mods.filterMenus")}
                  </FilterChip>
                </div>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filteredMods.map((m) => (
                <div key={m.id} className="flex flex-col overflow-hidden rounded-xl border border-line bg-bg-1 p-4 transition-colors hover:border-fg-4">
                  {m.thumbnail && (
                    <img src={m.thumbnail} alt="" loading="lazy" className="-mx-4 -mt-4 mb-3 aspect-[2/1] w-[calc(100%+2rem)] max-w-none border-b border-line bg-fill-2 object-contain" />
                  )}
                  <div className="flex items-start gap-3">
                    <ModIcon mod={m} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-body font-medium text-fg">{m.name}</p>
                        {m.version && <span className="shrink-0 font-mono text-caption text-fg-3">v{m.version}</span>}
                        {m.grade && <GradeBadge grade={m.grade} />}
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
                      {m.catalog === "launchervi" && (() => {
                        const installedItem = m.file
                          ? activeModItems.find((item) => item.file.toLowerCase() === m.file!.toLowerCase())
                          : undefined
                        return installedItem ? (
                          <>
                            <Button size="sm" variant="secondary" disabled>
                              <Check className="size-3.5" /> {t("mods.catalogInstalled")}
                            </Button>
                            <Button
                              size="icon-sm"
                              variant="ghost"
                              aria-label={t("mods.uninstall")}
                              title={t("mods.uninstall")}
                              onClick={() => void run({ type: "mod_remove", entry: installedItem.entry, runtime: activeRuntime })}
                            >
                              <Trash2 className="size-3.5 text-rose-400" />
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={installingMod !== null || !m.file}
                            onClick={async () => {
                              setInstallingMod(m.id)
                              try {
                                const res = await act<{ installed: string[] }>({
                                  type: "install_launchervi_mod",
                                  file: m.file ?? undefined,
                                  runtime: activeRuntime,
                                })
                                toast.success(t("mods.installedIn", { mods: res.installed.join(", "), runtime: activeRuntime }))
                                void loadCatalog(false)
                              } catch (e) {
                                toast.error(String(e))
                              } finally {
                                setInstallingMod(null)
                              }
                            }}
                          >
                            {installingMod === m.id ? <Spinner /> : t("mods.install")}
                          </Button>
                        )
                      })()}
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
      </section>
      <section className="space-y-3 rounded-2xl border border-line bg-fill-1 p-5">
        <div>
          <span className="text-body font-semibold text-fg">{t("settings.mods.toolsTitle")}</span>
          <p className="text-caption text-fg-3">{t("settings.mods.toolsDescription")}</p>
        </div>
        {(
          [
            ["mfg-unlocker", "mfgunlocker.dll", t("settings.mods.mfg"), t("settings.mods.mfgHint")],
            ["worldsmith-trainer", "worldsmith.dll", t("settings.mods.worldsmith"), t("settings.mods.worldsmithHint")],
          ] as const
        ).map(([tool, dll, title, hint]) => {
          const entry = toolEntry(dll)
          return (
            <div key={tool} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-bg-1 px-4 py-2.5">
              <div className="min-w-0">
                <p className="text-body font-medium text-fg">{title}</p>
                <p className="text-caption text-fg-3">{hint}</p>
              </div>
              {entry ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void run({ type: "mod_remove", entry, runtime: activeRuntime })}
                >
                  <Trash2 /> {t("settings.mods.remove")}
                </Button>
              ) : (
                <Button size="sm" variant="secondary" disabled={toolBusy !== null} onClick={() => void installTool(tool)}>
                  {toolBusy === tool ? <Spinner /> : <Download />} {t("common.install")}
                </Button>
              )}
            </div>
          )
        })}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-bg-1 px-4 py-2.5">
          <div className="min-w-0">
            <p className="text-body font-medium text-fg">{t("settings.mods.darnerTools")}</p>
            <p className="text-caption text-fg-3">{t("settings.mods.darnerToolsHint")}</p>
          </div>
          {darnerProjects.length === 0 ? (
            <span className="text-caption text-fg-3">{t("settings.mods.darnerMissing")}</span>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Select
                label={t("settings.mods.darnerTools")}
                value={darner?.repo ?? ""}
                onChange={setDarnerRepo}
                options={darnerProjects.map((p) => ({ value: p.repo, label: p.name }))}
                className="h-8 min-w-[180px]"
              />
              <Button size="sm" variant="secondary" disabled={snap.job.running} onClick={() => darner && void run({ type: "darner_tool", repo: darner.repo, command: "get-dlss" })}>
                <Download /> {t("settings.mods.darnerDlss")}
              </Button>
              <Button size="sm" variant="secondary" disabled={snap.job.running} onClick={() => darner && void run({ type: "darner_tool", repo: darner.repo, command: "get-fsr" })}>
                <Download /> {t("settings.mods.darnerFsr")}
              </Button>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
