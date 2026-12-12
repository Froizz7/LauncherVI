// i18n-ignore-file: F10 menu keys and their stored values, as AmericasLauncher's LarpCitySettings.cs
// names them. The labels and hints the player reads live in the larp.menu.* message keys.

import type { Key } from "@/i18n"

/** The `larp.menu.*` keys `t()` accepts with no parameters. */
export type LarpMenuKey = Extract<Key, `larp.menu.${string}`>

/** One F10 menu row: `key` in menu_style.ini, its allowed `values`, and its read text. */
export interface LarpMenuSetting {
  key: string
  label: LarpMenuKey
  hint: LarpMenuKey
  values: string[]
  /** Displayed text for the stored values whose text is not the value itself. */
  text?: Record<string, LarpMenuKey>
  /** Read and written in options.ini instead of menu_style.ini. */
  file?: "options.ini"
}

// LarpCitySettings.Menu, in its order, minus console (chosen by the Series S / Series X launch).
export const LARP_MENU_SETTINGS: LarpMenuSetting[] = [
  { key: "style", label: "larp.menu.style", hint: "larp.menu.styleHint", values: ["classic", "new"] },
  { key: "see", label: "larp.menu.see", hint: "larp.menu.seeHint", values: ["20", "0", "10", "30", "40", "50", "60", "70", "80"] },
  { key: "text", label: "larp.menu.text", hint: "larp.menu.textHint", values: ["small", "medium", "large", "xlarge"] },
  { key: "display_mode", label: "larp.menu.displayMode", hint: "larp.menu.displayModeHint", values: ["windowed", "borderless"] },
  { key: "stretch", label: "larp.menu.stretch", hint: "larp.menu.stretchHint", values: ["0", "1"], text: { "0": "larp.menu.off", "1": "larp.menu.on" } },
  { key: "controls", label: "larp.menu.controls", hint: "larp.menu.controlsHint", values: ["auto", "mnk", "pad"], text: { mnk: "larp.menu.mnk", pad: "larp.menu.pad" } },
  { key: "prompts", label: "larp.menu.prompts", hint: "larp.menu.promptsHint", values: ["auto", "xbox", "playstation", "keys"] },
  { key: "ds_triggers", label: "larp.menu.dsTriggers", hint: "larp.menu.dsTriggersHint", values: ["auto", "1", "0"], text: { "1": "larp.menu.on", "0": "larp.menu.off" } },
  { key: "ds_trigger_strength", label: "larp.menu.dsTriggerStrength", hint: "larp.menu.dsTriggerStrengthHint", values: ["strong", "medium", "weak", "off"] },
  { key: "ds_lightbar", label: "larp.menu.dsLightbar", hint: "larp.menu.dsLightbarHint", values: ["dynamic", "off", "blue", "red", "amber", "magenta", "white"] },
  { key: "ds_haptics", label: "larp.menu.dsHaptics", hint: "larp.menu.dsHapticsHint", values: ["auto", "1", "0"], text: { "1": "larp.menu.on", "0": "larp.menu.off" } },
  { key: "haptics_gain", label: "larp.menu.hapticsGain", hint: "larp.menu.hapticsGainHint", values: ["8", "0", "4", "6", "10", "12", "14"] },
  { key: "fg_backend", label: "larp.menu.fgBackend", hint: "larp.menu.fgBackendHint", values: ["ngx", "streamline"], text: { ngx: "larp.menu.ngx", streamline: "larp.menu.streamline" } },
  { key: "mfg_unlocker", label: "larp.menu.mfgUnlocker", hint: "larp.menu.mfgUnlockerHint", values: ["0", "1"], text: { "1": "larp.menu.on", "0": "larp.menu.off" } },
  { key: "advisor", label: "larp.menu.advisor", hint: "larp.menu.advisorHint", values: ["1", "0"], text: { "1": "larp.menu.on", "0": "larp.menu.off" } },
  { key: "perf_overlay", label: "larp.menu.perfOverlay", hint: "larp.menu.perfOverlayHint", values: ["0", "mini", "1"], text: { "0": "larp.menu.off", mini: "larp.menu.small", "1": "larp.menu.medium" } },
  { key: "panel_scale", label: "larp.menu.panelScale", hint: "larp.menu.panelScaleHint", values: ["100", "50", "60", "70", "80", "90", "110", "120", "130", "140", "150"] },
  { key: "panel_corner", label: "larp.menu.panelCorner", hint: "larp.menu.panelCornerHint", values: ["top-left", "top-right", "bottom-left", "bottom-right"] },
  { key: "panel_opacity", label: "larp.menu.panelOpacity", hint: "larp.menu.panelOpacityHint", values: ["50", "0", "25", "75", "100"] },
  { key: "panel_color", label: "larp.menu.panelColor", hint: "larp.menu.panelColorHint", values: ["black", "plum", "graphite", "navy", "petrol", "forest", "wine", "violet", "brown", "midnight"] },
  { key: "panel_small_detail", label: "larp.menu.panelSmallDetail", hint: "larp.menu.panelSmallDetailHint", values: ["1", "0"], text: { "1": "larp.menu.on", "0": "larp.menu.off" } },
  { key: "frame_rate", label: "larp.menu.frameRate", hint: "larp.menu.frameRateHint", values: ["60", "30", "40"], file: "options.ini" },
  { key: "stream_budget", label: "larp.menu.packageBudget", hint: "larp.menu.packageBudgetHint", values: ["default", "2000", "3000", "4000", "5000", "6000"], file: "options.ini" },
]

/** F10's own stream budget in menu_style.ini, separate from the package's options.ini one. */
export const LARP_MENU_BUDGET: LarpMenuSetting = {
  key: "stream_budget",
  label: "larp.menu.menuBudget",
  hint: "larp.menu.menuBudgetHint",
  values: ["default", "2000", "3000", "4000", "5000", "6000"],
}

/** GPU memory budget (MiB) in menu_style.ini; blank means the system budget. */
export const LARP_CARD_BUDGET = { key: "card_budget", min: 1, max: 1048576 }

/** A flat `key = value` file's entries, last one per key winning, as CnfIni.Rows reads them. */
export function flatEntries(text: string): Map<string, string> {
  const out = new Map<string, string>()
  for (const raw of text.split(/\r?\n/)) {
    const content = raw.split(/[;#]/)[0]
    const eq = content.indexOf("=")
    if (eq <= 0) continue
    const key = content.slice(0, eq).trim()
    const value = content.slice(eq + 1).trim()
    if (key && value) out.set(key, value)
  }
  return out
}

/** Sets a flat key, replacing every existing line with it, appending when absent. `null` removes it. */
export function putFlat(text: string, key: string, value: string | null): string {
  const lines = text.split(/\r?\n/).filter((line) => {
    const content = line.split(/[;#]/)[0]
    const eq = content.indexOf("=")
    return eq <= 0 || content.slice(0, eq).trim() !== key
  })
  if (value !== null && value !== "") lines.push(`${key}=${value}`)
  return lines.filter((line) => line.trim().length > 0).join("\n")
}
