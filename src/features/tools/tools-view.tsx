import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  FolderOpen,
  HardDrive,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Square,
  Terminal,
  Wrench,
  XCircle,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Segmented } from "@/components/ui/segmented"
import { Spinner } from "@/components/ui/spinner"
import { VictoryLogBrowser } from "@/features/shared/victory-log-browser"
import { act, copyText, getBackend, pickFolder, saveFile } from "@/lib/api"
import { gpuCapabilities, mainGpu } from "@/lib/compat"
import { useT } from "@/i18n"
import { allProjects, run, useAlias, useStore } from "@/lib/store"
import type { RuntimeToolsView } from "@/lib/types"
import { cn } from "@/lib/utils"

const formatBytes = (n: number | null | undefined) => {
  if (n == null) return "—"
  const gb = n / (1024 * 1024 * 1024)
  return gb >= 1 ? `${gb.toFixed(1)} GB` : `${Math.max(1, Math.round(n / (1024 * 1024)))} MB`
}

// i18n-ignore: log file and data folder names.
const LOG_FILE = "launchervi.log"
const VICTORY_DATA_DIR = "data\\7952987A"

const REQUIRED_GAME_FILES = [
  "game_scarlett_master.exe",
  "MicrosoftGame.Config",
  "common.rpf",
  "data.rpf",
  "levels.rpf",
  "script.rpf",
  "shaders.rpf",
  "textures.rpf",
] as const

