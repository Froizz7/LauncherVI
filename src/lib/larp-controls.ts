/**
 * LarpCity's `controls.ini` (the Larp package's keyboard and mouse bindings): `clé = valeur`,
 * comments with `;` or `#`, and several keys for one action separated by commas.
 */
export interface Controls {
  profile: string | null
  bindings: { key: string; values: string[] }[]
}

/** The keys that are options, not game actions. */
const OPTIONS = new Set([
  "profile",
  "sensitivity",
  "invert_y",
  "wheel_invert",
  "vehicle_auto_center",
  "keyboard_driving",
])

function entries(text: string): { key: string; value: string }[] {
  const out: { key: string; value: string }[] = []
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith(";") || trimmed.startsWith("#")) continue
    const eq = trimmed.indexOf("=")
    if (eq <= 0) continue
    out.push({ key: trimmed.slice(0, eq).trim(), value: trimmed.slice(eq + 1).trim() })
  }
  return out
}

export function readControls(text: string): Controls {
  const rows = entries(text)
  return {
    profile: rows.find((row) => row.key === "profile")?.value ?? null,
    bindings: rows
      .filter((row) => !OPTIONS.has(row.key))
      .map((row) => ({
        key: row.key,
        values: row.value
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
      })),
  }
}

/** `text` with one action's keys set (an empty list removes the action), keeping the rest. */
export function setBinding(text: string, key: string, values: string[]): string {
  const line = `${key} = ${values.join(", ")}`
  const pattern = new RegExp(`^${key}\\s*=.*$`, "m")
  if (pattern.test(text)) return values.length ? text.replace(pattern, line) : text.replace(new RegExp(`^${key}\\s*=.*\\n?`, "m"), "")
  return values.length ? `${line}\n${text}` : text
}
