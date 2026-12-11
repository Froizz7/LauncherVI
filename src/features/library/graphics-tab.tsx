import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Group, Row } from "@/components/ui/group"
import { Segmented } from "@/components/ui/segmented"
import { Select } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { useT as useT221 } from "@/i18n"
import { graphicsMode, MODES, OUTPUTS, modeDetail, modeLabel, outputLabel, withMode } from "@/lib/format"
import { useT } from "@/i18n"
import { run } from "@/lib/store"
import type { Graphics, Project } from "@/lib/types"
import { ReshadeGroup, ReshadePackages } from "@/features/library/reshade-group"

const CONSOLES = [
  // i18n-ignore: console name.
  { value: "x", label: "Series X" },
  // i18n-ignore: console name.
  { value: "s", label: "Series S" },
] as const

const FRAME_RATES = [30, 40, 60] as const
const DEFAULT_FRAME_RATE = 60

/** One click for a VRAM budget: the memory saver and streaming together. */
const MEMORY_PRESETS = [
  { id: "low", memory: "VeryLight", stream_budget: true },
  { id: "balanced", memory: "Light", stream_budget: true },
  { id: "high", memory: "Normal", stream_budget: true },
] as const

export function GraphicsTab({ project: p }: { project: Project }) {
  const t = useT()
  const [packages, setPackages] = useState(false)
  if (packages && p.reshade) return <ReshadePackages project={p} back={() => setPackages(false)} />
  if (p.standalone && !p.launch_profile) {
    return <p className="text-body text-fg-3">{t("library.graphics.standalone")}</p>
  }
  const g = p.launch.graphics
  const set = (graphics: Graphics) => void run({ type: "set_project_graphics", repo: p.repo, graphics })
  if (p.launch_profile) {
    return (
      <div className="max-w-[760px] space-y-8">
        <Group>
          <Row label={t("library.graphics.useDefaults")} hint={p.launch.graphics_override ? t("legacy.useDefaultGraphicsHintOff") : t("legacy.useDefaultGraphicsHintOn")}>
            <Switch
              checked={!p.launch.graphics_override}
              onCheckedChange={(on) => void run({ type: "set_project_graphics", repo: p.repo, graphics: on ? null : g })}
              aria-label={t("library.graphics.useDefaults")}
            />
          </Row>
        </Group>
        <RuntimeGroup graphics={g} onChange={set} console />
        {p.reshade && <ReshadeGroup project={p} openPackages={() => setPackages(true)} />}
      </div>
    )
  }
  return (
    <div className="max-w-[760px] space-y-8">
      <Group>
        <Row label={t("library.graphics.useDefaults")} hint={p.launch.graphics_override ? t("legacy.useDefaultGraphicsHintOff") : t("legacy.useDefaultGraphicsHintOn")}>
          <Switch
            checked={!p.launch.graphics_override}
            onCheckedChange={(on) => void run({ type: "set_project_graphics", repo: p.repo, graphics: on ? null : g })}
            aria-label={t("library.graphics.useDefaults")}
          />
        </Row>
        <Row label={t("library.graphics.keepGame")} hint={t("library.graphics.keepGameHint")}>
          <Switch
            checked={p.launch.keep_game_settings}
            onCheckedChange={(v) => void run({ type: "set_keep_game_settings", repo: p.repo, value: v })}
            aria-label={t("library.graphics.keepGame")}
          />
        </Row>
      </Group>
      <GraphicsGroups graphics={g} onChange={set} />
    </div>
  )
}

export function RuntimeGroup({ graphics: g, onChange, console = false }: { graphics: Graphics; onChange(g: Graphics): void; console?: boolean }) {
  const t = useT221()
  const r = g.runtime ?? { frame_rate: null, stream_budget: true, skip_intro: true }
  const rates = [
    { value: "default", label: t("library.graphics.frameRateDefault", { fps: DEFAULT_FRAME_RATE }) },
    ...FRAME_RATES.map((fps) => ({ value: String(fps), label: String(fps) })),
  ]
  return (
    <Group title={t("library.graphics.runtime")} description={t("library.graphics.runtimeHint")}>
      {console && (
        <Row label={t("library.graphics.console")} hint={t("library.graphics.consoleHint")}>
          <Select label={t("library.graphics.console")} value={g.series_s ? "s" : "x"} options={CONSOLES} onChange={(v) => onChange({ ...g, series_s: v === "s" })} />
        </Row>
      )}
      <Row label={t("library.graphics.frameRate")} hint={t("library.graphics.frameRateHint")}>
        <Select
          label={t("library.graphics.frameRate")}
          value={r.frame_rate === null ? "default" : String(r.frame_rate)}
          options={rates}
          onChange={(v) => onChange({ ...g, runtime: { ...r, frame_rate: v === "default" ? null : Number(v) } })}
        />
      </Row>
      <Row label={t("library.graphics.streamBudget")} hint={t("library.graphics.streamBudgetHint")}>
        <Switch checked={r.stream_budget} onCheckedChange={(stream_budget) => onChange({ ...g, runtime: { ...r, stream_budget } })} aria-label={t("library.graphics.streamBudget")} />
      </Row>
      <Row label={t("library.graphics.skipIntro")} hint={t("library.graphics.skipIntroHint")}>
        <Switch checked={r.skip_intro} onCheckedChange={(skip_intro) => onChange({ ...g, runtime: { ...r, skip_intro } })} aria-label={t("library.graphics.skipIntro")} />
      </Row>
    </Group>
  )
}

