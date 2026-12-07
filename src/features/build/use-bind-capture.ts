import { useEffect, useState } from "react"
import type { ParsedSettingLine } from "./ini"
import { mapBrowserKey, setLineValue } from "./ini"

export function useBindCapture(
  keyBindingEntries: ParsedSettingLine[],
  setDraftBindings: React.Dispatch<React.SetStateAction<string>>,
): [number | null, React.Dispatch<React.SetStateAction<number | null>>] {
  const [capturingBind, setCapturingBind] = useState<number | null>(null)

  useEffect(() => {
    if (capturingBind == null) return
    const target = keyBindingEntries.find((e) => e.lineIndex === capturingBind)
    if (!target) {
      setCapturingBind(null)
      return
    }
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.key === "Escape") {
        setCapturingBind(null)
        return
      }
      const mapped = mapBrowserKey(e)
      if (mapped) {
        setDraftBindings((cur) => setLineValue(cur, target.lineIndex, target.key, mapped, true))
      }
      setCapturingBind(null)
    }
    const onMouse = (e: MouseEvent) => {
      const btn = e.button === 0 ? "Mouse1" : e.button === 2 ? "Mouse2" : e.button === 1 ? "Mouse3" : null
      if (!btn) return
      e.preventDefault()
      e.stopPropagation()
      setDraftBindings((cur) => setLineValue(cur, target.lineIndex, target.key, btn, true))
      setCapturingBind(null)
    }
    const onCtx = (e: MouseEvent) => e.preventDefault()
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY === 0) return
      e.preventDefault()
      e.stopPropagation()
      const key = e.deltaY < 0 ? "WheelUp" : "WheelDown"
      setDraftBindings((cur) => setLineValue(cur, target.lineIndex, target.key, key, true))
      setCapturingBind(null)
    }
    window.addEventListener("keydown", onKey, true)
    const timer = window.setTimeout(() => {
      window.addEventListener("mousedown", onMouse, true)
      window.addEventListener("contextmenu", onCtx, true)
      window.addEventListener("wheel", onWheel, { capture: true, passive: false })
    }, 0)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("keydown", onKey, true)
      window.removeEventListener("mousedown", onMouse, true)
      window.removeEventListener("contextmenu", onCtx, true)
      window.removeEventListener("wheel", onWheel, true)
    }
  }, [capturingBind, keyBindingEntries, setDraftBindings])

  return [capturingBind, setCapturingBind]
}
