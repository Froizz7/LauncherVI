// i18n-ignore-file: backdrop names are product names.
import { useEffect, useState, useSyncExternalStore } from "react"
import { SHOTS } from "./backdrop-shots"

export interface Backdrop {
  id: string
  name: string
  group?: string
  src: string
  thumb: string
  aspect: number
  anchor: number
  target: number
  ty: number
}

const svg = (id: string, name: string): Backdrop => ({
  id,
  name,
  src: `/backdrops/${id}.svg`,
  thumb: `/backdrops/${id}.svg`,
  aspect: 16 / 9,
  anchor: 0.72,
  target: 0.72,
  ty: 0.5,
})

export const BACKDROPS: Backdrop[] = [
  svg("vice-aurora", "Vice Aurora"),
  svg("cyber-coast", "Cyber Coast"),
  svg("midnight-peaks", "Midnight Peaks"),
  svg("sunset-silk", "Sunset Silk"),
  svg("violet-bay", "Violet Bay"),
  svg("emerald-grid", "Emerald Grid"),
]

export const ALL_BACKDROPS: Backdrop[] = [...BACKDROPS, ...SHOTS]

export type BackdropChoice = string | "shuffle"

const KEY = "vilauncher.backdrop"
const ROTATE_KEY = "launchervi.backdropRotateSec"
const listeners = new Set<() => void>()

let choice: BackdropChoice = localStorage.getItem(KEY) ?? "vice-aurora"
if (choice !== "shuffle" && !ALL_BACKDROPS.some((b) => b.id === choice)) choice = "vice-aurora"

let rotateSec: number = (() => {
  const raw = Number(localStorage.getItem(ROTATE_KEY))
  return Number.isFinite(raw) && raw >= 0 ? raw : 30
})()

const initialIdx = Math.floor(Math.random() * ALL_BACKDROPS.length)

export function setBackdrop(next: BackdropChoice) {
  choice = next
  localStorage.setItem(KEY, next)
  listeners.forEach((l) => l())
}

export function setBackdropRotateSec(sec: number) {
  rotateSec = Math.max(0, sec)
  localStorage.setItem(ROTATE_KEY, String(rotateSec))
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useBackdropChoice(): BackdropChoice {
  return useSyncExternalStore(subscribe, () => choice, () => "vice-aurora")
}

export function useBackdropRotateSec(): number {
  return useSyncExternalStore(subscribe, () => rotateSec, () => 30)
}

/** The picture to show now, rotating automatically when `rotateSec > 0`. */
export function useBackdrop(customUrls?: string[]): Backdrop {
  const c = useBackdropChoice()
  const sec = useBackdropRotateSec()
  const poolSize = customUrls && customUrls.length > 0 ? customUrls.length : ALL_BACKDROPS.length
  const [tick, setTick] = useState(initialIdx)

  useEffect(() => {
    if (sec <= 0 || poolSize <= 1) return
    const id = window.setInterval(() => {
      setTick((n) => (n + 1) % poolSize)
    }, sec * 1000)
    return () => window.clearInterval(id)
  }, [sec, poolSize])

  if (customUrls && customUrls.length > 0) {
    const idx = sec > 0 ? tick % customUrls.length : 0
    const url = customUrls[idx] ?? customUrls[0]
    return {
      id: `custom-${idx}`,
      name: "Custom",
      src: url,
      thumb: url,
      aspect: 16 / 9,
      anchor: 0.5,
      target: 0.5,
      ty: 0.5,
    }
  }

  if (c === "shuffle" || sec > 0) {
    return ALL_BACKDROPS[tick % ALL_BACKDROPS.length] ?? BACKDROPS[0]
  }
  return ALL_BACKDROPS.find((b) => b.id === c) ?? BACKDROPS[0]
}
