import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Group, Row } from "@/components/ui/group"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { act } from "@/lib/api"
import { useT } from "@/i18n"
import { run, useStore } from "@/lib/store"
import type { Project } from "@/lib/types"
import {
  flatEntries,
  LARP_CARD_BUDGET,
  LARP_MENU_BUDGET,
  LARP_MENU_SETTINGS,
  putFlat,
  type LarpMenuSetting,
} from "./larp-menu-settings"

interface MonitorsView {
  monitors: { name: string; x: number; y: number; width: number; height: number; primary: boolean; hdr: boolean; peak_nits: number | null; sdr_nits: number | null }[]
  saved: string | null
}

/**
 * The game's own settings, as Americas Launcher 3.0.6 shows them: HDR10 output and the display it
 * opens on, the frame-rate cap and package stream budget (options.ini), the GPU memory budget and
 * the F10 menu's keys (menu_style.ini), and the HDR peak / paper-white overrides (launch switches).
 */
export function LarpGameSettings({ project }: { project: Project }) {
  const t = useT()
  const snapp = useStore((s) => s.snap)
  const [menu, setMenu] = useState("")
  const [menuDirty, setMenuDirty] = useState("")
  const [options, setOptions] = useState("")
  const [optionsDirty, setOptionsDirty] = useState("")
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)

  const switches = project.launch.switches ?? snapp?.settings.extra_env ?? ""

  useEffect(() => {
    let alive = true
    void (async () => {
      const read = async (name: string) => {
        try {
          const res = await act<{ text: string }>({ type: "read_larp_file", repo: project.repo, name })
          return res.text
        } catch {
          return ""
        }
      }
      const [style, opts] = await Promise.all([read("menu_style.ini"), read("options.ini")])
      if (!alive) return
      setMenu(style)
      setMenuDirty(style)
      setOptions(opts)
      setOptionsDirty(opts)
      setLoaded(true)
    })()
    return () => {
      alive = false
    }
  }, [project.repo, project.installed])

  const menuMap = useMemo(() => flatEntries(menuDirty), [menuDirty])
  const optionsMap = useMemo(() => flatEntries(optionsDirty), [optionsDirty])
  const menuRows = LARP_MENU_SETTINGS.filter((s) => !s.file)
  const optionRows = LARP_MENU_SETTINGS.filter((s) => s.file === "options.ini")
  const dirty = menuDirty !== menu || optionsDirty !== options

  const save = async () => {
    setSaving(true)
    try {
      if (menuDirty !== menu) await act({ type: "write_larp_file", repo: project.repo, name: "menu_style.ini", text: menuDirty })
      if (optionsDirty !== options) await act({ type: "write_larp_file", repo: project.repo, name: "options.ini", text: optionsDirty })
      setMenu(menuDirty)
      setOptions(optionsDirty)
      toast.success(t("larp.fileSaved"))
    } catch (error) {
      toast.error(String(error))
    } finally {
      setSaving(false)
    }
  }

  const setSwitch = (key: string, value: string | null) => {
    const current = project.launch.switches ?? ""
    const lines = current.split(/\r?\n/).filter((line) => {
      const idx = line.indexOf("=")
      return idx <= 0 || line.slice(0, idx).trim() !== key
    })
    if (value !== null) lines.push(`${key}=${value}`)
    void run({ type: "set_project_switches", repo: project.repo, value: lines.filter((l) => l.trim()).join("\n") || null })
  }

  const pick = (setting: LarpMenuSetting, value: string) => {
    const text = putFlat(setting.file ? optionsDirty : menuDirty, setting.key, value === "default" ? null : value)
    if (setting.file) setOptionsDirty(text)
    else setMenuDirty(text)
  }

  if (!loaded) return null

  return (
    <div className="space-y-5">
      <Group title={t("larp.hdrGroup")} description={t("larp.hdrGroupDesc")}>
        <Row label={t("larp.hdr")} hint={t("larp.hdrHint")}>
          <Switch
            checked={(project.launch.switches ?? "").includes("LARP_HDR=1") || (snapp?.settings.extra_env ?? "").includes("LARP_HDR=1")}
            onCheckedChange={(on) => setSwitch("LARP_HDR", on ? "1" : null)}
            aria-label={t("larp.hdr")}
          />
        </Row>
        <GameMonitorRow />
        <Row label={t("larp.peakNits")} hint={t("larp.peakNitsHint")}>
          <NumField
            value={readSwitch(switches, "DARNER_HDR_MAX_NITS")}
            min={200}
            max={10000}
            onSave={(v) => setSwitch("DARNER_HDR_MAX_NITS", v)}
            label={t("larp.peakNits")}
          />
        </Row>
        <Row label={t("larp.paperWhite")} hint={t("larp.paperWhiteHint")}>
          <NumField
            value={readSwitch(switches, "DARNER_HDR_PAPER_WHITE")}
            min={80}
            max={500}
            onSave={(v) => setSwitch("DARNER_HDR_PAPER_WHITE", v)}
            label={t("larp.paperWhite")}
          />
        </Row>
      </Group>

      <Group title={t("larp.limitsGroup")} description={t("larp.limitsGroupDesc")}>
        {optionRows.map((s) => (
          <MenuRow key={s.key} setting={s} map={optionsMap} onPick={pick} />
        ))}
      </Group>

      <Group title={t("larp.menuGroup")} description={t("larp.menuGroupDesc")}>
        {menuRows.map((s) => (
          <MenuRow key={s.key} setting={s} map={menuMap} onPick={pick} />
        ))}
        <MenuRow setting={LARP_MENU_BUDGET} map={menuMap} onPick={pick} />
        <Row label={t("larp.menu.cardBudget")} hint={t("larp.menu.cardBudgetHint")}>
          <NumField
            value={menuMap.get(LARP_CARD_BUDGET.key) ?? null}
            min={LARP_CARD_BUDGET.min}
            max={LARP_CARD_BUDGET.max}
            onSave={(v) => setMenuDirty((cur) => putFlat(cur, LARP_CARD_BUDGET.key, v))}
            label={t("larp.menu.cardBudget")}
          />
        </Row>
      </Group>

      <div className="flex items-center gap-2">
        <Button size="sm" variant="primary" disabled={!dirty || saving} onClick={() => void save()}>
          {t("common.save")}
        </Button>
        {dirty && (
          <Button size="sm" variant="ghost" disabled={saving} onClick={() => { setMenuDirty(menu); setOptionsDirty(options) }}>
            {t("common.cancel")}
          </Button>
        )}
      </div>
    </div>
  )
}

