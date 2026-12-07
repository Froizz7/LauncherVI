import { useEffect, useRef, useState } from "react"

export interface GamepadNavOptions {
  enabled?: boolean
  container?: React.RefObject<HTMLElement | null>
  onBack?: () => void
  onShoulder?: (dir: -1 | 1) => void
  onPlay?: () => void
  onSafePlay?: () => void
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

/**
 * Big Picture controller navigation (D-Pad / Left Stick, A/B/X/Y, LB/RB) with modal focus trapping.
 * Returns the connected controller's label or `null`.
 */
export function useGamepadNavigation(opts: GamepadNavOptions = {}): string | null {
  const { enabled = true, container, onBack, onShoulder, onPlay, onSafePlay } = opts
  const [padName, setPadName] = useState<string | null>(null)
  const backRef = useRef(onBack)
  const shoulderRef = useRef(onShoulder)
  const playRef = useRef(onPlay)
  const safePlayRef = useRef(onSafePlay)
  backRef.current = onBack
  shoulderRef.current = onShoulder
  playRef.current = onPlay
  safePlayRef.current = onSafePlay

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
        const dir = up || left ? -1 : down || right ? 1 : 0

        if (dir !== 0 && now - lastMove > 165) {
          lastMove = now
          document.documentElement.setAttribute("data-pad-active", "1")
          const root = container?.current ?? document
          const items = getItems(root)
          if (items.length > 0) {
            const cur = document.activeElement as HTMLElement | null
            const idx = cur ? items.indexOf(cur) : -1
            const next = idx < 0 ? 0 : (idx + dir + items.length) % items.length
            const target = items[next]
            target?.focus({ preventScroll: true })
            target?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" })
          }
        }

        const a = Boolean(pad.buttons[0]?.pressed)
        const b = Boolean(pad.buttons[1]?.pressed)
        const x = Boolean(pad.buttons[2]?.pressed)
        const y = Boolean(pad.buttons[3]?.pressed)
        const lb = Boolean(pad.buttons[4]?.pressed)
        const rb = Boolean(pad.buttons[5]?.pressed)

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

        prevA = a
        prevB = b
        prevX = x
        prevY = y
        prevLB = lb
        prevRB = rb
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
