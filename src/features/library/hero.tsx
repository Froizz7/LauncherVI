import { BadgeCheck, Check, Copy, ExternalLink, Eye, EyeOff, FolderOpen, MoreHorizontal, Pencil, RefreshCw, RotateCcw, Shield, SlidersHorizontal, Star, Trash2, Wrench, X } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Aurora } from "@/components/art/aurora"
import { ProjectAvatar } from "@/components/art/project-avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu"
import { Tooltip } from "@/components/ui/tooltip"
import { useT as useT221 } from "@/i18n"
import { act, copyText, openUrl, pickFile } from "@/lib/api"
import { fps, gpuText } from "@/lib/format"
import { useT } from "@/i18n"
import { stageLabel } from "@/lib/labels"
import { run, useAlias, useStore } from "@/lib/store"
import type { Project } from "@/lib/types"
import { cn } from "@/lib/utils"
import { ActionNote, PrimaryAction, startPlay } from "./primary-action"
import { useUpdateWarning } from "./update-button"

// i18n-ignore: file filter name.
const ARCHIVE_FILTER = "Archive / Executable"

export function leadSentence(summary: string): string | null {
  const m = summary.trim().match(/^[\s\S]+?[.!?](?=["”’)]?(\s+["“(]?[A-Z0-9]|\s*$))/)
  const s = m?.[0].trim()
  return s && s.length <= 170 ? s : null
}

export function Hero({ project: p }: { project: Project }) {
  const snap = useStore((s) => s.snap)!
  const screenshot = useStore((s) => s.screenshot)
  const t = useT()
  const alias = useAlias()(p)
  const [renaming, setRenaming] = useState(false)
  const [draftName, setDraftName] = useState("")

  const playing = snap.job.running && snap.job.stage === "Playing"
  const source =
    p.kind === "zip"
      ? t("library.hero.imported")
      : p.kind === "local"
        ? t("legacy.sourceLocal")
        : p.kind === "local_src"
          ? t("legacy.sourceLocalSrc")
          : p.custom
            ? t("library.hero.addedByLink")
            : t("legacy.sourceVip")
  const lead = screenshot ? null : leadSentence(p.summary)

  const startRename = () => {
    setDraftName(p.name)
    setRenaming(true)
  }

  const commitRename = async () => {
    const clean = draftName.trim()
    if (!clean) return
    await run({ type: "rename_custom", repo: p.repo, name: clean }, t("legacy.renamedToast"))
    setRenaming(false)
  }

  return (
    <section className="relative isolate shrink-0" style={{ minHeight: "clamp(340px, 48vh, 500px)" }}>
      <Aurora seed={p.repo} still={playing} />
      <div className="relative z-10 flex h-full min-h-[inherit] w-full max-w-[1680px] flex-col justify-end px-10 pt-12 pb-8">
        <div className="flex items-end gap-6">
          <ProjectAvatar project={p} owner={alias.owner} size={88} className="shadow-[0_12px_32px_-8px_rgb(0_0_0/0.6)]" />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-body text-fg-2">
              <span>{source}</span>
              {p.version && !screenshot && (
                <>
                  <span className="text-fg-4">·</span>
                  <span className="rounded bg-fill-2 px-1.5 py-0.5 font-mono text-caption text-fg">{p.version}</span>
                </>
              )}
              {p.verified && (
                <>
                  <span className="text-fg-4">·</span>
                  <span className="inline-flex items-center gap-1"><BadgeCheck className="size-4" /> {t("library.hero.verified")}</span>
                </>
              )}
            </p>
            {renaming ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void commitRename()
                }}
                className="mt-2 flex flex-wrap items-center gap-2"
              >
                <Input
                  autoFocus
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => e.key === "Escape" && setRenaming(false)}
                  placeholder={t("legacy.renamePlaceholder")}
                  className="h-11 max-w-md font-display text-section font-semibold"
                />
                <Button type="submit" size="md" variant="primary" disabled={!draftName.trim()}>
                  <Check /> {t("common.save")}
                </Button>
                <Button type="button" size="md" variant="ghost" onClick={() => setRenaming(false)}>
                  <X /> {t("common.cancel")}
                </Button>
              </form>
            ) : (
              <div className="mt-1 flex items-center gap-2.5">
                <h1 className="min-w-0 pb-1 break-words text-balance font-display text-hero font-bold tracking-[-0.035em] text-fg [text-shadow:0_2px_24px_rgb(0_0_0/0.35)]">
                  {alias.name}
                </h1>
                {p.custom && !screenshot && (
                  <Tooltip label={t("legacy.renameBtn")}>
                    <button
                      type="button"
                      aria-label={t("legacy.renameBtn")}
                      onClick={startRename}
                      className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg border border-line bg-fill-1 text-fg-3 transition-colors hover:border-line-2 hover:bg-fill-2 hover:text-fg"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                  </Tooltip>
                )}
              </div>
            )}
          </div>
        </div>
        {lead && <p className="mt-4 max-w-[640px] text-lead text-pretty text-fg-2" data-selectable>{lead}</p>}
        <Stats project={p} />
        <div className="mt-6 flex items-center gap-2">
          <PrimaryAction project={p} />
          {p.web_url && !screenshot && (
            <Tooltip label={t("library.hero.openRepo")}>
              <Button variant="secondary" size="icon-lg" aria-label={t("library.hero.openRepo")} onClick={() => openUrl(p.web_url!).catch((error) => toast.error(String(error)))}>
                <ExternalLink />
              </Button>
            </Tooltip>
          )}
          <MoreMenu project={p} onRename={p.custom && !screenshot ? startRename : undefined} />
        </div>
        <div className="mt-3 min-h-5">
          <ActionNote project={p} />
        </div>
      </div>
    </section>
  )
}

