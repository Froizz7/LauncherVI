import { FolderOpen, HardDrive, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatBytes } from "@/lib/format"
import { useT } from "@/i18n"
import type { VictoryHomeView } from "@/lib/types"

interface DataTabProps {
  screenshot: boolean
  busy: boolean
  view: VictoryHomeView | null
  armedCache: boolean
  clearCache: () => Promise<void>
  sortedFolders: VictoryHomeView["folders"]
  openVictoryFolder: (id: string) => void
}

export function DataTab({ screenshot, busy, view, armedCache, clearCache, sortedFolders, openVictoryFolder }: DataTabProps) {
  const t = useT()

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-fill-1 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="flex items-center gap-2 text-body font-semibold text-fg">
            <HardDrive className="size-4 text-accent-fg" /> {t("legacy.buildTabData")}
          </span>
          <p className="mt-0.5 text-caption text-fg-3">{t("legacy.clearVictoryCacheHint")}</p>
        </div>
        <Button
          size="sm"
          variant={armedCache ? "danger" : "secondary"}
          disabled={busy || !view || view.cache_bytes === 0}
          onClick={() => void clearCache()}
        >
          <Trash2 /> {armedCache ? t("legacy.confirmClearVictoryCacheBtn") : t("legacy.clearVictoryCacheBtn")} ({formatBytes(view?.cache_bytes ?? 0)})
        </Button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {sortedFolders.map((folder) => (
          <div key={folder.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-fill-1 p-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-body font-semibold text-fg">{folder.id}</span>
                <span className="text-caption font-semibold text-fg-2 tabular-nums">{formatBytes(folder.size)}</span>
              </div>
              <p className="mt-0.5 truncate font-mono text-caption text-fg-3" data-selectable>
                {screenshot ? t("legacy.hiddenInScreenshot") : folder.path}
              </p>
            </div>
            {!screenshot && folder.exists && (
              <Button size="sm" variant="secondary" onClick={() => openVictoryFolder(folder.id)}>
                <FolderOpen /> {t("common.openFolder")}
              </Button>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
