import { Suspense, lazy, useEffect, useRef } from "react"
import { Toaster, toast } from "sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useLocale, useT as useT221 } from "@/i18n"
import { Dialogs } from "@/features/dialogs/dialogs"
import { CommandPalette } from "@/features/shared/command-palette"
import { startPlay } from "@/features/library/primary-action"
import { getBackend } from "@/lib/api"
import { useT } from "@/i18n"
import { allProjects, scheduleRefresh, useStore } from "@/lib/store"

const SimpleShell = lazy(() => import("@/features/simple/simple-shell").then((m) => ({ default: m.SimpleShell })))

export function App() {
  const snap = useStore((s) => s.snap)
  useLocale()
  const t = useT()
  const t221 = useT221()
  const autoPlayDone = useRef(false)
  const langsSent = useRef(false)

  useEffect(() => {
    if (!langsSent.current && snap) {
      langsSent.current = true
      const langs = Array.from(navigator.languages ?? [navigator.language]).filter(Boolean)
      if (langs.length) {
        void getBackend().then((b) => b.act({ type: "set_system_languages", languages: langs })).catch(() => undefined)
      }
    }
  }, [snap])

  useEffect(() => {
    if (!snap || autoPlayDone.current) return
    autoPlayDone.current = true
    if ((!snap.settings.play_on_open && !snap.settings.auto_play) || snap.job.running) return
    const projects = allProjects(snap)
    const canPlay = (p: (typeof projects)[number]) =>
      p.installed && p.runnable && (p.standalone || snap.files.ok)
    const target =
      projects.find((p) => p.repo === snap.selected && canPlay(p)) ??
      projects.find(canPlay)
    if (!target) return
    let cancelled = false
    const id = toast(t("legacy.autoPlayToast", { name: target.name }), {
      duration: 5000,
      action: { label: t("common.cancel"), onClick: () => { cancelled = true } },
    })
    window.setTimeout(() => {
      toast.dismiss(id)
      if (!cancelled) void startPlay(target.repo)
    }, 5000)
  }, [snap, t])

  useEffect(() => {
    if (!snap || !snap.notice_accepted) return
    if (!snap.files.chosen && !allProjects(snap).some((p) => p.installed)) {
      if (!localStorage.getItem("palmetto.quickSetupPrompted")) {
        localStorage.setItem("palmetto.quickSetupPrompted", "1")
        if (!useStore.getState().dialog) {
          useStore.getState().open({ kind: "quickSetup" })
        }
      }
    }
  }, [snap])

  useEffect(() => {
    let off: (() => void) | undefined
    void getBackend().then(async (b) => {
      off = await b.onChange(scheduleRefresh)
      scheduleRefresh()
    })
    return () => off?.()
  }, [])

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 3) {
        e.preventDefault()
        e.stopPropagation()
        useStore.getState().goBack()
      } else if (e.button === 4) {
        e.preventDefault()
        e.stopPropagation()
        useStore.getState().goForward()
      }
    }
    const suppressExtraButtons = (e: MouseEvent) => {
      if (e.button === 3 || e.button === 4) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey) return
      if (e.key === "ArrowLeft") {
        e.preventDefault()
        useStore.getState().goBack()
      } else if (e.key === "ArrowRight") {
        e.preventDefault()
        useStore.getState().goForward()
      }
    }
    window.addEventListener("mousedown", onMouseDown, true)
    window.addEventListener("mouseup", suppressExtraButtons, true)
    window.addEventListener("auxclick", suppressExtraButtons, true)
    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("mousedown", onMouseDown, true)
      window.removeEventListener("mouseup", suppressExtraButtons, true)
      window.removeEventListener("auxclick", suppressExtraButtons, true)
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [])

  return (
    <TooltipProvider>
      {snap && (
        <Suspense fallback={null}>
          <SimpleShell />
        </Suspense>
      )}
      <Dialogs />
      <CommandPalette />
      <Toaster
        position="bottom-right"
        theme="dark"
        containerAriaLabel={t221("shell.notifications")}
        toastOptions={{ className: "!glass !rounded-lg !text-fg !border-line !text-[13px]" }}
      />
    </TooltipProvider>
  )
}
