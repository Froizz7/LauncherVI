import { t as translate } from "@/i18n"

/** The old dictionary's two languages; the window itself speaks every `Locale`. */
export type Lang = "en" | "fr"

/** The old dictionary's keys, now messages under `legacy.*` in the catalogs. */
export type Dict = Record<keyof (typeof import("@/i18n/messages/en/legacy"))["default"], string>

export function sortLabel(index: number, _t?: unknown): string {
  return [translate("legacy.bestMatchSort"), translate("format.sort.name"), translate("format.sort.fps"), translate("format.sort.stars"), translate("format.sort.commits"), translate("legacy.sortSource"), translate("legacy.sortLastPush")][index] ?? translate("legacy.bestMatchSort")
}

export function stageLabel(stage: string | null | undefined, _t?: unknown): string | null {
  switch (stage) {
    case "playable":
      return translate("legacy.stagePlayable")
    case "partial":
      return translate("legacy.stagePartial")
    case "world":
      return translate("legacy.stageWorld")
    case "menu":
      return translate("library.mods.kinds.menu")
    case "boots":
      return translate("legacy.stageBoots")
    case "loads":
      return translate("legacy.stageLoads")
    default:
      return null
  }
}

// i18n-ignore: stage prefixes from the backend.
const STAGE_SUBMODULES = "Updating submodules"
// i18n-ignore: stage prefix from the backend.
const STAGE_LOCAL_CHECK = "Checking local"
// i18n-ignore: stage prefix from the backend.
const STAGE_SCRIPT_FINISHED = "Script finished"

export function shortStageT(stage: string, _lang?: string): string {
  if (stage.startsWith("Downloading")) return translate("format.stage.downloading")
  if (stage.startsWith(STAGE_SUBMODULES)) return translate("format.shortStage.submodules")
  if (stage.startsWith(STAGE_LOCAL_CHECK)) return translate("format.shortStage.localCheck")
  if (stage.startsWith("Building")) return translate("format.stage.building")
  if (stage.startsWith("Running")) return translate("format.shortStage.runningScript")
  if (stage.startsWith(STAGE_SCRIPT_FINISHED)) return translate("format.shortStage.scriptFinished")
  if (stage.startsWith("Installing NVIDIA") || stage.startsWith("Installing AMD")) return translate("format.shortStage.installingSdk")
  if (stage.startsWith("SDK ready")) return translate("format.shortStage.sdkReady")
  if (stage.startsWith("Warming")) return translate("format.stage.warming")
  if (stage.startsWith("Installing")) return translate("format.stage.installing_tools")
  if (stage.startsWith("Configuring")) return translate("format.shortStage.configuringRust")
  if (stage.startsWith("Uninstalling")) return translate("format.stage.uninstalling")
  if (stage.startsWith("Moving")) return translate("format.stage.moving")
  if (stage.startsWith("Extracting")) return translate("format.stage.importing")
  if (stage === "Playing") return translate("format.stage.playing")
  return stage
}
