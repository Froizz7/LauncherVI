// i18n-ignore-file: controller and preset names kept next to the INI keys they
// describe, with the French name (bindings-tab.tsx picks it).
export type BuildTab = "settings" | "bindings" | "saves" | "data" | "logs" | "mods"

export interface ParsedSettingLine {
  lineIndex: number
  key: string
  value: string
}

export function parseIniEntries(text: string): ParsedSettingLine[] {
  const out: ParsedSettingLine[] = []
  text.split("\n").forEach((raw, lineIndex) => {
    const trimmed = raw.trim()
    if (!trimmed || trimmed.startsWith("#")) return
    const eq = raw.indexOf("=")
    if (eq <= 0) return
    out.push({
      lineIndex,
      key: raw.slice(0, eq).trim(),
      value: raw.slice(eq + 1).trim(),
    })
  })
  return out
}

export function setLineValue(text: string, lineIndex: number, key: string, value: string, spaced = false): string {
  const lines = text ? text.split("\n") : []
  lines[lineIndex] = spaced ? `${key} = ${value}` : `${key}=${value}`
  return lines.join("\n")
}

export function removeLineAt(text: string, lineIndex: number): string {
  const lines = text.split("\n")
  lines.splice(lineIndex, 1)
  return lines.join("\n")
}

export function upsertKey(text: string, key: string, value: string, spaced = false): string {
  const cleanKey = key.trim()
  if (!cleanKey) return text
  const lines = text.trim() ? text.replace(/\n+$/, "").split("\n") : []
  const idx = lines.findIndex((l) => {
    const t = l.trim()
    const eq = t.indexOf("=")
    return eq > 0 && t.slice(0, eq).trim().toLowerCase() === cleanKey.toLowerCase()
  })
  const formatted = spaced ? `${cleanKey} = ${value}` : `${cleanKey}=${value}`
  if (idx >= 0) lines[idx] = formatted
  else lines.push(formatted)
  return `${lines.join("\n")}\n`
}

export function mapBrowserKey(e: KeyboardEvent): string | null {
  if (e.key === "Escape") return null
  if (e.key === " ") return "Space"
  if (e.key === "Control") return "Ctrl"
  if (e.key === "Shift") return "Shift"
  if (e.key === "Alt") return "Alt"
  if (e.key === "ArrowUp") return "Up"
  if (e.key === "ArrowDown") return "Down"
  if (e.key === "ArrowLeft") return "Left"
  if (e.key === "ArrowRight") return "Right"
  if (e.key === "Enter" || e.key === "Tab" || e.key === "Backspace") return e.key
  if (e.key.length === 1) return e.key.toUpperCase()
  return e.key
}

export const DEFAULT_BINDINGS_INI = `# Edit while the game is closed, or save for your next launch.
# Multiple keys for one button are separated by commas. Mouse1 = left, Mouse2 = right.
# A-Z, 0-9, named keys below, or Windows virtual key codes such as 0xA2.
# Sensitivity is stick deflection per cursor pixel over an 8 ms polling interval.
Sensitivity = 0.135
MoveUp = W
MoveDown = S
MoveLeft = A
MoveRight = D
RT = Mouse1
LT = Mouse2
A = Shift, Enter
B = R, Backspace
X = Space
Y = F
LB = Tab
RB = Q
LS = Ctrl
RS = Mouse3
Menu = Esc
View = V
DpadUp = Up
DpadDown = Down
DpadLeft = Left
DpadRight = Right
`

export const BINDING_PRESETS: { id: string; label: string; map: Record<string, string> }[] = [
  {
    id: "qwerty",
    label: "QWERTY (WASD)",
    map: {
      MoveUp: "W",
      MoveDown: "S",
      MoveLeft: "A",
      MoveRight: "D",
      LB: "Tab",
      RB: "Q",
      DpadUp: "Up",
      DpadDown: "Down",
      DpadLeft: "Left",
      DpadRight: "Right",
    },
  },
  {
    id: "azerty",
    label: "AZERTY (ZQSD)",
    map: {
      MoveUp: "Z",
      MoveDown: "S",
      MoveLeft: "Q",
      MoveRight: "D",
      LB: "Tab",
      RB: "A",
      DpadUp: "Up",
      DpadDown: "Down",
      DpadLeft: "Left",
      DpadRight: "Right",
    },
  },
  {
    id: "arrows",
    label: "Flèches / Arrows",
    map: {
      MoveUp: "Up",
      MoveDown: "Down",
      MoveLeft: "Left",
      MoveRight: "Right",
      LB: "Tab",
      RB: "E",
      DpadUp: "I",
      DpadDown: "K",
      DpadLeft: "J",
      DpadRight: "L",
    },
  },
]

export const QUICK_MOUSE_KEYS = ["Mouse1", "Mouse2", "Mouse3", "WheelUp", "WheelDown", "Shift", "Space", "Ctrl"]

export const BINDING_LABELS: Record<string, { en: string; fr: string }> = {
  MoveUp: { en: "Move forward", fr: "Avancer" },
  MoveDown: { en: "Move backward", fr: "Reculer" },
  MoveLeft: { en: "Move left", fr: "Gauche" },
  MoveRight: { en: "Move right", fr: "Droite" },
  RT: { en: "Shoot / Accelerate (RT)", fr: "Tirer / Accélérer (RT)" },
  LT: { en: "Aim / Brake (LT)", fr: "Viser / Freiner (LT)" },
  A: { en: "Sprint / Confirm (A)", fr: "Sprinter / Confirmer (A)" },
  B: { en: "Reload / Back (B)", fr: "Recharger / Retour (B)" },
  X: { en: "Jump / Cover (X)", fr: "Sauter / Couvert (X)" },
  Y: { en: "Enter / Exit vehicle (Y)", fr: "Entrer / Sortir véhicule (Y)" },
  LB: { en: "Weapon wheel (LB)", fr: "Roue d'armes (LB)" },
  RB: { en: "Cover / Handbrake (RB)", fr: "Frein à main / Couvert (RB)" },
  LS: { en: "Crouch / Stealth (L3)", fr: "S'accroupir / Discrétion (L3)" },
  RS: { en: "Look behind / Special (R3)", fr: "Regarder derrière (R3)" },
  Menu: { en: "Pause Menu", fr: "Menu Pause" },
  View: { en: "Camera / View", fr: "Caméra / Vue" },
  DpadUp: { en: "Phone / D-pad Up", fr: "Téléphone / Croix Haut" },
  DpadDown: { en: "D-pad Down", fr: "Croix Bas" },
  DpadLeft: { en: "D-pad Left", fr: "Croix Gauche" },
  DpadRight: { en: "D-pad Right", fr: "Croix Droite" },
}
