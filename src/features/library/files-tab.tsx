import { BookOpen, Code2, ExternalLink, Eye, FileCode2, FileText, Folder, FolderOpen, GitBranch, Hammer, Play, Settings, Square, Terminal } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Markdown } from "@/components/ui/markdown"
import { Spinner } from "@/components/ui/spinner"
import { act, getBackend, openUrl } from "@/lib/api"
import { useT, useLocale } from "@/i18n"
import { shortStageT } from "@/lib/labels"
import { run, useStore } from "@/lib/store"
import type { Project, ProjectFileContent, ProjectFileEntry, ProjectFilesView } from "@/lib/types"
import { cn } from "@/lib/utils"

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function isMarkdownPath(path: string | undefined): boolean {
  if (!path) return false
  const lower = path.toLowerCase()
  return lower.endsWith(".md") || lower.endsWith(".markdown")
}

function isScriptPath(path: string | undefined): boolean {
  if (!path) return false
  const lower = path.toLowerCase()
  return lower.endsWith(".cmd") || lower.endsWith(".bat") || lower.endsWith(".ps1")
}

function entryIcon(e: ProjectFileEntry) {
  if (e.is_dir) return <Folder className="size-3.5 text-warn" />
  if (e.kind === "github") return <GitBranch className="size-3.5 text-accent-fg" />
  if (e.kind === "readme") return <BookOpen className="size-3.5 text-accent-fg" />
  if (e.kind === "config") return <Settings className="size-3.5 text-fg-2" />
  if (e.kind === "script") return <FileCode2 className="size-3.5 text-ok" />
  return <FileText className="size-3.5 text-fg-3" />
}

const filesCache = new Map<string, ProjectFilesView>()

