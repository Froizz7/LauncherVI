// Lists the legacy messages whose text already exists in a proper namespace.
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { pathToFileURL } from "node:url"

const EN = join(import.meta.dirname, "..", "src", "i18n", "messages", "en")
const load = (file) => import(pathToFileURL(join(EN, file)).href)
const legacy = (await load("legacy.ts")).default

function flatten(tree, prefix, out) {
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === "string") out.set(value, [...(out.get(value) ?? []), path])
    else flatten(value, path, out)
  }
  return out
}

const proper = new Map()
for (const file of await readdir(EN)) {
  if (!file.endsWith(".ts") || file === "index.ts" || file === "legacy.ts") continue
  flatten((await load(file)).default, file.replace(/\.ts$/, ""), proper)
}

for (const key of Object.keys(legacy)) {
  const found = proper.get(legacy[key])
  if (found) console.log(`${key} -> ${found.join(" | ")}`)
}
