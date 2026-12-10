import { useEffect, useState } from "react"
import { toast } from "sonner"
import { AlertTriangle, ArrowDown, ArrowUp, Copy, Download, FolderOpen, GripVertical, Plus, RefreshCw, SlidersHorizontal, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Group, Row } from "@/components/ui/group"
import { Input } from "@/components/ui/input"
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu"
import { Segmented } from "@/components/ui/segmented"
import { Select } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { formatBytes, type Key, useT } from "@/i18n"
import { act, pickFile } from "@/lib/api"
import { allProjects, run, useStore } from "@/lib/store"

const MOD_CFG_SCHEMAS: Record<string, { id: string; titleKey: Key; fields: { key: string; labelKey: Key; def: string }[] }> = {
  "scripthook_vi_trainer.dll": {
    id: "scripthook-vi-trainer",
    titleKey: "modsConfig.trainerTitle",
    fields: [
      { key: "open_key", labelKey: "modsConfig.menuKey", def: "F4" },
      { key: "noclip_speed", labelKey: "modsConfig.noclipSpeed", def: "1.5" },
      { key: "appearance.fov", labelKey: "modsConfig.fov", def: "75" },
      { key: "appearance.preset", labelKey: "modsConfig.preset", def: "0" },
      { key: "feat.tp.noclip", labelKey: "modsConfig.noclipStart", def: "0" },
    ],
  },
  "g920_wheel.dll": {
    id: "g920-wheel",
    titleKey: "modsConfig.wheelTitle",
    fields: [
      { key: "rotation_deg", labelKey: "modsConfig.rotation", def: "900" },
      { key: "deadzone", labelKey: "modsConfig.deadzone", def: "0.02" },
      { key: "linearity", labelKey: "modsConfig.linearity", def: "1.15" },
      { key: "ffb_gain", labelKey: "modsConfig.ffbGain", def: "0.75" },
      { key: "gta6_steer_scale", labelKey: "modsConfig.steerScale", def: "1.0" },
    ],
  },
  "chaos_mod_menu.dll": {
    id: "chaos-mod-menu",
    titleKey: "modsConfig.chaosTitle",
    fields: [
      { key: "open_key", labelKey: "modsConfig.menuKey", def: "F11" },
      { key: "auto_chaos", labelKey: "modsConfig.autoChaos", def: "0" },
      { key: "chaos_interval_secs", labelKey: "modsConfig.interval", def: "30" },
    ],
  },
  "spotify_radio.dll": {
    id: "spotify-radio",
    titleKey: "modsConfig.spotifyTitle",
    fields: [{ key: "radio_slot_index", labelKey: "modsConfig.radioSlot", def: "12" }],
  },
  "crosshair_hud.dll": {
    id: "crosshair-hud",
    titleKey: "modsConfig.crosshairTitle",
    fields: [
      { key: "toggle_key", labelKey: "modsConfig.toggleKey", def: "F3" },
      { key: "size", labelKey: "modsConfig.size", def: "6" },
      { key: "style", labelKey: "modsConfig.style", def: "dot" },
    ],
  },
}

