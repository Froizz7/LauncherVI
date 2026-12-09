import { Bookmark, Check, Download, FolderOpen } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatBytes, formatSaveSlotTitle } from "@/lib/format"
import { useT, useLocale } from "@/i18n"
import { run } from "@/lib/store"
import { saveFile } from "@/lib/api"
import { cn } from "@/lib/utils"
import type { VictoryHomeView } from "@/lib/types"

// i18n-ignore: saves folder and archive name.
const VICTORY_SAVES_DIR = "%LOCALAPPDATA%\\victory\\data\\7952987A\\saves"
const VICTORY_SAVES_ZIP = "Victory-Saves.zip"

interface SavesTabProps {
  screenshot: boolean
  view: VictoryHomeView | null
  checkpointName: string | null
  setCheckpointName: React.Dispatch<React.SetStateAction<string | null>>
}

export function SavesTab({ screenshot, view, checkpointName, setCheckpointName }: SavesTabProps) {
  const lang = useLocale() === "fr" ? "fr" : "en"; const t = useT()

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-fill-1 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="flex items-center gap-2 text-body font-semibold text-fg">
            <Bookmark className="size-4 text-accent-fg" /> {t("legacy.buildTabSaves")}
          </span>
          <p className="mt-0.5 font-mono text-caption text-fg-3" data-selectable>
            {screenshot ? t("legacy.hiddenInScreenshot") : view?.saves_dir ?? VICTORY_SAVES_DIR}
          </p>
        </div>
        {!screenshot && (
          <div className="flex flex-wrap gap-2">
            {view?.saves_dir && (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setCheckpointName((cur) => (cur == null ? "" : null))}
                >
                  <Bookmark /> {t("saves.checkpointHereBtn")}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    const path = await saveFile(t("build.saves.exportTitle"), VICTORY_SAVES_ZIP, [{ name: "ZIP archive", extensions: ["zip"] }])
                    if (path && view.saves_dir) void run({ type: "export_save", source: view.saves_dir, path }, t("legacy.savedToast"))
                  }}
                >
                  <Download /> {t("common.export")}
                </Button>
              </>
            )}
            <Button size="sm" variant="primary" onClick={() => void run({ type: "open", what: "victory_saves" })}>
              <FolderOpen /> {t("common.openFolder")}
            </Button>
          </div>
        )}
      </div>

      {checkpointName != null && view?.saves_dir && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!checkpointName.trim()) return
            const ok = await run({ type: "checkpoint", name: checkpointName, source: view.saves_dir! }, t("legacy.savedToast"))
            if (ok !== undefined) setCheckpointName(null)
          }}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-fill-1 p-3"
        >
          <Input
            autoFocus
            value={checkpointName}
            onChange={(e) => setCheckpointName(e.target.value)}
            placeholder={t("legacy.checkpointNameShortPlaceholder")}
            className="h-8 min-w-[220px] flex-1 text-secondary"
          />
          <Button type="submit" size="sm" variant="primary" disabled={!checkpointName.trim()}>
            <Check /> {t("common.save")}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setCheckpointName(null)}>
            {t("common.cancel")}
          </Button>
        </form>
      )}

      {!view || view.save_slots.length === 0 ? (
        <p className="py-6 text-center text-body text-fg-3">{t("legacy.noBuildSaves")}</p>
      ) : (
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-fill-1">
          {view.save_slots.map((slot, i) => (
            <div key={slot.path} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-body font-medium text-fg">
                    {screenshot ? t("build.saves.saveSlot", { n: String(i + 1).padStart(2, "0") }) : formatSaveSlotTitle(slot, lang)}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase",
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
                <p className="mt-0.5 truncate font-mono text-caption text-fg-3" data-selectable>
                  {screenshot ? t("legacy.hiddenInScreenshot") : slot.path}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-caption text-fg-2 tabular-nums">
                  {[slot.modified_text, formatBytes(slot.size)].filter(Boolean).join(" · ")}
                </span>
                {!screenshot && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void run({ type: "open", what: "save_slot", repo: slot.path })}
                  >
                    <FolderOpen /> {t("common.openFolder")}
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
