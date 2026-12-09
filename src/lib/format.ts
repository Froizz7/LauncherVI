import { t } from "@/i18n"
import type { Graphics, MemorySaver, OutputResolution, Project, SaveSlot, StageKind, SystemInfo } from "./types"

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ["KB", "MB", "GB", "TB"]
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return `${value.toFixed(1)} ${units[unit]}`
}

export function formatSaveSlotTitle(slot: SaveSlot, _lang?: "en" | "fr"): string {
  if (slot.kind === "autosave") return t("format.saveSlot.autosave", { id: slot.id })
  const m = slot.id.match(/^SARC(\d+)$/i)
  if (m) {
    const n = Number.parseInt(m[1], 10)
    return t("format.saveSlot.slot", { n: n + 1, id: slot.id })
  }
  if (slot.kind === "profile") return t("format.saveSlot.profile", { id: slot.id })
  if (slot.id.startsWith("Settings")) return t("format.saveSlot.profileSettings")
  return slot.id
}

export const MODES = [
  { id: "fast", seriesS: true, scale: 0.5, output: "Default", memory: "Light" },
  { id: "balanced", seriesS: true, scale: 0.75, output: "Default", memory: "Normal" },
  { id: "best", seriesS: false, scale: 1, output: "Screen", memory: "Normal" },
] as const

export type ModeId = (typeof MODES)[number]["id"]

export const modeLabel = (id: ModeId) => t(`format.mode.${id}.label`)
export const modeDetail = (id: ModeId) => t(`format.mode.${id}.detail`)

export function graphicsMode(g: Graphics): ModeId | null {
  const m = MODES.find(
    (m) =>
      g.series_s === m.seriesS &&
      (!m.seriesS || Math.abs(g.render_scale - m.scale) < 0.01) &&
      (m.seriesS || !g.output || g.output === m.output) &&
      (!g.memory || g.memory === m.memory),
  )
  return m?.id ?? null
}

export function withMode(g: Graphics, id: ModeId): Graphics {
  const m = MODES.find((m) => m.id === id)!
  return { ...g, series_s: m.seriesS, render_scale: m.scale, output: m.output, memory: m.memory }
}

export function recommendedMode(system: SystemInfo | null): ModeId {
  const vram = Math.max(0, ...(system?.gpus ?? []).map((g) => g.vram_gb ?? 0))
  const ram = system?.ram_gb ?? 0
  const small = (vram > 0 && vram <= 8) || (ram > 0 && ram <= 16)
  return small ? "fast" : "balanced"
}

export const OUTPUTS: OutputResolution[] = ["Default", "Screen", "P720", "P936", "P1080", "P1440", "P2160"]

export function outputLabel(id: OutputResolution): string {
  if (id === "Default") return t("format.output.default")
  if (id === "Screen") return t("format.output.screen")
  return id === "P2160" ? "2160p (4K)" : `${id.slice(1)}p`
}

export const MEMORY_SAVERS: readonly MemorySaver[] = ["Normal", "Light", "VeryLight"]
export const memoryLabel = (id: MemorySaver) => t(`format.memory.${id}`)

export const gpuText = (gpu: string[]) => gpu.join(" · ")

export function fps(p: Project) {
  return p.fps != null && p.fps >= 0.5 ? Math.round(p.fps) : null
}

export function shortCommit(c: string | null | undefined) {
  return c ? c.slice(0, 7) : null
}

/** A short stage for small places; supports `(kind, stage)` or single `(stage)`. */
export function shortStage(first: StageKind | string, second?: string): string {
  if (second !== undefined) {
    switch (first) {
      case "downloading":
      case "building":
      case "warming":
      case "installing_tools":
      case "uninstalling":
      case "moving":
      case "importing":
      case "checking":
      case "queued":
      case "playing":
      case "update_failed":
      case "failed":
        return t(`format.stage.${first}`)
      default:
        return second
    }
  }
  const stage = first
  if (stage.startsWith("Downloading")) return t("format.stage.downloading")
  if (stage.startsWith("Building")) return t("format.stage.building")
  if (stage.startsWith("Warming")) return t("format.stage.warming")
  if (stage.startsWith("Installing")) return t("format.stage.installing_tools")
  if (stage.startsWith("Uninstalling")) return t("format.stage.uninstalling")
  if (stage.startsWith("Moving")) return t("format.stage.moving")
  if (stage.startsWith("Extracting")) return t("format.stage.importing")
  if (stage === "Playing") return t("format.stage.playing")
  return stage
}
