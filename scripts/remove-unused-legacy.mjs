// Removes the legacy messages nothing in src/ names any more, from every locale.
import { readdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { pathToFileURL } from "node:url"

const ROOT = join(import.meta.dirname, "..")
const MESSAGES = join(ROOT, "src", "i18n", "messages")
const legacy = (await import(pathToFileURL(join(MESSAGES, "en", "legacy.ts")).href)).default

let code = ""
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === "i18n") continue
      await walk(path)
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      code += await readFile(path, "utf8")
    }
  }
}
await walk(join(ROOT, "src"))

const unused = new Set(Object.keys(legacy).filter((key) => !new RegExp(`\\b${key}\\b`).test(code)))
for (const locale of await readdir(MESSAGES)) {
  const path = join(MESSAGES, locale, "legacy.ts")
  const lines = (await readFile(path, "utf8")).split("\n")
  const kept = lines.filter((line) => {
    const key = /^  "([A-Za-z0-9_]+)":/.exec(line)?.[1]
    return !key || !unused.has(key)
  })
  await writeFile(path, kept.join("\n"))
}
console.log(`removed ${unused.size} unused legacy messages from ${(await readdir(MESSAGES)).length} catalogs`)
