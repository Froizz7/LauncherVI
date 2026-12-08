import { AlertCircle, CheckCircle2, Copy, Download, Share2, Square, Wrench } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { copyText, getBackend, openUrl, saveFile } from "@/lib/api"
import { useT, useLocale } from "@/i18n"
import { run, useStore } from "@/lib/store"
import type { BenchShare, Project, ReportView } from "@/lib/types"

function ReportBar({ project }: { project: Project }) {
  const [busy, setBusy] = useState(false)
  const t = useT()
  const fetchReport = async () => {
    setBusy(true)
    try {
      return await run<ReportView>({ type: "report", repo: project.repo })
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="space-y-2 rounded-lg border border-line bg-fill-1 p-3">
      <p className="text-caption text-fg-2">{t("legacy.reportHint")}</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="ghost" disabled={busy} onClick={async () => { const r = await fetchReport(); if (r) void openUrl(r.launcher_url) }}>
          {t("legacy.reportToLauncher")}
        </Button>
        {project.repo.split("/").length === 2 && !project.repo.includes("://") && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={async () => { const r = await fetchReport(); if (r?.build_url) void openUrl(r.build_url) }}>
            {t("legacy.reportToProject")} {project.name}
          </Button>
        )}
        <Button size="sm" variant="ghost" disabled={busy} onClick={async () => { const r = await fetchReport(); if (r) void copyText(r.text).then(() => toast.success(t("common.copy"))) }}>
          <Copy /> {t("library.report.copy")}
        </Button>
      </div>
    </div>
  )
}

function FailureHint({ lines }: { lines: string[] }) {
  const lang = useLocale() === "fr" ? "fr" : "en"
  const joined = lines.join("\n")
  let hint: string | null = null
  if (/0x8a15002b|-1978335189/i.test(joined)) {
    hint =
      lang === "fr"
        ? "Erreur WinGet 0x8a15002b : outil déjà présent ou source WinGet non à jour. Rust bascule automatiquement sur rustup-init.exe ; pour Git/MSVC, lance LauncherVI en Administrateur."
        : "WinGet error 0x8a15002b usually means the tool is already partially installed or winget metadata needs Administrator privileges. Rust falls back to rustup-init.exe automatically."
  } else if (/third_party|submodule|Cargo\.toml.*os error 3/i.test(joined)) {
    hint =
      lang === "fr"
        ? "Dépendance de sous-module manquante (ex. third_party/tombox). Clique sur Mettre à jour ou Réinstaller pour synchroniser les sous-modules automatiquement."
        : "A local submodule dependency (such as third_party/tombox) was missing on disk. Click Update or Reinstall to sync submodules automatically."
  }
  if (!hint) return null
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-warn/25 bg-warn/8 px-3.5 py-2.5 text-caption text-fg-2">
      <AlertCircle className="mt-0.5 size-4 shrink-0 text-warn" />
      <span>{hint}</span>
    </div>
  )
}

