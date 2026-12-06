import { useState } from "react"
import { toast } from "sonner"
import { Copy, FileText, FolderOpen, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Group, Row } from "@/components/ui/group"
import { Segmented } from "@/components/ui/segmented"
import { Switch } from "@/components/ui/switch"
import { formatBytes, useT } from "@/i18n"
import { pickFile } from "@/lib/api"
import { run, useStore } from "@/lib/store"

export function ModsGroups() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const mods = useStore((s) => s.snap)!.settings.mods
  const screenshot = useStore((s) => s.screenshot)
  const [removing, setRemoving] = useState<string | null>(null)
  const [runtime, setRuntime] = useState<string>("victory")
  if (!mods) return null

  const runtimes = mods.runtimes?.length
    ? mods.runtimes
    : [{ id: "victory", label: "VIctory-NVIDIA", folder: mods.folder, items: mods.items }]
  const active = runtimes.find((r) => r.id === runtime) ?? runtimes[0]

  const add = async () => {
    const path = await pickFile(t("settings.mods.pickTitle"), [{ name: t("settings.mods.filterName"), extensions: ["dll", "asi"] }])
    if (!path) return
    const file = await run<string>({ type: "mod_add", path, runtime: active.id })
    if (file) toast.success(t("settings.mods.added", { file }))
  }

  const sync = async () => {
    const count = await run<number>({ type: "mod_sync", runtime: active.id })
    if (count !== undefined) {
      toast.success(
        count > 0
          ? lang === "fr"
            ? `${count} mod(s) copiés vers ${active.label}.`
            : `${count} mod(s) copied to ${active.label}.`
          : lang === "fr"
            ? `Tous les mods sont déjà présents dans ${active.label}.`
            : `All mods are already present in ${active.label}.`,
      )
    }
  }

  return (
    <>
      <Group
        title={t("settings.mods.title")}
        description={t("settings.mods.description")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => void sync()}>
              <Copy /> {lang === "fr" ? "Sync ScriptHook / Mods" : "Sync mods"}
            </Button>
            <Button size="sm" onClick={() => void add()}>
              <Plus /> {t("settings.mods.add")}
            </Button>
          </div>
        }
      >
        {runtimes.length > 1 && (
          <Row label="Runtime">
            <Segmented
              label="Mods runtime"
              size="sm"
              value={active.id}
              options={runtimes.map((r) => ({ value: r.id, label: `${r.label} (${r.items.length})` }))}
              onChange={(v) => {
                setRuntime(v)
                setRemoving(null)
              }}
            />
          </Row>
        )}
        <Row label={t("settings.mods.folder")} hint={screenshot ? undefined : <span className="font-mono">{active.folder}</span>}>
          <Button size="sm" variant="ghost" onClick={() => void run({ type: "open", what: "mods", repo: active.id })}>
            <FolderOpen /> {t("common.openFolder")}
          </Button>
        </Row>
        {active.items.length === 0 && <Row label={<span className="text-fg-3">{t("settings.mods.empty")}</span>} />}
        {active.items.map((mod) => (
          <Row
            key={mod.entry}
            label={<span className="font-mono">{mod.file}</span>}
            hint={mod.on ? formatBytes(mod.bytes) : `${formatBytes(mod.bytes)} · ${t("settings.mods.offHint")}`}
          >
            {removing === mod.entry ? (
              <>
                <Button
                  size="sm"
                  variant="danger-solid"
                  onClick={async () => {
                    await run({ type: "mod_remove", entry: mod.entry, runtime: active.id }, t("settings.mods.removed", { file: mod.file }))
                    setRemoving(null)
                  }}
                >
                  <Trash2 /> {t("settings.mods.removeConfirm", { file: mod.file })}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setRemoving(null)}>
                  {t("settings.mods.keep")}
                </Button>
              </>
            ) : (
              <>
                <Button size="sm" variant="ghost" onClick={() => setRemoving(mod.entry)}>
                  {t("settings.mods.remove")}
                </Button>
                <Switch
                  checked={mod.on}
                  onCheckedChange={(on) => void run({ type: "mod_set_on", entry: mod.entry, on, runtime: active.id })}
                  aria-label={t("settings.mods.load", { file: mod.file })}
                />
              </>
            )}
          </Row>
        ))}
      </Group>
      <p className="px-1 text-secondary text-fg-3">{t("settings.mods.warning")}</p>

      <Group title={t("settings.mods.controlsTitle")} description={t("settings.mods.controlsDescription")}>
        <Row label={t("settings.mods.mnk")} hint={mods.bindings ? t("settings.mods.mnkHint") : `${t("settings.mods.mnkHint")} ${t("settings.mods.noBindings")}`}>
          <Button size="sm" variant="ghost" onClick={() => void run({ type: "open", what: "bindings" })}>
            <FileText /> {t("settings.mods.openBindings")}
          </Button>
        </Row>
      </Group>
    </>
  )
}
