import { useEffect, useRef } from "react"

export interface GamepadNavOptions {
  enabled?: boolean
  container?: React.RefObject<HTMLElement | null>
  onBack?: () => void
  onShoulder?: (dir: -1 | 1) => void
}

const FOCUS_SELECTOR =
  'button:not(:disabled):not([tabindex="-1"]), [role="tab"]:not([aria-disabled="true"]), [data-pad-item]:not([aria-disabled="true"])'

function getItems(root: HTMLElement | Document): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUS_SELECTOR)).filter(
    (el) => el.offsetParent !== null && !el.closest("[aria-hidden='true']"),
  )
}

/**
 * Enables D-Pad / Left Stick + A/B + LB/RB controller navigation inside `container` (or document).
 */
export function useGamepadNavigation(opts: GamepadNavOptions = {}) {
  const { enabled = true, container, onBack, onShoulder } = opts
  const backRef = useRef(onBack)
  const shoulderRef = useRef(onShoulder)
  backRef.current = onBack
  shoulderRef.current = onShoulder

  useEffect(() => {
    if (!enabled || typeof navigator === "undefined" || !navigator.getGamepads) return
    let raf = 0
    let lastMove = 0
    let prevA = false
    let prevB = false
    let prevLB = false
    let prevRB = false

    const step = (now: number) => {
      const pads = navigator.getGamepads()
      const pad = pads.find((p): p is Gamepad => Boolean(p && p.connected))
      if (pad) {
        const up = pad.buttons[12]?.pressed || (pad.axes[1] ?? 0) < -0.55
        const down = pad.buttons[13]?.pressed || (pad.axes[1] ?? 0) > 0.55
        const left = pad.buttons[14]?.pressed || (pad.axes[0] ?? 0) < -0.55
        const right = pad.buttons[15]?.pressed || (pad.axes[0] ?? 0) > 0.55
        const dir = up || left ? -1 : down || right ? 1 : 0

        if (dir !== 0 && now - lastMove > 180) {
          lastMove = now
          const root = container?.current ?? document
          const items = getItems(root)
          if (items.length > 0) {
            const cur = document.activeElement as HTMLElement | null
            const idx = cur ? items.indexOf(cur) : -1
            const next = idx < 0 ? 0 : (idx + dir + items.length) % items.length
            items[next]?.focus({ preventScroll: false })
          }
        }

        const a = Boolean(pad.buttons[0]?.pressed)
        const b = Boolean(pad.buttons[1]?.pressed)
        const lb = Boolean(pad.buttons[4]?.pressed)
        const rb = Boolean(pad.buttons[5]?.pressed)

        if (a && !prevA) {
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
        if (lb && !prevLB) shoulderRef.current?.(-1)
        if (rb && !prevRB) shoulderRef.current?.(1)

        prevA = a
        prevB = b
        prevLB = lb
        prevRB = rb
      }
      raf = requestAnimationFrame(step)
    }

    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [enabled, container])
}
