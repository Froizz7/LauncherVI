import { Code2, Eye, FolderOpen, Plus, RotateCcw, Save, Settings, Trash2 } from "lucide-react"
import { useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Input, Textarea } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { run } from "@/lib/store"
import { useT, useLocale } from "@/i18n"
import { readCnfRows } from "@/lib/cnf-settings"
import type { VictoryHomeView } from "@/lib/types"
import { removeLineAt, setLineValue, upsertKey, type ParsedSettingLine } from "../ini"
import {
  DARNER_SUGGESTED_KEYS,
  findSettingSpec,
  fromSelectVal,
  LARP_SUGGESTED_KEYS,
  SUGGESTED_KEYS,
  toSelectVal,
} from "../victory-specs"

// i18n-ignore: settings file names.
const DARNER_SETTINGS_FILE = "darner-settings.txt"
const LARP_SETTINGS_FILE = "settings.ini"
const VICTORY_SETTINGS_FILE = "victory-settings.txt"
// i18n-ignore: example setting line.
const EXAMPLE_SETTING = "VICTORY_MENU_DLSS=performance"

interface SettingsTabProps {
  screenshot: boolean
  busy: boolean
  view: VictoryHomeView | null
  draftSettings: string
  setDraftSettings: React.Dispatch<React.SetStateAction<string>>
  rawMode: boolean
  setRawMode: React.Dispatch<React.SetStateAction<boolean>>
  savingSettings: boolean
  armedReset: boolean
  setArmedReset: React.Dispatch<React.SetStateAction<boolean>>
  resetSettings: () => Promise<void>
  dirty: boolean
  saveSettings: (overrideText?: string) => Promise<void>
  entries: ParsedSettingLine[]
  newKey: string
  setNewKey: React.Dispatch<React.SetStateAction<string>>
  newVal: string
  setNewVal: React.Dispatch<React.SetStateAction<string>>
  knownKeys: string[]
  settingsFileName: string
  isDarnerSettings: boolean
  isLarpSettings: boolean
}