export function ActivityTab({ project }: { project: Project }) {
  const snapJob = useStore((s) => s.snap!.job)
  const job = project.build_job ?? (snapJob.repo === project.repo ? snapJob : snapJob)
  const logRepo = project.build_job ? project.repo : null
  const lang = useLocale() === "fr" ? "fr" : "en"; const t = useT()
  const [lines, setLines] = useState<string[]>([])
  const [omitted, setOmitted] = useState(0)
  const [cmdInput, setCmdInput] = useState("")
  const box = useRef<HTMLPreElement>(null)
  const stick = useRef(true)
  const have = useRef(0)
  useEffect(() => {
    have.current = 0
    setLines([])
    setOmitted(0)
  }, [project.repo, logRepo])
  useEffect(() => {
    if (job.log_lines < have.current) {
      have.current = 0
      setLines([])
    }
    if (job.log_lines === have.current) return
    void getBackend().then(async (b) => {
      const view = await b.log(have.current, logRepo)
      have.current = view.from + view.lines.length
      setOmitted(view.omitted)
      setLines((old) => [...(view.from === 0 ? [] : old), ...view.lines].slice(-4000))
    })
  }, [job.log_lines, logRepo])
  useEffect(() => {
    if (stick.current && box.current) box.current.scrollTop = box.current.scrollHeight
  }, [lines])
  const status = !job.stage ? t("library.activity.nothing") : job.stage
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        {job.running ? <Spinner className="text-accent-fg" /> : job.failed ? <AlertCircle className="size-4 text-bad" /> : job.stage ? <CheckCircle2 className="size-4 text-ok" /> : null}
        <p className={job.failed ? "text-body text-bad" : "text-body text-fg-2"}>{status}</p>
        <div className="ml-auto flex gap-1">
          {!job.running && project.installed && (
            <Button size="sm" variant="ghost" title={t("library.activity.fixTitle")} onClick={() => void run({ type: "fix", repo: project.repo })}>
              <Wrench /> {t("legacy.fixVerify")}
            </Button>
          )}
          {job.stoppable && (
            <Button size="sm" variant="danger" onClick={() => void run({ type: "stop" })}><Square /> {t("common.stop")}</Button>
          )}
          <Button size="sm" variant="ghost" disabled={!lines.length} onClick={() => void copyText(lines.join("\n")).then(() => toast.success(t("common.copy")))}><Copy /> {t("common.copy")}</Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!lines.length}
            onClick={async () => {
              const path = await saveFile("Export log", "launchervi.log", [{ name: "Log", extensions: ["log", "txt"] }])
              if (path) void run({ type: "export_log", path }, "Saved")
            }}
          >
            <Download /> {t("common.export")}
          </Button>
        </div>
      </div>
      {job.failed && !job.running && <FailureHint lines={lines} />}
      {job.failed && !job.running && <ReportBar project={project} />}
      {omitted > 0 && <p className="text-caption text-fg-3">{omitted} earlier lines trimmed.</p>}
      <p className="text-caption text-fg-3">{t("legacy.fixVerifyExplain")}</p>
      <pre
        ref={box}
        data-selectable
        onScroll={(e) => {
          const el = e.currentTarget
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24
        }}
        className="h-[420px] overflow-auto rounded-lg border border-line bg-black/35 p-4 font-mono text-caption leading-5 whitespace-pre-wrap text-fg-2"
      >
        {lines.length ? lines.join("\n") : <span className="text-fg-4">{t("library.activity.empty")}</span>}
      </pre>
      {job.running && job.can_send_input && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const text = cmdInput.trim()
            if (!text) return
            setCmdInput("")
            await run({ type: "send_job_input", text })
          }}
          className="flex items-center gap-2"
        >
          <Input
            value={cmdInput}
            onChange={(e) => setCmdInput(e.target.value)}
            placeholder={lang === "fr" ? "Envoyer une commande au processus…" : "Send input to running process…"}
            className="h-8 flex-1 font-mono text-caption"
          />
          <Button type="submit" size="sm" variant="secondary" disabled={!cmdInput.trim()}>
            {lang === "fr" ? "Envoyer" : "Send"}
          </Button>
        </form>
      )}
      <SessionReports project={project} />
    </div>
  )
}

function SessionReports({ project }: { project: Project }) {
  const t = useT()
  const [share, setShare] = useState<{ at: number; data: BenchShare } | null>(null)
  const sessions = [...(project.sessions ?? [])].reverse()

  const openShare = async (at: number) => {
    try {
      const data = await run<BenchShare>({ type: "bench_share", repo: project.repo, at, log: true })
      if (data) setShare({ at, data })
    } catch (e) {
      toast.error(String(e))
    }
  }

  return (
    <div className="space-y-3 rounded-lg border border-line bg-fill-1 p-4">
      <h3 className="text-body font-semibold text-fg">{t("legacy.sessionsTitle")}</h3>
      {sessions.length === 0 ? (
        <p className="text-caption text-fg-3">{t("legacy.sessionsEmpty")}</p>
      ) : (
        <div className="divide-y divide-line rounded-lg border border-line bg-bg-1">
          {sessions.slice(0, 10).map((s) => (
            <div key={s.at} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-caption">
              <div className="min-w-0 space-y-0.5">
                <p className="font-medium text-fg">
                  {new Date(s.at * 1000).toLocaleString()} · {s.len}s · {s.exit}
                </p>
                <p className="truncate text-fg-3">
                  {[
                    s.gpu,
                    s.ram ? `${s.ram} GB RAM` : null,
                    s.vram ? `${s.vram} GB VRAM` : null,
                    s.tel?.ttff != null ? `1st frame ${s.tel.ttff.toFixed(1)}s` : null,
                    s.tel?.ploaded != null && s.tel?.pmade != null ? `cache ${s.tel.ploaded}/${s.tel.ploaded + s.tel.pmade}` : null,
                    s.tel?.prefused ? `0x8007000E ×${s.tel.prefused}` : null,
                  ].filter(Boolean).join(" · ") || s.os}
                </p>
              </div>
              {s.b && (
                <Button size="sm" variant="secondary" onClick={() => void openShare(s.at)}>
                  <Share2 /> {t("bench.report.share")}
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
      <Dialog open={!!share} onOpenChange={(o) => !o && setShare(null)} title={t("legacy.shareSessionTitle")}>
        {share && (
          <div className="space-y-3">
            <p className="text-caption text-fg-2">{t("legacy.shareSessionHint")}</p>
            <pre className="max-h-56 overflow-auto rounded-lg border border-line bg-black/35 p-3 font-mono text-caption text-fg-2" data-selectable>
              {share.data.pretty}
            </pre>
            <div className="flex flex-wrap justify-end gap-2">
              {share.data.log_ready && (
                <Button size="sm" variant="ghost" onClick={() => void run({ type: "bench_save_log", repo: project.repo, at: share.at })}>
                  {t("saves.logBtn")}
                </Button>
              )}
              <Button size="sm" variant="primary" onClick={() => void openUrl(share.data.url)}>
                {t("legacy.openGithubIssue")}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  )
}
