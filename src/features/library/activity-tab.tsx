import { AlertCircle, CheckCircle2, Copy, Download, Square, Wrench } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { copyText, getBackend, openUrl, saveFile } from "@/lib/api"
import { useT } from "@/i18n"
import { run, useStore } from "@/lib/store"
import type { Project, ReportView, SessionRecord } from "@/lib/types"

// i18n-ignore: log file name.
const ACTIVITY_LOG_FILE = "palmetto.log"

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
  const t = useT()
  const joined = lines.join("\n")
  let hint: string | null = null
  if (/0x8a15002b|-1978335189/i.test(joined)) {
    hint = t("system.diag.winget")
  } else if (/third_party|submodule|Cargo\.toml.*os error 3/i.test(joined)) {
    hint = t("system.diag.submodule")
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
  const t = useT()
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
              const path = await saveFile(t("library.activity.exportTitle"), ACTIVITY_LOG_FILE, [{ name: t("library.activity.exportFilter"), extensions: ["log", "txt"] }])
              if (path) void run({ type: "export_log", path }, t("library.activity.exported"))
            }}
          >
            <Download /> {t("common.export")}
          </Button>
        </div>
      </div>
      {job.failed && !job.running && <FailureHint lines={lines} />}
      {job.failed && !job.running && <ReportBar project={project} />}
      {omitted > 0 && <p className="text-caption text-fg-3">{t("library.activity.omitted", { count: omitted })}</p>}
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
            placeholder={t("library.activity.sendPlaceholder")}
            className="h-8 flex-1 font-mono text-caption"
          />
          <Button type="submit" size="sm" variant="secondary" disabled={!cmdInput.trim()}>
            {t("library.activity.send")}
          </Button>
        </form>
      )}
      <SessionReports project={project} />
    </div>
  )
}

function SessionReports({ project }: { project: Project }) {
  const t = useT()
  const sessions = [...(project.sessions ?? [])].reverse()

  // Export the session's own record: nothing is sent anywhere and no issue is opened.
  const exportSession = async (s: SessionRecord) => {
    // i18n-ignore: exported file name.
    const path = await saveFile(t("library.activity.exportSessionTitle"), `session-${s.at}.json`, [{ name: "JSON", extensions: ["json"] }])
    if (!path) return
    await run({ type: "export_text", path, text: JSON.stringify(s, null, 2) }, t("library.activity.exportSessionDone"))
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
              <Button size="sm" variant="secondary" onClick={() => void exportSession(s)}>
                <Download /> {t("library.activity.exportSession")}
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
