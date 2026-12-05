import { CheckCircle2, FolderOpen, MoreVertical, PanelLeftClose, PanelLeftOpen, Plus, RefreshCw, Search, SlidersHorizontal, Trash2 } from "lucide-react"
import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { ProjectAvatar } from "@/components/art/project-avatar"
import { WindowControls } from "@/components/shell/window-controls"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { PrimaryAction } from "@/features/library/primary-action"
import { ProjectTabs } from "@/features/library/project-tabs"
import { SettingsView } from "@/features/settings/settings-view"
import { act, openUrl, pickFile } from "@/lib/api"
import { formatBytes, fps } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { allProjects, run, useAlias, useSelected, useStore } from "@/lib/store"
import type { CatalogView } from "@/lib/types"
import { cn } from "@/lib/utils"

type SimplePage = "builds" | "mods" | "settings"

const MOD_RUNTIMES = ["VIctory-NVIDIA", "VIctory-Hydra", "VIctoryUnified", "Project Neptune", "Leonida family", "VIper"]

export function SimpleShell() {
  const snap = useStore((s) => s.snap)!
  const screenshot = useStore((s) => s.screenshot)
  const simpleBg = useStore((s) => s.simpleBg)
  const open = useStore((s) => s.open)
  const { t } = useT()
  const alias = useAlias()
  const [page, setPage] = useState<SimplePage>("builds")
  const [query, setQuery] = useState("")
  const [onlyInstalled, setOnlyInstalled] = useState(false)
  const [folded, setFolded] = useState(false)
  const selected = useSelected()
  const all = useMemo(() => allProjects(snap).filter((p) => snap.settings.show_hidden || !p.hidden), [snap])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const items = all.filter((p) => {
      if (onlyInstalled && !p.installed) return false
      if (!q) return true
      return alias(p).name.toLowerCase().includes(q) || p.repo.toLowerCase().includes(q)
    })
    return [...items].sort((a, b) => Number(b.installed) - Number(a.installed) || Number(b.favorite) - Number(a.favorite))
  }, [all, alias, onlyInstalled, query])

  const active = selected ?? filtered[0] ?? null

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#0e0e11] text-fg select-none">
      {page !== "settings" && (
        <aside className={cn("flex shrink-0 flex-col border-r border-white/8 bg-[#121215] transition-[width] duration-150", folded ? "w-[68px]" : "w-[236px]")}>
          <div className="flex h-12 items-center justify-between px-4" data-tauri-drag-region>
            {!folded ? (
              <span className="font-script text-[22px] leading-none text-white">VILauncher</span>
            ) : (
              <span className="font-script text-[18px] leading-none text-white">VI</span>
            )}
          </div>

          {!folded && (
            <div className="px-3 pb-2">
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-fg-3" />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Rechercher…"
                    className="h-8 border-white/10 bg-white/[0.04] pl-8 text-caption"
                  />
                </div>
                <button
                  type="button"
                  title="Installés uniquement"
                  onClick={() => setOnlyInstalled((v) => !v)}
                  className={cn(
                    "grid size-8 shrink-0 cursor-pointer place-items-center rounded-md border transition-colors",
                    onlyInstalled ? "border-accent/50 bg-accent/20 text-accent-fg" : "border-white/10 bg-white/[0.04] text-fg-3 hover:text-white",
                  )}
                >
                  <SlidersHorizontal className="size-3.5" />
                </button>
              </div>
              <p className="mt-3 px-1 text-[10px] font-semibold tracking-wider text-fg-3 uppercase">
                {onlyInstalled ? "Installés" : "Tous les projets"} ({filtered.length})
              </p>
            </div>
          )}

          <div className="flex-1 space-y-0.5 overflow-y-auto px-2 py-1">
            {filtered.map((p) => {
              const isSel = active?.repo === p.repo && page === "builds"
              return (
                <button
                  key={p.repo}
                  type="button"
                  title={alias(p).name}
                  onClick={() => {
                    void run({ type: "select", repo: p.repo })
                    setPage("builds")
                  }}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors",
                    folded && "justify-center px-0",
                    isSel ? "bg-white/12 text-white" : "text-fg-2 hover:bg-white/[0.06] hover:text-white",
                  )}
                >
                  <ProjectAvatar project={p} owner={alias(p).owner} size={28} />
                  {!folded && (
                    <>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium leading-tight">{alias(p).name}</p>
                        <p className="truncate text-[11px] text-fg-3">
                          {p.fps != null ? `${fps(p)}` : "—"}
                          {p.gpu.length ? ` · ${p.gpu.join("/")}` : ""}
                          {p.listing.mirror ? " · Miroir" : ""}
                        </p>
                      </div>
                      {p.installed && <span className="size-1.5 shrink-0 rounded-full bg-ok" />}
                    </>
                  )}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-1 border-t border-white/8 p-2">
            <button
              type="button"
              onClick={() => setFolded((v) => !v)}
              className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-fg-3 hover:bg-white/[0.06] hover:text-white"
              title={folded ? "Déplier" : "Replier"}
            >
              {folded ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            </button>
            {!folded && !screenshot && (
              <Button size="sm" variant="ghost" className="flex-1 justify-start text-fg-2" onClick={() => open({ kind: "import" })}>
                <Plus /> {t.importBtn}
              </Button>
            )}
          </div>
        </aside>
      )}

      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <div data-tauri-drag-region className="drag absolute inset-x-0 top-0 z-40 flex h-7 justify-end">
          <WindowControls />
        </div>
        <header
          data-tauri-drag-region
          className={cn(
            "drag z-30 flex h-[52px] shrink-0 items-center justify-end pr-12",
            page === "builds" ? "absolute inset-x-0 top-7" : "mt-7 border-b border-white/8 bg-[#121215]",
          )}
        >
          <nav className="no-drag flex items-center gap-7 text-[12px] font-semibold tracking-[0.08em] uppercase">
            <button
              type="button"
              onClick={() => setPage("builds")}
              className={cn("cursor-pointer transition-colors", page === "builds" ? "text-white" : "text-white/45 hover:text-white/80")}
            >
              Builds
            </button>
            <button
              type="button"
              onClick={() => setPage("mods")}
              className={cn("cursor-pointer transition-colors", page === "mods" ? "text-white" : "text-white/45 hover:text-white/80")}
            >
              Mods
            </button>
            <button
              type="button"
              onClick={() => setPage("settings")}
              className={cn("cursor-pointer transition-colors", page === "settings" ? "text-white" : "text-white/45 hover:text-white/80")}
            >
              {t.settingsTitle}
            </button>
          </nav>
        </header>

        {page === "builds" ? (
          <div className="relative flex-1 overflow-y-auto">
            <div className="relative flex min-h-screen w-full flex-col justify-end overflow-hidden">
              <img
                src={simpleBg}
                alt=""
                className="pointer-events-none absolute inset-0 size-full object-cover object-center"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0e0e11] via-[#0e0e11]/35 to-black/25" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0e0e11]/85 via-[#0e0e11]/30 to-transparent" />

              {active && (
                <div className="relative z-10 max-w-2xl px-11 pb-14 pt-24">
                  <img src="/gta6/logo.svg" alt="GTA VI" className="mb-5 h-11 w-fit drop-shadow" />
                  <div className="flex items-center gap-3.5">
                    <ProjectAvatar project={active} owner={alias(active).owner} size={44} />
                    <h1 className="font-display text-[40px] font-bold leading-none tracking-[-0.02em] text-white">
                      {alias(active).name}
                    </h1>
                  </div>
                  <p className="mt-3 max-w-lg text-[14px] leading-relaxed text-white/80">
                    {screenshot ? t.descriptionHidden : active.summary}
                  </p>
                  <div className="mt-6 flex items-center gap-2.5">
                    <PrimaryAction project={active} />
                    <Button
                      size="icon"
                      variant="secondary"
                      aria-label="Options"
                      onClick={() => open({ kind: "properties", repo: active.repo })}
                    >
                      <MoreVertical />
                    </Button>
                  </div>
                  <div className="mt-3 flex items-center gap-2 text-caption text-white/75">
                    {active.installed ? (
                      <>
                        <CheckCircle2 className="size-3.5 text-ok" />
                        <span>{t.installed}</span>
                      </>
                    ) : (
                      <span>{t.notYet}</span>
                    )}
                  </div>
                  <div className="mt-6 flex flex-wrap gap-8 border-t border-white/15 pt-4 text-caption">
                    <div>
                      <p className="text-[16px] font-semibold text-white">{active.fps != null ? fps(active) : "—"}</p>
                      <p className="text-white/55">Moyenne</p>
                    </div>
                    <div>
                      <p className="text-[16px] font-semibold text-white">{active.render != null ? `${Math.round(active.render * 100)}%` : "—"}</p>
                      <p className="text-white/55">Fidélité de l&apos;image</p>
                    </div>
                    <div>
                      <p className="text-[16px] font-semibold text-white">{active.gpu.length ? active.gpu.join(", ") : "—"}</p>
                      <p className="text-white/55">Conçu pour</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {active && (
              <div className="bg-[#0e0e11] pt-6">
                <ProjectTabs project={active} />
              </div>
            )}
          </div>
        ) : page === "mods" ? (
          <SimpleModsPage />
        ) : (
          <div className="min-h-0 flex-1 overflow-hidden bg-[#0e0e11]">
            <SettingsView />
          </div>
        )}
      </div>
    </div>
  )
}

function SimpleModsPage() {
  const snap = useStore((s) => s.snap)!
  const screenshot = useStore((s) => s.screenshot)
  const { t } = useT()
  const [catalog, setCatalog] = useState<CatalogView | null>(null)
  const [modQuery, setModQuery] = useState("")
  const [modFilter, setModFilter] = useState<"all" | "gradeA" | "tool" | "menu">("all")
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
      if (modFilter === "gradeA" && m.grade !== "A") return false
      if (modFilter === "tool" && m.kind !== "tool" && m.kind !== "utility") return false
      if (modFilter === "menu" && m.kind !== "menu" && m.kind !== "framework" && m.kind !== "script") return false
      if (!q) return true
      return (
        m.name.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.authors.some((a) => a.name.toLowerCase().includes(q))
      )
    })
  }, [catalog?.mods, modFilter, modQuery])

  const addDll = async () => {
    const path = await pickFile(t.modsAddDll, [{ name: "DLL", extensions: ["dll"] }])
    if (path) await run({ type: "mod_add", path })
  }

  return (
    <div className="flex-1 overflow-y-auto bg-[#0e0e11] px-8 py-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">{t.buildTabMods}</h1>
            <p className="mt-1 text-caption text-fg-3">
              Des mods pour vos builds, issus du catalogue de la communauté.
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => void addDll()}>
              <Plus /> {t.modsAddDll}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void run({ type: "open", what: "mods" })}>
              <FolderOpen /> {t.modsOpenFolder}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void loadCatalog(true)} disabled={catalog?.fetching}>
              <RefreshCw className={cn(catalog?.fetching && "animate-spin")} />
            </Button>
          </div>
        </div>

        {modsView && modsView.items.length > 0 && (
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <p className="mb-2 font-mono text-caption text-fg-3">{screenshot ? t.hiddenInScreenshot : modsView.folder}</p>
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
            <Spinner /> {t.scanning}
          </div>
        ) : catalog.mods.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-base font-semibold text-white">{t.modsCatalogEmpty}</p>
            <p className="mt-4 text-[11px] text-fg-3">Builds qui chargent des mods</p>
            <div className="mt-2 flex max-w-md flex-wrap justify-center gap-1.5">
              {MOD_RUNTIMES.map((r) => (
                <span key={r} className="rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-fg-2">
                  {r}
                </span>
              ))}
            </div>
            {catalog.contribute && (
              <button
                type="button"
                onClick={() => void openUrl(catalog.contribute)}
                className="mt-5 cursor-pointer text-caption text-fg-2 hover:text-white hover:underline"
              >
                {t.modsCatalogContribute} ↗
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative min-w-[220px] flex-1 max-w-xs">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-fg-3" />
                <Input
                  value={modQuery}
                  onChange={(e) => setModQuery(e.target.value)}
                  placeholder="Rechercher un mod…"
                  className="h-8 border-white/10 bg-white/[0.04] pl-8 text-caption"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 text-caption">
                {([
                  ["all", `Tous (${catalog.mods.length})`],
                  ["gradeA", "Note A"],
                  ["tool", "Outils"],
                  ["menu", "Menus & Scripts"],
                ] as const).map(([id, label]) => (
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
                    ) : (
                      <div className="grid size-9 shrink-0 place-items-center rounded-md bg-white/10 text-sm font-semibold text-fg-2">
                        {m.name.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-body font-medium text-white">{m.name}</p>
                        {m.version && <span className="shrink-0 font-mono text-caption text-fg-3">v{m.version}</span>}
                        {m.grade && <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[11px] font-medium text-white">Note {m.grade}</span>}
                      </div>
                      {m.authors.length > 0 && (
                        <p className="truncate text-caption text-fg-3">par {m.authors.map((a) => a.name).join(", ")}</p>
                      )}
                    </div>
                  </div>
                  <p className="mt-2 line-clamp-2 text-caption text-fg-3">{m.summary}</p>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                    <span className="truncate text-caption text-fg-3">
                      {[m.kind, m.license && m.license !== "NOASSERTION" ? m.license : null, m.size > 0 ? formatBytes(m.size) : null, m.installed ? t.modsCatalogInstalled : null].filter(Boolean).join(" · ")}
                    </span>
                    {m.source && (
                      <Button size="sm" variant="secondary" onClick={() => void openUrl(m.source!)}>Ouvrir ↗</Button>
                    )}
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
