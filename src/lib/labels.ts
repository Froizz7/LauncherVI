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

export function shortStageT(stage: string, lang: string): string {
  if (lang !== "fr") {
    if (stage.startsWith("Downloading")) return "Downloading"
    if (stage.startsWith("Updating submodules")) return "Submodules"
    if (stage.startsWith("Checking local")) return "Local check"
    if (stage.startsWith("Building")) return "Building"
    if (stage.startsWith("Running")) return "Running script"
    if (stage.startsWith("Script finished")) return "Script finished"
    if (stage.startsWith("Installing NVIDIA") || stage.startsWith("Installing AMD")) return "Installing SDK"
    if (stage.startsWith("SDK ready")) return "SDK ready"
    if (stage.startsWith("Warming")) return "Warming up"
    if (stage.startsWith("Installing")) return "Installing tools"
    if (stage.startsWith("Configuring")) return "Configuring Rust"
    if (stage.startsWith("Uninstalling")) return "Uninstalling"
    if (stage.startsWith("Moving")) return "Moving"
    if (stage.startsWith("Extracting")) return "Importing"
    if (stage === "Playing") return "Playing"
    return stage
  }
  if (stage.startsWith("Downloading")) return "Téléchargement"
  if (stage.startsWith("Updating submodules")) return "Sous-modules"
  if (stage.startsWith("Checking local")) return "Vérif. locale"
  if (stage.startsWith("Building")) return "Compilation"
  if (stage.startsWith("Running")) return "Exécution"
  if (stage.startsWith("Script finished")) return "Script terminé"
  if (stage.startsWith("Installing NVIDIA") || stage.startsWith("Installing AMD")) return "Installation SDK"
  if (stage.startsWith("SDK ready")) return "SDK prêt"
  if (stage.startsWith("Warming")) return "Shaders"
  if (stage.startsWith("Installing")) return "Installation outils"
  if (stage.startsWith("Configuring")) return "Config. Rust"
  if (stage.startsWith("Uninstalling")) return "Désinstallation"
  if (stage.startsWith("Moving")) return "Déplacement"
  if (stage.startsWith("Extracting")) return "Importation"
  if (stage === "Playing") return "En jeu"
  return stage
}
