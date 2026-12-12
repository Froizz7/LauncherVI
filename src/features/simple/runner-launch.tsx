import { SlidersHorizontal } from "lucide-react"
import { motion } from "motion/react"
import { useState } from "react"
import { ProjectAvatar } from "@/components/art/project-avatar"
import { Dialog } from "@/components/ui/dialog"
import { Segmented } from "@/components/ui/segmented"
import { useT } from "@/i18n"
import { GameTab } from "@/features/library/game-tab"
import { GraphicsTab } from "@/features/library/graphics-tab"
import { PrimaryAction } from "@/features/library/primary-action"
import { VersionsList } from "@/features/library/versions-list"
import { useAlias } from "@/lib/store"
import type { Project } from "@/lib/types"
import { cn } from "@/lib/utils"
import { BuildDetails } from "./build-details"
import { BuildKind } from "./build-kind"

type SettingsTab = "general" | "graphics" | "game" | "versions"

/**
 * The Launch page, in the shape of Americas Launcher: one panel for the chosen build with its
 * status, Play and its settings. The build is picked in the sidebar; the preset and the update
 * check live in the details card below.
 */
export function RunnerLaunch({ project }: { project: Project | null }) {
  const t = useT()
  const alias = useAlias()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("general")

  const projectOwner = project ? alias(project).owner : null

  const openSettings = (tab: SettingsTab) => {
    setSettingsTab(tab)
    setSettingsOpen(true)
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pt-[84px]">
      <div className="mx-auto w-full max-w-4xl px-8 pb-10">
        {project ? (
          <motion.div
            key={project.repo}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-2xl border border-white/8 bg-white/[0.03] p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <ProjectAvatar project={project} owner={projectOwner} size={22} />
                <span className="truncate text-[13.5px] font-semibold text-white">{alias(project).name}</span>
              </div>

              <div className="flex items-center gap-3">
                <p className="flex items-center gap-2 text-[13px] text-fg-2">
                  <span className={cn("size-2 rounded-full", project.installed ? "bg-ok" : "bg-fg-4")} />
                  {project.update
                    ? t("shell.launch.updateAvailable")
                    : project.installed
                      ? t("shell.launch.installed")
                      : t("shell.launch.notInstalled")}
                </p>
                <button
                  type="button"
                  onClick={() => openSettings("graphics")}
                  title={t("shell.launch.buildSettings")}
                  className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg border border-white/10 text-fg-2 transition-colors hover:border-white/20 hover:text-white"
                >
                  <SlidersHorizontal className="size-[18px]" />
                </button>
              </div>
            </div>

            <h1 className="font-display mt-5 text-[38px] font-bold leading-[1.05] tracking-[-0.02em] text-white text-balance">
              {alias(project).name}
            </h1>
            {projectOwner && (
              <p className="mt-2 text-[14px] text-fg-3">{t("library.mods.card.by", { authors: projectOwner })}</p>
            )}
            {project.summary && (
              <p className="mt-3 max-w-3xl text-[14px] leading-relaxed text-fg-3 line-clamp-3">{project.summary}</p>
            )}

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <PrimaryAction project={project} />
            </div>

            <BuildDetails project={project} />
          </motion.div>
        ) : (
          <p className="py-16 text-body text-fg-3">{t("shell.launch.noBuild")}</p>
        )}
      </div>

      {project && (
        <Dialog
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          title={t("shell.launch.buildSettings")}
          description={alias(project).name}
          className="w-[min(820px,calc(100vw-48px))]"
        >
          <Segmented
            value={settingsTab}
            onChange={(v) => setSettingsTab(v)}
            label={t("shell.launch.buildSettings")}
            options={[
              { value: "general", label: t("library.tabs.general") },
              { value: "graphics", label: t("library.tabs.graphics") },
              { value: "game", label: t("library.tabs.game") },
              { value: "versions", label: t("shell.launch.versions") },
            ]}
          />
          <motion.div
            key={settingsTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="pt-6"
          >
            {settingsTab === "general" ? (
              <BuildKind project={project} />
            ) : settingsTab === "game" && !project.installed ? (
              // Game settings edit files beside an installed build, so there is nothing to show
              // (and nothing the launcher could write) before the build is installed.
              <p className="py-6 text-body text-fg-3">{t("shell.launch.installForGame")}</p>
            ) : settingsTab === "graphics" ? (
              <GraphicsTab project={project} />
            ) : settingsTab === "game" ? (
              <GameTab repo={project.repo} chromeless />
            ) : (
              <VersionsList project={project} />
            )}
          </motion.div>
        </Dialog>
      )}
    </div>
  )
}
