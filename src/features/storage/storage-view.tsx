import { Bookmark, FolderOpen, HardDrive, RefreshCw, Search, Trash2 } from "lucide-react"
import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useT } from "@/i18n"
import { run, useStore } from "@/lib/store"
import type { StorageView as StorageData } from "@/lib/types"

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ["KB", "MB", "GB", "TB"]
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return `${value.toFixed(1)} ${units[unit]}`
}

let lastScan: StorageData | null = null

export function StorageView() {
  const snap = useStore((s) => s.snap)!
  const screenshot = useStore((s) => s.screenshot)
  const open = useStore((s) => s.open)
  const t = useT()
  const busy = snap.job.running
  const [view, setView] = useState<StorageData | null>(() => lastScan)
  const [scanning, setScanning] = useState(false)
  const [armed, setArmed] = useState<string | null>(null)
  const [query, setQuery] = useState("")

  const scan = useCallback(async () => {
    setScanning(true)
    const next = await run<StorageData>({ type: "storage_scan" })
    if (next) {
      lastScan = next
      setView(next)
    }
    setScanning(false)
  }, [])

  useEffect(() => {
    void scan()
  }, [scan])

  const clear = async (kind: "cache" | "previous", repo: string, key: string) => {
    if (armed !== key) {
      setArmed(key)
      return
    }
    setArmed(null)
    await run(
      kind === "cache" ? { type: "clear_cache", repo } : { type: "clear_previous", repo },
      kind === "cache" ? t("settings.disk.cacheCleared") : t("settings.disk.previousCleared"),
    )
    await scan()
  }

  const activeProjects = (view?.projects ?? []).filter(
    (row) => row.sources + row.builds + row.previous + row.cache + row.saves > 0,
  )
  const showFilter = activeProjects.length >= 10
  const filteredProjects = showFilter
    ? activeProjects.filter((row) => {
        const q = query.trim().toLowerCase()
        if (!q) return true
        return row.label.toLowerCase().includes(q) || row.slug.toLowerCase().includes(q)
      })
    : activeProjects
  const sums = activeProjects.reduce(
    (acc, p) => ({
      sources: acc.sources + p.sources,
      builds: acc.builds + p.builds,
      previous: acc.previous + p.previous,
      cache: acc.cache + p.cache,
      saves: acc.saves + p.saves,
    }),
    { sources: 0, builds: 0, previous: 0, cache: 0, saves: 0 },
  )
  const denom = Math.max(1, view?.total_bytes ?? 1)

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[1360px] space-y-6 px-8 py-6 pb-14">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
          <div>
            <p className="text-caption font-semibold tracking-[0.04em] text-accent-fg uppercase">{t("storage.eyebrow")}</p>
            <h1 className="mt-1 font-display text-page font-bold tracking-[-0.02em] text-fg">{t("storage.title")}</h1>
            <p className="mt-0.5 font-mono text-caption text-fg-3">
              {screenshot ? t("legacy.hiddenInScreenshot") : snap.settings.workspace}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!screenshot && (
              <Button size="sm" variant="secondary" onClick={() => void run({ type: "open", what: "workspace" })}>
                <FolderOpen /> {t("legacy.openWorkspace")}
              </Button>
            )}
            <Button size="sm" variant="primary" disabled={scanning} onClick={() => void scan()}>
              {scanning ? <Spinner /> : <RefreshCw />} {t("legacy.rescanDisk")}
            </Button>
          </div>
        </header>

        {/* Allocation Overview */}
        <section className="space-y-4 rounded-2xl border border-line bg-fill-1 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <span className="flex items-center gap-2 text-caption font-semibold tracking-[0.03em] text-fg-3 uppercase">
                <HardDrive className="size-3.5 text-accent-fg" /> {t("legacy.totalFootprint")}
              </span>
              <p className="mt-1 font-display text-[30px] font-bold text-fg tabular-nums">
                {view ? formatBytes(view.total_bytes) : t("legacy.scanning")}
              </p>
            </div>
            {view?.free_bytes != null && (
              <p className="text-body text-fg-2 tabular-nums">
                <span className="font-semibold text-ok">{formatBytes(view.free_bytes)}</span> {t("legacy.freeOnDrive")}
              </p>
            )}
          </div>

          {sums && (
            <>
              <div className="flex h-3 overflow-hidden rounded-full bg-fill-3">
                <div className="bg-accent" style={{ width: `${(sums.builds / denom) * 100}%` }} title={t("shell.nav.builds")} />
                <div className="bg-sky-400" style={{ width: `${(sums.sources / denom) * 100}%` }} title={t("legacy.sourcesCol")} />
                <div className="bg-amber-400" style={{ width: `${(sums.cache / denom) * 100}%` }} title={t("legacy.shadersCol")} />
                <div className="bg-purple-400" style={{ width: `${(sums.previous / denom) * 100}%` }} title={t("library.changes.previous")} />
                <div className="bg-ok" style={{ width: `${(sums.saves / denom) * 100}%` }} title={t("legacy.savesCol")} />
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-caption text-fg-2">
                <span className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-accent" /> {t("shell.nav.builds")}: {formatBytes(sums.builds)}</span>
                <span className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-sky-400" /> {t("legacy.sourcesCol")}: {formatBytes(sums.sources)}</span>
                <span className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-amber-400" /> {t("legacy.shadersCol")}: {formatBytes(sums.cache)}</span>
                <span className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-purple-400" /> {t("library.changes.previous")}: {formatBytes(sums.previous)}</span>
                <span className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-ok" /> {t("legacy.savesCol")}: {formatBytes(sums.saves)}</span>
              </div>
            </>
          )}
        </section>

        {/* Per-project Storage Cards */}
        {showFilter && (
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-3" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("legacy.searchProjects")}
              className="h-10 w-full rounded-xl border border-line bg-fill-1 pr-3 pl-9 text-body text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none"
            />
          </div>
        )}
        <section className="grid gap-4 md:grid-cols-2">
          {filteredProjects.map((row, idx) => {
            const cacheKey = `cache:${row.slug}`
            const prevKey = `previous:${row.slug}`
            const projectTotal = row.sources + row.builds + row.previous + row.cache + row.saves
            return (
              <article key={row.slug} className="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-fill-1 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lead font-semibold text-fg">{screenshot ? t("storage.projectLabel", { n: String(idx + 1) }) : row.label}</h2>
                    <p className="text-caption text-fg-3 tabular-nums">{formatBytes(projectTotal)} {t("storage.totalSuffix")}</p>
                  </div>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="secondary" onClick={() => open({ kind: "saves", repo: row.repo })}>
                      <Bookmark className="size-3.5" /> {t("dialogs.saves.tabs.label")}
                    </Button>
                    {!screenshot && (
                      <Button size="icon-sm" variant="ghost" aria-label={t("common.openFolder")} onClick={() => void run({ type: "open", what: "project_folder", repo: row.repo })}>
                        <FolderOpen />
                      </Button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-2 rounded-xl border border-line bg-fill-1 p-3 text-center">
                  {[
                    { k: t("legacy.sourcesCol"), v: row.sources },
                    { k: t("shell.nav.builds"), v: row.builds },
                    { k: t("library.changes.previous"), v: row.previous },
                    { k: t("legacy.shadersCol"), v: row.cache },
                    { k: t("dialogs.saves.tabs.label"), v: row.saves },
                  ].map((item) => (
                    <div key={item.k}>
                      <p className="text-caption font-semibold text-fg tabular-nums">{formatBytes(item.v)}</p>
                      <p className="text-[11px] text-fg-3">{item.k}</p>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <Button size="sm" variant="ghost" disabled={busy || scanning || row.previous === 0} onClick={() => void clear("previous", row.repo, prevKey)}>
                    <Trash2 /> {armed === prevKey ? t("legacy.confirmClearRollback") : t("legacy.clearRollback")}
                  </Button>
                  <Button size="sm" variant="ghost" disabled={busy || scanning || row.cache === 0} onClick={() => void clear("cache", row.repo, cacheKey)}>
                    <Trash2 /> {armed === cacheKey ? t("legacy.confirmClearCache") : t("library.activity.clearCache")}
                  </Button>
                </div>
              </article>
            )
          })}
          {view && filteredProjects.length === 0 && (
            <div className="col-span-full rounded-2xl border border-line bg-fill-1 p-8 text-center text-body text-fg-3">
              {t("legacy.noStorageProjects")}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
