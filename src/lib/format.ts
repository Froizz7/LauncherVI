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

export function formatSaveSlotTitle(slot: SaveSlot, lang: "en" | "fr"): string {
  if (slot.kind === "autosave") return lang === "fr" ? `Sauvegarde auto (${slot.id})` : `Autosave (${slot.id})`
  const m = slot.id.match(/^SARC(\d+)$/i)
  if (m) {
    const n = Number.parseInt(m[1], 10)
    return lang === "fr" ? `Emplacement ${n + 1} (${slot.id})` : `Slot ${n + 1} (${slot.id})`
  }
  if (slot.kind === "profile") return lang === "fr" ? `Profil joueur (${slot.id})` : `Player profile (${slot.id})`
  if (slot.id.startsWith("Settings")) return lang === "fr" ? "Paramètres profil jeu" : "Game profile settings"
  return slot.id
}

export const MODES = [
  { id: "fast", seriesS: true, scale: 0.5, output: "Default", memory: "Light", label: "Fast", detail: "Half resolution, scaled up" },
  { id: "balanced", seriesS: true, scale: 0.75, output: "Default", memory: "Normal", label: "Balanced", detail: "Three quarters, scaled up" },
  { id: "best", seriesS: false, scale: 1, output: "Screen", memory: "Normal", label: "Best quality", detail: "Full resolution" },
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

export const OUTPUTS: ({ id: OutputResolution; label: string })[] = [
  { id: "Default", label: "Game default" },
  { id: "Screen", label: "Fit screen (16:9)" },
  { id: "P720", label: "720p" },
  { id: "P936", label: "936p" },
  { id: "P1080", label: "1080p" },
  { id: "P1440", label: "1440p" },
  { id: "P2160", label: "2160p (4K)" },
]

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
  if (stage.startsWith("Downloading")) return "Downloading"
  if (stage.startsWith("Building")) return "Building"
  if (stage.startsWith("Warming")) return "Warming up"
  if (stage.startsWith("Installing")) return "Installing tools"
  if (stage.startsWith("Uninstalling")) return "Uninstalling"
  if (stage.startsWith("Moving")) return "Moving"
  if (stage.startsWith("Extracting")) return "Importing"
  if (stage === "Playing") return "Playing"
  return stage
}
