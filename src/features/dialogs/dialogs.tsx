import { convertFileSrc } from "@tauri-apps/api/core"
import { AlertTriangle, Check, CheckCircle2, Download, FileArchive, FolderOpen, FolderSearch, Image as ImageIcon, Link2, ListOrdered, Plus, RefreshCw, Search, SlidersHorizontal, Star, StarOff, Trash2, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Input, Textarea } from "@/components/ui/input"
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu"
import { Segmented } from "@/components/ui/segmented"
import { Select } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { startPlay } from "@/features/library/primary-action"
import { ResponsibilityDialog } from "@/features/shared/responsibility"
import { useT as useT221 } from "@/i18n"
import { act, pickFile, pickFolder, probeLink, saveFile } from "@/lib/api"
import { formatBytes, formatSaveSlotTitle } from "@/lib/format"
import { useT, useLocale } from "@/i18n"
import { allProjects, run, useAlias, useStore } from "@/lib/store"
import type { DetectedLocalProject, DownloadFile, LinkProbe, PlayChoice, PlayNext, SaveOption, SavesList } from "@/lib/types"
import { cn } from "@/lib/utils"
import { BulkDialog } from "./bulk-dialog"
import { NoticeDialog } from "./notice-dialog"
import { QuickSetupDialog } from "./quick-setup"
import { chooseXboxFolder, SaveBackupsDialog, SaveImportDialog, SaveSlotsDialog, SaveTransferDialog } from "./save-import"
import { TrustDialog } from "./trust-dialog"

// i18n-ignore: example link shown in the box.
const GIT_LINK_PLACEHOLDER = "https://github.com/owner/project"
// i18n-ignore: example URL shown in the box.
const REPO_URL_PLACEHOLDER = "https://github.com/owner/repo"
// i18n-ignore: file name.
const SAVE_EXPORT_FILE = "Palmetto-Save.zip"

export function Dialogs() {
  const dialog = useStore((s) => s.dialog)
  const open = useStore((s) => s.open)
  const snap = useStore((s) => s.snap)
  const close = () => open(null)
  if (!snap) return null
  // The legal notice comes first, alone: the setup wizard (or anything else) must not open
  // under it. Once agreed, the next snapshot lets the wizard's own prompt in.
  if (!snap.notice_accepted) return <NoticeDialog />
  return (
    <>
      <ImportDialog open={dialog?.kind === "import"} onClose={close} />
      {dialog?.kind === "properties" && <PropertiesDialog repo={dialog.repo} onClose={close} />}
      {dialog?.kind === "uninstall" && <UninstallDialog repo={dialog.repo} onClose={close} />}
      {dialog?.kind === "bulk" && <BulkDialog action={dialog.action} repos={dialog.repos} onClose={close} />}
      {dialog?.kind === "setup" && <SetupDialog repo={dialog.repo} onClose={close} />}
      {dialog?.kind === "trust" && <TrustDialog repo={dialog.repo} onClose={close} />}
      {dialog?.kind === "saves" && <SavesDialog repo={dialog.repo} onClose={close} />}
      {dialog?.kind === "presets" && <PresetsDialog repo={dialog.repo} choice={dialog.choice} onClose={close} />}
      {dialog?.kind === "quickSetup" && <QuickSetupDialog onClose={close} />}
      <MoveDialog />
      <ImportErrorDialog />
      <NoticeDialog />
    </>
  )
}

