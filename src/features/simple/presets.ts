import type { useT } from "@/i18n"

/**
 * The presets a build can be launched with, in Americas Launcher's plain names. Default has no
 * plain name and takes its label from the library strings.
 *
 * apply_preset stores the plain label ("Default", "LarpCity", "Vodka") in
 * launch.selected_preset, not the tag, so tagOf() maps it back for the selected state.
 */
export const DEFAULT_PRESET = "__builtin_default"
export const PRESETS = [DEFAULT_PRESET, "__builtin_larp", "__builtin_victory_nvidia"] as const

/** LarpCity and Vodka keep their names in every language; only Default is translated. */
export function presetName(tag: string, t: ReturnType<typeof useT>) {
  // i18n-ignore: product name
  if (tag === "__builtin_larp") return "LarpCity"
  // i18n-ignore: product name
  if (tag === "__builtin_victory_nvidia") return "Vodka"
  return t("library.presets.default")
}

/** The stored preset label, back to its builtin tag, or null for a custom preset. */
export function tagOf(label: string | null | undefined): string | null {
  switch (label) {
    case "Default":
    case DEFAULT_PRESET:
      return DEFAULT_PRESET
    case "LarpCity":
    case "__builtin_larp":
      return "__builtin_larp"
    case "Vodka":
    case "__builtin_victory_nvidia":
      return "__builtin_victory_nvidia"
    default:
      return null
  }
}
