import { useSyncExternalStore } from "react"

// i18n-ignore-file: look names are product names.
export const THEMES = [
  { id: "crimson", label: "Scarlett", swatch: "#e12d39" },
  { id: "calm", label: "Calm", swatch: "#5b9aa5" },
  { id: "emerald", label: "Emerald", swatch: "#059669" },
] as const

export type Theme = (typeof THEMES)[number]["id"] | "paws"

const THEME_KEY = "vilauncher.theme"
const PAWS_KEY = "vilauncher.paws"

const readTheme = (): Theme => {
  const saved = localStorage.getItem(THEME_KEY)
  if (saved === "paws" && localStorage.getItem(PAWS_KEY) === "1") return "paws"
  return THEMES.some((t) => t.id === saved) ? (saved as Theme) : "crimson"
}

let current: Theme = readTheme()
const listeners = new Set<() => void>()

function apply() {
  document.documentElement.dataset.theme = current
  listeners.forEach((listener) => listener())
}

apply()

export function setTheme(theme: Theme) {
  current = theme
  localStorage.setItem(THEME_KEY, theme)
  apply()
}

export function unlockPaws() {
  localStorage.setItem(PAWS_KEY, "1")
  setTheme("paws")
}

export function pawsUnlocked() {
  return localStorage.getItem(PAWS_KEY) === "1"
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, () => current, () => "crimson")
}