function ImportDialog({ open, onClose }: { open: boolean; onClose(): void }) {
  const busy = useStore((s) => s.snap!.job.running)
  const acknowledged = useStore((s) => s.snap!.settings.acknowledged)
  const t = useT()
  const t221 = useT221()

  const [mode, setMode] = useState<"link" | "detect" | "zip">("link")
  const [link, setLink] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [offer, setOffer] = useState<Extract<LinkProbe, { kind: "download" }> | null>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const [checking, setChecking] = useState(false)
  const [askImport, setAskImport] = useState(false)
  const [zipPath, setZipPath] = useState<string | null>(null)

  const [folder, setFolder] = useState("")
  const [scanning, setScanning] = useState(false)
  const [detected, setDetected] = useState<DetectedLocalProject[] | null>(null)
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (open) {
      setLink("")
      setError(null)
      setOffer(null)
      setPicked(null)
      setDetected(null)
      setSelectedPaths(new Set())
    }
  }, [open])

  const addLink = async () => {
    try {
      if (offer) {
        const file = picked === null ? null : offer.files[picked]
        if (!file) return
        await act({ type: "add_download", link: offer.link, file: file.key ?? file.name, name: offer.name })
        toast.success(t221("dialogs.import.downloading", { name: file.name }))
      } else {
        await act({ type: "add_repo_link", link })
        toast.success(t("dialogs.import.add"))
      }
      onClose()
    } catch (e) {
      setError(String(e))
    }
  }

  const scanFolder = async (targetPath: string) => {
    const clean = targetPath.trim()
    if (!clean) return
    setScanning(true)
    setError(null)
    try {
      const items = await act<DetectedLocalProject[]>({ type: "scan_local_folder", path: clean })
      setDetected(items)
      setSelectedPaths(new Set(items.filter((i) => !i.already_added).map((i) => i.path)))
    } catch (e) {
      setError(String(e))
      setDetected(null)
    } finally {
      setScanning(false)
    }
  }

  const importDetected = async () => {
    if (!detected) return
    const items = detected
      .filter((d) => selectedPaths.has(d.path) && !d.already_added)
      .map((d) => ({ name: d.name, kind: d.kind, path: d.path, gpu: d.gpu, home_url: d.home_url, summary: d.summary }))
    if (items.length === 0) return
    const count = await run<number>({ type: "import_local_projects", items })
    if (count !== undefined) {
      toast.success(`${count} ${t("legacy.detectedCount")}`)
      onClose()
    }
  }

  const confirmLink = () => (acknowledged.includes("import-repo") ? void addLink() : setAskImport(true))
  const submitLink = async () => {
    if (offer) return confirmLink()
    setChecking(true)
    setError(null)
    try {
      const found = await probeLink(link.trim())
      if (found.kind === "download") {
        setOffer(found)
        setPicked(found.chosen)
      } else {
        confirmLink()
      }
    } catch (e) {
      setError(String(e))
    } finally {
      setChecking(false)
    }
  }
  const importZip = (path: string) => {
    void run({ type: "import_build_zip", path })
    onClose()
  }

  const selectable = detected?.filter((d) => !d.already_added) ?? []

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(o) => !o && onClose()}
        title={t("imports.title")}
        description={t("imports.desc")}
        className="w-[min(600px,calc(100vw-48px))]"
        footer={
          mode === "link" ? (
            <>
              {offer ? (
                <Button variant="primary" disabled={picked === null || busy} onClick={() => void submitLink()}>
                  <Download /> {t221("dialogs.import.download")}
                </Button>
              ) : (
                <Button variant="primary" disabled={!link.trim() || checking} onClick={() => void submitLink()}>
                  {checking ? <Spinner /> : <Plus />} {checking ? t221("dialogs.import.checking") : t("dialogs.import.add")}
                </Button>
              )}
              <Button variant="ghost" onClick={onClose}>
                {t("common.cancel")}
              </Button>
            </>
          ) : mode === "detect" ? (
            <>
              <Button variant="primary" disabled={selectedPaths.size === 0} onClick={() => void importDetected()}>
                <Plus /> {t("imports.selected")} ({selectedPaths.size})
              </Button>
              <Button variant="ghost" onClick={onClose}>
                {t("common.cancel")}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="primary"
                disabled={busy}
                onClick={async () => {
                  const path = await pickFile(t("dialogs.import.pickArchive"), [{ name: t("dialogs.import.archive"), extensions: ["zip", "7z", "rar"] }])
                  if (!path) return
                  if (acknowledged.includes("import-repo")) importZip(path)
                  else {
                    setZipPath(path)
                    setAskImport(true)
                  }
                }}
              >
                <FileArchive /> {t("dialogs.import.chooseZip")}
              </Button>
              <Button variant="ghost" onClick={onClose}>
                {t("common.cancel")}
              </Button>
            </>
          )
        }
      >
        <Segmented
          label={t("dialogs.import.mode")}
          className="flex w-full"
          value={mode}
          options={[
            { value: "link", label: t("legacy.tabGitLink") },
            { value: "detect", label: t("legacy.tabDetectFolder") },
            { value: "zip", label: t("dialogs.import.zip") },
          ]}
          onChange={(v) => {
            setMode(v)
            setError(null)
          }}
        />

        {mode === "link" ? (
          <div className="mt-5 space-y-2">
            <label className="relative block">
              <Link2 className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-4" />
              <Input
                autoFocus
                value={link}
                onChange={(e) => {
                  setLink(e.target.value)
                  setError(null)
                  setOffer(null)
                  setPicked(null)
                }}
                onKeyDown={(e) => e.key === "Enter" && link.trim() && !checking && void submitLink()}
                placeholder={GIT_LINK_PLACEHOLDER}
                aria-label={t("legacy.tabGitLink")}
                className="h-10 pl-9"
              />
            </label>
            {error && <p className="text-secondary text-bad">{error}</p>}
            {offer ? (
              <DownloadOffer offer={offer} picked={picked} onPick={setPicked} />
            ) : (
              <p className="text-caption text-fg-3">{t221("dialogs.import.hosts")}</p>
            )}
          </div>
        ) : mode === "detect" ? (
          <div className="mt-5 space-y-3">
            <p className="text-secondary text-fg-2">{t("legacy.detectFolderHint")}</p>
            <div className="flex flex-wrap gap-2">
              <Input
                value={folder}
                onChange={(e) => {
                  setFolder(e.target.value)
                  setError(null)
                }}
                placeholder={t("legacy.folderPathPlaceholder")}
                className="min-w-[220px] flex-1 font-mono text-secondary"
              />
              <Button
                size="md"
                variant="secondary"
                onClick={async () => {
                  const picked = await pickFolder(t("legacy.tabDetectFolder"))
                  if (picked) {
                    setFolder(picked)
                    void scanFolder(picked)
                  }
                }}
              >
                <FolderOpen /> {t("legacy.browse")}
              </Button>
              <Button size="md" variant="primary" disabled={scanning || !folder.trim()} onClick={() => void scanFolder(folder)}>
                {scanning ? <Spinner className="text-white" /> : <FolderSearch />} {scanning ? t("legacy.scanningFolder") : t("legacy.scanBtn")}
              </Button>
            </div>

            {error && <p className="text-secondary text-bad">{error}</p>}

            {detected && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-caption text-fg-3">
                  <span>
                    {detected.length} {t("legacy.detectedCount")}
                  </span>
                  {selectable.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedPaths(
                          selectedPaths.size === selectable.length ? new Set() : new Set(selectable.map((d) => d.path)),
                        )
                      }
                      className="cursor-pointer text-accent-fg hover:underline"
                    >
                      {selectedPaths.size === selectable.length ? t("legacy.deselectAll") : t("legacy.selectAll")}
                    </button>
                  )}
                </div>

                {detected.length === 0 ? (
                  <p className="rounded-lg border border-line bg-fill-1 px-3.5 py-4 text-center text-secondary text-fg-3">
                    {t("legacy.nothingDetected")}
                  </p>
                ) : (
                  <div className="max-h-56 divide-y divide-line overflow-y-auto rounded-lg border border-line bg-fill-1">
                    {detected.map((item) => {
                      const checked = selectedPaths.has(item.path)
                      return (
                        <label
                          key={item.path}
                          className={cn(
                            "flex cursor-pointer items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-fill-2",
                            item.already_added && "cursor-default opacity-55",
                          )}
                        >
                          <input
                            type="checkbox"
                            disabled={item.already_added}
                            checked={item.already_added || checked}
                            onChange={() => {
                              const next = new Set(selectedPaths)
                              if (next.has(item.path)) next.delete(item.path)
                              else next.add(item.path)
                              setSelectedPaths(next)
                            }}
                            className="size-4"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-body font-medium text-fg">{item.name}</span>
                              <span className="rounded bg-fill-3 px-1.5 py-0.5 font-mono text-[10px] uppercase text-fg-2">
                                {item.kind}
                              </span>
                              {item.gpu.map((g) => (
                                <span key={g} className="rounded bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent-fg">
                                  {g}
                                </span>
                              ))}
                              {item.already_added && (
                                <span className="ml-auto text-[11px] text-ok">{t("legacy.alreadyAdded")}</span>
                              )}
                            </div>
                            <p className="truncate font-mono text-[11px] text-fg-3">{item.path}</p>
                          </div>
                        </label>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <p className="mt-5 text-body text-fg-2">{t("dialogs.import.zipHint")}</p>
        )}

        <div className="mt-5 flex items-start gap-3 rounded-lg border border-warn/20 bg-warn/8 px-3.5 py-3">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" />
          <p className="text-secondary text-fg-2">{t("imports.safetyWarn")}</p>
        </div>
      </Dialog>

      <ResponsibilityDialog
        open={askImport}
        onOpenChange={(o) => {
          setAskImport(o)
          if (!o) setZipPath(null)
        }}
        id="import-repo"
        onAccept={() => {
          const pending = zipPath
          setZipPath(null)
          if (pending) importZip(pending)
          else void addLink()
        }}
      />
    </>
  )
}

const CLUE_WEIGHT = { dll: 6, program: 5, cargo: 4, name: 3, key: 3, text: 2 } as const

function FileReason({ file }: { file: DownloadFile }) {
  const t221 = useT221()
  if (file.extra) return <>{t221("dialogs.import.helper")}</>
  const score = { nvidia: 0, amd: 0, intel: 0 }
  for (const clue of file.clues) score[clue.vendor] += CLUE_WEIGHT[clue.kind]
  const ranked = (Object.keys(score) as (keyof typeof score)[]).sort((a, b) => score[b] - score[a])
  const top = ranked[0]
  if (score[top] === 0) return <>{t221("dialogs.import.noMaker")}</>
  if (score[top] === score[ranked[1]]) return <>{t221("dialogs.import.severalMakers")}</>
  const clue = file.clues.filter((c) => c.vendor === top).sort((a, b) => CLUE_WEIGHT[b.kind] - CLUE_WEIGHT[a.kind])[0]
  return <>{t221(`dialogs.import.why.${clue.kind}`, { maker: t221(`dialogs.import.makers.${top}`), detail: clue.detail })}</>
}

function DownloadOffer({ offer, picked, onPick }: { offer: Extract<LinkProbe, { kind: "download" }>; picked: number | null; onPick(index: number): void }) {
  const t221 = useT221()
  const note =
    offer.decision === "matched" && offer.vendor
      ? t221("dialogs.import.matched", { maker: t221(`dialogs.import.makers.${offer.vendor}`) })
      : offer.decision === "neutral"
        ? t221("dialogs.import.neutral")
        : offer.decision === "unsure"
          ? t221("dialogs.import.unsure")
          : offer.decision === "system"
            ? t221("dialogs.import.system")
            : null
  const file = picked === null ? null : offer.files[picked]
  const offVendor = file?.leans && offer.vendor && file.leans !== offer.vendor ? { file: file.leans, pc: offer.vendor } : null
  return (
    <div className="pt-1">
      <p className="text-body font-medium text-fg">{offer.name}</p>
      <p className="text-caption text-fg-3">
        {offer.version ? t221("dialogs.import.from", { host: offer.host, version: offer.version }) : offer.host}
      </p>
      <div role="radiogroup" aria-label={t221("dialogs.import.files")} className="mt-3 divide-y divide-line rounded-lg border border-line bg-fill-1">
        {offer.files.map((file, index) => (
          <button
            key={file.url}
            type="button"
            role="radio"
            aria-checked={picked === index}
            onClick={() => onPick(index)}
            className={cn(
              "flex w-full items-start gap-3 px-3 py-2.5 text-start transition-colors duration-150 first:rounded-t-lg last:rounded-b-lg hover:bg-fill-2",
              picked === index && "bg-fill-2",
            )}
          >
            <span className={cn("mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border", picked === index ? "border-accent bg-accent" : "border-line-2")}>
              {picked === index && <Check className="size-3 text-white" strokeWidth={3} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-mono text-secondary text-fg">{file.name}</span>
              <span className="block text-caption text-fg-3">
                <FileReason file={file} />
              </span>
            </span>
            <span className="shrink-0 text-caption text-fg-3 tabular-nums">
              {t221(`dialogs.import.format.${file.format}`)}
              {file.size !== null && <> · {t221("dialogs.import.size", { mb: Math.max(1, Math.round(file.size / 1048576)) })}</>}
            </span>
          </button>
        ))}
      </div>
      {note && <p className="mt-2 text-caption text-fg-3">{note}</p>}
      {offVendor && (
        <p className="mt-2 flex items-center gap-1.5 text-caption text-warn">
          <AlertTriangle className="size-3.5 shrink-0" />
          {t221("dialogs.import.offVendor", { maker: t221(`dialogs.import.makers.${offVendor.file}`), pc: t221(`dialogs.import.makers.${offVendor.pc}`) })}
        </p>
      )}
    </div>
  )
}

function UninstallDialog({ repo, onClose }: { repo: string; onClose(): void }) {
  const snap = useStore((s) => s.snap)!
  const alias = useAlias()
  const t = useT()
  const p = allProjects(snap).find((q) => q.repo === repo)
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`${t("common.uninstall")} ${p ? alias(p).name : ""}?`}
      description={t("dialogs.uninstall.description")}
      footer={
        <>
          <Button variant="danger-solid" onClick={() => { void run({ type: "uninstall", repo }); onClose() }}>
            <Trash2 /> {t("common.uninstall")}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
        </>
      }
    />
  )
}

function MoveDialog() {
  const pending = useStore((s) => s.snap!.pending_move)
  const t = useT()
  if (!pending) return null
  const answer = (a: "move" | "keep" | "cancel") => void run({ type: "confirm_move", answer: a })
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && answer("cancel")}
      title={t("dialogs.move.title")}
      description={t("dialogs.move.description")}
      footer={
        <>
          <Button variant="primary" onClick={() => answer("move")}>{t("dialogs.move.move")}</Button>
          <Button onClick={() => answer("keep")}>{t("dialogs.move.keep")}</Button>
          <Button variant="ghost" onClick={() => answer("cancel")}>{t("common.cancel")}</Button>
        </>
      }
    >
      <dl className="space-y-2 rounded-lg border border-line bg-fill-1 p-3 font-mono text-caption">
        <div className="flex gap-3"><dt className="w-10 text-fg-3">{t("dialogs.move.from")}</dt><dd className="break-all text-fg-2">{pending[0]}</dd></div>
        <div className="flex gap-3"><dt className="w-10 text-fg-3">{t("dialogs.move.to")}</dt><dd className="break-all text-fg">{pending[1]}</dd></div>
      </dl>
    </Dialog>
  )
}