export function FilesTab({ project: p }: { project: Project }) {
  const snap = useStore((s) => s.snap)!
  const screenshot = useStore((s) => s.screenshot)
  const lang = useLocale() === "fr" ? "fr" : "en"; const t = useT()
  const cachedView = filesCache.get(p.repo) ?? null
  const [data, setData] = useState<ProjectFilesView | null>(cachedView)
  const [loading, setLoading] = useState(!cachedView)
  const [error, setError] = useState<string | null>(null)
  const [activeRel, setActiveRel] = useState<string | null>(cachedView?.readme_path ?? null)
  const [preview, setPreview] = useState<ProjectFileContent | null>(
    cachedView?.readme_path && cachedView.readme_text != null
      ? { rel_path: cachedView.readme_path, text: cachedView.readme_text, truncated: false }
      : null,
  )
  const [loadingFile, setLoadingFile] = useState(false)
  const [rawMd, setRawMd] = useState(false)
  const [logLines, setLogLines] = useState<string[]>([])
  const [showConsole, setShowConsole] = useState(false)
  const haveRef = useRef(0)
  const logBoxRef = useRef<HTMLPreElement>(null)

  const job = snap.job
  const thisRepoBusy = job.running && job.repo === p.repo

  useEffect(() => {
    let cancelled = false
    const cached = filesCache.get(p.repo)
    if (cached) {
      setData(cached)
      setLoading(false)
      if (cached.readme_path && cached.readme_text != null) {
        setActiveRel(cached.readme_path)
        setPreview({ rel_path: cached.readme_path, text: cached.readme_text, truncated: false })
      }
    } else {
      setLoading(true)
      setPreview(null)
      setActiveRel(null)
    }
    setError(null)
    setRawMd(false)
    void act<ProjectFilesView>({ type: "project_files", repo: p.repo })
      .then((res) => {
        filesCache.set(p.repo, res)
        if (cancelled) return
        setData(res)
        if (res.readme_path && res.readme_text != null) {
          setActiveRel(res.readme_path)
          setPreview({ rel_path: res.readme_path, text: res.readme_text, truncated: false })
        }
      })
      .catch((e) => {
        if (!cancelled && !cached) setError(String(e))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [p.repo])

  useEffect(() => {
    if (job.log_lines < haveRef.current) {
      haveRef.current = 0
      setLogLines([])
    }
    if (job.log_lines === haveRef.current) return
    void getBackend().then(async (b) => {
      const view = await b.log(haveRef.current)
      haveRef.current = view.from + view.lines.length
      setLogLines((old) => [...(view.from === 0 ? [] : old), ...view.lines].slice(-500))
    })
  }, [job.log_lines])

  useEffect(() => {
    if (logBoxRef.current) logBoxRef.current.scrollTop = logBoxRef.current.scrollHeight
  }, [logLines])

  const openFile = async (entry: ProjectFileEntry) => {
    if (entry.is_dir || !entry.readable) return
    setActiveRel(entry.rel_path)
    setLoadingFile(true)
    try {
      const content = await act<ProjectFileContent>({ type: "read_project_file", repo: p.repo, rel_path: entry.rel_path })
      setPreview(content)
    } catch (e) {
      setPreview({ rel_path: entry.rel_path, text: String(e), truncated: false })
    } finally {
      setLoadingFile(false)
    }
  }

  const runScript = async (relPath: string) => {
    setShowConsole(true)
    await run({ type: "run_project_script", repo: p.repo, rel_path: relPath })
  }

  if (screenshot) {
    return <p className="text-body text-fg-3">{t("legacy.hiddenInScreenshot")}</p>
  }

  const githubUrl = data?.github_url ?? p.web_url
  const previewIsMd = isMarkdownPath(preview?.rel_path)
  const previewIsScript = isScriptPath(preview?.rel_path)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-fill-1 px-4 py-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 text-caption text-fg-3">
            <FolderOpen className="size-3.5 shrink-0" />
            <span>{t("legacy.localFolderLabel")}</span>
          </div>
          <p className="truncate font-mono text-secondary text-fg" data-selectable>
            {data?.root ?? p.local_path ?? p.repo}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {githubUrl && (
            <Button size="sm" variant="secondary" onClick={() => void openUrl(githubUrl)}>
              <ExternalLink /> {t("library.hero.openRepo")}
            </Button>
          )}
          {p.compiled_path && (
            <Button size="sm" variant="secondary" onClick={() => void run({ type: "open", what: "build_dir", repo: p.repo })}>
              <Hammer /> {t("legacy.openCompiledBtn")}
            </Button>
          )}
          <Button
            size="sm"
            variant="primary"
            disabled={data ? !data.exists : !p.installed && p.kind !== "local_src"}
            onClick={() => void run({ type: "open", what: "project_folder", repo: p.repo })}
          >
            <FolderOpen /> {t("common.openFolder")}
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-secondary text-fg-3">
          <Spinner /> {t("common.checking")}
        </div>
      ) : error ? (
        <p className="text-body text-bad">{error}</p>
      ) : !data?.exists ? (
        <div className="rounded-xl border border-line bg-fill-1 px-5 py-6 text-secondary text-fg-3">
          {t("legacy.folderMissing")}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="flex max-h-[540px] flex-col overflow-hidden rounded-xl border border-line bg-fill-1">
            <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
              <span className="text-caption font-semibold text-fg-2 uppercase">{t("legacy.filesListTitle")}</span>
              <span className="text-caption text-fg-3 tabular-nums">{data.entries.length}</span>
            </div>
            <div className="flex-1 divide-y divide-line/60 overflow-y-auto">
              {data.entries.length === 0 ? (
                <p className="px-3.5 py-4 text-caption text-fg-3">{t("legacy.noFilesAvailable")}</p>
              ) : (
                data.entries.map((entry) => {
                  const runnable = !entry.is_dir && isScriptPath(entry.rel_path)
                  return (
                    <div
                      key={entry.rel_path}
                      className={cn(
                        "flex items-center gap-1 pr-2 transition-colors",
                        entry.readable ? "hover:bg-fill-2" : "opacity-70",
                        activeRel === entry.rel_path && "bg-accent-soft/45 text-accent-fg",
                      )}
                    >
                      <button
                        type="button"
                        disabled={!entry.readable}
                        onClick={() => void openFile(entry)}
                        className={cn(
                          "flex min-w-0 flex-1 items-center gap-2.5 px-3.5 py-2 text-left text-secondary",
                          entry.readable ? "cursor-pointer" : "cursor-default",
                        )}
                      >
                        <span className="shrink-0">{entryIcon(entry)}</span>
                        <span className="min-w-0 flex-1 truncate font-mono text-caption text-fg">{entry.rel_path}</span>
                        {!entry.is_dir && <span className="shrink-0 text-[11px] text-fg-4 tabular-nums">{formatSize(entry.size)}</span>}
                      </button>
                      {runnable && (
                        <button
                          type="button"
                          disabled={job.running}
                          title={t("settings.developer.harness.run")}
                          aria-label={`${t("settings.developer.harness.run")} ${entry.rel_path}`}
                          onClick={() => void runScript(entry.rel_path)}
                          className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-md border border-line bg-fill-2 text-ok transition-colors hover:border-ok/40 hover:bg-ok/15 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Play className="size-3 fill-current" />
                        </button>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          </div>

          <div className="flex max-h-[540px] flex-col overflow-hidden rounded-xl border border-line bg-fill-1">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2">
              <span className="min-w-0 flex-1 truncate font-mono text-caption font-medium text-fg-2">
                {preview?.rel_path ?? t("legacy.readmePreview")}
              </span>
              <div className="flex items-center gap-2">
                {preview?.truncated && <span className="text-[11px] text-warn">{t("legacy.fileTruncated")}</span>}
                {preview && previewIsMd && (
                  <Button size="sm" variant="ghost" onClick={() => setRawMd((v) => !v)}>
                    {rawMd ? <Eye className="size-3.5" /> : <Code2 className="size-3.5" />}
                    {rawMd ? t("legacy.renderedViewBtn") : t("legacy.rawViewBtn")}
                  </Button>
                )}
                {preview && previewIsScript && (
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={job.running}
                    onClick={() => void runScript(preview.rel_path)}
                  >
                    {thisRepoBusy ? <Spinner className="size-3.5 text-white" /> : <Play className="size-3.5 fill-current" />}
                    {t("settings.developer.harness.run")}
                  </Button>
                )}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {loadingFile ? (
                <div className="flex items-center gap-2 text-secondary text-fg-3">
                  <Spinner /> {t("common.checking")}
                </div>
              ) : preview ? (
                previewIsMd && !rawMd ? (
                  <Markdown source={preview.text} />
                ) : (
                  <pre className="whitespace-pre-wrap break-words font-mono text-caption leading-relaxed text-fg-2" data-selectable>
                    {preview.text}
                  </pre>
                )
              ) : (
                <p className="text-secondary text-fg-3">{t("legacy.noFilesAvailable")}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {(showConsole || (thisRepoBusy && logLines.length > 0)) && (
        <div className="space-y-2 rounded-xl border border-line bg-fill-1 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-caption font-medium text-fg">
              <Terminal className="size-3.5 text-accent-fg" />
              <span>{t("legacy.scriptConsoleTitle")}</span>
              {job.stage && (
                <span className={cn("rounded-full px-2 py-0.5 text-[11px]", job.failed ? "bg-bad/15 text-bad" : job.running ? "bg-accent-soft text-accent-fg" : "bg-ok/15 text-ok")}>
                  {shortStageT(job.stage, lang)}
                </span>
              )}
            </div>
            {job.stoppable && (
              <Button size="sm" variant="danger" onClick={() => void run({ type: "stop" })}>
                <Square /> {t("common.stop")}
              </Button>
            )}
          </div>
          <pre
            ref={logBoxRef}
            data-selectable
            className="max-h-52 overflow-auto rounded-lg border border-line bg-black/40 p-3 font-mono text-[11.5px] leading-5 whitespace-pre-wrap text-fg-2"
          >
            {logLines.slice(-150).join("\n") || t("common.checking")}
          </pre>
        </div>
      )}
    </div>
  )
}
