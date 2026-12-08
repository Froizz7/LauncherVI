import { Code2, Eye, Keyboard, Plus, RotateCcw, Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input, Textarea } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { useT, useLocale } from "@/i18n"
import type { VictoryHomeView } from "@/lib/types"
import {
  BINDING_LABELS,
  BINDING_PRESETS,
  DEFAULT_BINDINGS_INI,
  QUICK_MOUSE_KEYS,
  setLineValue,
  upsertKey,
  type ParsedSettingLine,
} from "../ini"

interface BindingsTabProps {
  screenshot: boolean
  view: VictoryHomeView | null
  draftBindings: string
  setDraftBindings: React.Dispatch<React.SetStateAction<string>>
  rawBindings: boolean
  setRawBindings: React.Dispatch<React.SetStateAction<boolean>>
  savingBindings: boolean
  savingSettings: boolean
  dirtyBindings: boolean
  saveBindings: (overrideText?: string) => Promise<void>
  toggleMnk: (next: boolean) => Promise<void>
  mnkEnabled: boolean
  sensitivityEntry: ParsedSettingLine | null
  keyBindingEntries: ParsedSettingLine[]
  capturingBind: number | null
  setCapturingBind: React.Dispatch<React.SetStateAction<number | null>>
  applyBindingPreset: (map: Record<string, string>) => void
}