export function GraphicsGroups({ graphics: g, onChange }: { graphics: Graphics; onChange(g: Graphics): void }) {
  const t = useT()
  const mode = graphicsMode(g)
  return (
    <>
      <Group title={t("library.graphics.quality")} description={t("library.graphics.qualityHint")}>
        <Row label={t("library.graphics.preset")} hint={mode ? modeDetail(mode) : `${Math.round(g.render_scale * 100)}%`}>
          <Segmented
            label={t("library.graphics.preset")}
            value={mode}
            options={MODES.map((m) => ({ value: m.id, label: modeLabel(m.id) }))}
            onChange={(id) => onChange(withMode(g, id))}
          />
        </Row>
        <Row label={t("library.graphics.console")} hint={t("library.graphics.consoleHint")}>
          <Select
            label={t("library.graphics.console")}
            value={g.series_s ? "s" : "x"}
            options={CONSOLES.map((c) => ({ value: c.value, label: c.label }))}
            onChange={(v) => onChange({ ...g, series_s: v === "s" })}
          />
        </Row>
        <Row label={t("library.graphics.output")} hint={t("library.graphics.outputHint")}>
          <Select
            label={t("library.graphics.output")}
            value={g.output}
            options={OUTPUTS.map((id) => ({ value: id, label: outputLabel(id) }))}
            onChange={(output) => onChange({ ...g, output })}
          />
        </Row>
        <Row label={t("library.graphics.memory")} hint={t("library.graphics.memoryHint")}>
          <Select
            label={t("library.graphics.memory")}
            value={g.memory ?? "Normal"}
            options={[
              { value: "Normal", label: t("format.memory.Normal") },
              { value: "Light", label: t("legacy.memoryLight") },
              { value: "VeryLight", label: t("legacy.memoryVeryLight") },
            ]}
            onChange={(memory) => onChange({ ...g, memory })}
          />
        </Row>
        <Row label={t("library.graphics.memoryPreset")} hint={t("library.graphics.memoryPresetHint")}>
          <div className="flex flex-wrap gap-1.5">
            {MEMORY_PRESETS.map((preset) => (
              <Button
                key={preset.id}
                size="sm"
                variant="secondary"
                onClick={() =>
                  onChange({
                    ...g,
                    memory: preset.memory,
                    runtime: { ...(g.runtime ?? { frame_rate: null, skip_intro: true, stream_budget: true }), stream_budget: preset.stream_budget },
                  })
                }
              >
                {t(`library.graphics.memoryPresets.${preset.id}`)}
              </Button>
            ))}
          </div>
        </Row>
      </Group>
      <Group title={t("library.graphics.fixes")}>
        <Row label={t("library.graphics.fix8gb")} hint={t("library.graphics.fix8gbHint")}>
          <Switch checked={g.fix_8gb} onCheckedChange={(fix_8gb) => onChange({ ...g, fix_8gb })} aria-label={t("library.graphics.fix8gb")} />
        </Row>
        <Row label={t("library.graphics.brightShadows")} hint={t("library.graphics.brightShadowsHint")}>
          <Switch checked={g.bright_shadows} onCheckedChange={(bright_shadows) => onChange({ ...g, bright_shadows })} aria-label={t("library.graphics.brightShadows")} />
        </Row>
        <Row label={t("library.graphics.fullscreen")} hint={t("library.graphics.fullscreenHint")}>
          <Switch checked={g.fullscreen} onCheckedChange={(fullscreen) => onChange({ ...g, fullscreen })} aria-label={t("library.graphics.fullscreen")} />
        </Row>
      </Group>
    </>
  )
}
