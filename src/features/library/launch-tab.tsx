import { AlertTriangle, CheckCircle2, ClipboardPaste, Copy, Download, FileUp, MoreHorizontal, Package, Save, Trash2 } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Group, Row } from "@/components/ui/group"
import { Input, Textarea } from "@/components/ui/input"
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu"
import { Segmented } from "@/components/ui/segmented"
import { Select } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { copyText, act, openUrl, pickFile, pickFolder, saveFile } from "@/lib/api"
import { useDraft } from "@/lib/hooks"
import { withProfile } from "@/lib/cnf-settings"
import { readControls, setBinding } from "@/lib/larp-controls"
import { mapBrowserKey } from "@/features/build/ini"
import { useT } from "@/i18n"
import { run, useStore } from "@/lib/store"
import type { AddonView, Project } from "@/lib/types"

// i18n-ignore: examples shown in the boxes, and files these buttons write.
const EXAMPLE_BRANCH = "main"
const EXAMPLE_ARGS = "--strict -- -windowed"
const EXAMPLE_SWITCH = "VICTORY_NAME=value"
const PRESET_FILE = "launch-preset.json"
const PROFILE_SUFFIX = "-profile.zip"
const LARP_HEAP_NONUNIFORM_SWITCH = "LARP_HEAP_NONUNIFORM=default,3e7c51f5a390d0f0"
const LARP_VIEW_HEAP_SWITCH = "LARP_VIEW_HEAP=uncapped"
const LARP_COMPILE_THREADS_SWITCH = "LARP_COMPILE_THREADS=max"
const LARP_MAP_MOUSE_SWITCH = "LARP_MAP_MOUSE=wheel"
const LARP_FSR_FG_VERSION_SWITCH = "LARP_FSR_FG_VERSION=3.1"
const LARP_NO_TEARING_SWITCH = "LARP_NO_TEARING=1"