export function BindingsTab({
  screenshot,
  view,
  draftBindings,
  setDraftBindings,
  rawBindings,
  setRawBindings,
  savingBindings,
  savingSettings,
  dirtyBindings,
  saveBindings,
  toggleMnk,
  mnkEnabled,
  sensitivityEntry,
  keyBindingEntries,
  capturingBind,
  setCapturingBind,
  applyBindingPreset,
}: BindingsTabProps) {
  const lang = useLocale() === "fr" ? "fr" : "en"; const t = useT()

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-fill-1 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="flex items-center gap-2 text-body font-semibold text-fg">
            <Keyboard className="size-4 text-accent-fg" /> bindings.ini
          </span>
          <p className="mt-0.5 font-mono text-caption text-fg-3" data-selectable>
            {screenshot ? t("legacy.hiddenInScreenshot") : view?.bindings_path}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="ghost" onClick={() => setRawBindings((v) => !v)}>
            {rawBindings ? <Eye /> : <Code2 />} {rawBindings ? t("legacy.structuredModeLabel") : t("legacy.rawModeLabel")}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={savingBindings}
            onClick={() => setDraftBindings(DEFAULT_BINDINGS_INI)}
          >
            <RotateCcw /> {lang === "fr" ? "Valeurs par défaut" : "Reset defaults"}
          </Button>
          <Button size="sm" variant="primary" disabled={!dirtyBindings || savingBindings} onClick={() => void saveBindings()}>
            {savingBindings ? <Spinner className="text-white" /> : <Save />} {t("common.save")}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-fill-1 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-body font-medium text-fg">
            {lang === "fr" ? "Mode Clavier & Souris (VICTORY_MNK)" : "Mouse and Keyboard (VICTORY_MNK)"}
          </p>
          <p className="text-caption text-fg-3">
            {lang === "fr"
              ? "Doit être activé pour que victory.exe crée et utilise bindings.ini (désactive la manette tant qu'il est actif)."
              : "Must be ON for victory.exe to create and use bindings.ini (disables controller while active)."}
          </p>
        </div>
        <Switch
          checked={mnkEnabled}
          disabled={savingSettings}
          onCheckedChange={(v) => void toggleMnk(v)}
          aria-label="VICTORY_MNK"
        />
      </div>

      {!view?.bindings_exists && !draftBindings.trim() ? (
        <div className="space-y-3 rounded-xl border border-line bg-fill-1 px-5 py-6 text-center">
          <p className="text-body text-fg-2">
            {lang === "fr"
              ? "bindings.ini n'existe pas encore. Active Clavier & Souris et lance le jeu, ou crée-le directement ici avec un preset."
              : "bindings.ini does not exist yet. Turn on Mouse & Keyboard and launch the game, or create it here with a preset."}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {BINDING_PRESETS.slice(0, 2).map((preset) => (
              <Button
                key={preset.id}
                size="sm"
                variant="primary"
                disabled={savingBindings}
                onClick={() => {
                  let next = DEFAULT_BINDINGS_INI
                  for (const [k, v] of Object.entries(preset.map)) next = upsertKey(next, k, v, true)
                  setDraftBindings(next)
                  void saveBindings(next)
                }}
              >
                <Plus /> {preset.label}
              </Button>
            ))}
          </div>
        </div>
      ) : rawBindings ? (
        <Textarea
          value={draftBindings}
          onChange={(e) => setDraftBindings(e.target.value)}
          rows={16}
          className="font-mono text-caption leading-relaxed"
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-fill-1 px-4 py-3">
            <div>
              <p className="text-secondary font-medium text-fg">
                {lang === "fr" ? "Presets rapides" : "Quick presets"}
              </p>
              <p className="text-caption text-fg-3">
                {lang === "fr"
                  ? "Applique immédiatement la disposition (garde ta sensibilité) puis clique sur Enregistrer."
                  : "Applies layout right away (keeps sensitivity), then click Save."}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {BINDING_PRESETS.map((preset) => (
                <Button key={preset.id} size="sm" variant="secondary" onClick={() => applyBindingPreset(preset.map)}>
                  {preset.label}
                </Button>
              ))}
            </div>
          </div>

          {sensitivityEntry && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-fill-1 px-4 py-3">
              <div className="min-w-[200px]">
                <p className="text-body font-medium text-fg">
                  {lang === "fr" ? "Sensibilité souris" : "Mouse sensitivity"}
                </p>
                <p className="text-caption text-fg-3">Sensitivity (0.02 – 0.60, {lang === "fr" ? "défaut" : "default"} 0.135)</p>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0.02}
                  max={0.6}
                  step={0.005}
                  value={Number.parseFloat(sensitivityEntry.value) || 0.135}
                  onChange={(e) =>
                    setDraftBindings((cur) => setLineValue(cur, sensitivityEntry.lineIndex, sensitivityEntry.key, e.target.value, true))
                  }
                  className="w-40 accent-cyan-400"
                />
                <Input
                  value={sensitivityEntry.value}
                  onChange={(e) =>
                    setDraftBindings((cur) => setLineValue(cur, sensitivityEntry.lineIndex, sensitivityEntry.key, e.target.value, true))
                  }
                  className="h-8 w-24 font-mono text-caption"
                />
              </div>
            </div>
          )}

          {capturingBind != null && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent/40 bg-accent-soft px-4 py-2.5 text-caption text-accent-fg">
              <span>
                {lang === "fr"
                  ? "Appuie sur une touche du clavier ou un bouton de souris (Échap pour annuler)…"
                  : "Press any keyboard key or mouse button (Esc to cancel)…"}
              </span>
              <Button size="sm" variant="ghost" onClick={() => setCapturingBind(null)}>
                {t("common.cancel")}
              </Button>
            </div>
          )}

          <div className="grid gap-2 md:grid-cols-2">
            {keyBindingEntries.map((entry) => {
              const label = BINDING_LABELS[entry.key]?.[lang] ?? entry.key
              const listening = capturingBind === entry.lineIndex
              return (
                <div key={`${entry.lineIndex}-${entry.key}`} className="space-y-1.5 rounded-xl border border-line bg-fill-1 px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-secondary font-medium text-fg">{label}</p>
                      <p className="font-mono text-[11px] text-fg-4">{entry.key}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Input
                        value={entry.value}
                        onChange={(e) =>
                          setDraftBindings((cur) => setLineValue(cur, entry.lineIndex, entry.key, e.target.value, true))
                        }
                        className="h-8 w-32 font-mono text-caption"
                      />
                      <Button
                        size="sm"
                        variant={listening ? "primary" : "secondary"}
                        onClick={() => setCapturingBind(listening ? null : entry.lineIndex)}
                      >
                        {listening ? (lang === "fr" ? "Appuie…" : "Press…") : lang === "fr" ? "Définir" : "Bind"}
                      </Button>
                    </div>
                  </div>
                  {listening && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {QUICK_MOUSE_KEYS.map((k) => (
                        <button
                          key={k}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            setDraftBindings((cur) => setLineValue(cur, entry.lineIndex, entry.key, k, true))
                            setCapturingBind(null)
                          }}
                          className="cursor-pointer rounded border border-line bg-fill-2 px-1.5 py-0.5 font-mono text-[10px] text-fg-2 hover:bg-fill-3 hover:text-fg"
                        >
                          {k}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