function Stats({ project: p }: { project: Project }) {
  const t = useT()
  const f = fps(p)
  const stats: { value: string; label: string; tip?: string }[] = []
  if (f != null) stats.push({ value: `${f} fps`, label: t("library.hero.average") })
  if (p.render != null && (p.render > 0 || f != null))
    stats.push({ value: `${Math.round(p.render * 100)}%`, label: t("library.hero.accuracy"), tip: t("library.hero.accuracyTip") })
  const stage = stageLabel(p.listing.stage, t)
  if (stage) stats.push({ value: stage, label: t("legacy.statProgress") })
  if (p.listing.story != null && p.listing.story > 0)
    stats.push({ value: `${Math.round(p.listing.story * 100)}%`, label: t("legacy.statStory") })
  if (p.listing.stability != null)
    stats.push({ value: `${Math.round(p.listing.stability * 100)}%`, label: t("legacy.statStability") })
  if (p.gpu.length) stats.push({ value: gpuText(p.gpu), label: t("library.hero.madeFor") })
  if (p.playtime) stats.push({ value: p.playtime, label: t("library.hero.playtime") })
  if (p.personal_fps != null) stats.push({ value: `${p.personal_fps.toFixed(1)} fps`, label: t("legacy.personalFpsLabel") })
  if (!stats.length) return null
  return (
    <dl className="mt-6 flex flex-wrap items-stretch gap-y-3">
      {stats.map((s, i) => {
        const body = (
          <div className={cn("flex flex-col-reverse", i > 0 && "border-l border-line-2 pl-6", i < stats.length - 1 && "pr-6", s.tip && "cursor-help rounded-xs")} tabIndex={s.tip ? 0 : undefined}>
            <dt className="text-caption text-fg-3">{s.label}</dt>
            <dd className="font-display text-section font-semibold tracking-[-0.01em] text-fg tabular-nums">{s.value}</dd>
          </div>
        )
        return s.tip ? <Tooltip key={s.label} label={s.tip}>{body}</Tooltip> : <div key={s.label} className="contents">{body}</div>
      })}
    </dl>
  )
}

