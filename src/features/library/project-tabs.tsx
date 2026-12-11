import { motion } from "motion/react"
import { useRef } from "react"
import { useT } from "@/i18n"
import { useStore, type ProjectTab } from "@/lib/store"
import type { Project } from "@/lib/types"
import { cn } from "@/lib/utils"
import { ActivityTab } from "./activity-tab"
import { ChangesTab } from "./changes-tab"
import { FilesTab } from "./files-tab"
import { GraphicsTab } from "./graphics-tab"
import { GameTab } from "./game-tab"
import { LaunchTab } from "./launch-tab"
import { NotesTab } from "./notes-tab"
import { OverviewTab } from "./overview-tab"

const TAB_ORDER: ProjectTab[] = ["overview", "files", "graphics", "launch", "game", "notes", "changes", "activity"]

const tabId = (id: ProjectTab) => `project-tab-${id}`
const PANEL = "project-tabpanel"

export function ProjectTabs({ project }: { project: Project }) {
  const tab = useStore((s) => s.tab)
  const setTab = useStore((s) => s.setTab)
  const running = useStore((s) => s.snap?.job.running)
  const screenshot = useStore((s) => s.screenshot)
  const t = useT()
  const listRef = useRef<HTMLDivElement>(null)
  const tabs: { id: ProjectTab; label: string }[] = [
    { id: "overview", label: t("library.tabs.overview") },
    { id: "files", label: t("library.tabs.files") },
    { id: "graphics", label: t("library.tabs.graphics") },
    { id: "launch", label: t("library.tabs.launch") },
    { id: "game", label: t("library.tabs.game") },
    { id: "notes", label: t("library.tabs.notes") },
    { id: "changes", label: t("library.tabs.changes") },
    { id: "activity", label: t("library.tabs.activity") },
  ]
  const hidden = screenshot && (tab === "launch" || tab === "notes" || tab === "activity")
  // Arrow keys move between tabs and open them (the WAI-ARIA tabs pattern, automatic activation).
  const onKey = (e: React.KeyboardEvent) => {
    const i = TAB_ORDER.indexOf(tab)
    const next =
      e.key === "ArrowRight" ? (i + 1) % TAB_ORDER.length : e.key === "ArrowLeft" ? (i - 1 + TAB_ORDER.length) % TAB_ORDER.length : e.key === "Home" ? 0 : e.key === "End" ? TAB_ORDER.length - 1 : -1
    if (next < 0) return
    e.preventDefault()
    setTab(TAB_ORDER[next])
    listRef.current?.querySelector<HTMLElement>(`#${tabId(TAB_ORDER[next])}`)?.focus()
  }
  return (
    <div className="w-full max-w-[1680px] px-10 pb-16">
      <div ref={listRef} role="tablist" aria-label={t("library.tabs.label")} onKeyDown={onKey} className="flex gap-8 border-b border-line">
        {tabs.map((item) => (
          <button
            key={item.id}
            id={tabId(item.id)}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            aria-controls={PANEL}
            tabIndex={tab === item.id ? 0 : -1}
            onClick={() => setTab(item.id)}
            className={cn(
              "relative -mb-px flex h-11 cursor-pointer items-center gap-2 text-body font-medium transition-colors duration-150",
              tab === item.id ? "text-fg" : "text-fg-3 hover:text-fg-2",
            )}
          >
            {item.label}
            {item.id === "activity" && running && <span className="size-1.5 rounded-full bg-accent" aria-label={t("library.tabs.running")} />}
            {tab === item.id && <motion.span layoutId="tab-line" className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-accent" transition={{ type: "spring", duration: 0.3, bounce: 0.1 }} />}
          </button>
        ))}
      </div>
      <motion.div
        key={`${project.repo}-${tab}`}
        id={PANEL}
        role="tabpanel"
        aria-labelledby={tabId(tab)}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className="pt-8"
      >
        {hidden ? (
          <p className="text-body text-fg-3">{t("library.tabs.hidden")}</p>
        ) : tab === "overview" ? (
          <OverviewTab project={project} />
        ) : tab === "files" ? (
          <FilesTab project={project} />
        ) : tab === "graphics" ? (
          <GraphicsTab project={project} />
        ) : tab === "launch" ? (
          <LaunchTab project={project} />
        ) : tab === "game" ? (
          <GameTab repo={project.repo} />
        ) : tab === "notes" ? (
          <NotesTab project={project} />
        ) : tab === "changes" ? (
          <ChangesTab project={project} />
        ) : (
          <ActivityTab project={project} />
        )}
      </motion.div>
    </div>
  )
}
