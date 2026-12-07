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
  }
}

export function mockBarDo(what: BarAction): void {
  if (what === "stop") stopping = true
  else if (what === "mute") muted = !muted
  else if (what === "rpc_toggle") rpc_enabled = !rpc_enabled
  else if (what === "rpc_build_toggle") rpc_show_build = !rpc_show_build
}
