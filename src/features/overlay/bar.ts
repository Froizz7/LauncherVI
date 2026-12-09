import { inTauri } from "@/lib/api"

/** One audio output (src-tauri/src/ingame_bar.rs `Device`). */
export interface AudioDevice {
  id: string
  name: string
  default: boolean
}

/** The game's use of the PC (src-tauri/src/ingame_bar.rs `Stats`). */
export interface BarStats {
  /** Percent of one core, so it can pass 100 on a multi-core PC. */
  cpu: number
  /** Working set, in MB. */
  memory_mb: number
  width: number
  height: number
}

/** What the in-game bar shows (src-tauri/src/ingame_bar.rs `Info`); null once the game has ended. */
export interface BarInfo {
  name: string
  repo: string
  build: string | null
  /** When Play started the game, in milliseconds since 1970. */
  started_at: number
  stopping: boolean
  /** Hotkey works: no other program holds those keys. */
  hotkey: boolean
  hotkey_label: string
  muted: boolean
  rpc_enabled: boolean
  rpc_show_build: boolean
  spotify_installed?: boolean
  spotify_track?: string | null
  /** The game's volume on its audio session, 0 to 1. */
  volume: number
  devices: AudioDevice[]
  stats: BarStats
  /** The bar's size step: 0 is 100 %, 1 is 125 %, 2 is 150 %. */
  scale: number
  /** Where the player dragged the bar from its first place. */
  offset: [number, number]
}

export type BarAction =
  | "launcher"
  | "stop"
  | "restart"
  | "fullscreen"
  | "borderless"
  | "recenter"
  | "mute"
  | "hide"
  | "rpc_toggle"
  | "rpc_build_toggle"
  | "spotify_play_pause"
  | "spotify_next"
  | "spotify_prev"

/** How long the game has run, as the bar says it: under a minute, minutes, then hours and minutes. */
export type Played = { kind: "justStarted" } | { kind: "minutes"; minutes: number } | { kind: "hours"; hours: number; minutes: number }

export function playedFor(startedAt: number, now: number): Played {
  const minutes = Math.floor(Math.max(0, now - startedAt) / 60_000)
  if (minutes < 1) return { kind: "justStarted" }
  if (minutes < 60) return { kind: "minutes", minutes }
  return { kind: "hours", hours: Math.floor(minutes / 60), minutes: minutes % 60 }
}

/** The bar's info from the launcher; in the browser mock, a game started 47 minutes ago (?view=ingame-bar). */
export async function barInfo(): Promise<BarInfo | null> {
  if (!inTauri) return (await import("@/dev/mock-overlay")).mockBarInfo()
  const { invoke } = await import("@tauri-apps/api/core")
  return invoke<BarInfo | null>("ingame_bar_info")
}

/** Sends an action from the F8 in-game overlay menu to the launcher. */
export async function barDo(what: BarAction): Promise<void> {
  if (!inTauri) return (await import("@/dev/mock-overlay")).mockBarDo(what)
  const { invoke } = await import("@tauri-apps/api/core")
  await invoke("ingame_bar_do", { what })
}

/** Takes a picture of the game; the saved file's path. */
export async function barCapture(): Promise<string> {
  if (!inTauri) return (await import("@/dev/mock-overlay")).mockBarCapture()
  const { invoke } = await import("@tauri-apps/api/core")
  return invoke<string>("ingame_bar_capture")
}

/** Saves the current save as a checkpoint; the checkpoint's name. */
export async function barCheckpoint(): Promise<string> {
  if (!inTauri) return (await import("@/dev/mock-overlay")).mockBarCheckpoint()
  const { invoke } = await import("@tauri-apps/api/core")
  return invoke<string>("ingame_bar_checkpoint")
}

/** Sets the game's volume (0 to 1); the level applied. */
export async function barSetVolume(level: number): Promise<number> {
  if (!inTauri) return (await import("@/dev/mock-overlay")).mockBarSetVolume(level)
  const { invoke } = await import("@tauri-apps/api/core")
  return invoke<number>("ingame_bar_set_volume", { level })
}

/** Makes an audio output the default one. */
export async function barSetDevice(id: string): Promise<void> {
  if (!inTauri) return (await import("@/dev/mock-overlay")).mockBarSetDevice(id)
  const { invoke } = await import("@tauri-apps/api/core")
  await invoke("ingame_bar_set_device", { id })
}

/** Saves the bar's size step and drag offset for the next Play. */
export async function barLayout(scale: number | null, offset: [number, number] | null): Promise<void> {
  if (!inTauri) return (await import("@/dev/mock-overlay")).mockBarLayout(scale, offset)
  const { invoke } = await import("@tauri-apps/api/core")
  await invoke("ingame_bar_layout", { scale, offset })
}
