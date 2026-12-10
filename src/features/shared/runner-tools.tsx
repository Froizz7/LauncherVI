import { Download, Trash2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Select } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { useT } from "@/i18n"
import { act } from "@/lib/api"
import { allProjects, run, useStore } from "@/lib/store"
import type { ModEntry } from "@/lib/types"

/**
 * The runner tools of one runtime, installed into its mods folder: ScriptHook VI (the mod
 * bridge), MFG Unlocker, World Smith Trainer VI, and Darner's own download commands. Each
 * one is a mod after that: it is switched on or off in the mod list.
 */
export function RunnerTools({ runtime, items }: { runtime: string; items: ModEntry[] }) {
  const t = useT()
  const snap = useStore((s) => s.snap)!
  const darnerProjects = allProjects(snap).filter((p) => p.installed && p.is_darner)
  const [darnerRepo, setDarnerRepo] = useState("")
  const [toolBusy, setToolBusy] = useState<string | null>(null)
  const darner = darnerProjects.find((p) => p.repo === darnerRepo) ?? darnerProjects[0]

  const toolEntry = (dll: string) => items.find((m) => m.file.toLowerCase() === dll)?.entry
  const installTool = async (tool: "scripthook-vi" | "mfg-unlocker" | "worldsmith-trainer") => {
    setToolBusy(tool)
    try {
      const res = await act<{ tag: string }>({ type: "install_runner_tool", tool, runtime })
      if (res?.tag) toast.success(t("settings.mods.toolInstalled", { tag: res.tag }))
    } catch (e) {
      toast.error(String(e))
    } finally {
      setToolBusy(null)
    }
  }

  return (
    <div className="space-y-3">
      {(
        [
          ["scripthook-vi", "ScriptHookVI.dll", t("settings.mods.scripthook"), t("settings.mods.scripthookHint")],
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
              <Button size="sm" variant="ghost" onClick={() => void run({ type: "mod_remove", entry, runtime })}>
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
    </div>
  )
}
