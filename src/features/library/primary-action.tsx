import { Download, Hammer, Play, RefreshCw, Square, Wrench } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { progressLabel, progressShare } from "@/components/shell/job-progress"
import { useT as useT221 } from "@/i18n"
import { shortCommit } from "@/lib/format"
import { useT, useLocale } from "@/i18n"
import { shortStageT } from "@/lib/labels"
import { act } from "@/lib/api"
import { allProjects, run, useAlias, useStore } from "@/lib/store"
import type { ModConflictReport, PlayNext, Project, Snapshot } from "@/lib/types"
import { UpdateButton } from "./update-button"

export type ActionState =
  | { kind: "busy"; label: string; share: number | null; rawStage: string }
  | { kind: "queued" }
  | { kind: "waiting"; other: string }
  | { kind: "setup"; reason: string }
  | { kind: "install" }
  | { kind: "update" }
  | { kind: "play" }
  | { kind: "stop" }
  | { kind: "nothing" }

function busy(job: NonNullable<Project["build_job"]> | Snapshot["job"]): ActionState {
  return {
    kind: "busy",
    label: progressLabel(job.progress) ?? "",
    share: progressShare(job.progress),
    rawStage: job.stage,
  }
}

export function actionState(p: Project, snap: Snapshot, name: (p: Project) => string): ActionState {
  const job = snap.job
  if (p.build_job?.running) return busy(p.build_job)
  if (snap.bulk?.waiting.includes(p.repo)) return { kind: "queued" }
  if (job.running && job.repo === p.repo && job.stoppable && job.stage === "Playing") return { kind: "stop" }
  if (job.running && job.repo === p.repo) return busy(job)
  const needsTools = !p.installed && (p.kind === "git" || p.kind === "local_src") && !!snap.tools && !snap.tools.ready
  const needsFiles = !p.standalone && !snap.files.ok
  if (!p.installed) {
    if (needsTools) return { kind: "setup", reason: `${snap.tools?.missing.join(", ")}` }
    return p.kind === "git" || p.kind === "local_src" ? { kind: "install" } : { kind: "nothing" }
  }
  if (p.update) return { kind: "update" }
  if (job.running || snap.active_builds > 0) {
    const other = job.repo ? allProjects(snap).find((q) => q.repo === job.repo) : undefined
    return { kind: "waiting", other: other ? name(other) : "job" }
  }
  if (!p.runnable) return { kind: "nothing" }
  if (needsFiles) return { kind: "setup", reason: "game" }
  return { kind: "play" }
}

export function InstallAction({ project: p, needsTrust }: { project: Project; needsTrust: boolean }) {
  const t = useT()
  const [askTrust, setAskTrust] = useState(false)
  const [checked, setChecked] = useState(false)
  const startInstall = async () => {
    if (needsTrust) {
      setChecked(false)
      setAskTrust(true)
      return
    }
    await run({ type: "install", repo: p.repo })
  }
  return (
    <>
      <Button variant="primary" size="lg" onClick={() => void startInstall()}>
        {p.kind === "local_src" ? <Hammer /> : <Download />} {p.kind === "local_src" ? t("legacy.buildBtn") : t("common.install")}
      </Button>
      <Dialog open={askTrust} onOpenChange={setAskTrust} title={t("dialogs.trust.title")}>
        <div className="space-y-4">
          <p className="text-body text-fg-2">{t("legacy.trustBody")}</p>
          {p.web_url && <p className="font-mono text-caption text-fg-3 break-all">{p.web_url}</p>}
          <label className="flex cursor-pointer items-center gap-2 text-body text-fg">
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
            <span>{t("legacy.trustConfirm")}</span>
          </label>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setAskTrust(false)}>{t("common.cancel")}</Button>
            <Button
              size="sm"
              variant="primary"
              disabled={!checked}
              onClick={async () => {
                setAskTrust(false)
                await run({ type: "trust_project", repo: p.repo })
                await run({ type: "install", repo: p.repo })
              }}
            >
              {t("common.install")}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  )
}

export async function startPlay(repo: string, opts?: { safe?: boolean; skipConflictCheck?: boolean }) {
  const safe = opts?.safe ?? false
  if (!safe && !opts?.skipConflictCheck) {
    try {
      const report = await act<ModConflictReport>({ type: "check_mod_conflicts", repo })
      if (report?.scripthook_warning) {
        const isFr = useStore.getState().lang === "fr"
        toast.warning(report.scripthook_warning, {
          duration: 9000,
          action: {
            label: isFr ? "Safe Launch (sans mods)" : "Safe Launch (no mods)",
            onClick: () => void startPlay(repo, { safe: true }),
          },
        })
        return
      }
      if (report?.file_conflicts?.length) {
        const isFr = useStore.getState().lang === "fr"
        const summary = report.file_conflicts
          .slice(0, 2)
          .map((c) => `${c.file} → ${c.winner}`)
          .join(", ")
        toast.info(
          isFr
            ? `Priorité des mods appliquée : ${summary}`
            : `Mod load order applied: ${summary}`,
        )
      }
    } catch {
      // Non-fatal: continue launching even if conflict check fails
    }
  }
  const next = await run<PlayNext>({ type: "play", repo, safe })
  if (!next) return
  const open = useStore.getState().open
  if (next.next === "presets") open({ kind: "presets", repo, choice: next.choice })
  else if (next.next === "saves") open({ kind: "saves", repo })
  else toast(safe ? "Safe Launch…" : "Starting…")
}

