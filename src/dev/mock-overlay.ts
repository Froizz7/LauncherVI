// The in-game bar in the browser mock (?view=ingame-bar, src/features/overlay): a game started
// 47 minutes ago. ?hotkey=0 shows the tooltip for Ctrl+Shift+H held by another program; Stop
// says "Stopping…" until the page is reloaded.
import type { BarAction, BarInfo } from "@/features/overlay/bar"

const params = new URLSearchParams(typeof location === "undefined" ? "" : location.search)
const startedAt = Date.now() - 47 * 60_000
let stopping = false
let muted = false
let rpc_enabled = true
let rpc_show_build = true
let volume = 0.8
let scale = 0
let offset: [number, number] = [0, 0]
const devices = [
  { id: "mock-speakers", name: "Speakers (Realtek)", default: true },
  { id: "mock-headset", name: "Headset (USB)", default: false },
]

export function mockBarInfo(): BarInfo | null {
  return {
    name: "AvatarManz",
    repo: "AvatarManz/VIctory-NVIDIA",
    build: "4f9c2e1",
    started_at: startedAt,
    stopping,
    hotkey: params.get("hotkey") !== "0",
    hotkey_label: "F8",
    muted,
    rpc_enabled,
    rpc_show_build,
    spotify_installed: true,
    spotify_track: "Kavinsky - Nightcall",
    volume,
    devices,
    stats: { cpu: 63.4, memory_mb: 5120, width: 1920, height: 1080 },
    scale,
    offset,
  }
}

export function mockBarDo(what: BarAction): void {
  if (what === "stop") stopping = true
  else if (what === "mute") muted = !muted
  else if (what === "rpc_toggle") rpc_enabled = !rpc_enabled
  else if (what === "rpc_build_toggle") rpc_show_build = !rpc_show_build
}

export function mockBarCapture(): string {
  return "C:\\Users\\you\\AppData\\Roaming\\LauncherVI\\screenshots\\LauncherVI-mock.png"
}

export function mockBarCheckpoint(): string {
  return "Checkpoint - In-game 20261209T170000Z"
}

export function mockBarSetVolume(level: number): number {
  volume = Math.min(1, Math.max(0, level))
  return volume
}

export function mockBarSetDevice(id: string): void {
  for (const device of devices) device.default = device.id === id
}

export function mockBarLayout(nextScale: number | null, nextOffset: [number, number] | null): void {
  if (nextScale != null) scale = nextScale
  if (nextOffset) offset = nextOffset
}
