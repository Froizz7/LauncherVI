// Finds legacy messages nothing in src/ (outside the catalogs) names any more.
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { pathToFileURL } from "node:url"

const ROOT = join(import.meta.dirname, "..")
const legacy = (await import(pathToFileURL(join(ROOT, "src", "i18n", "messages", "en", "legacy.ts")).href)).default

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

const unused = Object.keys(legacy).filter((key) => !new RegExp(`\\b${key}\\b`).test(code))
console.log(`legacy keys: ${Object.keys(legacy).length}, unused: ${unused.length}`)
console.log(unused.join("\n"))
