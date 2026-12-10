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

/** How much two rectangles share on one axis: vertically (across) or horizontally (along). */
function shared(a: DOMRect, b: DOMRect, across: boolean): number {
  const start = Math.max(across ? a.top : a.left, across ? b.top : b.left)
  const end = Math.min(across ? a.bottom : a.right, across ? b.bottom : b.right)
  return Math.max(0, end - start)
}

function findSpatialNext(items: HTMLElement[], cur: HTMLElement | null, dx: -1 | 0 | 1, dy: -1 | 0 | 1): HTMLElement | undefined {
  if (items.length === 0) return undefined
  if (!cur || !items.includes(cur)) return items[0]
  const cr = cur.getBoundingClientRect()
  const cx = cr.left + cr.width / 2
  const cy = cr.top + cr.height / 2

  const candidates: { el: HTMLElement; r: DOMRect; vx: number; vy: number }[] = []
  for (const el of items) {
    if (el === cur) continue
    const r = el.getBoundingClientRect()
    const vx = r.left + r.width / 2 - cx
    const vy = r.top + r.height / 2 - cy
    const inDir =
      (dx === -1 && vx < -6) ||
      (dx === 1 && vx > 6) ||
      (dy === -1 && vy < -6) ||
      (dy === 1 && vy > 6)
    if (inDir) candidates.push({ el, r, vx, vy })
  }
  // Up and down stay in the current column, left and right in the current row band,
  // when something there can be reached: the list and the panel beside it do not mix.
  const across = dx !== 0
  const aligned = candidates.filter((c) => {
    const size = Math.min(across ? cr.height : cr.width, across ? c.r.height : c.r.width)
    return size > 0 && shared(cr, c.r, across) >= size * 0.5
  })
  const pool = aligned.length > 0 ? aligned : candidates
  let best: HTMLElement | undefined
  let bestScore = Infinity
  for (const c of pool) {
    const primary = Math.abs(across ? c.vx : c.vy)
    const cross = Math.abs(across ? c.vy : c.vx)
    const score = primary + cross * 2.5
    if (score < bestScore) {
      bestScore = score
      best = c.el
    }
  }
  if (best) return best
  const idx = items.indexOf(cur)
  const step = dx < 0 || dy < 0 ? -1 : 1
  return items[(idx + step + items.length) % items.length]
}

/** The nearest box around `el` that scrolls its own content, else null. */
function scrollableAround(el: HTMLElement | null): HTMLElement | null {
  for (let cur = el; cur; cur = cur.parentElement) {
    const style = window.getComputedStyle(cur)
    if (!/(auto|scroll)/.test(style.overflowY + style.overflowX)) continue
    if (cur.scrollHeight > cur.clientHeight || cur.scrollWidth > cur.clientWidth) return cur
  }
  return null
}

/**
 * The direction a stick holds: it enters at 0.55 and stays until the stick comes back
 * under 0.35, so a stick resting near the edge does not step twice or jitter.
 */
export function stickDir(value: number, held: -1 | 0 | 1): -1 | 0 | 1 {
  const threshold = held === 0 ? 0.55 : 0.35
  return value < -threshold ? -1 : value > threshold ? 1 : 0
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
    let heldSince = 0
    // The direction the stick holds: entered at 0.55, kept until it comes back under 0.35,
    // so a stick resting near the edge does not step twice or jitter between moves.
    let heldDx: -1 | 0 | 1 = 0
    let heldDy: -1 | 0 | 1 = 0
    let prevA = false
    let prevB = false
    let prevX = false
    let prevY = false
    let prevLB = false
    let prevRB = false
    let prevStart = false

    const clearPadRing = () => document.documentElement.removeAttribute("data-pad-active")
    window.addEventListener("mousemove", clearPadRing, { passive: true })

    // A dialog with tabs (the save picker, say) takes LB/RB first: it cancels this
    // event, and the page's own shoulder action does not run.
    const fireShoulder = (dir: -1 | 1) => {
      const target = (document.activeElement as HTMLElement | null) ?? document.body
      const event = new CustomEvent("pad-shoulder", { detail: dir, bubbles: true, cancelable: true })
      if (target.dispatchEvent(event)) shoulderRef.current?.(dir)
    }

    const step = (now: number) => {
      const pads = navigator.getGamepads()
      const pad = pads.find((p): p is Gamepad => Boolean(p && p.connected))
      setPadName((prev) => (pad ? pad.id.split("(")[0].trim() || "Controller" : prev ? null : prev))

      if (pad) {
        const up = Boolean(pad.buttons[12]?.pressed)
        const down = Boolean(pad.buttons[13]?.pressed)
        const left = Boolean(pad.buttons[14]?.pressed)
        const right = Boolean(pad.buttons[15]?.pressed)
        const dx: -1 | 0 | 1 = left ? -1 : right ? 1 : stickDir(pad.axes[0] ?? 0, heldDx)
        const dy: -1 | 0 | 1 = up ? -1 : down ? 1 : stickDir(pad.axes[1] ?? 0, heldDy)
        heldDx = dx
        heldDy = dy

        // One move at once, then faster while the direction is held.
        if (dx === 0 && dy === 0) {
          heldSince = 0
          lastMove = 0
        } else {
          if (heldSince === 0) heldSince = now
          const held = now - heldSince
          const wait = held < 450 ? 280 : held < 1200 ? 130 : 75
          if (now - lastMove > wait) {
            lastMove = now
            document.documentElement.setAttribute("data-pad-active", "1")
            const root = container?.current ?? document
            const items = getItems(root)
            const cur = document.activeElement as HTMLElement | null
            const target = findSpatialNext(items, cur, dx, dy)
            target?.focus({ preventScroll: true })
            target?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" })
          }
        }

        // Right stick: scrolls the list or page around the focused control, not the first
        // scroller of the window (several lists and panels can be open at once).
        const ry = pad.axes[3] ?? 0
        const rx = pad.axes[2] ?? 0
        if (Math.abs(ry) > 0.3 || Math.abs(rx) > 0.3) {
          const focused = document.activeElement as HTMLElement | null
          const scroller =
            scrollableAround(focused) ??
            (container?.current?.querySelector<HTMLElement>(".overflow-y-auto") ??
              document.querySelector<HTMLElement>(".overflow-y-auto"))
          scroller?.scrollBy({
            top: Math.abs(ry) > 0.3 ? ry * 8 : 0,
            left: Math.abs(rx) > 0.3 ? rx * 8 : 0,
          })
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
          // A text field is focused, not pressed: the pad cannot type in it.
          const typing =
            active !== null &&
            (active.matches("input, textarea, select") || active.isContentEditable)
          if (active && items.includes(active) && !typing) {
            active.click()
          } else if (!active || !items.includes(active)) {
            items[0]?.focus()
          }
        }
        if (b && !prevB) backRef.current?.()
        if (x && !prevX) playRef.current?.()
        if (y && !prevY) safePlayRef.current?.()
        if (lb && !prevLB) fireShoulder(-1)
        if (rb && !prevRB) fireShoulder(1)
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