const PARETO_SWITCHES: [string, string][] = [  ["DARNER_AMBIENT_AIR", "1.5"],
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
  const t = useT()
  const global = snap.settings
  const l = p.launch
  const [args, setArgs] = useDraft(l.args ?? (p.standalone ? "" : global.launch_args), (v) => void run({ type: "set_project_args", repo: p.repo, value: v }))
  const [switches, setSwitches] = useDraft(l.switches ?? global.extra_env, (v) => void run({ type: "set_project_switches", repo: p.repo, value: v }))
  const [branch, setBranch] = useDraft(p.branch_chosen ? (p.branch ?? "") : "", (v) => void run({ type: "set_project_branch", repo: p.repo, value: v.trim() || null }))
  const options = l.script_options
  return (
    <div className="max-w-[760px] space-y-8">
      {p.kind === "git" && (
        <Group title={t("library.launch.branch")} description={t("legacy.branchDesc")}>
          <Row stacked label={p.branch_chosen ? t("library.launch.branchChosen") : t("library.launch.branchFeed")}>
            <Input value={branch} onChange={(e) => setBranch(e.target.value)} placeholder={p.branch ?? EXAMPLE_BRANCH} className="font-mono text-secondary" aria-label={t("library.launch.branch")} />
            {p.branch_chosen && (
              <Button size="sm" variant="ghost" onClick={() => void run({ type: "set_project_branch", repo: p.repo, value: null })}>{t("library.launch.useDefault")}</Button>
            )}
          </Row>
        </Group>
      )}
      <Group title={t("library.launch.args")} description={p.standalone ? t("library.launch.argsStandalone") : t("library.launch.argsHint")}>
        <Row stacked label={l.args == null && !p.standalone ? t("library.launch.usingDefaultArgs") : t("library.launch.projectArgs")}>
          <Input value={args} onChange={(e) => setArgs(e.target.value)} placeholder={p.standalone ? t("library.launch.programArgs") : EXAMPLE_ARGS} className="font-mono text-secondary" aria-label={t("library.launch.args")} />
          {l.args != null && !p.standalone && (
            <Button size="sm" variant="ghost" onClick={() => void run({ type: "set_project_args", repo: p.repo, value: null })}>{t("library.launch.useDefault")}</Button>
          )}
        </Row>
      </Group>
      {!p.standalone && p.is_darner && (
        <Group title={t("darner.optionsTitle")} description={t("darner.optionsDesc")}>
          <Row label={t("darner.pareto")} hint={t("darner.paretoHint")}>
            <Switch
              checked={readSwitch(switches, "DARNER_CARD_BUFFERS_MIN_KB") === "64"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, PARETO_SWITCHES.map(([k, v]) => [k, on ? v : null]))
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("darner.pareto")}
            />
          </Row>
          <Row label={t("darner.nativeMouse")} hint={t("darner.nativeMouseHint")}>
            <Switch
              checked={readSwitch(switches, "DARNER_NATIVE_MOUSE") !== "0"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["DARNER_NATIVE_MOUSE", on ? "1" : "0"]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("darner.nativeMouse")}
            />
          </Row>
          <Row label={t("darner.menuPad")} hint={t("darner.menuPadHint")}>
            <Switch
              checked={readSwitch(switches, "DARNER_MENU_PAD") === "menu"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["DARNER_MENU_PAD", on ? "menu" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("darner.menuPad")}
            />
          </Row>
          <Row label={t("darner.trainer")} hint={t("darner.trainerHint")}>
            <Switch
              checked={readSwitch(switches, "DARNER_TRAINER") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["DARNER_TRAINER", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("darner.trainer")}
            />
          </Row>
          <Row label={t("darner.mfgUnlocker")} hint={t("darner.mfgUnlockerHint")}>
            <Switch
              checked={readSwitch(switches, "DARNER_MFG_UNLOCKER") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["DARNER_MFG_UNLOCKER", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("darner.mfgUnlocker")}
            />
          </Row>
          <Row label={t("darner.psPrompts")} hint={t("darner.psPromptsHint")}>
            <Switch
              checked={readSwitch(switches, "DARNER_PROMPTS") === "playstation"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["DARNER_PROMPTS", on ? "playstation" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("darner.psPrompts")}
            />
          </Row>
          <Row label={t("darner.skipStart")} hint={t("darner.skipStartHint")}>
            <Switch
              checked={readSwitch(switches, "DARNER_SKIP_START") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["DARNER_SKIP_START", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("darner.skipStart")}
            />
          </Row>
          <Row label={t("darner.reflexBoost")} hint={t("darner.reflexBoostHint")}>
            <Switch
              checked={readSwitch(switches, "DARNER_REFLEX") === "boost"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["DARNER_REFLEX", on ? "boost" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("darner.reflexBoost")}
            />
          </Row>
          <Row label={t("darner.rangeLock")} hint={t("darner.rangeLockHint")}>
            <Switch
              checked={readSwitch(switches, "DARNER_RANGE_LOCK") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["DARNER_RANGE_LOCK", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("darner.rangeLock")}
            />
          </Row>
          <Row label={t("darner.noUpdateCheck")} hint={t("darner.noUpdateCheckHint")}>
            <Switch
              checked={readSwitch(switches, "DARNER_UPDATE_CHECK") === "0"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["DARNER_UPDATE_CHECK", on ? "0" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("darner.noUpdateCheck")}
            />
          </Row>
        </Group>
      )}
      {(p.is_larp || p.engine === "larp") && (
        <Group title={t("larp.optionsTitle")} description={t("larp.optionsDesc")}>
          <Row label={t("larp.dsTriggers")} hint={t("larp.dsTriggersHint")}>
            <Switch
              checked={readSwitch(switches, "LARP_DS_TRIGGERS") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_DS_TRIGGERS", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("larp.dsTriggers")}
            />
          </Row>
          <Row label={t("larp.pipelineWait")} hint={t("larp.pipelineWaitHint")}>
            <Switch
              checked={readSwitch(switches, "LARP_PIPELINE_WAIT_MS") === "8"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_PIPELINE_WAIT_MS", on ? "8" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("larp.pipelineWait")}
            />
          </Row>
          <Row label={t("larp.hdr")} hint={t("larp.hdrHint")}>
            <Switch
              checked={readSwitch(switches, "LARP_HDR") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_HDR", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("larp.hdr")}
            />
          </Row>
          <Row label={t("larp.hdrWindows")} hint={t("larp.hdrWindowsHint")}>
            <Button size="sm" variant="secondary" onClick={() => void openUrl("ms-settings:display")}>
              {t("larp.hdrWindowsRun")}
            </Button>
          </Row>
          <Row label={t("larp.directMouse")} hint={t("larp.directMouseHint")}>
            <Switch
              checked={readSwitch(switches, "LARP_MOUSE_CAMERA") === "direct"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_MOUSE_CAMERA", on ? "direct" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("larp.directMouse")}
            />
          </Row>
          <Row label={t("larp.firstPerson")} hint={t("larp.firstPersonHint")}>
            <Switch
              checked={readSwitch(switches, "LARP_FIRST_PERSON") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_FIRST_PERSON", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("larp.firstPerson")}
            />
          </Row>
          <Row label={t("larp.psPrompts")} hint={t("larp.psPromptsHint")}>
            <Switch
              checked={readSwitch(switches, "LARP_PROMPTS") === "playstation"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_PROMPTS", on ? "playstation" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("larp.psPrompts")}
            />
          </Row>
          <Row label={t("larp.kbDriving")} hint={t("larp.kbDrivingHint")}>
            <Switch
              checked={readSwitch(switches, "LARP_KEYBOARD_DRIVING") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_KEYBOARD_DRIVING", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("larp.kbDriving")}
            />
          </Row>
          <Row label={t("larp.mfgUnlocker")} hint={t("larp.mfgUnlockerHint")}>
            <Switch
              checked={readSwitch(switches, "LARP_MFG_UNLOCKER") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_MFG_UNLOCKER", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("larp.mfgUnlocker")}
            />
          </Row>
          <Row label={t("larp.trainer")} hint={t("larp.trainerHint")}>
            <Switch
              checked={readSwitch(switches, "LARP_TRAINER") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_TRAINER", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("larp.trainer")}
            />
          </Row>
          <Row label={t("larp.noAdvisor")} hint={t("larp.noAdvisorHint")}>
            <Switch
              checked={readSwitch(switches, "LARP_NO_ADVISOR") === "1"}
              onCheckedChange={(on) => {
                const next = patchSwitches(switches, [["LARP_NO_ADVISOR", on ? "1" : null]])
                setSwitches(next)
                void run({ type: "set_project_switches", repo: p.repo, value: next || null })
              }}
              aria-label={t("larp.noAdvisor")}
            />
          </Row>
          <Row label={t("larp.nvProfile")} hint={t("larp.nvProfileHint")}>
            <Button size="sm" variant="secondary" onClick={() => void run({ type: "larp_nv_profile", repo: p.repo })}>
              {t("larp.nvProfileRun")}
            </Button>
          </Row>
          <LarpFileRow p={p} name="controls.ini" />
          <LarpFileRow p={p} name="menu_style.ini" />
          <GameMonitorRow />
          <Row label={t("larp.importFiles")} hint={t("larp.importFilesHint")}>
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                const folder = await pickFolder(t("larp.importFiles"))
                if (!folder) return
                try {
                  const res = await act<{ copied: string[]; kept: string[] }>({ type: "import_larp_files", repo: p.repo, source_path: folder })
                  toast.success(t("larp.importFilesDone", { copied: res.copied.length, kept: res.kept.length }))
                } catch (error) {
                  toast.error(String(error))
                }
              }}
            >
              {t("larp.importFilesRun")}
            </Button>
          </Row>
          <Row
            label={t("larp.fgHudless")}
            hint={t("larp.fgHudlessHint")}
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
            label={t("larp.heapNonUniform")}
            hint={LARP_HEAP_NONUNIFORM_SWITCH}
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
            label={t("larp.viewHeap")}
            hint={LARP_VIEW_HEAP_SWITCH}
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
            label={t("larp.compileThreads")}
            hint={LARP_COMPILE_THREADS_SWITCH}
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
            label={t("larp.mapWheel")}
            hint={LARP_MAP_MOUSE_SWITCH}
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
            label={t("larp.fsrFrameGen")}
            hint={LARP_FSR_FG_VERSION_SWITCH}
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
            label={t("larp.antiTearing")}
            hint={LARP_NO_TEARING_SWITCH}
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
        <Group title={t("library.launch.switches")} description={t("library.launch.switchesHint")}>
          {options && (options.ray_tracing || options.probe_rays || options.hooks) && (
            <>
              {options.ray_tracing && (
                <Row label={t("library.launch.rayTracing")}>
                  <Switch checked={l.script_state.ray_tracing} onCheckedChange={(v) => void run({ type: "set_script_option", repo: p.repo, option: "ray_tracing", enabled: v })} aria-label={t("library.launch.rayTracing")} />
                </Row>
              )}
              {options.probe_rays && (
                <Row label={t("library.launch.probeRays")} hint={t("library.launch.probeRaysHint")}>
                  <Switch disabled={l.script_state.ray_tracing} checked={!l.script_state.ray_tracing && l.script_state.probe_rays} onCheckedChange={(v) => void run({ type: "set_script_option", repo: p.repo, option: "probe_rays", enabled: v })} aria-label={t("library.launch.probeRays")} />
                </Row>
              )}
              {options.hooks && (
                <Row label={t("library.launch.hooks")}>
                  <Switch checked={l.script_state.hooks} onCheckedChange={(v) => void run({ type: "set_script_option", repo: p.repo, option: "hooks", enabled: v })} aria-label={t("library.launch.hooks")} />
                </Row>
              )}
            </>
          )}
          <Row stacked label={l.switches == null ? t("library.launch.usingDefaultSwitches") : t("library.launch.projectSwitches")}>
            <Textarea value={switches} onChange={(e) => setSwitches(e.target.value)} placeholder={EXAMPLE_SWITCH} className="font-mono text-secondary" rows={4} aria-label={t("library.launch.switches")} />
            {l.switches != null && (
              <Button size="sm" variant="ghost" onClick={() => void run({ type: "set_project_switches", repo: p.repo, value: null })}>{t("library.launch.useDefault")}</Button>
            )}
          </Row>
        </Group>
      )}
      {!p.standalone && (
        <Group title={t("legacy.externalConsoleTitle")} description={t("legacy.externalConsoleDesc")}>
          <Row label={t("legacy.externalConsoleLabel")} hint={t("legacy.externalConsoleHint")}>
            <Segmented
              size="sm"
              label={t("legacy.externalConsoleLabel")}
              value={l.external_console === true ? "on" : l.external_console === false ? "off" : "auto"}
              options={[
                { value: "auto", label: t("legacy.externalConsoleAuto") },
                { value: "on", label: t("legacy.externalConsoleOn") },
                { value: "off", label: t("legacy.externalConsoleOff") },
              ]}
              onChange={(v) => void run({ type: "set_external_console", repo: p.repo, enabled: v === "auto" ? null : v === "on" })}
            />
          </Row>
          {p.installed && snap.files.ok && (
            <Row label={t("legacy.deployToGameDir")} hint={t("legacy.deployToGameDirHint")}>
              <Button size="sm" variant="secondary" disabled={snap.job.running} onClick={() => void run({ type: "deploy_to_game_dir", repo: p.repo }, t("legacy.deployToGameDirSuccess"))}>
                <Copy /> {t("legacy.deployToGameDir")}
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
  const t = useT()
  const [check, setCheck] = useState<{ ok: boolean; items: { name: string; ok: boolean }[] } | null>(null)
  useEffect(() => {
    void run<{ ok: boolean; items: { name: string; ok: boolean }[] }>({ type: "check_local_runtime", repo: p.repo }).then((res) => {
      if (res) setCheck(res)
    })
  }, [p.repo, p.installed, p.local_target])
  if (!check) return null
  return (
    <Group title={t("legacy.runtimeCheckTitle")}>
      {check.items.map((item) => (
        <Row key={item.name} label={item.name}>
          <span className={`inline-flex items-center gap-1.5 text-caption font-medium ${item.ok ? "text-ok" : "text-warn"}`}>
            {item.ok ? <CheckCircle2 className="size-3.5" /> : <AlertTriangle className="size-3.5" />}
            {item.ok ? t("common.ok") : t("common.missing")}
          </span>
        </Row>
      ))}
    </Group>
  )
}

function AddonsGroup({ project: p }: { project: Project }) {
  const t = useT()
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
    <Group title={t("library.addons.title")} description={t("legacy.addonsDesc")}>
      {list.map((addon) => {
        const isActive = Boolean(addon.on ?? addon.active)
        const fitHint = !p.installed || addon.fits === null
          ? t("legacy.addonUnknownFit")
          : addon.fits
            ? `${t("legacy.addonFits")}${addon.base ? ` (${addon.base.slice(0, 7)})` : ""}`
            : t("legacy.addonDoesNotFit")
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
          title={`${t("legacy.addonsConfirmTitle")} (${confirmAddon.name})`}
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
                {t("legacy.addonsConfirmBtn")}
              </Button>
              <Button variant="ghost" disabled={working} onClick={() => setConfirmAddon(null)}>
                {t("common.cancel")}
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
  const t = useT()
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
    ...(detected ? [{ value: "__detected", label: t("library.presets.detected", { name: detected }) }] : []),
    ...compatible.map((x) => ({ value: x.name, label: x.name })),
    { value: "__builtin_default", label: t("library.presets.default") },
    // i18n-ignore: product name
    { value: "__builtin_darner", label: "Darner (Pareto Residency)" },
    // i18n-ignore: product name
    { value: "__builtin_larp", label: "CNF / Larp (Enhanced)" },
    // i18n-ignore: product name
    { value: "__builtin_victory_nvidia", label: "VIctory-NVIDIA" },
    // i18n-ignore: product name
    { value: "__builtin_leonida", label: "Leonida" },
  ]
  const value = picked || (detected ? "__detected" : "")
  const selectedName = value === "__detected" ? null : value || null
  return (
    <Group
      title={t("library.presets.title")}
      description={t("library.presets.description")}
      action={
        <Menu>
          <MenuTrigger asChild>
            <Button size="sm" variant="ghost"><MoreHorizontal /> {t("common.import")}</Button>
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem
              onSelect={async () => {
                const path = await pickFile(t("library.presets.importTitle"), [{ name: t("library.presets.importFilter"), extensions: ["json", "ps1"] }])
                if (path) void run<string>({ type: "import_preset_file", repo: p.repo, path }).then((n) => n && toast.success(n))
              }}
            >
              <FileUp /> {t("library.presets.importFile")}
            </MenuItem>
            <MenuItem onSelect={() => setPasting("")}>
              <ClipboardPaste /> {t("library.presets.paste")}
            </MenuItem>
          </MenuContent>
        </Menu>
      }
    >
      <Row label={t("library.presets.preset")} hint={p.launch.selected_preset ? `${t("legacy.presetApplied")}: ${p.launch.selected_preset}` : t("library.presets.noneApplied")}>
        {choices.length > 0 ? (
          <Select label={t("library.presets.preset")} value={value || choices[0].value} options={choices} onChange={setPicked} />
        ) : (
          <span className="text-secondary text-fg-3">{t("library.presets.noSaved")}</span>
        )}
        <Button size="sm" variant="secondary" disabled={choices.length === 0} onClick={() => void run<string>({ type: "apply_preset", repo: p.repo, name: selectedName ?? (value ? null : choices[0]?.value ?? null) }).then((n) => n && toast.success(n))}>
          {t("library.presets.apply")}
        </Button>
        {selectedName && (
          <Menu>
            <MenuTrigger asChild>
              <Button size="icon-sm" variant="ghost" aria-label={t("library.presets.actions")}><MoreHorizontal /></Button>
            </MenuTrigger>
            <MenuContent align="end">
              <MenuItem
                onSelect={async () => {
                  const path = await saveFile(t("library.presets.exportTitle"), PRESET_FILE, [{ name: t("library.presets.exportFilter"), extensions: ["json"] }])
                  if (path) void run({ type: "export_preset", name: selectedName, path }, t("library.presets.exported"))
                }}
              >
                <Download /> {t("library.presets.exportFile")}
              </MenuItem>
              <MenuItem onSelect={() => void run<string>({ type: "preset_text", name: selectedName }).then((txt) => txt && copyText(txt).then(() => toast.success(t("common.copy"))))}>
                <Copy /> {t("library.presets.copyText")}
              </MenuItem>
              <MenuSeparator />
              <MenuItem tone="danger" onSelect={() => void run({ type: "delete_preset", repo: p.repo, name: selectedName }, selectedName).then(() => setPicked(""))}>
                <Trash2 /> {t("library.presets.delete")}
              </MenuItem>
            </MenuContent>
          </Menu>
        )}
      </Row>
      {saving ? (
        <Row stacked label={t("library.presets.saveTitle")}>
          <Input autoFocus value={saving.name} onChange={(e) => setSaving({ ...saving, name: e.target.value })} placeholder={t("library.presets.name")} aria-label={t("library.presets.name")} />
          {!p.standalone && (
            <label className="flex shrink-0 items-center gap-2 text-secondary text-fg-2">
              <Switch checked={saving.argsOnly} onCheckedChange={(argsOnly) => setSaving({ ...saving, argsOnly })} aria-label={t("library.presets.argsOnly")} /> {t("library.presets.argsOnly")}
            </label>
          )}
          <Button size="sm" variant="primary" disabled={!saving.name.trim()} onClick={() => void run<string>({ type: "save_preset", repo: p.repo, name: saving.name, include_switches: !saving.argsOnly }).then((n) => { if (n) { toast.success(n); setSaving(null); setPicked(n) } })}>
            {t("common.save")}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSaving(null)}>{t("common.cancel")}</Button>
        </Row>
      ) : pasting != null ? (
        <Row stacked label={t("library.presets.paste")}>
          <Textarea autoFocus value={pasting} onChange={(e) => setPasting(e.target.value)} rows={3} className="font-mono text-secondary" aria-label={t("library.presets.text")} />
          <Button size="sm" variant="primary" disabled={!pasting.trim()} onClick={() => void run<string>({ type: "import_preset_text", repo: p.repo, text: pasting }).then((n) => { if (n) { toast.success(n); setPasting(null) } })}>
            {t("common.import")}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setPasting(null)}>{t("common.cancel")}</Button>
        </Row>
      ) : (
        <Row label={t("library.presets.saveAsButton")} hint={t("library.presets.saveAsHint")}>
          <Button size="sm" variant="secondary" onClick={() => setSaving({ name: "", argsOnly: false })}><Save /> {t("library.presets.saveAsButton")}</Button>
        </Row>
      )}
      <Row label={t("legacy.exportProfileBtn")}>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              const dest = await saveFile(t("legacy.exportProfileBtn"), `${p.name.replace(/[^a-zA-Z0-9_-]/g, "_")}${PROFILE_SUFFIX}`, [{ name: "ZIP", extensions: ["zip"] }])
              if (dest) void run({ type: "export_profile", repo: p.repo, dest_zip: dest }, t("legacy.profileExported"))
            }}
          >
            <Package /> {t("legacy.exportProfileBtn")}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              const src = await pickFile(t("imports.profileBtn"), [{ name: "ZIP", extensions: ["zip"] }])
              if (src) void run({ type: "import_profile", repo: p.repo, src_zip: src }, t("legacy.profileImported"))
            }}
          >
            <FileUp /> {t("imports.profileBtn")}
          </Button>
        </div>
      </Row>
    </Group>
  )
}

/** One of Larp's own files, edited as raw text in a dialog. */
function LarpFileRow({ p, name }: { p: Project; name: string }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const [path, setPath] = useState("")
  const [saving, setSaving] = useState(false)
  const load = async () => {
    try {
      const res = await act<{ path: string; text: string }>({ type: "read_larp_file", repo: p.repo, name })
      setPath(res.path)
      setText(res.text)
      setOpen(true)
    } catch (error) {
      toast.error(String(error))
    }
  }
  const save = async () => {
    setSaving(true)
    try {
      await act({ type: "write_larp_file", repo: p.repo, name, text })
      toast.success(t("larp.fileSaved"))
      setOpen(false)
    } catch (error) {
      toast.error(String(error))
    } finally {
      setSaving(false)
    }
  }
  return (
    <Row label={name} hint={path || name}>
      <Button size="sm" variant="secondary" onClick={() => void load()}>
        {t("common.change")}
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={name}
        description={path}
        footer={
          <>
            <Button size="sm" variant="primary" disabled={saving} onClick={() => void save()}>
              {t("common.save")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
          </>
        }
      >
        {name === "controls.ini" && <ControlsEditor text={text} setText={setText} />}
        {name === "controls.ini" && (
          <div className="mb-2 flex gap-1.5">
            {["classic", "modern"].map((profile) => (
              <Button key={profile} size="sm" variant="ghost" onClick={() => setText((cur) => withProfile(cur, profile))}>
                {profile}
              </Button>
            ))}
          </div>
        )}
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={18} className="font-mono text-caption" aria-label={name} />
      </Dialog>
    </Row>
  )
}

/** The controls.ini actions: record a key (replace), add a key, or reset one to what was saved. */
function ControlsEditor({ text, setText }: { text: string; setText: React.Dispatch<React.SetStateAction<string>> }) {
  const t = useT()
  const saved = useRef(readControls(text).bindings)
  const [recording, setRecording] = useState<{ key: string; add: boolean } | null>(null)

  useEffect(() => {
    if (!recording) return
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.key === "Escape") {
        setRecording(null)
        return
      }
      const key = mapBrowserKey(e)
      if (!key) return
      const target = recording
      setText((cur) => {
        const values = readControls(cur).bindings.find((b) => b.key === target.key)?.values ?? []
        return setBinding(cur, target.key, target.add ? [...values, key] : [key])
      })
      setRecording(null)
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [recording, setText])

  const bindings = readControls(text).bindings
  return (
    <div className="mb-3 space-y-1.5">
      {recording && <p className="text-caption text-accent-fg">{t("larp.recording", { key: recording.key })}</p>}
      <div className="max-h-52 overflow-y-auto rounded-md border border-line">
        {bindings.map((b) => (
          <div key={b.key} className="flex items-center gap-2 border-b border-line px-2 py-1 last:border-0">
            <span className="min-w-0 flex-1 truncate font-mono text-caption text-fg-2">{b.key}</span>
            <span className="max-w-[35%] truncate font-mono text-caption text-fg-3">{b.values.join(", ")}</span>
            <Button size="sm" variant="ghost" onClick={() => setRecording({ key: b.key, add: false })}>
              {t("larp.record")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRecording({ key: b.key, add: true })}>
              {t("larp.addKey")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setText((cur) => setBinding(cur, b.key, saved.current.find((o) => o.key === b.key)?.values ?? []))}>
              {t("larp.resetKey")}
            </Button>
          </div>
        ))}
      </div>
    </div>
  )
}

interface MonitorView {
  name: string
  x: number
  y: number
  width: number
  height: number
  primary: boolean
  hdr: boolean
  peak_nits: number | null
  sdr_nits: number | null
}

/** Remembers the display for the game's window; choosing one also moves it right away. */
function GameMonitorRow() {
  const t = useT()
  const [monitors, setMonitors] = useState<MonitorView[]>([])
  const [chosen, setChosen] = useState("")
  useEffect(() => {
    act<{ monitors: MonitorView[]; saved: string | null }>({ type: "game_monitors" })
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
        options={monitors.map((m) => ({ value: `${m.x},${m.y}`, label: `${m.name}${m.primary ? " · 1" : ""} · ${m.width}×${m.height}` }))}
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