function ImportErrorDialog() {
  const error = useStore((s) => s.snap!.job.import_error)
  const t = useT()
  if (!error) return null
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && void run({ type: "dismiss_import_error" })}
      title={t("dialogs.importError")}
      description={error}
      footer={<Button variant="primary" onClick={() => void run({ type: "dismiss_import_error" })}>OK</Button>}
    />
  )
}

function SetupDialog({ repo, onClose }: { repo: string; onClose(): void }) {
  const snap = useStore((s) => s.snap)!
  const alias = useAlias()
  const t = useT()
  const p = allProjects(snap).find((q) => q.repo === repo)
  if (!p) return null
  const tools = snap.tools
  const toolsBusy = snap.job.running && !snap.job.repo
  const needTools = !p.installed && (p.kind === "git" || p.kind === "local_src")
  const needFiles = !p.standalone
  const toolsOk = !needTools || !!tools?.ready
  const filesOk = !needFiles || snap.files.ok
  const ready = toolsOk && filesOk
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      eyebrow={alias(p).name}
      title={p.installed ? t("dialogs.setup.titlePlay") : t("dialogs.setup.titleInstall")}
      description={ready ? t("dialogs.setup.ready") : t("legacy.setupNeeds")}
      footer={
        <>
          <Button
            variant="primary"
            disabled={!ready || snap.job.running}
            onClick={() => {
              onClose()
              if (p.installed) void startPlay(p.repo)
              else void run({ type: "install", repo: p.repo })
            }}
          >
            {p.installed ? t("common.play") : t("common.install")}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            {t("dialogs.setup.notNow")}
          </Button>
        </>
      }
    >
      <ol className="space-y-2">
        {needTools && (
          <Step
            n={1}
            done={toolsOk}
            title={t("settings.tools.title")}
            detail={!tools ? t("common.checking") : tools.ready ? t("legacy.allReady") : toolsBusy ? snap.job.stage : `${t("hardware.value.missing")} ${tools.missing.join(", ")}`}
          >
            {tools && !tools.ready && (
              <Button size="sm" disabled={snap.job.running} onClick={() => void run({ type: "install_tools" })}>
                {toolsBusy ? <Spinner className="text-white" /> : <Download />} {t("common.install")}
              </Button>
            )}
          </Step>
        )}
        {needFiles && (
          <Step
            n={needTools ? 2 : 1}
            done={filesOk}
            title={t("settings.gameFiles.title")}
            detail={snap.files.ok ? t("legacy.allArchivesVerified") : snap.files.unplugged ? t("legacy.driveUnplugged") : snap.files.find_error ?? (snap.files.chosen ? `${t("legacy.missingFilesCount")} ${snap.files.missing.join(", ")}` : t("legacy.chooseGameFolder"))}
          >
            {!filesOk && (
              <>
                <Button size="sm" variant="ghost" disabled={snap.files.searching} onClick={() => void run({ type: "find_game_files" })}>
                  {snap.files.searching ? <Spinner /> : <Search />} {t("common.find")}
                </Button>
                <Button size="sm" onClick={async () => { const d = await pickFolder(t("legacy.chooseGameFolder")); if (d) void run({ type: "set_game_dir", path: d }) }}>
                  <FolderOpen /> {t("legacy.browse")}
                </Button>
              </>
            )}
          </Step>
        )}
      </ol>
    </Dialog>
  )
}

