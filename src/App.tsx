import { ArrowLeft, ArrowRight } from "lucide-react"
import { Suspense, lazy, useEffect, useRef } from "react"
import { Toaster, toast } from "sonner"
import { BulkCard } from "@/components/shell/bulk"
import { OfflineStrip } from "@/components/shell/offline-strip"
import { Rail } from "@/components/shell/rail"
import { WindowControls } from "@/components/shell/window-controls"
import { Spinner } from "@/components/ui/spinner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useLocale, useT as useT221 } from "@/i18n"
import { Dialogs } from "@/features/dialogs/dialogs"
import { GalleryView } from "@/features/gallery/gallery-view"
import { CommandPalette } from "@/features/shared/command-palette"
import { LibrarySkeleton } from "@/features/library/fit-badge"
import { startPlay } from "@/features/library/primary-action"
import { getBackend } from "@/lib/api"
import { useGamepadNavigation } from "@/lib/gamepad"
import { useT } from "@/i18n"
import { allProjects, scheduleRefresh, useStore, type View } from "@/lib/store"

const DashboardView = lazy(() => import("@/features/dashboard/dashboard-view").then((m) => ({ default: m.DashboardView })))
const BuildView = lazy(() => import("@/features/build/build-view").then((m) => ({ default: m.BuildView })))
const SettingsView = lazy(() => import("@/features/settings/settings-view").then((m) => ({ default: m.SettingsView })))
const LibraryView = lazy(() => import("@/features/library/library-view").then((m) => ({ default: m.LibraryView })))
const StorageView = lazy(() => import("@/features/storage/storage-view").then((m) => ({ default: m.StorageView })))
const ToolsView = lazy(() => import("@/features/tools/tools-view").then((m) => ({ default: m.ToolsView })))
const PortwatchView = lazy(() => import("@/features/portwatch/portwatch-view").then((m) => ({ default: m.PortwatchView })))
const SimpleShell = lazy(() => import("@/features/simple/simple-shell").then((m) => ({ default: m.SimpleShell })))

export function App() {
  const snap = useStore((s) => s.snap)
  const uiMode = useStore((s) => s.uiMode)
  const view = useStore((s) => s.view)
  const navIndex = useStore((s) => s.navIndex)
  const navHistoryLen = useStore((s) => s.navHistory.length)
  const goBack = useStore((s) => s.goBack)
  const goForward = useStore((s) => s.goForward)
  useLocale()
  const t = useT()
  const t221 = useT221()
  const autoPlayDone = useRef(false)
  const langsSent = useRef(false)

  // The same pad controls as the Essentielle look: LB/RB move between the rail's pages
  // (a dialog keeps them), B goes back, X plays, Y plays safely.
  useGamepadNavigation({
    enabled: Boolean(snap) && uiMode !== "simple",
    onBack: () => {
      const state = useStore.getState()
      // B closes the open dialog first, as in the Essential UI; then it goes back a page.
      if (state.dialog) state.open(null)
      else state.goBack()
    },
    onShoulder: (dir) => {
      const state = useStore.getState()
      if (state.dialog) return
      const views: View[] = ["dashboard", "library", "build", "tools", "storage", "portwatch", ...(state.snap?.screenshots.length ? (["gallery"] as View[]) : []), "settings"]
      const index = views.indexOf(state.view)
      state.setView(views[(index + dir + views.length) % views.length])
    },
    onMenu: () => window.dispatchEvent(new Event("launcher://command-palette")),
    onPlay: () => {
      const state = useStore.getState()
      if (!state.snap) return
      const target = allProjects(state.snap).find((p) => p.repo === state.snap!.selected)
      if (target?.installed && target.runnable && !state.snap.job.running) void startPlay(target.repo)
    },
    onSafePlay: () => {
      const state = useStore.getState()
      if (!state.snap) return
      const target = allProjects(state.snap).find((p) => p.repo === state.snap!.selected)
      if (target?.installed && target.runnable && !state.snap.job.running) void startPlay(target.repo, { safe: true })
    },
  })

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
      if (!localStorage.getItem("launchervi.quickSetupPrompted")) {
        localStorage.setItem("launchervi.quickSetupPrompted", "1")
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

  const canBack = navIndex > 0
  const canForward = navIndex < navHistoryLen - 1

  return (
    <TooltipProvider>
      {snap && uiMode === "simple" ? (
        <Suspense fallback={null}>
          <SimpleShell />
        </Suspense>
      ) : (
        <div className="flex h-full">
        <Rail />
        <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className="drag flex h-9 shrink-0 items-center justify-between pl-2">
            <div className="no-drag flex items-center gap-0.5">
              <button
                type="button"
                aria-label={t("common.back")}
                title={t("common.back")}
                disabled={!canBack}
                onClick={() => goBack()}
                className="grid size-7 cursor-pointer place-items-center rounded-md text-fg-2 transition-colors hover:bg-fill-2 hover:text-fg disabled:cursor-default disabled:opacity-30"
              >
                <ArrowLeft className="size-3.5" />
              </button>
              <button
                type="button"
                aria-label={t("legacy.navForward")}
                title={t("legacy.navForward")}
                disabled={!canForward}
                onClick={() => goForward()}
                className="grid size-7 cursor-pointer place-items-center rounded-md text-fg-2 transition-colors hover:bg-fill-2 hover:text-fg disabled:cursor-default disabled:opacity-30"
              >
                <ArrowRight className="size-3.5" />
              </button>
            </div>
            <WindowControls />
          </div>
          <div className="min-h-0 flex-1 overflow-hidden">
            {!snap ? (
              view !== "settings" && <LibrarySkeleton />
            ) : view === "dashboard" ? (
              <Suspense fallback={<LibrarySkeleton />}>
                <DashboardView />
              </Suspense>
            ) : view === "library" ? (
              <Suspense fallback={<LibrarySkeleton />}>
                <LibraryView />
              </Suspense>
            ) : view === "build" ? (
              <Suspense fallback={<div className="flex h-full items-center justify-center"><Spinner /></div>}>
                <BuildView />
              </Suspense>
            ) : view === "tools" ? (
              <Suspense fallback={<div className="flex h-full items-center justify-center"><Spinner /></div>}>
                <ToolsView />
              </Suspense>
            ) : view === "storage" ? (
              <Suspense fallback={<div className="flex h-full items-center justify-center"><Spinner /></div>}>
                <StorageView />
              </Suspense>
            ) : view === "portwatch" ? (
              <Suspense fallback={<div className="flex h-full items-center justify-center"><Spinner /></div>}>
                <PortwatchView />
              </Suspense>
            ) : view === "gallery" ? (
              <GalleryView />
            ) : (
              <Suspense fallback={<div className="flex h-full items-center justify-center"><Spinner /></div>}>
                <SettingsView />
              </Suspense>
            )}
          </div>
          {snap?.bulk && <BulkCard />}
          {snap && <OfflineStrip />}
        </main>
        </div>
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
