import { Check, CheckCircle2, Download, FileArchive, FolderOpen, FolderSearch, Link2, Plus, RefreshCw, Search, Sparkles, Upload } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Segmented } from "@/components/ui/segmented"
import { Select } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { LinuxRunnerGroup } from "@/features/settings/mac-runner"
import { act, pickFile, pickFolder, probeLink } from "@/lib/api"
import { mainGpu, matchesCard, withSpec } from "@/lib/compat"
import { modeLabel, recommendedMode, withMode } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { allProjects, run, type UiMode, useStore } from "@/lib/store"
import type { DetectedLocalProject, Graphics, LinkProbe, Project } from "@/lib/types"
import { cn } from "@/lib/utils"
import { chooseXboxFolder, SaveImportDialog } from "./save-import"

type Step = 0 | 1 | 2 | 3
type BuildTab = "catalog" | "link" | "local"

export function QuickSetupDialog({ onClose }: { onClose(): void }) {
  const snap = useStore((s) => s.snap)!
  const lang = useStore((s) => s.lang)
  const uiMode = useStore((s) => s.uiMode)
  const setUiMode = useStore((s) => s.setUiMode)
  const uiScale = useStore((s) => s.uiScale)
  const setUiScale = useStore((s) => s.setUiScale)
  const wideLayout = useStore((s) => s.wideLayout)
  const setWideLayout = useStore((s) => s.setWideLayout)
  const setView = useStore((s) => s.setView)
  const openProject = useStore((s) => s.openProject)
  const { t } = useT()

  const fr = lang === "fr"
  const s = snap.settings
  const system = useMemo(() => withSpec(snap.system, s), [snap.system, s])
  const gpu = mainGpu(system)
  const recMode = useMemo(() => recommendedMode(system), [system])
  const all = useMemo(() => allProjects(snap), [snap])
  const installedBuilds = useMemo(() => all.filter((p) => p.installed), [all])
  const targetSaveRepo = useMemo(
    () => installedBuilds.find((p) => p.repo === snap.selected)?.repo ?? installedBuilds[0]?.repo ?? null,
    [installedBuilds, snap.selected],
  )

  const [step, setStep] = useState<Step>(0)
  const [buildTab, setBuildTab] = useState<BuildTab>("catalog")
  const [link, setLink] = useState("")
  const [offer, setOffer] = useState<Extract<LinkProbe, { kind: "download" }> | null>(null)
  const [pickedFile, setPickedFile] = useState<number | null>(null)
  const [checkingLink, setCheckingLink] = useState(false)
  const [linkError, setLinkError] = useState<string | null>(null)

  const [scanPath, setScanPath] = useState("")
  const [scanning, setScanning] = useState(false)
  const [detected, setDetected] = useState<DetectedLocalProject[] | null>(null)
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set())
  const [xboxFolder, setXboxFolder] = useState<string | null>(null)
  const [bundledSaves, setBundledSaves] = useState<{ id: string; label: string; bytes: number }[]>([])
  const [pickedBundled, setPickedBundled] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void run<{ id: string; label: string; bytes: number }[]>({ type: "bundled_saves_list" }).then((l) => {
      if (l?.length) {
        setBundledSaves(l)
        setPickedBundled(l[0].id)
      }
    })
  }, [])

  const isAmd = gpu?.vendor === "AMD"
  const suggestedCatalog = useMemo(() => {
    const candidates = all.filter((p) => !p.listing.nuked && matchesCard(p, system) !== false)
    return [...candidates]
      .sort((a, b) => {
        const repoA = a.repo.toLowerCase()
        const repoB = b.repo.toLowerCase()
        const amdBoostA = isAmd && (repoA.includes("larp-amd") || a.gpu.some((g) => g.toLowerCase().includes("amd"))) ? 1 : 0
        const amdBoostB = isAmd && (repoB.includes("larp-amd") || b.gpu.some((g) => g.toLowerCase().includes("amd"))) ? 1 : 0
        if (amdBoostA !== amdBoostB) return amdBoostB - amdBoostA
        const larpA = a.is_larp || a.launch_profile === "larp" || repoA.includes("larp") ? 1 : 0
        const larpB = b.is_larp || b.launch_profile === "larp" || repoB.includes("larp") ? 1 : 0
        if (larpA !== larpB) return larpB - larpA
        if (a.installed !== b.installed) return Number(b.installed) - Number(a.installed)
        if (a.verified !== b.verified) return Number(b.verified) - Number(a.verified)
        return (b.fps ?? 0) - (a.fps ?? 0)
      })
      .slice(0, 6)
  }, [all, isAmd, system])

  if (xboxFolder && targetSaveRepo) {
    return (
      <SaveImportDialog
        repo={targetSaveRepo}
        folder={xboxFolder}
        hasSave
        onBack={() => setXboxFolder(null)}
        onClose={() => {
          setXboxFolder(null)
          onClose()
        }}
      />
    )
  }

  const installCatalogProject = async (p: Project) => {
    if (p.kind === "git" && !s.trusted.includes(p.repo)) {
      await run({ type: "trust_project", repo: p.repo })
    }
    await run({ type: "install", repo: p.repo })
  }

  const submitLink = async () => {
    const raw = link.trim()
    if (!raw) return
    setLinkError(null)
    if (offer) {
      const f = pickedFile === null ? null : offer.files[pickedFile]
      if (!f) return
      await run({ type: "add_download", link: offer.link, file: f.key ?? f.name, name: offer.name }, f.name)
      setOffer(null)
      setLink("")
      return
    }
    setCheckingLink(true)
    try {
      const found = await probeLink(raw)
      if (found.kind === "download") {
        setOffer(found)
        setPickedFile(found.chosen)
      } else {
        await run({ type: "add_repo_link", link: raw }, t.addToLibrary)
        setLink("")
      }
    } catch (e) {
      setLinkError(String(e))
    } finally {
      setCheckingLink(false)
    }
  }

  const scanFolder = async (folder: string) => {
    const clean = folder.trim()
    if (!clean) return
    setScanning(true)
    setLinkError(null)
    try {
      const items = await act<DetectedLocalProject[]>({ type: "scan_local_folder", path: clean })
      setDetected(items)
      setSelectedPaths(new Set(items.filter((i) => !i.already_added).map((i) => i.path)))
    } catch (e) {
      setLinkError(String(e))
      setDetected(null)
    } finally {
      setScanning(false)
    }
  }

  const exportConfig = () => {
    const payload = {
      version: 1,
      uiMode,
      graphics: s.graphics,
      launch_args: s.launch_args,
      extra_env: s.extra_env,
      ingame_bar: Boolean(s.ingame_bar),
      save_protection: Boolean(s.save_protection),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "launchervi-config.json"
    a.click()
    URL.revokeObjectURL(url)
    toast.success(fr ? "Configuration exportée (launchervi-config.json)." : "Configuration exported (launchervi-config.json).")
  }

  const importConfig = async (file: File) => {
    try {
      const data = JSON.parse(await file.text()) as {
        uiMode?: UiMode
        graphics?: Graphics
        launch_args?: string
        extra_env?: string
        ingame_bar?: boolean
        save_protection?: boolean
      }
      if (data.uiMode === "simple" || data.uiMode === "advanced") setUiMode(data.uiMode)
      if (data.graphics) await run({ type: "set_default_graphics", graphics: data.graphics })
      await run({
        type: "set_settings",
        patch: {
          ...(typeof data.launch_args === "string" ? { launch_args: data.launch_args } : {}),
          ...(typeof data.extra_env === "string" ? { extra_env: data.extra_env } : {}),
          ...(typeof data.ingame_bar === "boolean" ? { ingame_bar: data.ingame_bar } : {}),
        },
      })
      if (typeof data.save_protection === "boolean") {
        await run({ type: "set_save_protection", enabled: data.save_protection })
      }
      toast.success(fr ? "Configuration importée." : "Configuration imported.")
    } catch (e) {
      toast.error(String(e))
    }
  }

  const steps = fr
    ? ["Jeu & PC", "Build", "Dépendances", "Options & Saves"]
    : ["Game & PC", "Build", "Dependencies", "Options & Saves"]

  const finishAndOpen = () => {
    const target = installedBuilds.find((p) => p.repo === snap.selected) ?? installedBuilds[0]
    onClose()
    if (target) {
      if (uiMode === "advanced") openProject(target.repo)
      else setView("dashboard")
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      eyebrow={snap.brand.name}
      title={fr ? "Configuration rapide" : "Quick setup"}
      description={
        fr
          ? "Configurez l'essentiel en quelques clics : jeu, profil matériel, build de départ et sauvegardes."
          : "Configure the essentials in a few clicks: game folder, hardware preset, starter build and saves."
      }
      className="w-[min(680px,calc(100vw-48px))]"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button variant="ghost" disabled={step === 0} onClick={() => setStep((cur) => Math.max(0, cur - 1) as Step)}>
            {fr ? "Précédent" : "Back"}
          </Button>
          <div className="flex items-center gap-2">
            {step < 3 ? (
              <Button variant="primary" onClick={() => setStep((cur) => Math.min(3, cur + 1) as Step)}>
                {fr ? "Suivant" : "Next"}
              </Button>
            ) : (
              <>
                <Button variant="secondary" onClick={onClose}>
                  {fr ? "Terminer" : "Finish"}
                </Button>
                {installedBuilds.length > 0 && (
                  <Button variant="primary" onClick={finishAndOpen}>
                    <Sparkles /> {fr ? "Terminer et ouvrir le build" : "Finish & open build"}
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-4 gap-1.5">
          {steps.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx as Step)}
              className={cn(
                "cursor-pointer rounded-md border px-2.5 py-1.5 text-center text-caption font-medium transition-colors",
                step === idx
                  ? "border-accent/50 bg-accent-soft text-accent-fg"
                  : idx < step
                    ? "border-ok/30 bg-ok/10 text-ok"
                    : "border-line bg-fill-1 text-fg-3 hover:text-fg",
              )}
            >
              {idx + 1}. {label}
            </button>
          ))}
        </div>

        {step === 0 && (
          <div className="space-y-4">
            <div className="rounded-lg border border-line bg-fill-1 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-body font-medium text-fg">{fr ? "Dossier du jeu (game_scarlett_master.exe)" : "Game folder (game_scarlett_master.exe)"}</p>
                  <p className="text-caption text-fg-3 break-all">
                    {snap.files.ok
                      ? `${s.game_dir} · ${fr ? "Prêt" : "Ready"}`
                      : snap.files.chosen
                        ? `${s.game_dir} · ${fr ? "Fichiers manquants" : "Missing files"}`
                        : fr
                          ? "Aucun dossier sélectionné"
                          : "No folder selected"}
                  </p>
                </div>
                {snap.files.ok && <CheckCircle2 className="size-5 shrink-0 text-ok" />}
              </div>
              {bundledSaves.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-fill-1 p-3">
                <span className="text-caption font-medium text-fg-2">{fr ? "Sauvegarde de chapitre :" : "Chapter save:"}</span>
                <Select
                  label="Chapter save"
                  value={pickedBundled}
                  onChange={setPickedBundled}
                  options={bundledSaves.map((bs) => ({ value: bs.id, label: bs.label }))}
                  className="h-8 min-w-[200px] flex-1"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!pickedBundled}
                  onClick={async () => {
                    const name = await run<string>({ type: "import_bundled_save", id: pickedBundled })
                    if (name) toast.success(name)
                  }}
                >
                  <Download /> {fr ? "Importer" : "Import"}
                </Button>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" disabled={snap.files.searching} onClick={() => void run({ type: "find_game_files" })}>
                  {snap.files.searching ? <Spinner /> : <Search />} {fr ? "Rechercher automatiquement" : "Auto-detect"}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    const d = await pickFolder(t.chooseGameFolder)
                    if (d) void run({ type: "set_game_dir", path: d })
                  }}
                >
                  <FolderOpen /> {t.browse}
                </Button>
              </div>
            </div>

            <div className="rounded-lg border border-line bg-fill-1 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-body font-medium text-fg">{fr ? "Profil PC détecté" : "Detected PC profile"}</p>
                  <p className="text-caption text-fg-3">
                    {[
                      gpu ? `${gpu.name}${gpu.vram_gb ? ` (${gpu.vram_gb} GB)` : ""}` : "GPU ?",
                      system?.ram_gb ? `${system.ram_gb} GB RAM` : null,
                      system?.commit_limit_gb ? `Commit ${system.commit_limit_gb.toFixed(0)} GB` : null,
                      system?.graphics?.mesh_shaders === true ? "Mesh Shaders OK" : system?.graphics?.mesh_shaders === false ? "No Mesh Shaders" : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => void run({ type: "set_default_graphics", graphics: withMode(s.graphics, recMode) }, `${modeLabel(recMode)}`)}
                >
                  <Sparkles /> {fr ? `Appliquer (${modeLabel(recMode)})` : `Apply (${modeLabel(recMode)})`}
                </Button>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
                <div>
                  <p className="text-body font-medium text-fg">{t.uiModeLabel}</p>
                  <p className="text-caption text-fg-3">{t.uiModeHint}</p>
                </div>
                <Segmented
                  label={t.uiModeLabel}
                  size="sm"
                  value={uiMode}
                  options={[
                    { value: "simple", label: t.uiModeSimple },
                    { value: "advanced", label: t.uiModeAdvanced },
                  ]}
                  onChange={(v) => setUiMode(v as UiMode)}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                <div className="flex items-center gap-2">
                  <span className="text-caption text-fg-2">{fr ? "Échelle :" : "Scale:"}</span>
                  <Select
                    label="UI Scale"
                    value={String(uiScale)}
                    onChange={(v) => setUiScale(Number(v))}
                    options={[
                      { value: "0.85", label: "85%" },
                      { value: "0.9", label: "90%" },
                      { value: "1", label: "100%" },
                      { value: "1.1", label: "110%" },
                      { value: "1.25", label: "125%" },
                    ]}
                    className="h-8 w-24"
                  />
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-caption text-fg-2">
                  <span>{fr ? "Grand écran (Ultrawide)" : "Wide display"}</span>
                  <Switch checked={wideLayout} onCheckedChange={setWideLayout} aria-label="Wide display" />
                </label>
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <Segmented
              label="Build source"
              size="sm"
              value={buildTab}
              options={[
                { value: "catalog", label: fr ? "Catalogue" : "Catalog" },
                { value: "link", label: fr ? "Lien / ZIP" : "Link / ZIP" },
                { value: "local", label: fr ? "Dossier local" : "Local folder" },
              ]}
              onChange={(v) => setBuildTab(v as BuildTab)}
            />

            {buildTab === "catalog" && (
              <div className="space-y-2">
                {isAmd && !all.some((p) => p.repo.toLowerCase().includes("larp-amd")) && (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-accent/30 bg-accent-soft/40 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-body font-medium text-fg">larp-amd (iceboerg00/larp-amd)</p>
                      <p className="text-caption text-fg-3">{fr ? "Recommandé pour GPU AMD Radeon (RX 6000/7000/9000)" : "Recommended for AMD Radeon GPUs"}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => void run({ type: "add_repo_link", link: "https://github.com/iceboerg00/larp-amd" })}
                    >
                      <Plus /> {fr ? "Ajouter" : "Add"}
                    </Button>
                  </div>
                )}
                <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {suggestedCatalog.map((p) => (
                  <div key={p.repo} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-fill-1 px-3.5 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-body font-medium text-fg">{p.name}</p>
                      <p className="truncate text-caption text-fg-3">
                        {[p.gpu.join("/"), p.fps ? `${Math.round(p.fps)} fps` : null, p.verified ? t.verified : null].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    {p.installed ? (
                      <span className="inline-flex items-center gap-1 text-caption font-medium text-ok">
                        <Check className="size-3.5" /> {t.installed}
                      </span>
                    ) : (
                      <Button size="sm" variant="primary" disabled={snap.job.running} onClick={() => void installCatalogProject(p)}>
                        <Download /> {t.install}
                      </Button>
                    )}
                  </div>
                ))}
                </div>
              </div>
            )}

            {buildTab === "link" && (
              <div className="space-y-3 rounded-lg border border-line bg-fill-1 p-4">
                {bundledSaves.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-fill-1 p-3">
                <span className="text-caption font-medium text-fg-2">{fr ? "Sauvegarde de chapitre :" : "Chapter save:"}</span>
                <Select
                  label="Chapter save"
                  value={pickedBundled}
                  onChange={setPickedBundled}
                  options={bundledSaves.map((bs) => ({ value: bs.id, label: bs.label }))}
                  className="h-8 min-w-[200px] flex-1"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!pickedBundled}
                  onClick={async () => {
                    const name = await run<string>({ type: "import_bundled_save", id: pickedBundled })
                    if (name) toast.success(name)
                  }}
                >
                  <Download /> {fr ? "Importer" : "Import"}
                </Button>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
                  <Input
                    value={link}
                    onChange={(e) => {
                      setLink(e.target.value)
                      setOffer(null)
                      setLinkError(null)
                    }}
                    placeholder="https://github.com/gamingwithhomie/larp/releases/latest"
                    className="min-w-[240px] flex-1 font-mono text-caption"
                  />
                  <Button size="sm" variant="primary" disabled={!link.trim() || checkingLink || snap.job.running} onClick={() => void submitLink()}>
                    {checkingLink ? <Spinner /> : <Link2 />} {offer ? (fr ? "Télécharger" : "Download") : fr ? "Ajouter" : "Add"}
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLink("https://github.com/gamingwithhomie/larp/releases/latest")
                      setOffer(null)
                    }}
                    className="cursor-pointer rounded border border-line bg-fill-2 px-2 py-1 font-mono text-[11px] text-fg-2 hover:text-fg"
                  >
                    + Larp (Latest release)
                  </button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={snap.job.running}
                    onClick={async () => {
                      const path = await pickFile("Import a build ZIP", [{ name: "Build ZIP", extensions: ["zip"] }])
                      if (path) await run({ type: "import_build_zip", path })
                    }}
                  >
                    <FileArchive /> {fr ? "Importer un -FULL.zip" : "Import -FULL.zip"}
                  </Button>
                </div>
                {offer && (
                  <div className="max-h-36 space-y-1 overflow-y-auto pt-1">
                    {offer.files.map((f, idx) => (
                      <button
                        key={f.name}
                        type="button"
                        onClick={() => setPickedFile(idx)}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between rounded border px-2.5 py-1.5 text-left text-caption",
                          pickedFile === idx ? "border-accent bg-accent-soft text-fg" : "border-line bg-fill-2 text-fg-2",
                        )}
                      >
                        <span className="truncate font-mono">{f.name}</span>
                        {pickedFile === idx && <Check className="size-3.5 text-accent-fg" />}
                      </button>
                    ))}
                  </div>
                )}
                {linkError && <p className="text-caption text-bad">{linkError}</p>}
              </div>
            )}

            {buildTab === "local" && (
              <div className="space-y-3 rounded-lg border border-line bg-fill-1 p-4">
                <div className="flex gap-2">
                  <Input
                    value={scanPath}
                    onChange={(e) => setScanPath(e.target.value)}
                    placeholder="C:\\Games\\Larp"
                    className="flex-1 font-mono text-caption"
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      const d = await pickFolder(t.chooseFolderBtn)
                      if (d) {
                        setScanPath(d)
                        void scanFolder(d)
                      }
                    }}
                  >
                    <FolderOpen />
                  </Button>
                  <Button size="sm" variant="secondary" disabled={!scanPath.trim() || scanning} onClick={() => void scanFolder(scanPath)}>
                    {scanning ? <Spinner /> : <FolderSearch />} {fr ? "Scanner" : "Scan"}
                  </Button>
                </div>
                {detected && (
                  <div className="max-h-40 space-y-1 overflow-y-auto">
                    {detected.map((d) => (
                      <label key={d.path} className="flex cursor-pointer items-center gap-2 rounded border border-line bg-fill-2 px-2.5 py-1.5 text-caption">
                        <input
                          type="checkbox"
                          disabled={d.already_added}
                          checked={selectedPaths.has(d.path)}
                          onChange={(e) => {
                            const next = new Set(selectedPaths)
                            if (e.target.checked) next.add(d.path)
                            else next.delete(d.path)
                            setSelectedPaths(next)
                          }}
                        />
                        <span className="min-w-0 flex-1 truncate font-medium text-fg">{d.name}</span>
                        <span className="text-fg-3">{d.already_added ? (fr ? "Déjà ajouté" : "Added") : d.gpu.join("/")}</span>
                      </label>
                    ))}
                    {selectedPaths.size > 0 && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={async () => {
                          const items = detected
                            .filter((d) => selectedPaths.has(d.path) && !d.already_added)
                            .map((d) => ({ name: d.name, kind: d.kind, path: d.path, gpu: d.gpu, home_url: d.home_url, summary: d.summary }))
                          const count = await run<number>({ type: "import_local_projects", items })
                          if (count) toast.success(`${count} ${t.detectedCount}`)
                        }}
                      >
                        <Plus /> {t.importSelected} ({selectedPaths.size})
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="rounded-lg border border-line bg-fill-1 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-body font-medium text-fg">{t.buildToolsTitle}</p>
                  <p className="text-caption text-fg-3">
                    {!snap.tools
                      ? t.checking
                      : snap.tools.ready
                        ? t.allReady
                        : `${t.missingTools} ${snap.tools.missing.join(", ")}`}
                  </p>
                </div>
                {snap.tools && !snap.tools.ready ? (
                  <Button size="sm" variant="primary" disabled={snap.job.running} onClick={() => void run({ type: "install_tools" })}>
                    {t.installMissingTools}
                  </Button>
                ) : (
                  snap.tools?.ready && <CheckCircle2 className="size-5 shrink-0 text-ok" />
                )}
              </div>
            </div>

            {snap.brand.platform !== "macos" && (gpu?.vendor === "NVIDIA" || !gpu) && (
              <div className="rounded-lg border border-line bg-fill-1 p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-body font-medium text-fg">NVIDIA Streamline / DLSS</p>
                  <p className="text-caption text-fg-3">{s.nvidia.status ?? (s.nvidia.ready ? (fr ? "Prêt" : "Ready") : s.nvidia.dir)}</p>
                </div>
                {s.nvidia.ready ? (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-ok/15 px-2.5 py-1 text-caption font-medium text-ok">
                      <CheckCircle2 className="size-3.5" /> {fr ? "Installé" : "Installed"}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={s.nvidia.busy}
                      title={fr ? "Retélécharger" : "Re-download"}
                      onClick={() => void run({ type: "get_nvidia_files" })}
                    >
                      {s.nvidia.busy ? <Spinner /> : <RefreshCw />}
                    </Button>
                  </div>
                ) : (
                  <Button size="sm" variant="primary" disabled={s.nvidia.busy} onClick={() => void run({ type: "get_nvidia_files" })}>
                    {s.nvidia.busy ? <Spinner /> : <Download />} {fr ? "Télécharger DLSS" : "Download DLSS"}
                  </Button>
                )}
              </div>
            )}

            {(isAmd || !gpu) && (
              <div className="rounded-lg border border-line bg-fill-1 p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-body font-medium text-fg">AMD FidelityFX / FSR DLL</p>
                  <p className="truncate text-caption text-fg-3">{s.fsr_dll ?? (fr ? "Optionnel — choisir amd_fidelityfx_dx12.dll si besoin" : "Optional — pick amd_fidelityfx_dx12.dll if needed")}</p>
                </div>
                {s.fsr_dll ? (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-ok/15 px-2.5 py-1 text-caption font-medium text-ok">
                      <CheckCircle2 className="size-3.5" /> {fr ? "Installé" : "Installed"}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        const path = await pickFile("FSR DLL", [{ name: "DLL", extensions: ["dll"] }])
                        if (path) void run({ type: "set_fsr_dll", path })
                      }}
                    >
                      <RefreshCw />
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      const path = await pickFile("FSR DLL", [{ name: "DLL", extensions: ["dll"] }])
                      if (path) void run({ type: "set_fsr_dll", path })
                    }}
                  >
                    <FolderOpen /> {fr ? "Choisir DLL" : "Pick DLL"}
                  </Button>
                )}
              </div>
            )}

            {snap.brand.platform === "linux" && <LinuxRunnerGroup runner={s.mac_runner} />}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="divide-y divide-line rounded-lg border border-line bg-fill-1">
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="text-body font-medium text-fg">{fr ? "Barre en jeu (Ctrl+Shift+H)" : "In-game bar (Ctrl+Shift+H)"}</p>
                  <p className="text-caption text-fg-3">{fr ? "Affiche le temps de jeu et Stop par-dessus le jeu." : "Shows playtime and Stop above the game."}</p>
                </div>
                <Switch
                  checked={Boolean(s.ingame_bar)}
                  onCheckedChange={(v) => void run({ type: "set_settings", patch: { ingame_bar: v } })}
                  aria-label="In-game bar"
                />
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="text-body font-medium text-fg">{t.saveProtectionLabel}</p>
                  <p className="text-caption text-fg-3">{t.saveProtectionHint}</p>
                </div>
                <Switch
                  checked={s.save_protection}
                  onCheckedChange={(v) => void run({ type: "set_save_protection", enabled: v })}
                  aria-label={t.saveProtectionLabel}
                />
              </div>
            </div>

            {bundledSaves.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-fill-1 p-3">
                <span className="text-caption font-medium text-fg-2">{fr ? "Sauvegarde de chapitre :" : "Chapter save:"}</span>
                <Select
                  label="Chapter save"
                  value={pickedBundled}
                  onChange={setPickedBundled}
                  options={bundledSaves.map((bs) => ({ value: bs.id, label: bs.label }))}
                  className="h-8 min-w-[200px] flex-1"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!pickedBundled}
                  onClick={async () => {
                    const name = await run<string>({ type: "import_bundled_save", id: pickedBundled })
                    if (name) toast.success(name)
                  }}
                >
                  <Download /> {fr ? "Importer" : "Import"}
                </Button>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {targetSaveRepo && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    const folder = await chooseXboxFolder()
                    if (folder) setXboxFolder(folder)
                  }}
                >
                  <Download /> {fr ? "Importer sauvegarde Xbox" : "Import Xbox save"}
                </Button>
              )}
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => {
                  const path = await pickFile("Import a save ZIP", [{ name: "Save ZIP", extensions: ["zip"] }])
                  if (path) {
                    const name = await run<string>({ type: "import_save_zip", path })
                    if (name) toast.success(name)
                  }
                }}
              >
                <FileArchive /> {fr ? "Importer sauvegarde ZIP" : "Import save ZIP"}
              </Button>
              <Button size="sm" variant="ghost" onClick={exportConfig}>
                <Download /> {fr ? "Exporter config (.json)" : "Export config (.json)"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => fileInputRef.current?.click()}>
                <Upload /> {fr ? "Importer config (.json)" : "Import config (.json)"}
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void importConfig(f)
                  e.target.value = ""
                }}
              />
            </div>
          </div>
        )}
      </div>
    </Dialog>
  )
}