export function SettingsTab({
  screenshot,
  busy,
  view,
  draftSettings,
  setDraftSettings,
  rawMode,
  setRawMode,
  savingSettings,
  armedReset,
  setArmedReset,
  resetSettings,
  dirty,
  saveSettings,
  entries,
  newKey,
  setNewKey,
  newVal,
  setNewVal,
  knownKeys,
  settingsFileName,
  isDarnerSettings,
  isLarpSettings,
}: SettingsTabProps) {
  const lang = useLocale() === "fr" ? "fr" : "en"; const t = useT()
  const newKeySpec = findSettingSpec(newKey)
  // LarpCity's own settings.ini annotates each key: its label and allowed values live in the file.
  const dynamic = useMemo(
    () => new Map((isLarpSettings ? readCnfRows(draftSettings) : []).flatMap((row) => (row.setting ? [[row.key, row.setting] as const] : []))),
    [draftSettings, isLarpSettings],
  )

  return (
    <div className="space-y-5">
      <section className="space-y-4 rounded-2xl border border-line bg-fill-1 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="flex items-center gap-2 text-body font-semibold text-fg">
              <Settings className="size-4 text-accent-fg" /> {isDarnerSettings ? DARNER_SETTINGS_FILE : isLarpSettings ? LARP_SETTINGS_FILE : VICTORY_SETTINGS_FILE}
            </span>
            <p className="mt-0.5 font-mono text-caption text-fg-3" data-selectable>
              {screenshot ? t("legacy.hiddenInScreenshot") : view?.settings_path}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="ghost" onClick={() => setRawMode((v) => !v)}>
              {rawMode ? <Eye /> : <Code2 />} {rawMode ? t("legacy.structuredModeLabel") : t("legacy.rawModeLabel")}
            </Button>
            {view?.settings_exists && (
              <Button size="sm" variant="ghost" disabled={busy || savingSettings} onClick={() => void resetSettings()}>
                <RotateCcw /> {armedReset ? t("legacy.resetSettingsArmedBtn") : t("system.resetVictorySettings")}
              </Button>
            )}
            <Button size="sm" variant="primary" disabled={!dirty || savingSettings} onClick={() => void saveSettings()}>
              {savingSettings ? <Spinner className="text-white" /> : <Save />} {t("common.save")}
            </Button>
          </div>
        </div>

        {rawMode ? (
          <Textarea
            value={draftSettings}
            onChange={(e) => {
              setDraftSettings(e.target.value)
              setArmedReset(false)
            }}
            rows={11}
            placeholder={EXAMPLE_SETTING}
            className="font-mono text-caption leading-relaxed"
          />
        ) : (
          <div className="space-y-3">
            {entries.length === 0 ? (
              <p className="rounded-xl border border-line bg-fill-1 px-4 py-5 text-center text-caption text-fg-3">
                {view?.settings_exists
                  ? t("build.settings.empty")
                  : view?.exists
                    ? t("build.settings.notFound", { file: settingsFileName, root: view.root })
                    : t("build.folderMissing", { root: view?.root ?? "%LOCALAPPDATA%\\victory" })}
              </p>
            ) : (
              <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-fill-1">
                {entries.map((entry) => {
                  const spec = findSettingSpec(entry.key)
                  const own = dynamic.get(entry.key)
                  const label = spec ? spec.label[lang] : own?.label
                  const selectToken = toSelectVal(entry.value)
                  const opts = own?.values.length ? own.values.map((v) => ({ value: v.value, label: v.text })) : spec?.options
                  const hasMatchingOption = opts?.some((o) => o.value === selectToken) ?? false
                  const selectOptions = opts?.length
                    ? hasMatchingOption
                      ? opts
                      : [...opts, { value: selectToken, label: entry.value || "OFF" }]
                    : null
                  const isBool = !spec && !own && (entry.value === "0" || entry.value === "1")
                  return (
                    <div key={`${entry.lineIndex}-${entry.key}`} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                      <div className="min-w-[240px] flex-1">
                        {label && <p className="text-secondary font-medium text-fg">{label}</p>}
                        <p className="font-mono text-caption text-fg-3" data-selectable>
                          {entry.key}
                        </p>
                      </div>
                      {selectOptions ? (
                        <Select
                          label={entry.key}
                          value={selectToken}
                          options={selectOptions}
                          onChange={(v) =>
                            setDraftSettings((cur) => setLineValue(cur, entry.lineIndex, entry.key, fromSelectVal(v)))
                          }
                          className="h-8 min-w-[200px]"
                        />
                      ) : (
                        <>
                          <Input
                            value={entry.value}
                            onChange={(e) => setDraftSettings((cur) => setLineValue(cur, entry.lineIndex, entry.key, e.target.value))}
                            placeholder={t("legacy.settingValuePlaceholder")}
                            className="h-8 min-w-[160px] max-w-[260px] font-mono text-caption"
                          />
                          {isBool && (
                            <Switch
                              checked={entry.value === "1"}
                              onCheckedChange={(b) => setDraftSettings((cur) => setLineValue(cur, entry.lineIndex, entry.key, b ? "1" : "0"))}
                              aria-label={entry.key}
                            />
                          )}
                        </>
                      )}
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={entry.key}
                        onClick={() => setDraftSettings((cur) => removeLineAt(cur, entry.lineIndex))}
                      >
                        <Trash2 className="text-bad" />
                      </Button>
                    </div>
                  )
                })}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!newKey.trim()) return
                setDraftSettings((cur) => upsertKey(cur, newKey.toUpperCase(), newVal.trim()))
                setNewKey("")
                setNewVal("")
              }}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-fill-1 p-3"
            >
              <Select
                label={t("build.settings.known")}
                value={knownKeys.includes(newKey.trim().toUpperCase()) || dynamic.has(newKey.trim().toUpperCase()) ? newKey.trim().toUpperCase() : "__custom"}
                options={[
                  { value: "__custom", label: isDarnerSettings ? t("build.settings.pickDarner") : isLarpSettings ? t("build.settings.pickLarp") : t("build.settings.pickAny") },
                  ...[...new Set([...knownKeys, ...dynamic.keys()])].map((k) => {
                    const s = findSettingSpec(k)
                    return { value: k, label: s ? `${s.label[lang]} (${k})` : dynamic.get(k)?.label ?? k }
                  }),
                ]}
                onChange={(k) => {
                  if (k === "__custom") return
                  setNewKey(k)
                  const spec = findSettingSpec(k)
                  if (spec?.options?.length) setNewVal(fromSelectVal(spec.options[0].value))
                  else setNewVal("")
                }}
                className="h-8 min-w-[220px] flex-1"
              />
              <Input
                value={newKey}
                onChange={(e) => {
                  const next = e.target.value
                  setNewKey(next)
                  const spec = findSettingSpec(next)
                  if (spec?.options?.length) setNewVal(fromSelectVal(spec.options[0].value))
                }}
                placeholder={t("legacy.settingKeyPlaceholder")}
                className="h-8 min-w-[180px] flex-1 font-mono text-caption"
              />
              {newKeySpec?.options?.length ? (
                <Select
                  label={t("build.settings.newValue")}
                  value={toSelectVal(newVal)}
                  options={newKeySpec.options}
                  onChange={(v) => setNewVal(fromSelectVal(v))}
                  className="h-8 min-w-[180px] flex-1"
                />
              ) : (
                <Input
                  value={newVal}
                  onChange={(e) => setNewVal(e.target.value)}
                  placeholder={newKeySpec?.placeholder ?? t("legacy.settingValuePlaceholder")}
                  className="h-8 min-w-[140px] flex-1 font-mono text-caption"
                />
              )}
              <Button type="submit" size="sm" variant="secondary" disabled={!newKey.trim()}>
                <Plus /> {t("legacy.addSettingKeyBtn")}
              </Button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {(isDarnerSettings ? DARNER_SUGGESTED_KEYS : isLarpSettings ? LARP_SUGGESTED_KEYS : SUGGESTED_KEYS).map((k) => {
                const spec = findSettingSpec(k)
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setNewKey(k)
                      if (spec?.options?.length) setNewVal(fromSelectVal(spec.options[0].value))
                      else setNewVal("")
                    }}
                    className="cursor-pointer rounded-md border border-line bg-fill-1 px-2 py-1 font-mono text-[11px] text-fg-3 transition-colors hover:border-line-2 hover:bg-fill-2 hover:text-fg"
                  >
                    + {spec ? spec.label[lang] : k}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </section>

      {view?.game_settings_path && !screenshot && (
        <section className="space-y-3 rounded-2xl border border-line bg-fill-1 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-body font-semibold text-fg">{t("legacy.gameSettingsXmlTitle")}</span>
              <p className="font-mono text-caption text-fg-3" data-selectable>
                {view.game_settings_path}
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => void run({ type: "open", what: "victory_data" })}>
              <FolderOpen /> {t("common.openFolder")}
            </Button>
          </div>
          {view.game_settings_text && (
            <pre className="max-h-48 overflow-auto rounded-xl border border-line bg-black/40 p-3 font-mono text-[11.5px] leading-5 whitespace-pre-wrap text-fg-2" data-selectable>
              {view.game_settings_text}
            </pre>
          )}
        </section>
      )}
    </div>
  )
}