function Step({ n, done, title, detail, children }: { n: number; done: boolean; title: string; detail: string; children?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3.5 rounded-lg border border-line bg-fill-1 p-3.5">
      <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-secondary font-semibold", done ? "bg-ok/15 text-ok" : "bg-fill-3 text-fg-2")}>
        {done ? <Check className="size-4" /> : n}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-body font-medium text-fg">{title}</p>
        <p className="text-secondary text-fg-3">{detail}</p>
      </div>
      <div className="flex shrink-0 gap-1.5">{children}</div>
    </li>
  )
}

function PresetsDialog({ repo, choice, onClose }: { repo: string; choice: PlayChoice; onClose(): void }) {
  const open = useStore((s) => s.open)
  const t = useT()
  const [picked, setPicked] = useState<number | null>(choice.recommended)
  const rows = [{ title: t("library.presets.preset"), detail: t("library.launch.usingDefaultSwitches") }, ...choice.options]
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("legacy.presetLabel")}
      description={t("library.presets.description")}
      footer={
        <>
          <Button
            variant="primary"
            onClick={async () => {
              const next = await run<PlayNext>({ type: "confirm_preset", repo, index: picked })
              if (!next) return
              if (next.next === "saves") open({ kind: "saves", repo })
              else onClose()
            }}
          >
            {t("common.continue")}
          </Button>
          <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
        </>
      }
    >
      <div role="radiogroup" className="space-y-1.5">
        {rows.map((r, i) => {
          const index = i === 0 ? null : i - 1
          return <Choice key={i} selected={picked === index} onSelect={() => setPicked(index)} title={r.title} detail={r.detail} />
        })}
      </div>
    </Dialog>
  )
}

function Choice({ selected, onSelect, title, detail, icon }: { selected: boolean; onSelect(): void; title: string; detail?: string; icon?: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-3 text-left transition-colors duration-150",
        selected ? "border-accent/50 bg-accent-soft" : "border-line bg-fill-1 hover:bg-fill-2",
      )}
    >
      <span className={cn("grid size-4 shrink-0 place-items-center rounded-full border", selected ? "border-accent bg-accent" : "border-fg-4")}>
        {selected && <span className="size-1.5 rounded-full bg-white" />}
      </span>
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body font-medium text-fg">{title}</span>
        {detail && <span className="block truncate text-secondary text-fg-3">{detail}</span>}
      </span>
    </button>
  )
}

type SaveTab = "this_build" | "other_builds" | "favorites"

/** A checkpoint folder name: the letters of the title, without path separators or punctuation. */
const favoriteName = (title: string | null | undefined) =>
  (title ?? "")
    .replace(/[^\p{L}\p{N} _-]+/gu, "-")
    .replace(/^[-\s]+|[-\s]+$/g, "")
    .slice(0, 60)
    .trim() || "Save"

