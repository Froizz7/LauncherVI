import { useEffect, useRef, useState } from "react"

export interface GamepadNavOptions {
  enabled?: boolean
  container?: React.RefObject<HTMLElement | null>
  onBack?: () => void
  onShoulder?: (dir: -1 | 1) => void
  onPlay?: () => void
  onSafePlay?: () => void
  onMenu?: () => void
}

const FOCUS_SELECTOR =
  'button:not(:disabled):not([tabindex="-1"]), [role="tab"]:not([aria-disabled="true"]), [role="menuitem"]:not([aria-disabled="true"]), [data-pad-item]:not([aria-disabled="true"]), a[href]'

function activeScope(fallback: HTMLElement | Document): HTMLElement | Document {
  const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"], [role="menu"]')).filter(
    (el) => el.offsetParent !== null,
  )
  return dialogs.length > 0 ? dialogs[dialogs.length - 1] : fallback
}

function getItems(root: HTMLElement | Document): HTMLElement[] {
  const scope = activeScope(root)
  return Array.from(scope.querySelectorAll<HTMLElement>(FOCUS_SELECTOR)).filter((el) => {
    if (el.offsetParent === null || el.closest("[aria-hidden='true']")) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  })
}

function findSpatialNext(items: HTMLElement[], cur: HTMLElement | null, dx: -1 | 0 | 1, dy: -1 | 0 | 1): HTMLElement | undefined {
  if (items.length === 0) return undefined
  if (!cur || !items.includes(cur)) return items[0]
  const cr = cur.getBoundingClientRect()
  const cx = cr.left + cr.width / 2
  const cy = cr.top + cr.height / 2

  let best: HTMLElement | undefined
  let bestScore = Infinity
  for (const el of items) {
    if (el === cur) continue
    const r = el.getBoundingClientRect()
    const ex = r.left + r.width / 2
    const ey = r.top + r.height / 2
    const vx = ex - cx
    const vy = ey - cy
    const inDir =
      (dx === -1 && vx < -6) ||
      (dx === 1 && vx > 6) ||
      (dy === -1 && vy < -6) ||
      (dy === 1 && vy > 6)
    if (!inDir) continue
    const primary = dx !== 0 ? Math.abs(vx) : Math.abs(vy)
    const cross = dx !== 0 ? Math.abs(vy) : Math.abs(vx)
    const score = primary + cross * 2.5
    if (score < bestScore) {
      bestScore = score
      best = el
    }
  }
  if (best) return best
  const idx = items.indexOf(cur)
  const step = dx < 0 || dy < 0 ? -1 : 1
  return items[(idx + step + items.length) % items.length]
}

/**
 * Big Picture controller navigation (2D D-Pad / Left Stick, Right Stick scroll, A/B/X/Y, LB/RB, Start).
 */
export function useGamepadNavigation(opts: GamepadNavOptions = {}): string | null {
  const { enabled = true, container, onBack, onShoulder, onPlay, onSafePlay, onMenu } = opts
  const [padName, setPadName] = useState<string | null>(null)
  const backRef = useRef(onBack)
  const shoulderRef = useRef(onShoulder)
  const playRef = useRef(onPlay)
  const safePlayRef = useRef(onSafePlay)
  const menuRef = useRef(onMenu)
  backRef.current = onBack
  shoulderRef.current = onShoulder
  playRef.current = onPlay
  safePlayRef.current = onSafePlay
  menuRef.current = onMenu

  useEffect(() => {
    if (!enabled || typeof navigator === "undefined" || !navigator.getGamepads) return
    let raf = 0
    let lastMove = 0
    let prevA = false
    let prevB = false
    let prevX = false
    let prevY = false
    let prevLB = false
    let prevRB = false
    let prevStart = false

    const clearPadRing = () => document.documentElement.removeAttribute("data-pad-active")
    window.addEventListener("mousemove", clearPadRing, { passive: true })

    const step = (now: number) => {
      const pads = navigator.getGamepads()
      const pad = pads.find((p): p is Gamepad => Boolean(p && p.connected))
      setPadName((prev) => (pad ? pad.id.split("(")[0].trim() || "Controller" : prev ? null : prev))

      if (pad) {
        const up = pad.buttons[12]?.pressed || (pad.axes[1] ?? 0) < -0.55
        const down = pad.buttons[13]?.pressed || (pad.axes[1] ?? 0) > 0.55
        const left = pad.buttons[14]?.pressed || (pad.axes[0] ?? 0) < -0.55
        const right = pad.buttons[15]?.pressed || (pad.axes[0] ?? 0) > 0.55
        const dx: -1 | 0 | 1 = left ? -1 : right ? 1 : 0
        const dy: -1 | 0 | 1 = up ? -1 : down ? 1 : 0

        if ((dx !== 0 || dy !== 0) && now - lastMove > 160) {
          lastMove = now
          document.documentElement.setAttribute("data-pad-active", "1")
          const root = container?.current ?? document
          const items = getItems(root)
          const cur = document.activeElement as HTMLElement | null
          const target = findSpatialNext(items, cur, dx, dy)
          target?.focus({ preventScroll: true })
          target?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" })
        }

        // Right-stick vertical scrolling
        const ry = pad.axes[3] ?? 0
        if (Math.abs(ry) > 0.35) {
          const scroller = (document.activeElement?.closest(".overflow-y-auto") ??
            document.querySelector(".overflow-y-auto")) as HTMLElement | null
          scroller?.scrollBy({ top: ry * 16 })
        }

        const a = Boolean(pad.buttons[0]?.pressed)
        const b = Boolean(pad.buttons[1]?.pressed)
        const x = Boolean(pad.buttons[2]?.pressed)
        const y = Boolean(pad.buttons[3]?.pressed)
        const lb = Boolean(pad.buttons[4]?.pressed)
        const rb = Boolean(pad.buttons[5]?.pressed)
        const start = Boolean(pad.buttons[9]?.pressed)

        if (a && !prevA) {
          document.documentElement.setAttribute("data-pad-active", "1")
          const root = container?.current ?? document
          const items = getItems(root)
          const active = document.activeElement as HTMLElement | null
          if (active && items.includes(active)) {
            active.click()
          } else {
            items[0]?.focus()
          }
        }
        if (b && !prevB) backRef.current?.()
        if (x && !prevX) playRef.current?.()
        if (y && !prevY) safePlayRef.current?.()
        if (lb && !prevLB) shoulderRef.current?.(-1)
        if (rb && !prevRB) shoulderRef.current?.(1)
        if (start && !prevStart) menuRef.current?.()

        prevA = a
        prevB = b
        prevX = x
        prevY = y
        prevLB = lb
        prevRB = rb
        prevStart = start
      }
      raf = requestAnimationFrame(step)
    }

    raf = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("mousemove", clearPadRing)
    }
  }, [enabled, container])

  return padName
}
