// One-shot: renames legacy.* keys to the proper keys that already carry the same text.
// Usage: node scripts/rename-legacy-keys.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const MAP = {
  readyLabel: "hardware.value.ready",
  missingTools: "hardware.value.missing",
  missingLabel: "hardware.value.missing",
  gameFiles: "settings.gameFiles.title",
  tracked: "shell.filter.tiers.tracked",
  sortLabel: "shell.filter.sort",
  stageMenu: "library.mods.kinds.menu",
  settingsAbout: "settings.about.title",
  settingsMods: "settings.nav.mods",
  buildTabMods: "shell.nav.mods",
}

const ROOT = "src"
let changed = 0
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === "i18n") continue
      walk(path)
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      let text = readFileSync(path, "utf8")
      const before = text
      for (const [from, to] of Object.entries(MAP)) text = text.replaceAll(`"legacy.${from}"`, `"${to}"`)
      if (text !== before) {
        writeFileSync(path, text)
        changed++
      }
    }
  }
}
walk(ROOT)

const keys = new Set(Object.keys(MAP))
for (const locale of readdirSync(join(ROOT, "i18n", "messages"))) {
  const path = join(ROOT, "i18n", "messages", locale, "legacy.ts")
  const lines = readFileSync(path, "utf8").split("\n")
  const kept = lines.filter((line) => {
    const key = /^  "([A-Za-z0-9_]+)":/.exec(line)?.[1]
    return !key || !keys.has(key)
  })
  writeFileSync(path, kept.join("\n"))
}
console.log(`renamed ${keys.size} legacy keys in ${changed} files`)
