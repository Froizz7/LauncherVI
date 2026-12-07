import { AlertTriangle, CheckCircle2, ClipboardPaste, Copy, Download, FileUp, MoreHorizontal, Package, Save, Trash2 } from "lucide-react"
import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Group, Row } from "@/components/ui/group"
import { Input, Textarea } from "@/components/ui/input"
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu"
import { Segmented } from "@/components/ui/segmented"
import { Select } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { copyText, pickFile, saveFile } from "@/lib/api"
import { useDraft } from "@/lib/hooks"
import { useT } from "@/lib/i18n"
import { run, useStore } from "@/lib/store"
import type { AddonView, Project } from "@/lib/types"

const PARETO_SWITCHES: [string, string][] = [
  ["DARNER_AMBIENT_AIR", "1.5"],
  ["DARNER_TEXTURE_NO_WAIT", "1"],
  ["DARNER_RELAY", "2"],
  ["DARNER_WIDE_BACK", "1"],
  ["DARNER_CARD_REHASH_RUNS", "1"],
  ["DARNER_JOIN_COPIES", "1"],
  ["DARNER_INDIRECT_WINDOW", "1"],
  ["DARNER_RELAY_COPY", "1"],
  ["DARNER_CARD_STEPS", "2"],
  ["DARNER_INDIRECT_BATCH", "2"],
  ["DARNER_MAP_THREADS", "1"],
  ["DARNER_CARD_AWAKE", "0"],
  ["DARNER_SHOW_AFTER", "1"],
  ["DARNER_AMBIENT", "0.8"],
  ["DARNER_THIN", "1"],
  ["DARNER_JOIN_PARTS", "8"],
  ["DARNER_UPLOAD_AHEAD", "1"],
  ["DARNER_LEVELS_ON_DEMAND", "1"],
  ["DARNER_CARD_BUFFERS_MIN_KB", "64"],
]

function readSwitch(text: string, key: string): string | null {
  for (const line of text.split(/\r?\n/)) {
    const idx = line.indexOf("=")
    if (idx > 0 && line.slice(0, idx).trim() === key) return line.slice(idx + 1).trim()
  }
  return null
}

function patchSwitches(text: string, updates: [string, string | null][]): string {
  const map = new Map(updates)
  const lines = text.split(/\r?\n/).filter((line) => {
    const idx = line.indexOf("=")
    return idx <= 0 || !map.has(line.slice(0, idx).trim())
  })
  for (const [k, v] of updates) {
    if (v !== null) lines.push(`${k}=${v}`)
  }
  return lines.filter((l) => l.trim().length > 0).join("\n")
}

