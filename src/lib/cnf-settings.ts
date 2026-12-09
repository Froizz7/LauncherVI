/**
 * LarpCity's `settings.ini`, as its own file writer annotates it: `[section]`, `key = value`,
 * and comment lines above a key, the first one its label, a `; Values: default, …` line its
 * allowed values. Mirrors CnfIni.cs in AmericasLauncher (GPL-2.0-only).
 */
export interface CnfSetting {
  key: string
  label: string
  hint: string
  values: { value: string; text: string }[]
}

export interface CnfRow {
  section: string
  key: string
  value: string
  setting: CnfSetting | null
}

/** A line's `key = value`, before any `;` or `#` comment. Null when it has no key. */
function entry(line: string): { key: string; value: string } | null {
  const content = line.split(/[;#]/)[0]
  const eq = content.indexOf("=")
  if (eq < 0) return null
  const key = content.slice(0, eq).trim()
  return key ? { key, value: content.slice(eq + 1).trim() } : null
}

/** The setting a key's comment lines define, or null when they carry no `Values:` annotation. */
export function definition(key: string, comments: string[]): CnfSetting | null {
  const marker = "Values: "
  const annotation = [...comments].reverse().find((c) => c.startsWith(marker))
  if (!annotation) return null
  const choices = annotation
    .slice(marker.length)
    .split(". ")[0]
    .replace(/\.+$/, "")
    .split(", ")
    .map((choice) => choice.trim())
  if (choices.length === 0 || !choices[0].startsWith("default")) return null
  const values = [{ value: "default", text: choices[0] }]
  for (const choice of choices.slice(1)) {
    const range = /^(-?\d+) to (-?\d+)$/.exec(choice)
    if (range) {
      const first = Number(range[1])
      const last = Number(range[2])
      if (!Number.isInteger(first) || !Number.isInteger(last) || last < first || last - first > 512) return null
      for (let n = first; n <= last; n++) values.push({ value: String(n), text: String(n) })
    } else if (choice.length > 0) {
      values.push({ value: choice, text: choice })
    }
  }
  return { key, label: comments[0].split(". ")[0].replace(/\.+$/, ""), hint: comments.join(" "), values }
}

/** `text` with its `profile` line set (controls.ini's preset), added at the top when absent. */
export function withProfile(text: string, profile: string): string {
  const line = `profile = ${profile}`
  return /^profile\s*=.*$/m.test(text) ? text.replace(/^profile\s*=.*$/m, line) : `${line}\n${text}`
}

/** Every `key = value` row with its section and the setting its comments define. */
export function readCnfRows(text: string): CnfRow[] {
  const rows: CnfRow[] = []
  let section = ""
  let comments: string[] = []
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (trimmed.startsWith(";") || trimmed.startsWith("#")) {
      comments.push(trimmed.slice(1).trim())
      continue
    }
    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
      section = trimmed.slice(1, -1).trim()
    } else {
      const found = entry(trimmed)
      if (found) rows.push({ section, ...found, setting: definition(found.key, comments) })
    }
    comments = []
  }
  return rows
}