export function PrimaryAction({ project: p }: { project: Project }) {
  const snap = useStore((s) => s.snap)!
  const open = useStore((s) => s.open)
  const alias = useAlias()
  const lang = useLocale() === "fr" ? "fr" : "en"; const t = useT()
  const t221 = useT221()
  const state = actionState(p, snap, (q) => alias(q).name)
  switch (state.kind) {
    case "busy":
      return (
        <Button variant="primary" size="lg" aria-busy aria-disabled tabIndex={-1} className="pointer-events-none relative overflow-hidden">
          {state.share === null ? (
            <span className="absolute inset-0 animate-[busy_1.6s_linear_infinite] bg-[linear-gradient(110deg,transparent_30%,rgb(255_255_255/0.18)_50%,transparent_70%)] bg-[length:200%_100%]" />
          ) : (
            <span className="absolute inset-x-0 bottom-0 h-0.5 bg-white/15">
              <span className="block h-full bg-white/75 transition-[width] duration-300 ease-out motion-reduce:transition-none" style={{ width: `${state.share * 100}%` }} />
            </span>
          )}
          <Spinner className="relative text-white" />{" "}
          <span className="relative tabular-nums">{state.label || shortStageT(state.rawStage, lang)}</span>
        </Button>
      )
    case "queued":
      return (
        <Button variant="secondary" size="lg" onClick={() => void run({ type: "unqueue", repo: p.repo })}>
          {t221("library.action.queued")}
        </Button>
      )
    case "waiting":
      return (
        <Button variant="primary" size="lg" disabled>
          <Spinner className="text-white" /> {t("library.action.waiting")}
        </Button>
      )
    case "setup":
      return (
        <Button variant="primary" size="lg" onClick={() => open({ kind: "setup", repo: p.repo })}>
          <Wrench /> {t("library.action.setUp")}
        </Button>
      )
    case "install": {
      const needsTrust = p.kind === "git" && !snap.settings.trusted.includes(p.repo)
      return <InstallAction project={p} needsTrust={needsTrust} />
    }
    case "update": {
      const needsFiles = !p.standalone && !snap.files.ok
      return (
        <>
          {p.runnable &&
            (needsFiles ? (
              <Button variant="primary" size="lg" onClick={() => open({ kind: "setup", repo: p.repo })}>
                <Wrench /> {t("library.action.setUp")}
              </Button>
            ) : (
              <Button variant="primary" size="lg" onClick={() => void startPlay(p.repo)}>
                <Play className="fill-current" /> {t("common.play")}
              </Button>
            ))}
          <UpdateButton repo={p.repo} variant="update" size="lg">
            <RefreshCw /> {t("common.update")}
          </UpdateButton>
        </>
      )
    }
    case "play":
      return (
        <Button variant="primary" size="lg" onClick={() => void startPlay(p.repo)}>
          <Play className="fill-current" /> {t("common.play")}
        </Button>
      )
    case "stop":
      return (
        <Button variant="danger" size="lg" onClick={() => void run({ type: "stop" })}>
          <Square /> {t("common.stop")}
        </Button>
      )
    case "nothing":
      return (
        <Button variant="secondary" size="lg" disabled>
          {t("library.action.built")}
        </Button>
      )
  }
}

export function ActionNote({ project: p }: { project: Project }) {
  const snap = useStore((s) => s.snap)!
  const setTab = useStore((s) => s.setTab)
  const alias = useAlias()
  const t = useT()
  const t221 = useT221()
  const state = actionState(p, snap, (q) => alias(q).name)
  const link = (label: string, onClick: () => void) => (
    <button type="button" onClick={onClick} className="cursor-pointer font-medium text-fg-2 underline-offset-2 hover:text-fg hover:underline">
      {label}
    </button>
  )
  let text: React.ReactNode
  switch (state.kind) {
    case "busy":
      text = <>{snap.job.stage} · {link(t("legacy.openConsole"), () => setTab("activity"))}</>
      break
    case "queued":
      text = link(t221("library.action.queued"), () => void run({ type: "unqueue", repo: p.repo }))
      break
    case "waiting":
      text = <>{t("library.action.waiting")}: {state.other}</>
      break
    case "setup":
      text = state.reason === "game" ? t("legacy.chooseGameFolder") : `${t("hardware.value.missing")}: ${state.reason}`
      break
    case "install":
      text = t("dialogs.setup.titleInstall")
      break
    case "update":
      text = <>{t("legacy.newBuildOut")}</>
      break
    case "play":
      text =
        snap.job.failed && snap.job.repo === p.repo ? (
          <>
            {snap.job.stage} · {link(t("legacy.fixVerify"), () => void run({ type: "fix", repo: p.repo }))} · {link(t("legacy.openConsole"), () => setTab("activity"))}
          </>
        ) : p.activity ? (
          [p.activity.updated_ago, p.activity.last_run ? `${t("library.details.lastPlayed")} ${p.activity.last_run}` : p.activity.pending].filter(Boolean).join(" · ")
        ) : null
      break
    case "stop":
      text = <>{link(t("legacy.openConsole"), () => setTab("activity"))}</>
      break
    case "nothing":
      text = t("library.action.built")
      break
  }
  const restore =
    p.previous_build !== null && (state.kind === "update" || state.kind === "play") ? (
      <p className="text-caption text-fg-3">
        {link(
          p.previous_build ? `${t("library.note.restore")} (${shortCommit(p.previous_build)})` : t("library.note.restore"),
          () => void run({ type: "rollback", repo: p.repo }),
        )}
      </p>
    ) : null
  return (
    <>
      {text && <p className="text-body text-fg-3">{text}</p>}
      {restore}
    </>
  )
}