export function LaunchTab({ project: p }: { project: Project }) {
  const snap = useStore((s) => s.snap)!
  const { lang, t } = useT()
  const global = snap.settings
  const l = p.launch
  const [args, setArgs] = useDraft(l.args ?? (p.standalone ? "" : global.launch_args), (v) => void run({ type: "set_project_args", repo: p.repo, value: v }))
  const [switches, setSwitches] = useDraft(l.switches ?? global.extra_env, (v) => void run({ type: "set_project_switches", repo: p.repo, value: v }))
  const [branch, setBranch] = useDraft(p.branch_chosen ? (p.branch ?? "") : "", (v) => void run({ type: "set_project_branch", repo: p.repo, value: v.trim() || null }))
  const options = l.script_options
  return (
    <div className="max-w-[760px] space-y-8">
      {p.kind === "git" && (
        <Group title={t.branchTitle} description={t.branchDesc}>
          <Row stacked label={p.branch_chosen ? t.branchChosen : t.branchFeed}>
            <Input value={branch} onChange={(e) => setBranch(e.target.value)} placeholder={p.branch ?? "main"} className="font-mono text-secondary" aria-label={t.branchTitle} />
            {p.branch_chosen && (
              <Button size="sm" variant="ghost" onClick={() => void run({ type: "set_project_branch", repo: p.repo, value: null })}>{t.useDefaultBtn}</Button>
            )}
          </Row>
        </Group>
      )}
      <Group title={t.argumentsTitle} description={p.standalone ? t.argumentsDescStandalone : t.argumentsDescVictory}>
        <Row stacked label={l.args == null && !p.standalone ? t.usingDefaultArgs : t.projectArgs}>
          <Input value={args} onChange={(e) => setArgs(e.target.value)} placeholder={p.standalone ? "Program arguments" : "--strict -- -windowed"} className="font-mono text-secondary" aria-label={t.argumentsTitle} />
          {l.args != null && !p.standalone && (
            <Button size="sm" variant="ghost" onClick={() => void run({ type: "set_project_args", repo: p.repo, value: null })}>{t.useDefaultBtn}</Button>
          )}
        </Row>
      </Group>
      {!p.standalone && p.is_darner && (
        <Group title={t.darnerOptionsTitle} description={t.darnerOptionsDesc}>
          <Row label={t.darnerPareto} hint={t.darnerParetoHint}>
            <Switch
              checked={readSwitch(switches, "DARNER_CARD_BUFFERS_MIN_KB") === "64"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, PARETO_SWITCHES.map(([k, v]) => [k, on ? v : null]))
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.darnerPareto}
            />
          </Row>
          <Row label={t.darnerNativeMouse} hint={t.darnerNativeMouseHint}>
            <Switch
              checked={readSwitch(switches, "DARNER_NATIVE_MOUSE") !== "0"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["DARNER_NATIVE_MOUSE", on ? "1" : "0"]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.darnerNativeMouse}
            />
          </Row>
          <Row label={t.darnerMenuPad} hint={t.darnerMenuPadHint}>
            <Switch
              checked={readSwitch(switches, "DARNER_MENU_PAD") === "menu"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["DARNER_MENU_PAD", on ? "menu" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.darnerMenuPad}
            />
          </Row>
          <Row label={t.darnerTrainer} hint={t.darnerTrainerHint}>
            <Switch
              checked={readSwitch(switches, "DARNER_TRAINER") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["DARNER_TRAINER", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.darnerTrainer}
            />
          </Row>
          <Row label={t.darnerMfgUnlocker} hint={t.darnerMfgUnlockerHint}>
            <Switch
              checked={readSwitch(switches, "DARNER_MFG_UNLOCKER") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["DARNER_MFG_UNLOCKER", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.darnerMfgUnlocker}
            />
          </Row>
          <Row label={t.darnerPsPrompts} hint={t.darnerPsPromptsHint}>
            <Switch
              checked={readSwitch(switches, "DARNER_PROMPTS") === "playstation"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["DARNER_PROMPTS", on ? "playstation" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.darnerPsPrompts}
            />
          </Row>
          <Row label={t.darnerSkipStart} hint={t.darnerSkipStartHint}>
            <Switch
              checked={readSwitch(switches, "DARNER_SKIP_START") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["DARNER_SKIP_START", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.darnerSkipStart}
            />
          </Row>
          <Row label={t.darnerReflexBoost} hint={t.darnerReflexBoostHint}>
            <Switch
              checked={readSwitch(switches, "DARNER_REFLEX") === "boost"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["DARNER_REFLEX", on ? "boost" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.darnerReflexBoost}
            />
          </Row>
          <Row label={t.darnerRangeLock} hint={t.darnerRangeLockHint}>
            <Switch
              checked={readSwitch(switches, "DARNER_RANGE_LOCK") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["DARNER_RANGE_LOCK", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.darnerRangeLock}
            />
          </Row>
          <Row label={t.darnerNoUpdateCheck} hint={t.darnerNoUpdateCheckHint}>
            <Switch
              checked={readSwitch(switches, "DARNER_UPDATE_CHECK") === "0"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["DARNER_UPDATE_CHECK", on ? "0" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.darnerNoUpdateCheck}
            />
          </Row>
        </Group>
      )}
      {(p.is_larp || p.engine === "larp") && (
        <Group title={t.larpOptionsTitle} description={t.larpOptionsDesc}>
          <Row label={t.larpDsTriggers} hint={t.larpDsTriggersHint}>
            <Switch
              checked={readSwitch(switches, "LARP_DS_TRIGGERS") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_DS_TRIGGERS", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.larpDsTriggers}
            />
          </Row>
          <Row label={t.larpPipelineWait} hint={t.larpPipelineWaitHint}>
            <Switch
              checked={readSwitch(switches, "LARP_PIPELINE_WAIT_MS") === "8"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_PIPELINE_WAIT_MS", on ? "8" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.larpPipelineWait}
            />
          </Row>
          <Row label={t.larpHdr} hint={t.larpHdrHint}>
            <Switch
              checked={readSwitch(switches, "LARP_HDR") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_HDR", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.larpHdr}
            />
          </Row>
          <Row label={t.larpDirectMouse} hint={t.larpDirectMouseHint}>
            <Switch
              checked={readSwitch(switches, "LARP_MOUSE_CAMERA") === "direct"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_MOUSE_CAMERA", on ? "direct" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.larpDirectMouse}
            />
          </Row>
          <Row label={t.larpFirstPerson} hint={t.larpFirstPersonHint}>
            <Switch
              checked={readSwitch(switches, "LARP_FIRST_PERSON") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_FIRST_PERSON", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.larpFirstPerson}
            />
          </Row>
          <Row label={t.larpPsPrompts} hint={t.larpPsPromptsHint}>
            <Switch
              checked={readSwitch(switches, "LARP_PROMPTS") === "playstation"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_PROMPTS", on ? "playstation" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.larpPsPrompts}
            />
          </Row>
          <Row label={t.larpKbDriving} hint={t.larpKbDrivingHint}>
            <Switch
              checked={readSwitch(switches, "LARP_KEYBOARD_DRIVING") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_KEYBOARD_DRIVING", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.larpKbDriving}
            />
          </Row>
          <Row label={t.larpMfgUnlocker} hint={t.larpMfgUnlockerHint}>
            <Switch
              checked={readSwitch(switches, "LARP_MFG_UNLOCKER") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_MFG_UNLOCKER", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.larpMfgUnlocker}
            />
          </Row>
          <Row label={t.larpTrainer} hint={t.larpTrainerHint}>
            <Switch
              checked={readSwitch(switches, "LARP_TRAINER") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_TRAINER", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.larpTrainer}
            />
          </Row>
          <Row label={t.larpNoAdvisor} hint={t.larpNoAdvisorHint}>
            <Switch
              checked={readSwitch(switches, "LARP_NO_ADVISOR") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_NO_ADVISOR", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t.larpNoAdvisor}
            />
          </Row>
          <Row
            label={lang === "fr" ? "Frame Gen sans HUD (larp / larp-amd)" : "HUD-less Frame Gen"}
            hint={lang === "fr" ? "Évite les artefacts d'interface en Frame Generation (LARP_FG_HUDLESS)." : "Excludes HUD from generated frames (LARP_FG_HUDLESS)."}
          >
            <Switch
              checked={readSwitch(switches, "LARP_FG_HUDLESS") !== "0"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_FG_HUDLESS", on ? null : "0"]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label="LARP_FG_HUDLESS"
            />
          </Row>
          <Row
            label={lang === "fr" ? "Heap AMD non-uniforme (RX 6000)" : "AMD RX 6000 Non-Uniform Heap"}
            hint="LARP_HEAP_NONUNIFORM=default,3e7c51f5a390d0f0"
          >
            <Switch
              checked={Boolean(readSwitch(switches, "LARP_HEAP_NONUNIFORM"))}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_HEAP_NONUNIFORM", on ? "default,3e7c51f5a390d0f0" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label="LARP_HEAP_NONUNIFORM"
            />
          </Row>
          <Row
            label={lang === "fr" ? "View Heap AMD étendu (2M)" : "AMD Uncapped View Heap (2M)"}
            hint="LARP_VIEW_HEAP=uncapped"
          >
            <Switch
              checked={readSwitch(switches, "LARP_VIEW_HEAP") === "uncapped"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_VIEW_HEAP", on ? "uncapped" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label="LARP_VIEW_HEAP"
            />
          </Row>
          <Row
            label={lang === "fr" ? "Compilation shaders Max Threads" : "Max Shader Compile Threads"}
            hint="LARP_COMPILE_THREADS=max"
          >
            <Switch
              checked={readSwitch(switches, "LARP_COMPILE_THREADS") === "max"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_COMPILE_THREADS", on ? "max" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label="LARP_COMPILE_THREADS"
            />
          </Row>
          <Row
            label={lang === "fr" ? "Zoom carte à la molette (v1.2.3)" : "World Map Wheel Zoom (v1.2.3)"}
            hint="LARP_MAP_MOUSE=wheel"
          >
            <Switch
              checked={readSwitch(switches, "LARP_MAP_MOUSE") === "wheel"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_MAP_MOUSE", on ? "wheel" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label="LARP_MAP_MOUSE"
            />
          </Row>
          <Row
            label={lang === "fr" ? "FSR Frame Gen 3.1 (Fix RX 9000)" : "FSR Frame Gen 3.1 (RX 9000 Fix)"}
            hint="LARP_FSR_FG_VERSION=3.1"
          >
            <Switch
              checked={readSwitch(switches, "LARP_FSR_FG_VERSION") === "3.1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_FSR_FG_VERSION", on ? "3.1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label="LARP_FSR_FG_VERSION"
            />
          </Row>
          <Row
            label={lang === "fr" ? "Anti-tearing Sync 1-4 (AMD)" : "Fix Sync 1-4 Tearing (AMD)"}
            hint="LARP_NO_TEARING=1"
          >
            <Switch
              checked={readSwitch(switches, "LARP_NO_TEARING") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_NO_TEARING", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label="LARP_NO_TEARING"
            />
          </Row>
        </Group>
      )}
      {!p.standalone && (
        <Group title={t.switchesTitle} description={t.switchesDesc}>
          {options && (options.ray_tracing || options.probe_rays || options.hooks) && (
            <>
              {options.ray_tracing && (
                <Row label={t.rayTracing}>
                  <Switch checked={l.script_state.ray_tracing} onCheckedChange={(v) => void run({ type: "set_script_option", repo: p.repo, option: "ray_tracing", enabled: v })} aria-label={t.rayTracing} />
                </Row>
              )}
              {options.probe_rays && (
                <Row label={t.probeRays} hint={t.probeRaysHint}>
                  <Switch disabled={l.script_state.ray_tracing} checked={!l.script_state.ray_tracing && l.script_state.probe_rays} onCheckedChange={(v) => void run({ type: "set_script_option", repo: p.repo, option: "probe_rays", enabled: v })} aria-label={t.probeRays} />
                </Row>
              )}
              {options.hooks && (
                <Row label={t.hooks}>
                  <Switch checked={l.script_state.hooks} onCheckedChange={(v) => void run({ type: "set_script_option", repo: p.repo, option: "hooks", enabled: v })} aria-label={t.hooks} />
                </Row>
              )}
            </>
          )}
          <Row stacked label={l.switches == null ? t.usingDefaultSwitches : t.projectSwitches}>
            <Textarea value={switches} onChange={(e) => setSwitches(e.target.value)} placeholder="VICTORY_NAME=value" className="font-mono text-secondary" rows={4} aria-label={t.switchesTitle} />
            {l.switches != null && (
              <Button size="sm" variant="ghost" onClick={() => void run({ type: "set_project_switches", repo: p.repo, value: null })}>{t.useDefaultBtn}</Button>
            )}
          </Row>
        </Group>
      )}
      {!p.standalone && (
        <Group title={t.externalConsoleTitle} description={t.externalConsoleDesc}>
          <Row label={t.externalConsoleLabel} hint={t.externalConsoleHint}>
            <Segmented
              size="sm"
              label={t.externalConsoleLabel}
              value={l.external_console === true ? "on" : l.external_console === false ? "off" : "auto"}
              options={[
                { value: "auto", label: t.externalConsoleAuto },
                { value: "on", label: t.externalConsoleOn },
                { value: "off", label: t.externalConsoleOff },
              ]}
              onChange={(v) => void run({ type: "set_external_console", repo: p.repo, enabled: v === "auto" ? null : v === "on" })}
            />
          </Row>
          {p.installed && snap.files.ok && (
            <Row label={t.deployToGameDir} hint={t.deployToGameDirHint}>
              <Button size="sm" variant="secondary" disabled={snap.job.running} onClick={() => void run({ type: "deploy_to_game_dir", repo: p.repo }, t.deployToGameDirSuccess)}>
                <Copy /> {t.deployToGameDir}
              </Button>
            </Row>
          )}
        </Group>
      )}
      {p.kind === "git" && !p.standalone && <AddonsGroup project={p} />}
      {(p.installed || p.kind === "local" || p.kind === "local_src") && <LocalRuntimeCheck project={p} />}
      <Presets project={p} />
    </div>
  )
}

function LocalRuntimeCheck({ project: p }: { project: Project }) {
  const { t } = useT()
  const [check, setCheck] = useState<{ ok: boolean; items: { name: string; ok: boolean }[] } | null>(null)
  useEffect(() => {
    void run<{ ok: boolean; items: { name: string; ok: boolean }[] }>({ type: "check_local_runtime", repo: p.repo }).then((res) => {
      if (res) setCheck(res)
    })
  }, [p.repo, p.installed, p.local_target])
  if (!check) return null
  return (
    <Group title={t.runtimeCheckTitle}>
      {check.items.map((item) => (
        <Row key={item.name} label={item.name}>
          <span className={`inline-flex items-center gap-1.5 text-caption font-medium ${item.ok ? "text-ok" : "text-warn"}`}>
            {item.ok ? <CheckCircle2 className="size-3.5" /> : <AlertTriangle className="size-3.5" />}
            {item.ok ? "OK" : "Manquant"}
          </span>
        </Row>
      ))}
    </Group>
  )
}

function AddonsGroup({ project: p }: { project: Project }) {
  const { t } = useT()
  const busy = useStore((s) => s.snap!.job.running || s.snap!.active_builds > 0)
  const [list, setList] = useState<AddonView[] | null>(null)
  const [confirmAddon, setConfirmAddon] = useState<AddonView | null>(null)
  const [working, setWorking] = useState(false)

  const load = useCallback(() => {
    void run<AddonView[]>({ type: "addons", repo: p.repo }).then((found) => setList(found ?? []))
  }, [p.repo])

  useEffect(load, [load, p.installed, p.built, p.launch.switches])

  if (!list || list.length === 0) return null

  const toggle = async (addon: AddonView, next: boolean) => {
    if (next) {
      setConfirmAddon(addon)
      return
    }
    setWorking(true)
    await run({ type: "addon_set", repo: p.repo, id: addon.id, on: false, confirmed: true })
    setWorking(false)
    load()
  }

  return (
    <Group title={t.addonsTitle} description={t.addonsDesc}>
      {list.map((addon) => {
        const isActive = Boolean(addon.on ?? addon.active)
        const fitHint = !p.installed || addon.fits === null
          ? t.addonUnknownFit
          : addon.fits
            ? `${t.addonFits}${addon.base ? ` (${addon.base.slice(0, 7)})` : ""}`
            : t.addonDoesNotFit
        const canTurnOn = p.installed && addon.fits !== false
        return (
          <Row key={addon.id} label={addon.name} hint={`${addon.summary} · ${fitHint}`}>
            <Switch
              checked={isActive}
              disabled={busy || working || (!isActive && !canTurnOn)}
              onCheckedChange={(v) => void toggle(addon, v)}
              aria-label={addon.name}
            />
          </Row>
        )
      })}
      {confirmAddon && (
        <Dialog
          open
          onOpenChange={(o) => !o && !working && setConfirmAddon(null)}
          title={`${t.addonsConfirmTitle} (${confirmAddon.name})`}
          footer={
            <>
              <Button
                variant="primary"
                disabled={working}
                onClick={async () => {
                  setWorking(true)
                  await run({ type: "addon_set", repo: p.repo, id: confirmAddon.id, on: true, confirmed: true })
                  setWorking(false)
                  setConfirmAddon(null)
                  load()
                }}
              >
                {t.addonsConfirmBtn}
              </Button>
              <Button variant="ghost" disabled={working} onClick={() => setConfirmAddon(null)}>
                {t.cancelBtn}
              </Button>
            </>
          }
        >
          <p className="text-body text-fg-2" data-selectable>
            {confirmAddon.warning}
          </p>
        </Dialog>
      )}
    </Group>
  )
}

function Presets({ project: p }: { project: Project }) {
  const snap = useStore((s) => s.snap)!
  const { t } = useT()
  const compatible = snap.presets.filter((x) => !p.standalone || x.switches == null)
  const [detected, setDetected] = useState<string | null>(null)
  const [picked, setPicked] = useState<string>("")
  const [saving, setSaving] = useState<{ name: string; argsOnly: boolean } | null>(null)
  const [pasting, setPasting] = useState<string | null>(null)
  useEffect(() => {
    void run<string | null>({ type: "detected_preset", repo: p.repo }).then((d) => setDetected(d ?? null))
  }, [p.repo, snap.presets.length])
  useEffect(() => setPicked(p.launch.selected_preset ?? ""), [p.launch.selected_preset])
  const choices = [
    ...(detected ? [{ value: "__detected", label: `${detected} · detected` }] : []),
    ...compatible.map((x) => ({ value: x.name, label: x.name })),
    { value: "__builtin_default", label: "Default (Auto)" },
    { value: "__builtin_darner", label: "Darner (Pareto Residency)" },
    { value: "__builtin_larp", label: "CNF / Larp (Enhanced)" },
    { value: "__builtin_victory_nvidia", label: "VIctory-NVIDIA" },
    { value: "__builtin_leonida", label: "Leonida" },
  ]
  const value = picked || (detected ? "__detected" : "")
  const selectedName = value === "__detected" ? null : value || null
  return (
    <Group
      title={t.presetsTitle}
      description={t.presetsDesc}
      action={
        <Menu>
          <MenuTrigger asChild>
            <Button size="sm" variant="ghost"><MoreHorizontal /> {t.importBtn}</Button>
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem
              onSelect={async () => {
                const path = await pickFile("Import preset", [{ name: "Preset or launch script", extensions: ["json", "ps1"] }])
                if (path) void run<string>({ type: "import_preset_file", repo: p.repo, path }).then((n) => n && toast.success(n))
              }}
            >
              <FileUp /> {t.importFile}
            </MenuItem>
            <MenuItem onSelect={() => setPasting("")}>
              <ClipboardPaste /> {t.pastePresetText}
            </MenuItem>
          </MenuContent>
        </Menu>
      }
    >
      <Row label={t.presetLabelShort} hint={p.launch.selected_preset ? `${t.presetApplied}: ${p.launch.selected_preset}` : t.presetNone}>
        {choices.length > 0 ? (
          <Select label={t.presetLabelShort} value={value || choices[0].value} options={choices} onChange={setPicked} />
        ) : (
          <span className="text-secondary text-fg-3">{t.noSavedPresets}</span>
        )}
        <Button size="sm" variant="secondary" disabled={choices.length === 0} onClick={() => void run<string>({ type: "apply_preset", repo: p.repo, name: selectedName ?? (value ? null : choices[0]?.value ?? null) }).then((n) => n && toast.success(n))}>
          {t.applyBtn}
        </Button>
        {selectedName && (
          <Menu>
            <MenuTrigger asChild>
              <Button size="icon-sm" variant="ghost" aria-label="Preset actions"><MoreHorizontal /></Button>
            </MenuTrigger>
            <MenuContent align="end">
              <MenuItem
                onSelect={async () => {
                  const path = await saveFile("Export preset", "launch-preset.json", [{ name: "Launch preset", extensions: ["json"] }])
                  if (path) void run({ type: "export_preset", name: selectedName, path }, "Exported")
                }}
              >
                <Download /> {t.exportFile}
              </MenuItem>
              <MenuItem onSelect={() => void run<string>({ type: "preset_text", name: selectedName }).then((txt) => txt && copyText(txt).then(() => toast.success(t.copy)))}>
                <Copy /> {t.copyPresetText}
              </MenuItem>
              <MenuSeparator />
              <MenuItem tone="danger" onSelect={() => void run({ type: "delete_preset", repo: p.repo, name: selectedName }, selectedName).then(() => setPicked(""))}>
                <Trash2 /> {t.deletePreset}
              </MenuItem>
            </MenuContent>
          </Menu>
        )}
      </Row>
      {saving ? (
        <Row stacked label={t.saveAsTitle}>
          <Input autoFocus value={saving.name} onChange={(e) => setSaving({ ...saving, name: e.target.value })} placeholder={t.presetNamePlaceholder} aria-label={t.presetNamePlaceholder} />
          {!p.standalone && (
            <label className="flex shrink-0 items-center gap-2 text-secondary text-fg-2">
              <Switch checked={saving.argsOnly} onCheckedChange={(argsOnly) => setSaving({ ...saving, argsOnly })} aria-label={t.argsOnly} /> {t.argsOnly}
            </label>
          )}
          <Button size="sm" variant="primary" disabled={!saving.name.trim()} onClick={() => void run<string>({ type: "save_preset", repo: p.repo, name: saving.name, include_switches: !saving.argsOnly }).then((n) => { if (n) { toast.success(n); setSaving(null); setPicked(n) } })}>
            {t.saveBtn}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSaving(null)}>{t.cancelBtn}</Button>
        </Row>
      ) : pasting != null ? (
        <Row stacked label={t.pastePresetText}>
          <Textarea autoFocus value={pasting} onChange={(e) => setPasting(e.target.value)} rows={3} className="font-mono text-secondary" aria-label="Preset text" />
          <Button size="sm" variant="primary" disabled={!pasting.trim()} onClick={() => void run<string>({ type: "import_preset_text", repo: p.repo, text: pasting }).then((n) => { if (n) { toast.success(n); setPasting(null) } })}>
            {t.importBtn}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setPasting(null)}>{t.cancelBtn}</Button>
        </Row>
      ) : (
        <Row label={t.saveAsBtn} hint={t.saveAsHint}>
          <Button size="sm" variant="secondary" onClick={() => setSaving({ name: "", argsOnly: false })}><Save /> {t.saveAsBtn}</Button>
        </Row>
      )}
      <Row label={t.exportProfileBtn}>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              const dest = await saveFile(t.exportProfileBtn, `${p.name.replace(/[^a-zA-Z0-9_-]/g, "_")}-profile.zip`, [{ name: "ZIP", extensions: ["zip"] }])
              if (dest) void run({ type: "export_profile", repo: p.repo, dest_zip: dest }, t.profileExported)
            }}
          >
            <Package /> {t.exportProfileBtn}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              const src = await pickFile(t.importProfileBtn, [{ name: "ZIP", extensions: ["zip"] }])
              if (src) void run({ type: "import_profile", repo: p.repo, src_zip: src }, t.profileImported)
            }}
          >
            <FileUp /> {t.importProfileBtn}
          </Button>
        </div>
      </Row>
    </Group>
  )
}
