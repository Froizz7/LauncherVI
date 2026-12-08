import { FolderOpen, RefreshCw } from "lucide-react"
import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Segmented } from "@/components/ui/segmented"
import { Spinner } from "@/components/ui/spinner"
import { VictoryLogBrowser } from "@/features/shared/victory-log-browser"
import { act } from "@/lib/api"
import { formatBytes } from "@/lib/format"
import { useT, useLocale } from "@/i18n"
import { run, useStore } from "@/lib/store"
import type { VictoryHomeView } from "@/lib/types"
import { DEFAULT_BINDINGS_INI, parseIniEntries, upsertKey, type BuildTab } from "./ini"
import { BindingsTab } from "./sections/bindings-tab"
import { DataTab } from "./sections/data-tab"
import { ModsSection } from "./sections/mods-section"
import { SavesTab } from "./sections/saves-tab"
import { SettingsTab } from "./sections/settings-tab"
import { useBindCapture } from "./use-bind-capture"
import { useModCatalog } from "./use-mod-catalog"
import {
  DARNER_ONLY_SPECS,
  LARP_ONLY_SPECS,
  VICTORY_SETTING_SPECS,
} from "./victory-specs"

export function BuildView() {
  const snap = useStore((s) => s.snap)!
  const screenshot = useStore((s) => s.screenshot)
  const lang = useLocale() === "fr" ? "fr" : "en"; const t = useT()
  const busy = snap.job.running
  const selected = useMemo(
    () => snap.list.items.find((p) => p.repo === snap.selected) ?? snap.custom.find((p) => p.repo === snap.selected) ?? null,
    [snap.custom, snap.list.items, snap.selected],
  )

  const [tab, setTab] = useState<BuildTab>("settings")
  const [view, setView] = useState<VictoryHomeView | null>(null)
  const [loading, setLoading] = useState(true)
  const [draftSettings, setDraftSettings] = useState("")
  const [draftBindings, setDraftBindings] = useState("")
  const [rawMode, setRawMode] = useState(false)
  const [rawBindings, setRawBindings] = useState(false)
  const [newKey, setNewKey] = useState("")
  const [newVal, setNewVal] = useState("")
  const [savingSettings, setSavingSettings] = useState(false)
  const [savingBindings, setSavingBindings] = useState(false)
  const [armedReset, setArmedReset] = useState(false)
  const [armedCache, setArmedCache] = useState(false)
  const [checkpointName, setCheckpointName] = useState<string | null>(null)
  const modsView = snap.settings.mods
  const activeRuntime =
    selected?.is_larp || selected?.engine === "larp"
      ? "larp"
      : selected?.is_darner || selected?.engine === "darner"
        ? "darner"
        : "victory"
  const activeRuntimeMods = useMemo(
    () => modsView?.runtimes?.find((r) => r.id === activeRuntime) ?? null,
    [modsView?.runtimes, activeRuntime],
  )
  const activeModsFolder = activeRuntimeMods?.folder ?? modsView?.folder ?? ""
  const activeModItems = activeRuntimeMods?.items ?? modsView?.items ?? []

  const modCatalog = useModCatalog(tab, activeRuntime)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const next = await act<VictoryHomeView>({ type: "inspect_victory_home" })
      setView(next)
      setDraftSettings(next.settings_text)
      setDraftBindings(next.bindings_text)
    } catch (e) {
      toast.error(String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh, snap.job.running, snap.selected])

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
  const mnkEnabled = useMemo(
    () => entries.some((e) => e.key === "VICTORY_MNK" && e.value === "1"),
    [entries],
  )
  const dirty = view ? draftSettings !== view.settings_text : false
  const dirtyBindings = view ? draftBindings !== view.bindings_text : false
  const sortedFolders = useMemo(
    () => [...(view?.folders ?? [])].sort((a, b) => b.size - a.size || a.id.localeCompare(b.id)),
    [view?.folders],
  )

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
      for (const [key, val] of Object.entries(map)) {
        next = upsertKey(next, key, val, true)
      }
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

  const clearCache = async () => {
    if (!armedCache) {
      setArmedCache(true)
      return
    }
    setArmedCache(false)
    const res = await run({ type: "clear_victory_cache" }, t("legacy.confirmClearVictoryCacheBtn"))
    if (res !== undefined) void refresh()
  }

  const openVictoryFolder = (id: string) => {
    const what =
      id === "data"
        ? "victory_data"
        : id === "cache"
          ? "victory_cache"
          : id === "logs"
            ? "victory_logs"
            : "victory_home"
    void run({ type: "open", what })
  }

  const isDarnerSettings = Boolean(view?.settings_path.toLowerCase().endsWith("darner-settings.txt"))
  const isLarpSettings = Boolean(view?.settings_path.toLowerCase().endsWith("settings.ini"))
  const settingsFileName = isDarnerSettings ? "darner-settings.txt" : isLarpSettings ? "settings.ini" : "victory-settings.txt"
  const openHomeLabel = isDarnerSettings
    ? (lang === "fr" ? "Ouvrir le dossier Darner" : "Open Darner folder")
    : isLarpSettings
      ? (lang === "fr" ? "Ouvrir le dossier Larp" : "Open Larp folder")
      : t("system.openVictoryHome")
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

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[1360px] space-y-6 px-8 py-6 pb-14">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
          <div>
            <p className="text-caption font-semibold tracking-[0.04em] text-accent-fg uppercase">{t("legacy.buildViewEyebrow")}</p>
            <h1 className="mt-1 flex flex-wrap items-center gap-2.5 font-display text-page font-bold tracking-[-0.02em] text-fg">
              <span>{t("legacy.buildViewTitle")}</span>
              {selected && !screenshot && (
                <span className="rounded-full border border-line bg-fill-2 px-2.5 py-0.5 text-caption font-medium text-fg-2">
                  {selected.name}
                </span>
              )}
            </h1>
            <p className="mt-0.5 font-mono text-caption text-fg-3" data-selectable>
              {screenshot ? t("legacy.hiddenInScreenshot") : view?.root ?? "%LOCALAPPDATA%\\victory"}
              {view ? ` · ${formatBytes(view.total_bytes)}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" disabled={loading} onClick={() => void refresh()}>
              {loading ? <Spinner /> : <RefreshCw />} {t("system.refreshRuntime")}
            </Button>
            {!screenshot && (
              <Button size="sm" variant="secondary" onClick={() => void run({ type: "open", what: "victory_home" })}>
                <FolderOpen /> {openHomeLabel}
              </Button>
            )}
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="Build & Victory sections"
            size="sm"
            value={tab}
            options={[
              { value: "settings", label: settingsFileName },
              { value: "bindings", label: t("legacy.buildTabBindings") },
              { value: "saves", label: `${t("legacy.buildTabSaves")} (${view?.save_slots.length ?? 0})` },
              { value: "data", label: t("legacy.buildTabData") },
              { value: "logs", label: `${t("legacy.buildTabLogs")} (${view?.logs.length ?? 0})` },
              { value: "mods", label: `${t("shell.nav.mods")} (${activeModItems.length})` },
            ]}
            onChange={(v) => setTab(v)}
          />
        </div>

        {!view && loading ? (
          <div className="flex items-center gap-2 py-8 text-secondary text-fg-3">
            <Spinner /> {t("legacy.scanning")}
          </div>
        ) : view && !view.exists && tab !== "settings" && tab !== "bindings" && tab !== "mods" ? (
          <div className="rounded-2xl border border-line bg-fill-1 p-8 text-center text-body text-fg-3">
            {lang === "fr"
              ? `Le dossier ${view.root} n'existe pas encore. Lance d'abord ce build.`
              : `Folder ${view.root} does not exist yet. Launch this build first.`}
          </div>
        ) : tab === "settings" ? (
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
        ) : tab === "bindings" ? (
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
        ) : tab === "saves" ? (
          <SavesTab
            screenshot={screenshot}
            view={view}
            checkpointName={checkpointName}
            setCheckpointName={setCheckpointName}
          />
        ) : tab === "data" ? (
          <DataTab
            screenshot={screenshot}
            busy={busy}
            view={view}
            armedCache={armedCache}
            clearCache={clearCache}
            sortedFolders={sortedFolders}
            openVictoryFolder={openVictoryFolder}
          />
        ) : tab === "mods" ? (
          <ModsSection
            screenshot={screenshot}
            activeRuntime={activeRuntime}
            activeModsFolder={activeModsFolder}
            activeModItems={activeModItems}
            {...modCatalog}
          />
        ) : (
          <VictoryLogBrowser
            logs={screenshot ? [] : view?.logs ?? []}
            title={t("system.victoryLogsTitle")}
            emptyText={screenshot ? t("legacy.hiddenInScreenshot") : t("system.victoryLogsEmpty")}
            actions={
              !screenshot && (
                <>
                  <Button size="sm" variant="ghost" onClick={() => void run({ type: "open", what: "victory_logs" })}>
                    <FolderOpen /> {t("system.openVictoryLogs")}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void run({ type: "open", what: "victory_data" })}>
                    <FolderOpen /> data\7952987A
                  </Button>
                </>
              )
            }
          />
        )}
      </div>
    </div>
  )
}
