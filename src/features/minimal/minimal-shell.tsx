import { CheckCircle2, Gamepad2, Settings, Sparkles } from "lucide-react"
import { Suspense, lazy, useState } from "react"
import { ProjectAvatar } from "@/components/art/project-avatar"
import { JobCard } from "@/components/shell/job-card"
import { WindowControls } from "@/components/shell/window-controls"
import { Button } from "@/components/ui/button"
import { Select } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { MoreMenu } from "@/features/library/hero"
import { PrimaryAction, startPlay } from "@/features/library/primary-action"
import { LauncherUpdate } from "@/features/shared/launcher-update"
import { useGamepadNavigation } from "@/lib/gamepad"
import { allProjects, run, useAlias, useSelected, useStore } from "@/lib/store"
import { cn } from "@/lib/utils"

const SettingsView = lazy(() => import("@/features/settings/settings-view").then((m) => ({ default: m.SettingsView })))

export function MinimalShell() {
  const snap = useStore((s) => s.snap)!
  const open = useStore((s) => s.open)
  const lang = useStore((s) => s.lang)
  const alias = useAlias()
  const all = allProjects(snap)
  const active = useSelected() ?? all[0] ?? null
  const [page, setPage] = useState<"build" | "settings">("build")

  const padName = useGamepadNavigation({
    onBack: () => {
      const store = useStore.getState()
      if (store.dialog) store.open(null)
      else if (page !== "build") setPage("build")
    },
    onShoulder: () => setPage((p) => (p === "build" ? "settings" : "build")),
    onMenu: () => setPage((p) => (p === "build" ? "settings" : "build")),
    onPlay: () => {
      if (active && active.installed && active.runnable && !snap.job.running) {
        void startPlay(active.repo)
      }
    },
    onSafePlay: () => {
      if (active && active.installed && active.runnable && !snap.job.running) {
        void startPlay(active.repo, { safe: true })
      }
    },
  })

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-ground text-fg select-none">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-line bg-sidebar px-5" data-tauri-drag-region>
        <div className="flex items-center gap-6">
          <span className="flex items-baseline gap-0.5 leading-none" aria-label={snap.brand.name}>
            <span className="font-display text-[19px] font-extrabold tracking-[-0.02em] text-fg">Launcher</span>
            <span className="font-script text-[22px] text-accent-fg">VI</span>
          </span>
          <nav className="no-drag flex items-center gap-4 text-[13px] font-medium">
            <button
              type="button"
              onClick={() => setPage("build")}
              className={cn("cursor-pointer transition-colors", page === "build" ? "text-fg" : "text-fg-3 hover:text-fg")}
            >
              Build
            </button>
            <button
              type="button"
              onClick={() => setPage("settings")}
              className={cn("inline-flex cursor-pointer items-center gap-1.5 transition-colors", page === "settings" ? "text-fg" : "text-fg-3 hover:text-fg")}
            >
              <Settings className="size-3.5" /> {lang === "fr" ? "Paramètres" : "Settings"}
            </button>
          </nav>
        </div>
        <div className="no-drag">
          <WindowControls />
        </div>
      </header>

      {page === "build" ? (
        <main className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-8">
          <div className="w-full max-w-xl space-y-5">
            <LauncherUpdate />

            {all.length > 0 && active && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-caption font-medium text-fg-3">
                  {lang === "fr" ? "Build sélectionné" : "Selected build"}
                </span>
                <Select
                  label={lang === "fr" ? "Build" : "Build"}
                  value={active.repo}
                  onChange={(repo) => void run({ type: "select", repo })}
                  options={all.map((p) => ({
                    value: p.repo,
                    label: `${alias(p).name}${p.installed ? " ✓" : ""}`,
                  }))}
                  className="min-w-60"
                />
              </div>
            )}

            {active && (
              <section className="space-y-5 rounded-2xl border border-line bg-raised p-6 shadow-xl">
                <div className="flex items-center gap-4">
                  <ProjectAvatar project={active} owner={alias(active).owner} size={48} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h1 className="truncate font-display text-2xl font-bold text-fg">{alias(active).name}</h1>
                      {active.installed && <CheckCircle2 className="size-4 shrink-0 text-ok" />}
                    </div>
                    {active.version && (
                      <p className="mt-0.5 font-mono text-caption text-fg-3">{active.version}</p>
                    )}
                  </div>
                </div>

                {active.summary && <p className="text-secondary text-fg-2">{active.summary}</p>}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <PrimaryAction project={active} />
                  <MoreMenu project={active} />
                  {!snap.files.chosen && !all.some((p) => p.installed) && (
                    <Button size="md" variant="secondary" onClick={() => open({ kind: "quickSetup" })}>
                      <Sparkles /> {lang === "fr" ? "Configuration rapide" : "Quick setup"}
                    </Button>
                  )}
                </div>
              </section>
            )}

            {snap.job.running && <JobCard />}
          </div>
        </main>
      ) : (
        <div className="min-h-0 flex-1 overflow-hidden">
          <Suspense fallback={<div className="flex h-full items-center justify-center"><Spinner /></div>}>
            <SettingsView />
          </Suspense>
        </div>
      )}

      {padName && (
        <footer className="flex items-center justify-between border-t border-line bg-sidebar px-5 py-2 text-[11.5px] text-fg-3">
          <span className="inline-flex items-center gap-1.5 font-medium text-fg">
            <Gamepad2 className="size-3.5 text-accent-fg" /> {padName}
          </span>
          <div className="flex items-center gap-3">
            <span><kbd className="rounded bg-fill-2 px-1.5 py-0.5 font-mono text-[10px]">A</kbd> Select</span>
            <span><kbd className="rounded bg-fill-2 px-1.5 py-0.5 font-mono text-[10px]">X</kbd> Play</span>
            <span><kbd className="rounded bg-fill-2 px-1.5 py-0.5 font-mono text-[10px]">LB/RB</kbd> Build / Settings</span>
          </div>
        </footer>
      )}
    </div>
  )
}
