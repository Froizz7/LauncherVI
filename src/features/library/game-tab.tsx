import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { Segmented } from "@/components/ui/segmented"
import { Spinner } from "@/components/ui/spinner"
import { useT } from "@/i18n"
import { act } from "@/lib/api"
import { run, useStore } from "@/lib/store"
import type { VictoryHomeView } from "@/lib/types"
import { DEFAULT_BINDINGS_INI, parseIniEntries, upsertKey } from "@/features/build/ini"
import { BindingsTab } from "@/features/build/sections/bindings-tab"
import { SettingsTab } from "@/features/build/sections/settings-tab"
import { LarpGameSettings } from "@/features/library/larp-game-settings"
import { useBindCapture } from "@/features/build/use-bind-capture"
import { DARNER_ONLY_SPECS, LARP_ONLY_SPECS, VICTORY_SETTING_SPECS } from "@/features/build/victory-specs"

// The game's own files, edited from the launcher (inspect_victory_home, save_victory_settings,
// save_victory_bindings in src-tauri): its settings (settings.ini for Larp, darner-settings.txt,
// victory-settings.txt), and its keyboard and mouse bindings (bindings.ini).
type GameTabId = "settings" | "bindings"

export function GameTab({ repo, chromeless = false }: { repo: string; chromeless?: boolean }) {
  const t = useT()
  const project = useStore((s) => {
    const snap = s.snap
    if (!snap) return null
    return [...snap.list.items, ...snap.custom].find((p) => p.repo === repo) ?? null
  })
  const screenshot = useStore((s) => s.screenshot)
  const busy = useStore((s) => s.snap?.job.running ?? false)
  const [tab, setTab] = useState<GameTabId>("settings")
  const [view, setView] = useState<VictoryHomeView | null>(null)
  const [draftSettings, setDraftSettings] = useState("")
  const [draftBindings, setDraftBindings] = useState("")
  const [rawMode, setRawMode] = useState(false)
  const [rawBindings, setRawBindings] = useState(false)
  const [newKey, setNewKey] = useState("")
  const [newVal, setNewVal] = useState("")
  const [savingSettings, setSavingSettings] = useState(false)
  const [savingBindings, setSavingBindings] = useState(false)
  const [armedReset, setArmedReset] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const next = await act<VictoryHomeView>({ type: "inspect_victory_home" })
      setView(next)
      setDraftSettings(next.settings_text)
      setDraftBindings(next.bindings_text)
    } catch (e) {
      toast.error(String(e))
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh, repo, busy])

  const entries = useMemo(() => parseIniEntries(draftSettings), [draftSettings])
  const bindingEntries = useMemo(() => parseIniEntries(draftBindings), [draftBindings])
  const sensitivityEntry = useMemo(
    () => bindingEntries.find((e) => e.key.toLowerCase() === "sensitivity") ?? null,
    [bindingEntries],
  )
  const keyBindingEntries = useMemo(
    () => bindingEntries.filter((e) => e.key.toLowerCase() !== "sensitivity"),
    [bindingEntries],
  )
  const [capturingBind, setCapturingBind] = useBindCapture(keyBindingEntries, setDraftBindings)
  const mnkEnabled = useMemo(() => entries.some((e) => e.key === "VICTORY_MNK" && e.value === "1"), [entries])
  const dirty = view ? draftSettings !== view.settings_text : false
  const dirtyBindings = view ? draftBindings !== view.bindings_text : false

  const saveSettings = async (overrideText?: string) => {
    setSavingSettings(true)
    const res = await run({ type: "save_victory_settings", text: overrideText ?? draftSettings }, t("legacy.savedToast"))
    setSavingSettings(false)
    if (res !== undefined) void refresh()
  }

  const toggleMnk = async (next: boolean) => {
    const updated = upsertKey(draftSettings, "VICTORY_MNK", next ? "1" : "0")
    setDraftSettings(updated)
    await saveSettings(updated)
  }

  const saveBindings = async (overrideText?: string) => {
    setSavingBindings(true)
    const res = await run({ type: "save_victory_bindings", text: overrideText ?? draftBindings }, t("legacy.savedToast"))
    setSavingBindings(false)
    if (res !== undefined) void refresh()
  }

  const applyBindingPreset = (map: Record<string, string>) => {
    setDraftBindings((cur) => {
      let next = cur.trim() ? cur : DEFAULT_BINDINGS_INI
      for (const [key, val] of Object.entries(map)) next = upsertKey(next, key, val, true)
      return next
    })
  }

  const resetSettings = async () => {
    if (!armedReset) {
      setArmedReset(true)
      return
    }
    setArmedReset(false)
    const res = await run({ type: "reset_victory_settings" }, t("system.resetVictorySettingsDone"))
    if (res !== undefined) void refresh()
  }

  const isDarnerSettings = Boolean(view?.settings_path.toLowerCase().endsWith("darner-settings.txt"))
  const isLarpSettings = Boolean(view?.settings_path.toLowerCase().endsWith("settings.ini"))
  // A Larp build keeps the HDR, options.ini and F10 menu settings even when the file the game
  // handed back is not settings.ini, so the panel follows the build as well as the file.
  const isLarpGame = isLarpSettings || Boolean(project?.is_larp)
  const settingsFileName = isDarnerSettings ? "darner-settings.txt" : isLarpSettings ? "settings.ini" : "victory-settings.txt"
  // i18n-ignore: setting key names.
  const knownKeys = useMemo(() => {
    const base = Object.keys(VICTORY_SETTING_SPECS).map((k) =>
      isDarnerSettings ? `DARNER_${k.slice("VICTORY_".length)}` : isLarpSettings ? `LARP_${k.slice("VICTORY_".length)}` : k,
    )
    const extra = isDarnerSettings
      ? Object.keys(DARNER_ONLY_SPECS)
      : isLarpSettings
        ? Object.keys(LARP_ONLY_SPECS)
        : []
    return Array.from(new Set([...extra, ...base]))
  }, [isDarnerSettings, isLarpSettings])

  if (!view) {
    return (
      <div className="flex items-center gap-2 py-8 text-secondary text-fg-3">
        <Spinner /> {t("legacy.scanning")}
      </div>
    )
  }

  return (
    <div className="max-w-[1080px] space-y-5">
      {(!chromeless || tab === "bindings") && (
        <Segmented
          label={t("build.sections")}
          size="sm"
          value={tab}
          options={[
            { value: "settings", label: t("library.tabs.game") },
            { value: "bindings", label: t("legacy.buildTabBindings") },
          ]}
          onChange={(v) => setTab(v as GameTabId)}
        />
      )}
      {tab === "settings" ? (
        <div className="space-y-6">
          <SettingsTab
            screenshot={screenshot}
            busy={busy}
            view={view}
            draftSettings={draftSettings}
            setDraftSettings={setDraftSettings}
            rawMode={rawMode}
            setRawMode={setRawMode}
            savingSettings={savingSettings}
            armedReset={armedReset}
            setArmedReset={setArmedReset}
            resetSettings={resetSettings}
            dirty={dirty}
            saveSettings={saveSettings}
            entries={entries}
            newKey={newKey}
            setNewKey={setNewKey}
            newVal={newVal}
            setNewVal={setNewVal}
            knownKeys={knownKeys}
            settingsFileName={settingsFileName}
            isDarnerSettings={isDarnerSettings}
            isLarpSettings={isLarpSettings}
          />
          {isLarpGame && project && <LarpGameSettings project={project} />}
        </div>
      ) : (
        <BindingsTab
          screenshot={screenshot}
          view={view}
          draftBindings={draftBindings}
          setDraftBindings={setDraftBindings}
          rawBindings={rawBindings}
          setRawBindings={setRawBindings}
          savingBindings={savingBindings}
          savingSettings={savingSettings}
          dirtyBindings={dirtyBindings}
          saveBindings={saveBindings}
          toggleMnk={toggleMnk}
          mnkEnabled={mnkEnabled}
          sensitivityEntry={sensitivityEntry}
          keyBindingEntries={keyBindingEntries}
          capturingBind={capturingBind}
          setCapturingBind={setCapturingBind}
          applyBindingPreset={applyBindingPreset}
        />
      )}
    </div>
  )
}
