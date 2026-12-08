import { AlertCircle, ArrowDown, Copy, FileText, Search, WrapText } from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { act, copyText } from "@/lib/api"
import { formatBytes } from "@/lib/format"
import { useT, useLocale } from "@/i18n"
import { useStore } from "@/lib/store"
import type { VictoryLogEntry } from "@/lib/types"
import { cn } from "@/lib/utils"

interface Props {
  logs: VictoryLogEntry[]
  title: string
  emptyText: string
  actions?: React.ReactNode
}

export function VictoryLogBrowser({ logs, title, emptyText, actions }: Props) {
  const screenshot = useStore((s) => s.screenshot)
  const lang = useLocale() === "fr" ? "fr" : "en"; const t = useT()

  const [selectedLog, setSelectedLog] = useState<string | null>(null)
  const [logText, setLogText] = useState<string | null>(null)
  const [loadingLog, setLoadingLog] = useState(false)
  const [logFilter, setLogFilter] = useState("")
  const [errorsOnly, setErrorsOnly] = useState(false)
  const [wrapLines, setWrapLines] = useState(false)
  const logBoxRef = useRef<HTMLDivElement>(null)

  const openLog = useCallback(async (path: string) => {
    setSelectedLog(path)
    setLoadingLog(true)
    try {
      const content = await act<string>({ type: "read_victory_log", path })
      setLogText(content)
    } catch (e) {
      setLogText(String(e))
    } finally {
      setLoadingLog(false)
    }
  }, [])

  useEffect(() => {
    if (!logs.length) return
    if (!selectedLog || !logs.some((l) => l.path === selectedLog)) {
      void openLog(logs[0].path)
    }
  }, [logs, openLog, selectedLog])

  const selectedLogEntry = useMemo(
    () => logs.find((l) => l.path === selectedLog) ?? null,
    [logs, selectedLog],
  )

  const filteredLogLines = useMemo(() => {
    if (!logText) return []
    const q = logFilter.trim().toLowerCase()
    const rawLines = logText.split(/\r?\n/)
    return rawLines.filter((line) => {
      if (errorsOnly && !/\b(ERROR|WARN|PANIC|FATAL|CRASH|EXCEPTION|FAILED)\b|0x[0-9a-f]{4,}/i.test(line)) {
        return false
      }
      if (q && !line.toLowerCase().includes(q)) return false
      return true
    })
  }, [errorsOnly, logFilter, logText])

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-fill-1 px-5 py-3.5">
        <span className="flex items-center gap-2 text-body font-semibold text-fg">
          <FileText className="size-4 text-accent-fg" /> {title}
        </span>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>

      {logs.length === 0 ? (
        <div className="rounded-2xl border border-line bg-fill-1 p-8 text-center text-caption text-fg-3">
          {emptyText}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[330px_minmax(0,1fr)]">
          <div className="flex max-h-[540px] flex-col overflow-hidden rounded-2xl border border-line bg-fill-1">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <span className="text-caption font-semibold text-fg-2 uppercase">
                {lang === "fr" ? "Plus récents d'abord" : "Most recent first"}
              </span>
              <span className="text-caption text-fg-3 tabular-nums">{logs.length}</span>
            </div>
            <div className="flex-1 divide-y divide-line overflow-y-auto">
              {logs.map((entry) => {
                const active = selectedLog === entry.path
                const isCrash = entry.name.toLowerCase().includes("crash")
                return (
                  <button
                    key={entry.path}
                    type="button"
                    onClick={() => void openLog(entry.path)}
                    className={cn(
                      "flex w-full cursor-pointer items-start gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-fill-2/70",
                      active && "border-l-2 border-accent bg-accent-soft/20",
                    )}
                  >
                    {isCrash ? (
                      <AlertCircle className="mt-0.5 size-4 shrink-0 text-bad" />
                    ) : (
                      <FileText className="mt-0.5 size-4 shrink-0 text-fg-3" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className={cn("truncate font-mono text-caption font-medium", active ? "text-fg" : "text-fg-2")}>
                        {entry.name}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-fg-3 tabular-nums">
                        {[entry.modified_text, formatBytes(entry.size)].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex max-h-[540px] flex-col overflow-hidden rounded-2xl border border-line bg-fill-1">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-caption font-semibold text-fg">
                  {selectedLogEntry?.name ?? "Log"}
                  {selectedLogEntry && selectedLogEntry.size > 128 * 1024 && (
                    <span className="ml-2 font-sans font-normal text-fg-3">
                      ({lang === "fr" ? "128 derniers Ko" : "last 128 KB"})
                    </span>
                  )}
                </p>
                {selectedLog && !screenshot && (
                  <p className="truncate font-mono text-[11px] text-fg-4" data-selectable>
                    {selectedLog}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <label className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-fg-3" />
                  <input
                    value={logFilter}
                    onChange={(e) => setLogFilter(e.target.value)}
                    placeholder={lang === "fr" ? "Filtrer…" : "Filter…"}
                    className="h-7 w-32 rounded-md border border-line bg-fill-1 pr-2 pl-6 text-caption text-fg placeholder:text-fg-4 focus-visible:border-accent/60 focus-visible:outline-none"
                  />
                </label>
                <Button
                  size="sm"
                  variant={errorsOnly ? "primary" : "ghost"}
                  onClick={() => setErrorsOnly((v) => !v)}
                >
                  <AlertCircle /> {lang === "fr" ? "Erreurs" : "Errors"}
                </Button>
                <Button
                  size="sm"
                  variant={wrapLines ? "secondary" : "ghost"}
                  title={lang === "fr" ? "Retour à la ligne" : "Wrap lines"}
                  onClick={() => setWrapLines((v) => !v)}
                >
                  <WrapText />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  title={lang === "fr" ? "Aller en bas" : "Scroll to bottom"}
                  onClick={() => {
                    if (logBoxRef.current) logBoxRef.current.scrollTop = logBoxRef.current.scrollHeight
                  }}
                >
                  <ArrowDown />
                </Button>
                {logText && (
                  <Button size="sm" variant="ghost" onClick={() => void copyText(logText).then(() => toast.success(t("common.copy")))}>
                    <Copy /> {t("common.copy")}
                  </Button>
                )}
              </div>
            </div>

            <div
              ref={logBoxRef}
              data-selectable
              className="flex-1 overflow-auto bg-[#070a10] p-2 font-mono text-[11.5px] leading-5"
            >
              {loadingLog ? (
                <div className="flex items-center gap-2 p-3 text-fg-3">
                  <Spinner /> {t("common.checking")}
                </div>
              ) : !selectedLog ? (
                <p className="p-3 text-fg-3">{lang === "fr" ? "Sélectionne un fichier à gauche." : "Select a log file on the left."}</p>
              ) : filteredLogLines.length === 0 ? (
                <p className="p-3 text-fg-3">
                  {logText ? (lang === "fr" ? "Aucune ligne ne correspond au filtre." : "No lines match the filter.") : "(empty file)"}
                </p>
              ) : (
                <div className={cn("min-w-full", wrapLines ? "whitespace-pre-wrap break-all" : "w-max whitespace-pre")}>
                  {filteredLogLines.slice(-1500).map((line, idx) => {
                    const isErr = /\b(ERROR|PANIC|FATAL|CRASH|EXCEPTION|FAILED)\b|0x[0-9a-f]{4,}/i.test(line)
                    const isWarn = !isErr && /\bWARN\b/i.test(line)
                    return (
                      <div
                        key={idx}
                        className={cn(
                          "rounded-xs px-2 py-0.5 hover:bg-white/[0.04]",
                          isErr ? "bg-bad/10 text-bad" : isWarn ? "bg-warn/8 text-warn" : "text-fg-2",
                        )}
                      >
                        {line || " "}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