/** The same name, numbered, when a checkpoint of that name already exists (a second snapshot). */
const unusedFavoriteName = (base: string, titles: string[]) => {
  const taken = new Set(titles)
  if (!taken.has(base)) return base
  let n = 2
  while (taken.has(`${base.slice(0, 55)} ${n}`)) n += 1
  return `${base.slice(0, 55)} ${n}`
}

function SavesDialog({ repo, onClose }: { repo: string; onClose(): void }) {
  const snap = useStore((s) => s.snap)!
  const screenshot = useStore((s) => s.screenshot)
  const alias = useAlias()
  const lang = useLocale() === "fr" ? "fr" : "en"; const t = useT()
  const t221 = useT221()
  const p = allProjects(snap).find((q) => q.repo === repo)
  const [list, setList] = useState<SavesList | null>(null)
  const [tab, setTab] = useState<SaveTab>("this_build")
  const [index, setIndex] = useState(0)
  const [deleting, setDeleting] = useState(false)
  const [sub, setSub] = useState<null | { folder: string } | "backups" | "transfer" | "slots" | "chapters">(null)
  const [bundledSaves, setBundledSaves] = useState<{ id: string; label: string; bytes: number }[]>([])
  const load = async (keep?: { tab: SaveTab; title?: string }) => {
    const l = await run<SavesList>({ type: "saves_list", repo })
    if (!l) return
    setList(l)
    if (keep) {
      setTab(keep.tab)
      setIndex(Math.max(0, keep.title ? l[keep.tab].findIndex((o) => o.title === keep.title) : 0))
    } else {
      setIndex(l.has_current ? 0 : 1)
    }
  }
  useEffect(() => {
    void load()
  }, [repo])
  // LB/RB switch the tabs while a gamepad is used; a sub-page keeps them for itself.
  useEffect(() => {
    if (sub) return
    const onShoulder = (event: Event) => {
      const dir = (event as CustomEvent<-1 | 1>).detail
      const tabs: SaveTab[] = ["this_build", "other_builds", "favorites"]
      setTab((current) => tabs[(tabs.indexOf(current) + dir + tabs.length) % tabs.length])
      setIndex(0)
      setDeleting(false)
      event.preventDefault()
    }
    document.addEventListener("pad-shoulder", onShoulder)
    return () => document.removeEventListener("pad-shoulder", onShoulder)
  }, [sub])
  const options: SaveOption[] = list?.[tab] ?? []
  const option = options[index]
  const exportable = option?.path ?? option?.source ?? null
  const label = option?.kind === "continue" ? t("common.continue") : t("common.play")
  const empty = tab === "other_builds" ? t("dialogs.saves.emptyOther") : t("dialogs.saves.emptyFavorites")
  const back = () => {
    setSub(null)
    void load({ tab: "this_build" })
  }
  if (sub === "backups") return <SaveBackupsDialog repo={repo} eyebrow={p ? alias(p).name : undefined} onBack={back} onClose={onClose} />
  if (sub === "transfer") return <SaveTransferDialog repo={repo} hasSave={list?.has_current ?? false} eyebrow={p ? alias(p).name : undefined} onBack={back} onClose={onClose} />
  if (sub === "slots") return <SaveSlotsDialog repo={repo} eyebrow={p ? alias(p).name : undefined} onBack={back} onClose={onClose} />
  if (sub === "chapters") {
    return (
      <Dialog
        open
        onOpenChange={(o) => !o && onClose()}
        eyebrow={p ? alias(p).name : undefined}
        title={t("dialogs.saves.chaptersTitle")}
        description={t("dialogs.saves.chaptersDescription")}
        className="w-[min(540px,calc(100vw-48px))]"
        footer={<Button variant="ghost" onClick={back}>{t("common.cancel")}</Button>}
      >
        <div className="max-h-72 space-y-1.5 overflow-y-auto">
          {bundledSaves.map((bs) => (
            <div key={bs.id} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-fill-1 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-body font-medium text-fg">{bs.label}</p>
                <p className="text-caption text-fg-3">{(bs.bytes / (1024 * 1024)).toFixed(1)} MB</p>
              </div>
              <Button
                size="sm"
                variant="primary"
                onClick={async () => {
                  const name = await run<string>({ type: "import_bundled_save", id: bs.id })
                  if (name) {
                    toast.success(name)
                    setSub(null)
                    void load({ tab: "favorites", title: name })
                  }
                }}
              >
                <Download /> {t("common.import")}
              </Button>
            </div>
          ))}
        </div>
      </Dialog>
    )
  }
  if (sub) return <SaveImportDialog repo={repo} folder={sub.folder} hasSave={list?.has_current ?? false} eyebrow={p ? alias(p).name : undefined} onBack={back} onClose={onClose} />
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      eyebrow={p ? alias(p).name : undefined}
      title={t("dialogs.saves.title")}
      description={t("dialogs.saves.description")}
      className="w-[min(560px,calc(100vw-48px))]"
      footer={
        deleting ? (
          <>
            <Button
              variant="danger-solid"
              onClick={async () => {
                if (exportable) await run({ type: "delete_save", path: exportable }, t("dialogs.saves.deleted"))
                setDeleting(false)
                void load({ tab })
              }}
            >
              {tab === "favorites" ? <StarOff /> : <Trash2 />} {tab === "favorites" ? t("dialogs.saves.removeFavorite") : t("common.delete")}
            </Button>
            <Button variant="ghost" onClick={() => setDeleting(false)}>{t("common.cancel")}</Button>
          </>
        ) : (
          <>
            <Button
              variant="primary"
              disabled={!option || !snap.files.ok || snap.job.running}
              onClick={() => {
                if (!option) return
                const choice = option.kind === "copy" ? { kind: "copy" as const, path: option.path! } : { kind: option.kind }
                void run({ type: "start_with_save", repo, choice })
                onClose()
              }}
            >
              {label}
            </Button>
            <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
            <div className="mr-auto flex gap-1">
              {!screenshot && (
                <Menu>
                  <MenuTrigger asChild>
                    <Button size="sm" variant="ghost">
                      <Download /> {t("common.import")}
                    </Button>
                  </MenuTrigger>
                  <MenuContent side="top">
                    <MenuItem
                      onSelect={async () => {
                        const path = await pickFile(t("dialogs.saves.importZip"), [{ name: t("dialogs.saves.importZipType"), extensions: ["zip"] }])
                        if (path) {
                          const name = await run<string>({ type: "import_save_zip", path })
                          if (name) {
                            toast.success(name)
                            void load({ tab: "favorites", title: name })
                          }
                        }
                      }}
                    >
                      {t221("saveImport.menu.zip")}
                    </MenuItem>
                    <MenuItem
                      onSelect={async () => {
                        const folder = await chooseXboxFolder()
                        if (folder) setSub({ folder })
                      }}
                    >
                      {t221("saveImport.menu.folder")}
                    </MenuItem>
                    <MenuItem onSelect={() => setSub("transfer")}>{t221("saveImport.menu.transfer")}</MenuItem>
                    <MenuItem
                      onSelect={async () => {
                        const list = await run<{ id: string; label: string; bytes: number }[]>({ type: "bundled_saves_list" })
                        if (list) {
                          setBundledSaves(list)
                          setSub("chapters")
                        }
                      }}
                    >
                      {t("dialogs.saves.chaptersMenu")}
                    </MenuItem>
                    <MenuSeparator />
                    <MenuItem onSelect={() => setSub("backups")}>{t221("saveImport.menu.backups")}</MenuItem>
                  </MenuContent>
                </Menu>
              )}
            </div>
          </>
        )
      }
    >
      <Segmented
        label={t("dialogs.saves.tabs.label")}
        className="flex w-full"
        value={tab}
        options={[
          { value: "this_build", label: t("dialogs.saves.tabs.thisBuild") },
          { value: "other_builds", label: t("dialogs.saves.tabs.otherBuilds") },
          { value: "favorites", label: t("shell.list.sections.favorites") },
        ] as const}
        onChange={(tb) => {
          setTab(tb)
          setIndex(0)
          setDeleting(false)
        }}
      />
      <div role="radiogroup" className="mt-4 max-h-64 space-y-1.5 overflow-y-auto">
        {!list && <p className="flex items-center gap-2 text-secondary text-fg-3"><Spinner /> {t("legacy.scanning")}</p>}
        {list && options.length === 0 && <p className="py-6 text-center text-secondary text-fg-3">{empty}</p>}
        {options.map((o, i) => (
          <Choice
            key={`${tab}-${i}`}
            selected={i === index}
            onSelect={() => {
              setIndex(i)
              setDeleting(false)
            }}
            title={screenshot && tab !== "this_build" ? t("dialogs.saves.example", { n: String(i + 1).padStart(2, "0") }) : o.title}
            detail={o.detail}
            icon={tab === "favorites" ? <Star className="size-4 shrink-0 text-fg-3" /> : undefined}
          />
        ))}
        {list && tab === "this_build" && list.slots.length > 0 && (
          <div className="mt-3 rounded-lg border border-line bg-fill-1 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-caption font-medium text-fg-2">
                {list.slots.filter((s) => s.kind === "slot" || s.kind === "autosave").length} {t("saves.slotsFound")}
              </p>
              {!screenshot && (
                <Button size="sm" variant="ghost" onClick={() => setSub("slots")}>
                  <ListOrdered /> {t221("saveImport.slotList.open")}
                </Button>
              )}
            </div>
            <div className="mt-2 space-y-1">
              {list.slots.map((s) => (
                <div key={s.name} className="flex items-center justify-between gap-2 text-caption text-fg-3">
                  <span className="truncate font-mono text-fg-2">{formatSaveSlotTitle(s, lang)}</span>
                  <span className="shrink-0 tabular-nums">
                    {[s.modified_text, formatBytes(s.size)].filter(Boolean).join(" · ")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      {deleting ? (
        <p className="mt-4 text-secondary text-fg-2">{t(tab === "favorites" ? "dialogs.saves.confirmRemoveFavorite" : "dialogs.saves.confirmDelete", { name: option?.title ?? "" })}</p>
      ) : (
        option && !screenshot && (
          <div className="mt-3 flex flex-wrap gap-1">
            {option.source && (
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  // One click: the save is copied as a checkpoint under its own name. A
                  // "Continue" row is named "Continue", so the build's name is used instead.
                  const base = option.kind === "continue" && p ? alias(p).name : option.title
                  const name = unusedFavoriteName(favoriteName(base), (list?.favorites ?? []).map((f) => f.title))
                  const ok = await run({ type: "checkpoint", name, source: option.source! })
                  if (ok !== undefined) {
                    toast.success(t("dialogs.saves.saved"))
                    void load({ tab: "favorites", title: name })
                  }
                }}
              >
                <Star /> {t("shell.list.sections.favorites")}
              </Button>
            )}
            {exportable && (
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  const path = await saveFile(t("dialogs.saves.exportTitle"), SAVE_EXPORT_FILE, [{ name: t("dialogs.saves.exportType"), extensions: ["zip"] }])
                  if (path) void run({ type: "export_save", source: exportable, path }, t("dialogs.saves.saved"))
                }}
              >
                <Download /> {t("common.export")}
              </Button>
            )}
            {exportable && tab === "favorites" && (
              <Button size="sm" variant="ghost" className="text-bad hover:text-bad" onClick={() => setDeleting(true)}>
                <StarOff /> {t("dialogs.saves.removeFavorite")}
              </Button>
            )}
            {exportable && tab !== "favorites" && (
              <Button size="sm" variant="ghost" className="text-bad hover:text-bad" onClick={() => setDeleting(true)}>
                <Trash2 /> {t("common.delete")}
              </Button>
            )}
          </div>
        )
      )}
      {!snap.files.ok && (
        <p className="mt-3 flex items-center gap-2 text-secondary text-warn"><CheckCircle2 className="size-3.5" /> {t("legacy.chooseGameFolder")}</p>
      )}
    </Dialog>
  )
}

function PropertiesDialog({ repo, onClose }: { repo: string; onClose(): void }) {
  const snap = useStore((s) => s.snap)!
  const t = useT()
  const project = allProjects(snap).find((p) => p.repo === repo)

  const [name, setName] = useState(project?.name ?? "")
  const [path, setPath] = useState(project?.local_target ?? project?.local_path ?? "")
  const [homeUrl, setHomeUrl] = useState(project?.web_url ?? "")
  const [updateUrl, setUpdateUrl] = useState(project?.update_url ?? "")
  const [gpu, setGpu] = useState<string[]>(project?.gpu ?? [])
  const [summary, setSummary] = useState(project?.summary ?? "")
  const [version, setVersion] = useState(project?.version ?? "")
  const [image, setImage] = useState(project?.image ?? "")
  const [engine, setEngine] = useState(project?.engine ?? "auto")
  const [settingsPath, setSettingsPath] = useState(project?.settings_path ?? "")
  const [fpsVal, setFpsVal] = useState(project?.fps != null ? String(project.fps) : "")
  const [renderVal, setRenderVal] = useState(project?.render != null ? String(project.render) : "")
  const [verified, setVerified] = useState(project?.verified ?? false)
  const [replacing, setReplacing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  // The fields are filled once per project: a snapshot refresh (or a project briefly missing
  // from the list) must not put back the saved values over what the player is editing.
  const initialized = useRef<string | null>(null)

  useEffect(() => {
    if (!project || initialized.current === project.repo) return
    initialized.current = project.repo
    setName(project.name)
    setPath(project.local_target ?? project.local_path ?? "")
    setHomeUrl(project.web_url ?? "")
    setUpdateUrl(project.update_url ?? "")
    setGpu(project.gpu)
    setSummary(project.summary)
    setVersion(project.version ?? "")
    setImage(project.image ?? "")
    setEngine(project.engine ?? "auto")
    setSettingsPath(project.settings_path ?? "")
    setFpsVal(project.fps != null ? String(project.fps) : "")
    setRenderVal(project.render != null ? String(project.render) : "")
    setVerified(project.verified)
    setError(null)
  }, [project?.repo])

  if (!project) return null
  const isLocal = project.kind === "local" || project.kind === "local_src"

  const toggleGpu = (vendor: string) => {
    setGpu((cur) => (cur.includes(vendor) ? cur.filter((g) => g !== vendor) : [...cur, vendor]))
  }

  const save = async () => {
    const cleanName = name.trim()
    if (!cleanName) return
    setSaving(true)
    setError(null)
    try {
      const parsedFps = fpsVal.trim() ? Number(fpsVal.trim()) : 0
      const parsedRender = renderVal.trim() ? Number(renderVal.trim()) : 0
      if (project.custom) {
        await act({
          type: "update_custom",
          repo: project.repo,
          name: cleanName,
          path: isLocal ? path.trim() : null,
          home_url: homeUrl.trim() || null,
          gpu,
          summary: summary.trim(),
          ...(version.trim() !== (project.version ?? "") ? { version: version.trim() } : {}),
          fps: Number.isFinite(parsedFps) ? parsedFps : 0,
          render: Number.isFinite(parsedRender) ? parsedRender : 0,
          verified,
          image: image.trim(),
          engine,
          settings_path: settingsPath.trim(),
        })
      }
      if (project.kind === "git") {
        await act({ type: "set_update_source", repo: project.repo, url: updateUrl.trim() || null })
      }
      toast.success(t("legacy.savedToast"))
      await useStore.getState().refresh()
      onClose()
    } catch (e) {
      setError(String(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("legacy.propertiesTitle")}
      description={project.repo}
      className="w-[min(580px,calc(100vw-48px))]"
      footer={
        <>
          <Button variant="primary" disabled={saving || !name.trim()} onClick={() => void save()}>
            {saving ? <Spinner className="text-white" /> : <SlidersHorizontal />} {t("common.save")}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {!project.custom && (
          <p className="rounded-lg border border-line bg-fill-1 px-3 py-2 text-caption text-fg-3">
            {t("dialogs.properties.catalogNote")}
          </p>
        )}
        <div className="space-y-1.5">
          <label className="text-caption font-medium text-fg-2">{t("legacy.renamePlaceholder")}</label>
          <Input
            autoFocus
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setError(null)
            }}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-caption font-medium text-fg-2">{t("legacy.versionLabel")}</label>
          <Input
            value={version}
            onChange={(e) => setVersion(e.target.value)}
            placeholder={t("legacy.versionPlaceholder")}
            className="font-mono text-secondary"
          />
        </div>

        {isLocal && (
          <div className="space-y-1.5">
            <label className="text-caption font-medium text-fg-2">{t("legacy.propertiesPathLabel")}</label>
            <div className="flex flex-wrap gap-2">
              <Input
                value={path}
                onChange={(e) => {
                  setPath(e.target.value)
                  setError(null)
                }}
                className="min-w-[200px] flex-1 font-mono text-secondary"
              />
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => {
                  const picked = await pickFolder(t("legacy.propertiesPathLabel"))
                  if (picked) {
                    setPath(picked)
                    setError(null)
                  }
                }}
              >
                <FolderOpen /> {t("legacy.chooseFolderBtn")}
              </Button>
              {project.kind === "local" && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    const picked = await pickFile(t("legacy.chooseExeBtn"), [{ name: "Executable", extensions: ["exe"] }])
                    if (picked) {
                      setPath(picked)
                      setError(null)
                    }
                  }}
                >
                  {t("legacy.chooseExeBtn")}
                </Button>
              )}
              {(project.kind === "local" || project.installed) && (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={replacing}
                  onClick={async () => {
                    const picked = await pickFile(t("legacy.replaceExeBtn"), [{ name: t("dialogs.properties.executableArchive"), extensions: ["exe", "zip", "7z", "rar"] }])
                    if (!picked) return
                    setReplacing(true)
                    setError(null)
                    try {
                      await act({ type: "replace_local_exe", repo: project.repo, file_path: picked })
                      toast.success(t("legacy.replaceExeDone"))
                      await useStore.getState().refresh()
                    } catch (e) {
                      setError(String(e))
                    } finally {
                      setReplacing(false)
                    }
                  }}
                >
                  {replacing ? <Spinner /> : <RefreshCw />} {t("legacy.replaceExeBtn")}
                </Button>
              )}
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <label className="text-caption font-medium text-fg-2">{t("legacy.editImageLabel")}</label>
          <div className="flex flex-wrap items-center gap-2">
            {image && image === project.image && (
              <img
                src={convertFileSrc(image)}
                alt=""
                className="size-10 rounded-lg border border-line object-cover"
              />
            )}
            {image && image !== project.image && (
              <span className="max-w-[200px] truncate rounded-md border border-line bg-fill-1 px-2.5 py-1 text-caption text-fg-2">
                {image.split(/[\\/]/).pop()}
              </span>
            )}
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                const picked = await pickFile(t("legacy.pickImageBtn"), [{ name: "Image", extensions: ["png", "jpg", "jpeg", "webp"] }])
                if (picked) {
                  setImage(picked)
                  setError(null)
                }
              }}
            >
              <ImageIcon /> {t("legacy.pickImageBtn")}
            </Button>
            {image && (
              <Button size="sm" variant="ghost" onClick={() => setImage("")}>
                <X /> {t("legacy.clearImageBtn")}
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label className="text-caption font-medium text-fg-2">{t("legacy.editEngineLabel")}</label>
            <Select
              label={t("legacy.editEngineLabel")}
              value={engine}
              options={[
                { value: "auto", label: t("legacy.engineAuto") },
                // i18n-ignore: product names
                { value: "darner", label: "Darner" },
                // i18n-ignore: product name
                { value: "larp", label: "CNF / Larp" },
                // i18n-ignore: product name
                { value: "vodka", label: "Vodka" },
                // i18n-ignore: product name
                { value: "victory", label: "VIctory" },
                // i18n-ignore: product name
                { value: "leonida", label: "Leonida" },
              ]}
              onChange={setEngine}
              className="h-9 w-full"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-caption font-medium text-fg-2">{t("legacy.editFpsLabel")}</label>
            <Input
              value={fpsVal}
              onChange={(e) => setFpsVal(e.target.value)}
              placeholder="20"
              className="font-mono text-secondary"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-caption font-medium text-fg-2">{t("legacy.editRenderLabel")}</label>
            <Input
              value={renderVal}
              onChange={(e) => setRenderVal(e.target.value)}
              placeholder="0.75"
              className="font-mono text-secondary"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-caption font-medium text-fg-2">{t("dialogs.properties.settingsPath")}</label>
          <div className="flex flex-wrap gap-2">
            <Input
              value={settingsPath}
              onChange={(e) => setSettingsPath(e.target.value)}
              placeholder={(() => {
                const eff =
                  engine !== "auto"
                    ? engine
                    : project.is_larp || /\b(larp|cnf)\b/i.test(`${name} ${path}`)
                      ? "larp"
                      : project.is_darner || /\bdarner\b/i.test(`${name} ${path}`)
                        ? "darner"
                        : /\bleonida\b/i.test(`${name} ${path}`)
                          ? "leonida"
                          : "victory"
                return eff === "larp"
                  ? t("dialogs.properties.autoPathLarp")
                  : eff === "darner"
                    ? t("dialogs.properties.autoPathDarner")
                    : eff === "leonida"
                      ? t("dialogs.properties.autoPathLeonida")
                      : t("dialogs.properties.autoPathVictory")
              })()}
              className="min-w-[200px] flex-1 font-mono text-secondary"
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                const picked = await pickFolder(t("dialogs.properties.settingsFolder"))
                if (picked) setSettingsPath(picked)
              }}
            >
              <FolderOpen /> {t("legacy.chooseFolderBtn")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                const hay = `${name} ${path}`
                if (engine === "auto") {
                  if (/\b(larp|cnf)\b/i.test(hay) || project.is_larp) setEngine("larp")
                  else if (/\bdarner\b/i.test(hay) || project.is_darner) setEngine("darner")
                  else if (/\bleonida\b/i.test(hay)) setEngine("leonida")
                }
                setSettingsPath("")
              }}
            >
              {t("dialogs.properties.auto")}
            </Button>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-line bg-fill-1 px-3 py-2">
          <span className="text-caption font-medium text-fg-2">{t("legacy.editVerifiedLabel")}</span>
          <Switch checked={verified} onCheckedChange={setVerified} aria-label={t("legacy.editVerifiedLabel")} />
        </div>

        <div className="space-y-1.5">
          <label className="text-caption font-medium text-fg-2">{t("legacy.githubUrlLabel")}</label>
          <Input
            value={homeUrl}
            onChange={(e) => setHomeUrl(e.target.value)}
            placeholder={REPO_URL_PLACEHOLDER}
            className="font-mono text-secondary"
          />
        </div>

        {project.kind === "git" && (
          <div className="space-y-1.5">
            <label className="text-caption font-medium text-fg-2">{t("dialogs.properties.updateSource")}</label>
            <Input
              value={updateUrl}
              onChange={(e) => {
                setUpdateUrl(e.target.value)
                setError(null)
              }}
              placeholder={REPO_URL_PLACEHOLDER}
              className="font-mono text-secondary"
            />
            <p className="text-caption text-fg-3">{t("dialogs.properties.updateSourceHint")}</p>
          </div>
        )}

        <div className="space-y-1.5">
          <label className="text-caption font-medium text-fg-2">{t("legacy.gpuSupportLabel")}</label>
          <div className="flex flex-wrap gap-1.5">
            {["NVIDIA", "AMD", "Intel"].map((v) => {
              const active = gpu.some((g) => g.toLowerCase() === v.toLowerCase())
              return (
                <button
                  key={v}
                  type="button"
                  onClick={() => toggleGpu(v)}
                  className={cn(
                    "h-8 cursor-pointer rounded-lg border px-3 text-caption font-medium transition-colors",
                    active
                      ? "border-accent/50 bg-accent-soft text-accent-fg"
                      : "border-line bg-fill-1 text-fg-3 hover:border-line-2 hover:text-fg",
                  )}
                >
                  {v}
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-caption font-medium text-fg-2">{t("legacy.descriptionLabel")}</label>
            {project.custom && project.kind === "git" && (
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  try {
                    const info = await act<{ summary: string | null; image: string | null; home_url: string | null }>({
                      type: "fetch_repo_info",
                      repo: project.repo,
                    })
                    if (info?.summary) setSummary(info.summary)
                    if (info?.image) setImage(info.image)
                    if (info?.home_url) setHomeUrl(info.home_url)
                    if (!info?.summary && !info?.image && !info?.home_url) toast.info(t("dialogs.properties.noInfo"))
                    await useStore.getState().refresh()
                  } catch (e) {
                    setError(String(e))
                  }
                }}
              >
                <RefreshCw /> {t("dialogs.properties.fetchInfo")}
              </Button>
            )}
          </div>
          <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={3} />
        </div>

        {error && <p className="text-secondary text-bad">{error}</p>}
      </div>
    </Dialog>
  )
}
