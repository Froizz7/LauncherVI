import { Eye, EyeOff, Globe, Hammer, HardDrive, Images, Layers, Play, Plus, Settings2, Wrench } from "lucide-react"
import { useRef } from "react"
import { toast } from "sonner"
import { Spinner } from "@/components/ui/spinner"
import { Tooltip } from "@/components/ui/tooltip"
import { useT } from "@/i18n"
import { useStore, type View } from "@/lib/store"
import { pawsUnlocked, unlockPaws } from "@/lib/theme"
import { cn } from "@/lib/utils"

// i18n-ignore: product name.
const APP_NAME = "LauncherVI"

/** Minimal ScarlettPort-inspired slim left icon rail. */
export function Rail() {
  const snap = useStore((s) => s.snap)
  const view = useStore((s) => s.view)
  const setView = useStore((s) => s.setView)
  const navigate = useStore((s) => s.navigate)
  const screenshot = useStore((s) => s.screenshot)
  const setScreenshot = useStore((s) => s.setScreenshot)
  const open = useStore((s) => s.open)
  const t = useT()
  const clicks = useRef(0)

  const onLogo = () => {
    clicks.current += 1
    if (clicks.current < 7 || pawsUnlocked()) return
    unlockPaws()
    toast.success(t("shell.unlocked"))
  }

  const job = snap?.job
  const nav: { id: View; label: string; icon: React.ReactNode; badge?: boolean }[] = [
    { id: "dashboard", label: t("legacy.navOverview"), icon: <Play className="fill-current" /> },
    { id: "library", label: t("shell.nav.library"), icon: <Layers /> },
    { id: "build", label: t("legacy.navBuild"), icon: <Hammer /> },
    { id: "tools", label: t("legacy.navTools"), icon: <Wrench />, badge: !!(job && (job.running || job.failed) && job.stage !== "Playing") },
    { id: "storage", label: t("legacy.navStorage"), icon: <HardDrive /> },
    { id: "portwatch", label: t("shell.portwatch.title"), icon: <Globe /> },
    ...(snap && snap.screenshots.length > 0
      ? [{ id: "gallery" as View, label: t("shell.nav.gallery"), icon: <Images /> }]
      : []),
  ]

  return (
    <aside className="flex w-[58px] shrink-0 flex-col items-center border-r border-line bg-sidebar py-3">
      <div className="drag flex w-full justify-center pb-3">
        <img
          src="/logo.png"
          alt={APP_NAME}
          onClick={onLogo}
          draggable={false}
          className="no-drag size-8 cursor-pointer rounded-[8px] ring-1 ring-white/15 transition-transform hover:scale-105"
        />
      </div>

      <nav className="mt-1 flex flex-col items-center gap-1.5" aria-label={t("shell.nav.label")}>
        {nav.map((item) => {
          const active = view === item.id
          return (
            <Tooltip key={item.id} label={item.label} side="right">
              <button
                type="button"
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  if (item.id === "library") navigate({ view: "library", libraryMode: "browse" })
                  else setView(item.id)
                }}
                className={cn(
                  "relative grid size-10 cursor-pointer place-items-center rounded-lg transition-colors duration-150 [&_svg]:size-[18px]",
                  active
                    ? "bg-accent-soft text-accent-fg shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-accent)_40%,transparent)]"
                    : "text-fg-3 hover:bg-fill-2 hover:text-fg",
                )}
              >
                {item.badge && job?.running ? <Spinner className="size-[18px] text-accent-fg" /> : item.icon}
                {item.badge && job?.failed && !job.running && (
                  <span className="absolute top-2 right-2 size-2 rounded-full bg-bad" />
                )}
              </button>
            </Tooltip>
          )
        })}

        {!screenshot && (
          <Tooltip label={t("shell.list.import")} side="right">
            <button
              type="button"
              aria-label={t("shell.list.import")}
              onClick={() => open({ kind: "import" })}
              className="mt-1 grid size-10 cursor-pointer place-items-center rounded-lg text-fg-3 transition-colors hover:bg-fill-2 hover:text-fg [&_svg]:size-[18px]"
            >
              <Plus />
            </button>
          </Tooltip>
        )}
      </nav>

      <div className="mt-auto flex flex-col items-center gap-1.5">
        <Tooltip label={screenshot ? t("legacy.screenshotOn") : t("legacy.screenshotOff")} side="right">
          <button
            type="button"
            aria-label={t("settings.privacy.screenshot")}
            onClick={() => setScreenshot(!screenshot)}
            className={cn(
              "grid size-10 cursor-pointer place-items-center rounded-lg transition-colors [&_svg]:size-[18px]",
              screenshot ? "bg-accent-soft text-accent-fg" : "text-fg-3 hover:bg-fill-2 hover:text-fg",
            )}
          >
            {screenshot ? <EyeOff /> : <Eye />}
          </button>
        </Tooltip>

        <Tooltip label={t("shell.nav.settings")} side="right">
          <button
            type="button"
            aria-label={t("shell.nav.settings")}
            aria-current={view === "settings" ? "page" : undefined}
            onClick={() => setView("settings")}
            className={cn(
              "grid size-10 cursor-pointer place-items-center rounded-lg transition-colors [&_svg]:size-[18px]",
              view === "settings"
                ? "bg-accent-soft text-accent-fg shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-accent)_40%,transparent)]"
                : "text-fg-3 hover:bg-fill-2 hover:text-fg",
            )}
          >
            <Settings2 />
          </button>
        </Tooltip>

        <span className="pt-1 font-mono text-[10px] text-fg-4">v{snap?.version ?? "1.1.0"}</span>
      </div>
    </aside>
  )
}
