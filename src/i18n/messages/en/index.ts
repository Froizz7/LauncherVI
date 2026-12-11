// English: the source of every message. Each namespace is its own file, so
// work on one part of the window doesn't touch the others.
import common from "./common"
import shell from "./shell"
import dialogs from "./dialogs"
import legal from "./legal"
import library from "./library"
import settings from "./settings"
import format from "./format"
import bench from "./bench"
import progress from "./progress"
import versions from "./versions"
import hardware from "./hardware"
import overlay from "./overlay"
import saveImport from "./saveImport"
import saves from "./saves"
import build from "./build"
import system from "./system"
import modsConfig from "./modsConfig"
import mods from "./mods"
import update from "./update"
import imports from "./imports"
import storage from "./storage"
import sdk from "./sdk"
import larp from "./larp"
import darner from "./darner"
import legacy from "./legacy"
import vice from "./vice"

export const en = { common, shell, dialogs, legal, library, settings, format, bench, progress, versions, hardware, overlay, saveImport, larp, darner, legacy, sdk, storage , imports, update, mods, modsConfig, system, build, saves, vice} as const

export type Messages = typeof en