export function MoreMenu({ project: p, onRename }: { project: Project; onRename?: () => void }) {
  const snap = useStore((s) => s.snap)!
  const open = useStore((s) => s.open)
  const screenshot = useStore((s) => s.screenshot)
  const t = useT()
  const t221 = useT221()
  const busy = snap.job.running
  const warning = useUpdateWarning(p.repo)
  return (
    <Menu>
      <Tooltip label={t("library.hero.more")}>
        <MenuTrigger asChild>
          <Button variant="secondary" size="icon-lg" aria-label={t("library.hero.more")}>
            <MoreHorizontal />
          </Button>
        </MenuTrigger>
      </Tooltip>
      <MenuContent>
        {p.installed && p.runnable && (
          <>
            <MenuItem disabled={busy} onSelect={() => void startPlay(p.repo, { safe: true })}>
              <Shield /> {t("library.primaryAction.safeLaunch")}
            </MenuItem>
            <MenuSeparator />
          </>
        )}
        {p.installed && !p.standalone && p.kind !== "local" && (
          <MenuItem disabled={busy || !snap.files.ok} onSelect={() => void run({ type: "warm", repo: p.repo })}>
            <Wrench /> {t("legacy.warmShadersBtn")}
          </MenuItem>
        )}
        {p.installed && !p.standalone && !screenshot && (
          <MenuItem disabled={busy || !snap.files.ok} onSelect={() => void run({ type: "deploy_to_game_dir", repo: p.repo }, t("legacy.deployToGameDirSuccess"))}>
            <Copy /> {t("legacy.deployToGameDir")}
          </MenuItem>
        )}
        {p.compiled_path && !screenshot && (
          <MenuItem onSelect={() => void run({ type: "open", what: "build_dir", repo: p.repo })}>
            <FolderOpen /> {t("legacy.openCompiledBtn")}
          </MenuItem>
        )}
        {p.installed && p.kind !== "local" && <MenuSeparator />}
        <MenuItem onSelect={() => void run({ type: "set_favorite", repo: p.repo, on: !p.favorite })}>
          <Star className={p.favorite ? "fill-current" : undefined} /> {t221(p.favorite ? "library.menu.unfavorite" : "library.menu.favorite")}
        </MenuItem>
        <MenuItem onSelect={() => void run({ type: "set_watched", repo: p.repo, on: !p.watched })}>
          {p.watched ? <EyeOff /> : <Eye />} {t221(p.watched ? "library.menu.unwatch" : "library.menu.watch")}
        </MenuItem>
        <MenuSeparator />
        {onRename && (
          <MenuItem onSelect={onRename}>
            <Pencil /> {t("legacy.renameBtn")}
          </MenuItem>
        )}
        {(p.custom || p.kind === "git") && !screenshot && (
          <MenuItem onSelect={() => open({ kind: "properties", repo: p.repo })}>
            <SlidersHorizontal /> {t("legacy.propertiesBtn")}
          </MenuItem>
        )}
        {p.kind === "local" && !screenshot && (
          <MenuItem
            disabled={busy}
            onSelect={async () => {
              const picked = await pickFile(t("legacy.replaceExeBtn"), [{ name: ARCHIVE_FILTER, extensions: ["zip", "7z", "rar", "exe"] }])
              if (!picked) return
              try {
                const res = await act<{ path: string; files?: number; version?: string | null }>({
                  type: "replace_local_exe",
                  repo: p.repo,
                  file_path: picked,
                })
                toast.success(res.version ? `${t("legacy.replaceExeDone")} (${res.version})` : t("legacy.replaceExeDone"))
                await useStore.getState().refresh()
              } catch (e) {
                toast.error(String(e))
              }
            }}
          >
            <RefreshCw /> {t("legacy.replaceExeBtn")}
          </MenuItem>
        )}
        {p.installed && p.own_launcher && (
          <MenuItem disabled={busy} onSelect={() => void run({ type: "open_own_launcher", repo: p.repo })}>
            <ExternalLink /> {t221(p.own_launcher.ready ? "library.menu.openOwnLauncher" : "library.menu.getOwnLauncher", { name: p.own_launcher.name })}
          </MenuItem>
        )}
        {p.installed && p.kind === "git" && (
          <MenuItem disabled={p.checking} onSelect={() => void run({ type: "check_repo", repo: p.repo })}>
            <RefreshCw /> {t("library.menu.checkUpdates")}
          </MenuItem>
        )}
        {p.installed && (p.kind === "git" || p.kind === "local_src") && (
          <MenuItem disabled={busy} onSelect={warning.ask}>
            <RotateCcw /> {t("library.menu.reinstall")}
          </MenuItem>
        )}
        {p.personal_fps != null && (
          <MenuItem disabled={busy} onSelect={() => void run({ type: "reset_personal_fps", repo: p.repo })}>
            <RotateCcw /> {t("legacy.resetPersonalFps")}
          </MenuItem>
        )}
        {!screenshot && (
          <MenuItem onSelect={() => void run({ type: "open", what: "project_folder", repo: p.repo })} disabled={!p.installed && p.kind !== "local_src"}>
            <FolderOpen /> {t("library.menu.showInFolder")}
          </MenuItem>
        )}
        {p.web_url && !screenshot && (
          <MenuItem onSelect={() => void openUrl(p.web_url!).catch((error) => toast.error(String(error)))}>
            <ExternalLink /> {t("library.hero.openRepo")}
          </MenuItem>
        )}
        {p.web_url && !screenshot && (
          <MenuItem
            onSelect={() =>
              copyText(p.web_url!)
                .then(() => toast.success(t("library.menu.linkCopied")))
                .catch((error) => toast.error(String(error)))
            }
          >
            <Copy /> {t("library.menu.copyLink")}
          </MenuItem>
        )}
        {(p.installed && p.kind !== "local") || p.custom ? <MenuSeparator /> : null}
        <MenuItem onSelect={() => void run({ type: "set_hidden", repo: p.repo, value: !p.hidden })}>
          {p.hidden ? <Eye /> : <EyeOff />} {p.hidden ? t("legacy.showBuildAction") : t("legacy.hideBuildAction")}
        </MenuItem>
        {p.installed && p.kind !== "local" && (
          <MenuItem tone="danger" disabled={busy} onSelect={() => open({ kind: "uninstall", repo: p.repo })}>
            <Trash2 /> {t("library.menu.uninstall")}
          </MenuItem>
        )}
        {p.custom && p.kind !== "zip" && (
          <MenuItem tone="danger" onSelect={() => void run({ type: "remove_custom", repo: p.repo }, t("library.menu.removed"))}>
            <X /> {t("library.menu.remove")}
          </MenuItem>
        )}
      </MenuContent>
      {warning.dialog}
    </Menu>
  )
}