export function ModsGroups() {
  const t = useT()
  const text = (key: Key) => (t as (key: string) => string)(key)
  const mods = useStore((s) => s.snap)!.settings.mods
  const screenshot = useStore((s) => s.screenshot)
  const [removing, setRemoving] = useState<string | null>(null)
  const [runtime, setRuntime] = useState<string>("victory")
  const [dragging, setDragging] = useState<string | null>(null)
  const [editingMod, setEditingMod] = useState<string | null>(null)
  const [cfgDraft, setCfgDraft] = useState<Record<string, string>>({})
  const snap = useStore((s) => s.snap)!
  const darnerProjects = allProjects(snap).filter((p) => p.installed && p.is_darner)
  const [darnerRepo, setDarnerRepo] = useState("")
  const [toolBusy, setToolBusy] = useState<string | null>(null)
  const darner = darnerProjects.find((p) => p.repo === darnerRepo) ?? darnerProjects[0]

  useEffect(() => {
    if (!editingMod) return
    const schema = MOD_CFG_SCHEMAS[editingMod.toLowerCase()]
    if (!schema) return
    void act<Record<string, string>>({ type: "get_mod_config", mod_id: schema.id, runtime })
      .then((loaded) => {
        const merged: Record<string, string> = {}
        for (const f of schema.fields) merged[f.key] = loaded[f.key] ?? f.def
        setCfgDraft(merged)
      })
      .catch(() => undefined)
  }, [editingMod, runtime])

  if (!mods) return null

  const runtimes = mods.runtimes?.length
    ? mods.runtimes
    : [{ id: "victory", label: "VIctory-NVIDIA", folder: mods.folder, items: mods.items }]
  const active = runtimes.find((r) => r.id === runtime) ?? runtimes[0]

  const reorder = (fromFile: string, toFile: string) => {
    if (fromFile === toFile) return
    const list = active.items.map((m) => m.file)
    const fromIdx = list.indexOf(fromFile)
    const toIdx = list.indexOf(toFile)
    if (fromIdx < 0 || toIdx < 0) return
    const next = [...list]
    const [moved] = next.splice(fromIdx, 1)
    next.splice(toIdx, 0, moved)
    void run({ type: "set_mod_order", order: next })
  }

  const moveBy = (file: string, delta: -1 | 1) => {
    const list = active.items.map((m) => m.file)
    const idx = list.indexOf(file)
    const target = idx + delta
    if (idx < 0 || target < 0 || target >= list.length) return
    reorder(file, list[target])
  }

  const add = async () => {
    const path = await pickFile(t("settings.mods.pickTitle"), [{ name: t("settings.mods.filterName"), extensions: ["dll", "asi", "zip", "7z", "rar"] }])
    if (!path) return
    const file = await run<string>({ type: "mod_add", path, runtime: active.id })
    if (file) toast.success(t("settings.mods.added", { file }))
  }

  const copyTo = async (toRuntime: { id: string; label: string }) => {
    const count = await run<number>({ type: "mod_copy_to", from: active.id, to: toRuntime.id })
    if (count !== undefined) {
      toast.success(
        count > 0
          ? t("mods.copiedToast", { count: String(count), from: active.label, to: toRuntime.label })
          : t("mods.alreadyToast", { from: active.label, to: toRuntime.label }),
      )
    }
  }

  const toolEntry = (dll: string) => active.items.find((m) => m.file.toLowerCase() === dll)?.entry
  const installTool = async (tool: "mfg-unlocker" | "worldsmith-trainer") => {
    setToolBusy(tool)
    try {
      const res = await run<{ tag: string }>({ type: "install_runner_tool", tool, runtime: active.id })
      if (res?.tag) toast.success(t("settings.mods.toolInstalled", { tag: res.tag }))
    } finally {
      setToolBusy(null)
    }
  }

  return (
    <>
      <Group
        title={t("settings.mods.title")}
        description={t("settings.mods.description")}
      >
        {runtimes.length > 1 && (
          <Row label={t("settings.developer.runtime.title")}>
            <Segmented
              label={t("mods.runtimeLabel")}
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
        <Row stacked label={t("settings.mods.folder")} hint={screenshot ? undefined : <span className="font-mono break-all" data-selectable>{active.folder}</span>}>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="ghost" onClick={() => void useStore.getState().refresh()} aria-label={t("common.refresh")}>
              <RefreshCw /> {t("common.refresh")}
            </Button>
            {runtimes.some((r) => r.id !== active.id) && (
              <Menu>
                <MenuTrigger asChild>
                  <Button size="sm" variant="secondary" disabled={active.items.length === 0}>
                    <Copy /> {t("mods.copyTo")}
                  </Button>
                </MenuTrigger>
                <MenuContent>
                  {runtimes
                    .filter((r) => r.id !== active.id)
                    .map((r) => (
                      <MenuItem key={r.id} onSelect={() => void copyTo(r)}>
                        {r.label}
                      </MenuItem>
                    ))}
                </MenuContent>
              </Menu>
            )}
            <Button size="sm" onClick={() => void add()}>
              <Plus /> {t("settings.mods.add")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void run({ type: "open", what: "mods", repo: active.id })}>
              <FolderOpen /> {t("common.openFolder")}
            </Button>
          </div>
        </Row>
        {active.items.length === 0 && <Row label={<span className="text-fg-3">{t("settings.mods.empty")}</span>} />}
        {mods.conflicts && (mods.conflicts.scripthook_warning || mods.conflicts.file_conflicts.length > 0) && (
          <Row
            label={
              <span className="flex items-center gap-1.5 text-amber-400">
                <AlertTriangle className="size-4 shrink-0" />
                {t("mods.conflictsTitle")}
              </span>
            }
            hint={
              <div className="space-y-1 text-amber-200/80">
                {mods.conflicts.scripthook_warning && <div>{mods.conflicts.scripthook_warning}</div>}
                {mods.conflicts.file_conflicts.map((c) => (
                  <div key={c.file}>
                    <span className="font-mono">{c.file}</span> ({c.mods.join(" vs ")}) →{" "}
                    <strong>{c.winner}</strong> {t("mods.wins")}
                  </div>
                ))}
              </div>
            }
          />
        )}
        {active.items.map((mod, idx) => (
          <div
            key={mod.entry}
            draggable
            onDragStart={() => setDragging(mod.file)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragging) reorder(dragging, mod.file)
              setDragging(null)
            }}
            onDragEnd={() => setDragging(null)}
            className={dragging === mod.file ? "opacity-50" : undefined}
          >
            <Row
              label={
                <span className="inline-flex items-center gap-2">
                  <GripVertical className="size-3.5 cursor-grab text-fg-3" />
                  <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-fg-2">#{idx + 1}</span>
                  <span className="font-mono">{mod.file}</span>
                </span>
              }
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
                  <Button size="sm" variant="ghost" disabled={idx === 0} onClick={() => moveBy(mod.file, -1)} aria-label={t("shell.bulk.moveUp")}>
                    <ArrowUp className="size-3.5" />
                  </Button>
                  <Button size="sm" variant="ghost" disabled={idx === active.items.length - 1} onClick={() => moveBy(mod.file, 1)} aria-label={t("shell.bulk.moveDown")}>
                    <ArrowDown className="size-3.5" />
                  </Button>
                  {MOD_CFG_SCHEMAS[mod.file.toLowerCase()] && (
                    <Button
                      size="sm"
                      variant={editingMod === mod.file ? "secondary" : "ghost"}
                      onClick={() => setEditingMod(editingMod === mod.file ? null : mod.file)}
                    >
                      <SlidersHorizontal className="size-3.5" /> {t("mods.config")}
                    </Button>
                  )}
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={t("settings.mods.remove")}
                    title={t("settings.mods.remove")}
                    onClick={() => setRemoving(mod.entry)}
                  >
                    <Trash2 className="size-3.5 text-rose-400" />
                  </Button>
                  <Switch
                    checked={mod.on}
                    onCheckedChange={(on) => void run({ type: "mod_set_on", entry: mod.entry, on, runtime: active.id })}
                    aria-label={t("settings.mods.load", { file: mod.file })}
                  />
                </>
              )}
            </Row>
          </div>
        ))}
      </Group>
      <Group title={t("settings.mods.toolsTitle")} description={t("settings.mods.toolsDescription")}>
        {(
          [
            ["mfg-unlocker", "mfgunlocker.dll", t("settings.mods.mfg"), t("settings.mods.mfgHint")],
            ["worldsmith-trainer", "worldsmith.dll", t("settings.mods.worldsmith"), t("settings.mods.worldsmithHint")],
          ] as const
        ).map(([tool, dll, title, hint]) => {
          const entry = toolEntry(dll)
          return (
            <Row key={tool} label={title} hint={hint}>
              {entry ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void run({ type: "mod_remove", entry, runtime: active.id }, t("settings.mods.removed", { file: dll }))}
                >
                  <Trash2 /> {t("settings.mods.remove")}
                </Button>
              ) : (
                <Button size="sm" variant="secondary" disabled={toolBusy !== null} onClick={() => void installTool(tool)}>
                  {toolBusy === tool ? <Spinner /> : <Download />} {t("common.install")}
                </Button>
              )}
            </Row>
          )
        })}
        <Row stacked label={t("settings.mods.darnerTools")} hint={t("settings.mods.darnerToolsHint")}>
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
        </Row>
      </Group>
      {editingMod && MOD_CFG_SCHEMAS[editingMod.toLowerCase()] && (
        <Group
          title={text(MOD_CFG_SCHEMAS[editingMod.toLowerCase()].titleKey)}
          description={t("modsConfig.description")}
        >
          {MOD_CFG_SCHEMAS[editingMod.toLowerCase()].fields.map((f) => (
            <Row key={f.key} label={text(f.labelKey)} hint={f.key}>
              <Input
                value={cfgDraft[f.key] ?? f.def}
                onChange={(e) => setCfgDraft((prev) => ({ ...prev, [f.key]: e.target.value }))}
                className="h-8 w-44 font-mono text-caption"
              />
            </Row>
          ))}
          <Row label="">
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setEditingMod(null)}>
                {t("common.close")}
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={async () => {
                  const schema = MOD_CFG_SCHEMAS[editingMod.toLowerCase()]
                  await act({ type: "set_mod_config", mod_id: schema.id, values: cfgDraft, runtime })
                  toast.success(t("modsConfig.savedToast", { id: schema.id, runtime: active.id }))
                  setEditingMod(null)
                }}
              >
                {t("common.save")}
              </Button>
            </div>
          </Row>
        </Group>
      )}
      <p className="px-1 text-secondary text-fg-3">{t("settings.mods.warning")}</p>
    </>
  )
}
