import { Group, Row } from "@/components/ui/group"
import { Segmented } from "@/components/ui/segmented"
import { Select } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { useT as useT221 } from "@/i18n"
import { graphicsMode, MODES, OUTPUTS, withMode } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { run } from "@/lib/store"
import type { Graphics, Project } from "@/lib/types"

const CONSOLES = [
  { value: "x", label: "Series X" },
  { value: "s", label: "Series S" },
] as const

const FRAME_RATES = [30, 40, 60] as const
const DEFAULT_FRAME_RATE = 60

export function GraphicsTab({ project: p }: { project: Project }) {
  const { t } = useT()
  if (p.standalone && !p.launch_profile) {
    return <p className="text-body text-fg-3">{t.standaloneGraphicsNote}</p>
  }
  const g = p.launch.graphics
  const set = (graphics: Graphics) => void run({ type: "set_project_graphics", repo: p.repo, graphics })
  if (p.launch_profile) {
    return (
      <div className="max-w-[760px] space-y-8">
        <Group>
          <Row label={t.useDefaultGraphics} hint={p.launch.graphics_override ? t.useDefaultGraphicsHintOff : t.useDefaultGraphicsHintOn}>
            <Switch
              checked={!p.launch.graphics_override}
              onCheckedChange={(on) => void run({ type: "set_project_graphics", repo: p.repo, graphics: on ? null : g })}
              aria-label={t.useDefaultGraphics}
            />
          </Row>
        </Group>
        <RuntimeGroup graphics={g} onChange={set} console />
      </div>
    )
  }
  return (
    <div className="max-w-[760px] space-y-8">
      <Group>
        <Row label={t.useDefaultGraphics} hint={p.launch.graphics_override ? t.useDefaultGraphicsHintOff : t.useDefaultGraphicsHintOn}>
          <Switch
            checked={!p.launch.graphics_override}
            onCheckedChange={(on) => void run({ type: "set_project_graphics", repo: p.repo, graphics: on ? null : g })}
            aria-label={t.useDefaultGraphics}
          />
        </Row>
        <Row label={t.keepGameSettings} hint={t.keepGameSettingsHint}>
          <Switch
            checked={p.launch.keep_game_settings}
            onCheckedChange={(v) => void run({ type: "set_keep_game_settings", repo: p.repo, value: v })}
            aria-label={t.keepGameSettings}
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
  const { t } = useT()
  const mode = graphicsMode(g)
  const modeLabels: Record<(typeof MODES)[number]["id"], { label: string; detail: string }> = {
    fast: { label: t.presetFast, detail: t.presetFastDetail },
    balanced: { label: t.presetBalanced, detail: t.presetBalancedDetail },
    best: { label: t.presetBest, detail: t.presetBestDetail },
  }
  return (
    <>
      <Group title={t.qualityTitle} description={t.qualityDesc}>
        <Row label={t.presetTitle} hint={mode ? modeLabels[mode].detail : `${Math.round(g.render_scale * 100)}%`}>
          <Segmented
            label={t.presetTitle}
            value={mode}
            options={MODES.map((m) => ({ value: m.id, label: modeLabels[m.id].label }))}
            onChange={(id) => onChange(withMode(g, id))}
          />
        </Row>
        <Row label={t.consoleProfile} hint={t.consoleProfileHint}>
          <Select
            label={t.consoleProfile}
            value={g.series_s ? "s" : "x"}
            options={[{ value: "x", label: "Series X" }, { value: "s", label: "Series S" }]}
            onChange={(v) => onChange({ ...g, series_s: v === "s" })}
          />
        </Row>
        <Row label={t.outputResolution} hint={t.outputResolutionHint}>
          <Select
            label={t.outputResolution}
            value={g.output}
            options={OUTPUTS.map((o) => ({ value: o.id, label: o.id === "Default" ? t.gameDefaultRes : o.id === "Screen" ? t.fitScreenRes : o.label }))}
            onChange={(output) => onChange({ ...g, output })}
          />
        </Row>
        <Row label={t.memorySaverLabel} hint={t.memorySaverHint}>
          <Select
            label={t.memorySaverLabel}
            value={g.memory ?? "Normal"}
            options={[
              { value: "Normal", label: t.memoryNormal },
              { value: "Light", label: t.memoryLight },
              { value: "VeryLight", label: t.memoryVeryLight },
            ]}
            onChange={(memory) => onChange({ ...g, memory })}
          />
        </Row>
      </Group>
      <Group title={t.fixesDisplayTitle}>
        <Row label={t.fix8gb} hint={t.fix8gbHint}>
          <Switch checked={g.fix_8gb} onCheckedChange={(fix_8gb) => onChange({ ...g, fix_8gb })} aria-label={t.fix8gb} />
        </Row>
        <Row label={t.brightShadows} hint={t.brightShadowsHint}>
          <Switch checked={g.bright_shadows} onCheckedChange={(bright_shadows) => onChange({ ...g, bright_shadows })} aria-label={t.brightShadows} />
        </Row>
        <Row label={t.borderlessFullscreen} hint={t.borderlessFullscreenHint}>
          <Switch checked={g.fullscreen} onCheckedChange={(fullscreen) => onChange({ ...g, fullscreen })} aria-label={t.borderlessFullscreen} />
        </Row>
      </Group>
    </>
  )
}