export function ToolsView() {
  const snap = useStore((s) => s.snap)!
  const screenshot = useStore((s) => s.screenshot)
  const alias = useAlias()
  const tr = useT()
  const [lines, setLines] = useState<string[]>([])
  const [omitted, setOmitted] = useState(0)
  const box = useRef<HTMLPreElement>(null)
  const stick = useRef(true)
  const have = useRef(0)

  const job = snap.job
  const t = snap.tools
  const f = snap.files
  const busy = job.running
  const installed = allProjects(snap).filter((p) => p.installed)
  const activeProject = (job.repo ? allProjects(snap).find((p) => p.repo === job.repo) : null) ?? installed[0] ?? null
  const [runtime, setRuntime] = useState<RuntimeToolsView | null>(null)
  const [tab, setTab] = useState<"tools" | "logs">(job.running || job.failed ? "logs" : "tools")

  const refreshRuntime = async () => {
    try {
      const data = (await act({ type: "inspect_runtime" })) as RuntimeToolsView | null
      if (data) setRuntime(data)
    } catch {
      /* ignored cleanly */
    }
  }

  useEffect(() => {
    if (!screenshot) void refreshRuntime()
  }, [screenshot, snap.selected, snap.files.chosen, job.running])

  const sys = snap.system
  const mainCard = mainGpu(sys)
  const cap = gpuCapabilities(mainCard)
  const dlssProvider = allProjects(snap).find((p) => p.sdk.dlss_script && (p.installed || p.kind === "local")) ?? activeProject
  const fsrProvider = allProjects(snap).find((p) => p.sdk.fsr_script && (p.installed || p.kind === "local")) ?? activeProject

  useEffect(() => {
    if (job.log_lines < have.current) {
      have.current = 0
      setLines([])
    }
    if (job.log_lines === have.current) return
    void getBackend().then(async (b) => {
      const view = await b.log(have.current)
      have.current = view.from + view.lines.length
      setOmitted(view.omitted)
      setLines((old) => [...(view.from === 0 ? [] : old), ...view.lines].slice(-4000))
    })
  }, [job.log_lines])

  useEffect(() => {
    if (stick.current && box.current) box.current.scrollTop = box.current.scrollHeight
  }, [lines])

  const joined = lines.join("\n")
  const diagnosticHint = /0x8a15002b|-1978335189/i.test(joined)
    ? tr("system.diag.winget")
    : /failed to read .*third_party|Cargo\.toml.*os error 3/i.test(joined)
      ? tr("system.diag.submodule")
      : /package ID specification `victory` did not match/i.test(joined)
        ? tr("system.diag.cargo")
        : null

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[1360px] space-y-6 px-8 py-6 pb-14">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
          <div>
            <p className="text-caption font-semibold tracking-[0.04em] text-accent-fg uppercase">{tr("legacy.diagEyebrow")}</p>
            <h1 className="mt-1 font-display text-page font-bold tracking-[-0.02em] text-fg">{tr("legacy.diagTitle")}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {t && !t.ready && (
              <Button size="sm" variant="primary" disabled={busy} onClick={() => void run({ type: "install_tools" })}>
                <Download /> {tr("settings.tools.install")}
              </Button>
            )}
            {activeProject && (
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => void run({ type: "fix", repo: activeProject.repo })}>
                <ShieldCheck /> {tr("legacy.fixVerify")} {alias(activeProject).name}
              </Button>
            )}
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label={tr("system.tabsLabel")}
            size="sm"
            value={tab}
            options={[
              { value: "tools", label: tr("legacy.toolsTabTools") },
              {
                value: "logs",
                label: job.running
                  ? `${tr("legacy.toolsTabLogs")} · ●`
                  : runtime?.logs.length
                    ? `${tr("legacy.toolsTabLogs")} (${runtime.logs.length})`
                    : tr("legacy.toolsTabLogs"),
              },
            ]}
            onChange={(v) => setTab(v)}
          />
        </div>

        {tab === "tools" ? (
          <>
            <section className="grid gap-5 lg:grid-cols-12">
          {/* Toolchain Doctor */}
          <div className="space-y-4 rounded-2xl border border-line bg-fill-1 p-5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-body font-semibold text-fg">
                <Wrench className="size-4 text-accent-fg" /> {tr("legacy.buildToolchain")}
              </span>
              {t && (
                <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", t.ready ? "bg-ok/15 text-ok" : "bg-warn/15 text-warn")}>
                  {t.ready ? tr("legacy.allReady") : `${t.missing.length} ${tr("legacy.missingSuffix")}`}
                </span>
              )}
            </div>
            <div className="space-y-2.5">
              {[
                { name: tr("system.git"), ok: t?.git ?? false, note: tr("system.gitNote") },
                { name: tr("system.rust"), ok: t?.cargo ?? false, note: tr("system.rustNote") },
                { name: tr("system.msvc"), ok: t?.msvc ?? false, note: tr("system.msvcNote") },
              ].map((tool) => (
                <div key={tool.name} className="flex items-start gap-3 rounded-xl border border-line bg-fill-1 p-3">
                  {tool.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-bad" />}
                  <div className="min-w-0 flex-1">
                    <p className="text-body font-medium text-fg">{tool.name}</p>
                    <p className="text-caption text-fg-3">{tool.note}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Game Files Verifier */}
          <div className="space-y-4 rounded-2xl border border-line bg-fill-1 p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="flex items-center gap-2 text-body font-semibold text-fg">
                  <HardDrive className="size-4 text-accent-fg" /> {tr("legacy.gameArchiveInspector")}
                </span>
                <p className="mt-0.5 font-mono text-caption text-fg-3">
                  {screenshot ? tr("legacy.hiddenInScreenshot") : f.chosen ? snap.settings.game_dir : tr("legacy.noFolderSelected")}
                </p>
              </div>
              {!screenshot && (
                <div className="flex gap-2">
                  <Button size="sm" variant="ghost" disabled={f.searching} onClick={() => void run({ type: "find_game_files" })}>
                    {f.searching ? <Spinner /> : <Search />} {tr("legacy.autoFind")}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      const d = await pickFolder(tr("dialogs.setup.files.pick"))
                      if (d) void run({ type: "set_game_dir", path: d })
                    }}
                  >
                    <FolderOpen /> {tr("legacy.browse")}
                  </Button>
                </div>
              )}
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {REQUIRED_GAME_FILES.map((file) => {
                const present = f.ok || (f.chosen && !f.unplugged && !f.empty && !f.missing.includes(file))
                return (
                  <div
                    key={file}
                    className={cn(
                      "flex items-center justify-between rounded-lg border px-3 py-2 font-mono text-caption",
                      present ? "border-ok/25 bg-ok/8 text-fg" : "border-line bg-fill-1 text-fg-3",
                    )}
                  >
                    <span className="truncate">{file}</span>
                    {present ? <CheckCircle2 className="size-3.5 shrink-0 text-ok" /> : <XCircle className="size-3.5 shrink-0 text-fg-4" />}
                  </div>
                )
              })}
            </div>
            {f.find_error && !screenshot && <p className="text-caption text-bad">{f.find_error}</p>}
          </div>
        </section>

        {/* PC & DX12 Compatibility + Shared Runtime & Game Logs */}
        <section className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-line bg-fill-1 p-5 lg:col-span-5">
            <div>
              <span className="flex items-center gap-2 text-body font-semibold text-fg">
                <Cpu className="size-4 text-accent-fg" /> {tr("system.pcCompatTitle")}
              </span>
              <p className="mt-0.5 text-caption text-fg-3">{tr("system.pcCompatSubtitle")}</p>
            </div>
            <div className="space-y-2">
              {[
                {
                  name: tr("system.meshShadersLabel"),
                  ok: cap.meshShaders === "good" ? true : cap.meshShaders === "concern" ? false : null,
                  value: mainCard ? `${mainCard.name} · ${cap.tier}` : "—",
                  note: `${cap.meshNote} ${tr("system.frameGenLabel")}: ${cap.frameGen}`,
                },
                {
                  name: tr("system.osBuildLabel"),
                  ok: sys?.windows_build ? sys.windows_build >= 19045 : null,
                  value: sys?.os ? `${sys.os}${sys.windows_build ? ` (build ${sys.windows_build})` : ""}` : "—",
                  note: tr("system.osNote"),
                },
                {
                  name: tr("system.hagsLabel"),
                  ok: sys?.hags ?? null,
                  value: sys?.hags === true ? "ON" : sys?.hags === false ? "OFF" : "—",
                  note: tr("system.hagsNote"),
                },
                {
                  name: tr("system.avx2Label"),
                  ok: sys?.avx2 ?? null,
                  value: sys?.avx2 === true ? "Supported" : sys?.avx2 === false ? "Missing" : "—",
                  note: sys?.cpu ? `${sys.cpu} (${sys.cpu_cores ?? "?"} threads)` : tr("system.avx2Note"),
                },
                {
                  name: tr("system.vcRedistLabel"),
                  ok: sys?.vc_redist ?? null,
                  value: sys?.vc_redist === true ? "vcruntime140_1.dll OK" : sys?.vc_redist === false ? "Missing" : "—",
                  note: tr("system.vcNote"),
                },
                {
                  name: tr("system.diskFreeLabel"),
                  ok: runtime?.game_free_bytes != null ? runtime.game_free_bytes > 10 * 1024 * 1024 * 1024 : null,
                  value: runtime
                    ? `Game: ${formatBytes(runtime.game_free_bytes)} · Cache: ${formatBytes(runtime.workspace_free_bytes)}`
                    : "—",
                  note: tr("system.diskNote"),
                },
              ].map((item) => (
                <div key={item.name} className="flex items-start gap-3 rounded-xl border border-line bg-fill-1 p-3">
                  {item.ok === true ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok" />
                  ) : item.ok === false ? (
                    <XCircle className="mt-0.5 size-4 shrink-0 text-bad" />
                  ) : (
                    <AlertCircle className="mt-0.5 size-4 shrink-0 text-fg-3" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-body font-medium text-fg">{item.name}</p>
                      <span className="font-mono text-caption text-fg-2">{item.value}</span>
                    </div>
                    <p className="text-caption text-fg-3">{item.note}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-line bg-fill-1 p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="flex items-center gap-2 text-body font-semibold text-fg">
                  <Wrench className="size-4 text-accent-fg" /> {tr("system.runtimeToolsTitle")}
                </span>
                <p className="mt-0.5 text-caption text-fg-3">{tr("system.runtimeToolsSubtitle")}</p>
              </div>
              {!screenshot && (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="ghost" onClick={() => void refreshRuntime()}>
                    <RefreshCw /> {tr("system.refreshRuntime")}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void run({ type: "open", what: "victory_home" })}>
                    <FolderOpen /> {tr("system.openVictoryHome")}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void run({ type: "open", what: "sdk_dir" })}>
                    <FolderOpen /> {tr("sdk.openCacheBtn")}
                  </Button>
                </div>
              )}
            </div>

            {runtime && (
              <div className="grid gap-2.5 sm:grid-cols-3">
                <div className="rounded-xl border border-line bg-fill-1 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-body font-medium text-fg">{tr("system.dlssStreamline")}</span>
                    {runtime.dlss_ready ? <CheckCircle2 className="size-4 text-ok" /> : <XCircle className="size-4 text-warn" />}
                  </div>
                  <p className="mt-1 font-mono text-caption text-fg-3">
                    {runtime.dlss_present}/{runtime.dlss_total} DLL
                  </p>
                  {!runtime.dlss_ready && dlssProvider?.sdk.dlss_script && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="mt-2 w-full"
                      disabled={busy}
                      onClick={() => void run({ type: "install_sdk", repo: dlssProvider.repo, kind: "dlss" })}
                    >
                      <Download /> {tr("sdk.installBtn")}
                    </Button>
                  )}
                </div>

                <div className="rounded-xl border border-line bg-fill-1 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-body font-medium text-fg">AMD FSR 3</span>
                    {runtime.fsr_ready ? <CheckCircle2 className="size-4 text-ok" /> : <XCircle className="size-4 text-warn" />}
                  </div>
                  <p className="mt-1 font-mono text-caption text-fg-3">
                    {runtime.fsr_present}/{runtime.fsr_total} DLL
                  </p>
                  {!runtime.fsr_ready && fsrProvider?.sdk.fsr_script && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="mt-2 w-full"
                      disabled={busy}
                      onClick={() => void run({ type: "install_sdk", repo: fsrProvider.repo, kind: "fsr" })}
                    >
                      <Download /> {tr("sdk.installBtn")}
                    </Button>
                  )}
                </div>

                <div className="rounded-xl border border-line bg-fill-1 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-body font-medium text-fg">{tr("system.mfgUnlockerLabel")}</span>
                    {runtime.mfg_ready ? <CheckCircle2 className="size-4 text-ok" /> : <AlertCircle className="size-4 text-fg-3" />}
                  </div>
                  <p className="mt-1 text-caption text-fg-3">
                    {runtime.mfg_ready ? tr("system.mfgReady") : tr("system.mfgOptional")}
                  </p>
                  {!runtime.mfg_ready && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="mt-2 w-full"
                      disabled={busy}
                      onClick={() => void run({ type: "install_runner_tool", tool: "mfg-unlocker", runtime: "victory" }).then(() => refreshRuntime())}
                    >
                      <Download /> {tr("common.install")}
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
          </>
        ) : (
          <>
            {/* Live Build & Diagnostic Console */}
            <section className="space-y-3 rounded-2xl border border-line bg-fill-1 p-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-2 text-body font-semibold text-fg">
              <Terminal className="size-4 text-accent-fg" /> {tr("legacy.liveConsole")}
            </span>
            {job.running ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-0.5 text-caption font-medium text-accent-fg">
                <Spinner className="size-3" /> {job.stage}
              </span>
            ) : job.failed ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-bad/15 px-2.5 py-0.5 text-caption font-medium text-bad">
                <AlertCircle className="size-3.5" /> {job.stage}
              </span>
            ) : job.stage ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-ok/15 px-2.5 py-0.5 text-caption font-medium text-ok">
                <CheckCircle2 className="size-3.5" /> {job.stage}
              </span>
            ) : (
              <span className="text-caption text-fg-3">{tr("legacy.idle")}</span>
            )}

            <div className="ml-auto flex gap-1.5">
              {job.stoppable && (
                <Button size="sm" variant="danger" onClick={() => void run({ type: "stop" })}>
                  <Square /> {tr("common.stop")}
                </Button>
              )}
              <Button size="sm" variant="ghost" disabled={!lines.length} onClick={() => void copyText(joined).then(() => toast.success(tr("library.activity.logCopied")))}>
                <Copy /> {tr("common.copy")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={!lines.length}
                onClick={async () => {
                  const path = await saveFile(tr("library.activity.exportTitle"), LOG_FILE, [{ name: tr("library.activity.exportFilter"), extensions: ["log", "txt"] }])
                  if (path) void run({ type: "export_log", path }, tr("library.activity.exported"))
                }}
              >
                <Download /> {tr("common.export")}
              </Button>
            </div>
          </div>

          {diagnosticHint && (
            <div className="flex items-start gap-2.5 rounded-lg border border-warn/30 bg-warn/10 px-3.5 py-2.5 text-caption text-fg">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-warn" />
              <span>{diagnosticHint}</span>
            </div>
          )}

          {omitted > 0 && <p className="text-caption text-fg-3">{tr("library.activity.omitted", { count: omitted })}</p>}
          <pre
            ref={box}
            data-selectable
            onScroll={(e) => {
              const el = e.currentTarget
              stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24
            }}
            className="h-[360px] overflow-auto rounded-xl border border-line bg-black/45 p-4 font-mono text-caption leading-5 whitespace-pre-wrap text-fg-2"
          >
            {screenshot
              ? tr("legacy.hiddenInScreenshot")
              : lines.length
                ? lines.join("\n")
                : tr("legacy.noLogsYet")}
          </pre>
        </section>

        {/* Session & Crash Logs (%LOCALAPPDATA%\victory) */}
        <VictoryLogBrowser
          logs={screenshot ? [] : runtime?.logs ?? []}
          title={tr("system.victoryLogsTitle")}
          emptyText={screenshot ? tr("legacy.hiddenInScreenshot") : tr("system.victoryLogsEmpty")}
          actions={
            !screenshot && (
              <>
                <Button size="sm" variant="ghost" onClick={() => void refreshRuntime()}>
                  <RefreshCw /> {tr("system.refreshRuntime")}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => void run({ type: "open", what: "victory_logs" })}>
                  <FolderOpen /> {tr("system.openVictoryLogs")}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => void run({ type: "open", what: "victory_data" })}>
                  <FolderOpen /> {VICTORY_DATA_DIR}
                </Button>
                {runtime?.settings_exists && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      void run({ type: "reset_victory_settings" }, tr("system.resetVictorySettingsDone")).then(() => refreshRuntime())
                    }
                  >
                    <RotateCcw /> {tr("system.resetVictorySettings")}
                  </Button>
                )}
              </>
            )
          }
        />
          </>
        )}
      </div>
    </div>
  )
}
