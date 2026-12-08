// One-shot: moves groups of legacy.* messages into their own namespaces, keeping
// every language's translation, then points the code at the new keys.
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { pathToFileURL } from "node:url"

const ROOT = "src"
const MESSAGES = join(ROOT, "i18n", "messages")
const LOCALES = readdirSync(MESSAGES)
const load = (file) => import(pathToFileURL(join(process.cwd(), file)).href)
const legacyKeys = Object.keys((await load(join(MESSAGES, "en", "legacy.ts"))).default)

const GROUPS = [{ namespace: "saves", prefix: "save", keys: legacyKeys.filter((key) => /^save[A-Z]/.test(key)) }]

const rename = (group, key) => key.slice(group.prefix.length).replace(/^[A-Z]/, (ch) => ch.toLowerCase())

function namespaceFile(locale, namespace, entries) {
  const body = Object.entries(entries)
    .map(([key, value]) => `  ${key}: ${JSON.stringify(value)},`)
    .join("\n")
  if (locale === "en") return `export default {\n${body}\n} as const\n`
  return `import type en from "../en/${namespace}"\nimport type { Translation } from "../../types"\n\nexport default {\n${body}\n} satisfies Translation<typeof en>\n`
}

function addToIndex(path, namespace) {
  let index = readFileSync(path, "utf8")
  if (index.includes(`./${namespace}"`)) throw new Error(`${path} already has ${namespace}`)
  index = index.replace(/(import saveImport from ["'].*saveImport["']\n)/, `$1import ${namespace} from "./${namespace}"\n`)
  index = index.replace(/(export const \w+ = \{[^}]*)\}/, `$1, ${namespace}}`)
  writeFileSync(path, index)
}

for (const group of GROUPS) {
  for (const locale of LOCALES) {
    const legacy = (await load(join(MESSAGES, locale, "legacy.ts"))).default
    const entries = Object.fromEntries(group.keys.map((key) => [rename(group, key), legacy[key]]))
    writeFileSync(join(MESSAGES, locale, `${group.namespace}.ts`), namespaceFile(locale, group.namespace, entries))
    addToIndex(join(MESSAGES, locale, "index.ts"), group.namespace)
  }
}

let files = 0
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === "i18n") continue
      walk(path)
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      let text = readFileSync(path, "utf8")
      const before = text
      for (const group of GROUPS) {
        for (const key of group.keys) {
          const next = `${group.namespace}.${rename(group, key)}`
          text = text.replaceAll(`"legacy.${key}"`, `"${next}"`)
          text = text.replaceAll(`legacy("${key}")`, `t("${next}")`)
          text = text.replaceAll(`"${key}"`, `"${next}"`)
        }
      }
      if (text !== before) {
        writeFileSync(path, text)
        files++
      }
    }
  }
}
walk(ROOT)

for (const locale of LOCALES) {
  const path = join(MESSAGES, locale, "legacy.ts")
  const moved = new Set(GROUPS.flatMap((group) => group.keys))
  const kept = readFileSync(path, "utf8").split("\n").filter((line) => {
    const key = /^  "([A-Za-z0-9_]+)":/.exec(line)?.[1]
    return !key || !moved.has(key)
  })
  writeFileSync(path, kept.join("\n"))
}
console.log(`moved ${GROUPS.flatMap((group) => group.keys).length} messages into ${GROUPS.length} namespaces (${files} files updated)`)