function MenuRow({
  setting,
  map,
  onPick,
}: {
  setting: LarpMenuSetting
  map: Map<string, string>
  onPick: (setting: LarpMenuSetting, value: string) => void
}) {
  const t = useT()
  // i18n-ignore: allowed values stored in the file.
  const stored = map.get(setting.key) ?? "default"
  const text = (value: string) => {
    if (value === "default") return t("larp.menu.default")
    const key = setting.text?.[value]
    return key ? t(key) : value
  }
  return (
    <Row label={t(setting.label)} hint={t(setting.hint)}>
      <Select
        label={t(setting.label)}
        value={stored}
        options={Array.from(new Set(["default", ...setting.values])).map((value) => ({ value, label: text(value) }))}
        onChange={(value) => onPick(setting, value)}
        className="h-8 w-60"
      />
    </Row>
  )
}

function NumField({ value, min, max, onSave, label }: { value: string | null; min: number; max: number; onSave: (v: string | null) => void; label: string }) {
  const t = useT()
  const [text, setText] = useState(value ?? "")
  useEffect(() => setText(value ?? ""), [value])
  const commit = () => {
    const raw = text.trim()
    if (!raw) return onSave(null)
    const num = Number(raw)
    if (!Number.isFinite(num) || num < min || num > max) {
      toast.error(t("larp.rangeError", { min, max }))
      setText(value ?? "")
      return
    }
    onSave(String(Math.round(num)))
  }
  return (
    <div className="flex items-center gap-2">
      <Input
        value={text}
        inputMode="numeric"
        placeholder={t("larp.auto")}
        aria-label={label}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && commit()}
        className="h-8 w-32 font-mono text-caption"
      />
      <Button size="sm" variant="ghost" onClick={() => { setText(""); onSave(null) }}>
        {t("larp.auto")}
      </Button>
    </div>
  )
}

function GameMonitorRow() {
  const t = useT()
  const [monitors, setMonitors] = useState<MonitorsView["monitors"]>([])
  const [chosen, setChosen] = useState("")
  useEffect(() => {
    act<MonitorsView>({ type: "game_monitors" })
      .then((view) => {
        setMonitors(view.monitors)
        setChosen(view.saved ?? "")
      })
      .catch(() => setMonitors([]))
  }, [])
  if (monitors.length === 0) return null
  const selected = monitors.find((m) => `${m.x},${m.y}` === chosen)
  const hint = selected
    ? selected.hdr
      ? t("larp.monitorHdr", { peak: selected.peak_nits ?? "?", white: selected.sdr_nits ?? "?" })
      : t("larp.monitorSdr")
    : t("larp.monitorHint")
  return (
    <Row label={t("larp.monitor")} hint={hint}>
      <Select
        label={t("larp.monitor")}
        value={chosen}
        options={monitors.map((m) => ({ value: `${m.x},${m.y}`, label: `${m.name}${m.primary ? " - 1" : ""} - ${m.width}x${m.height}` }))}
        onChange={(v) => {
          setChosen(v)
          const [x, y] = v.split(",").map(Number)
          void run({ type: "move_game_to_monitor", x, y })
        }}
        className="h-8 w-60"
      />
    </Row>
  )
}

function readSwitch(text: string, key: string): string | null {
  for (const line of text.split(/\r?\n/)) {
    const idx = line.indexOf("=")
    if (idx > 0 && line.slice(0, idx).trim() === key) return line.slice(idx + 1).trim()
  }
  return null
}
