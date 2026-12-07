import { Fragment, useCallback, useEffect, useRef, useState } from "react"
import { CheckCircle2, Download, ExternalLink, FolderOpen, RefreshCw, Search, Sparkles, Star, Upload, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Select } from "@/components/ui/select"
import { Segmented } from "@/components/ui/segmented"
import { Group, Row } from "@/components/ui/group"
import { Input, Textarea } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { GraphicsGroups, RuntimeGroup } from "@/features/library/graphics-tab"
import { NeverAskShareRow } from "@/features/bench/never-ask-row"
import { IngameBarRow } from "@/features/overlay/settings-row"
import { BackdropPicker } from "@/features/settings/backdrop-picker"
import { ControllerKeysGroup } from "@/features/settings/controller-keys"
import { DeveloperGroups } from "@/features/settings/developer"
import { LinuxRunnerGroup, MacRunnerGroup } from "@/features/settings/mac-runner"
import { ModsGroups } from "@/features/settings/mods"
import { useSettingsSection } from "@/features/settings/sections"
import { LanguageSelect } from "@/features/shared/language-select"
import { useT as useT221 } from "@/i18n"
import { openUrl, pickFile, pickFolder } from "@/lib/api"
import { exportFullProfile, importFullProfile, useProfileExportProps } from "@/lib/profile"
import { useDraft } from "@/lib/hooks"
import { useT } from "@/lib/i18n"
import { pawsUnlocked, setTheme, THEMES, type Theme, useTheme } from "@/lib/theme"
import { run, type UiMode, useStore } from "@/lib/store"
import type { StorageView } from "@/lib/types"
import { cn } from "@/lib/utils"

type Section = "general" | "appearance" | "game" | "graphics" | "launch" | "network" | "mods" | "storage" | "developer" | "about"

export function SettingsView() {
  const snap = useStore((s) => s.snap)!
  const screenshot = useStore((s) => s.screenshot)
  const setScreenshot = useStore((s) => s.setScreenshot)
  const uiMode = useStore((s) => s.uiMode)
  const setUiMode = useStore((s) => s.setUiMode)
  const uiScale = useStore((s) => s.uiScale)
  const setUiScale = useStore((s) => s.setUiScale)
  const wideLayout = useStore((s) => s.wideLayout)
  const setWideLayout = useStore((s) => s.setWideLayout)
  const { lang, t } = useT()
  const t221 = useT221()
  const activeSection = useSettingsSection((x) => x.active)
  const setActiveSection = useSettingsSection((x) => x.setActive)
  const section: Section =
    activeSection === "general" ||
    activeSection === "appearance" ||
    activeSection === "game" ||
    activeSection === "graphics" ||
    activeSection === "launch" ||
    activeSection === "network" ||
    activeSection === "mods" ||
    activeSection === "storage" ||
    activeSection === "developer" ||
    activeSection === "about"
      ? activeSection
      : activeSection === "background"
        ? "appearance"
        : activeSection === "controller"
          ? "network"
          : "general"
  const setSection = (next: Section) => setActiveSection(next)
  const s = snap.settings
  const theme = useTheme()
  const looks = [
    ...THEMES.map((th) => ({ value: th.id as string, label: th.label })),
    ...(pawsUnlocked() || theme === "paws" ? [{ value: "paws", label: "Paws" }] : []),
  ]
  const [gameDir, setGameDir] = useDraft(s.game_dir, (v) => void run({ type: "set_game_dir", path: v }), 600)
  const [args, setArgs] = useDraft(s.launch_args, (v) => void run({ type: "set_settings", patch: { launch_args: v } }))
  const [env, setEnv] = useDraft(s.extra_env, (v) => void run({ type: "set_settings", patch: { extra_env: v } }))
  const [ramSpec, setRamSpec] = useState(s.spec_ram_gb != null ? String(s.spec_ram_gb) : "")
  const [vramSpec, setVramSpec] = useState(s.spec_vram_gb != null ? String(s.spec_vram_gb) : "")
  const profileFileRef = useRef<HTMLInputElement | null>(null)
  const profileExportProps = useProfileExportProps(lang === "fr")
  const busy = snap.job.running

  const sections: { id: Section; label: string }[] = [
    { id: "general", label: t.settingsGeneral },
    { id: "appearance", label: t.appearance },
    { id: "game", label: t.gameFilesTitle },
    { id: "graphics", label: t.defaultGraphics },
    { id: "launch", label: t.shadersLaunch },
    { id: "network", label: t.settingsNetwork },
    ...(s.mods ? [{ id: "mods" as const, label: t.settingsMods }] : []),
    { id: "storage", label: t.storageSection },
    { id: "developer", label: t221("settings.developer.title") },
    { id: "about", label: t.settingsAbout },
  ]

  return (
    <div className="flex h-full min-h-0">
      <aside className="flex w-56 shrink-0 flex-col border-r border-line bg-bg-1/40 px-3 py-6">
        <p className="mb-3 px-3 text-caption font-semibold uppercase tracking-wider text-fg-3">{t.settingsTitle}</p>
        <nav className="flex-1 space-y-0.5 overflow-y-auto">
          {sections.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={cn(
                "flex w-full cursor-pointer items-center rounded-lg px-3 py-2 text-left text-body transition-colors",
                section === item.id ? "bg-fill-2 font-medium text-fg" : "text-fg-3 hover:bg-fill-1 hover:text-fg-2",
              )}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <p className="mt-4 px-3 text-caption text-fg-4">{snap.brand.name} v{snap.version}</p>
      </aside>

      <div className="min-w-0 flex-1 overflow-y-auto px-10 py-6 pb-16">
        <div className="mx-auto max-w-[760px] space-y-8">
          {section === "general" && (
            <>
              <Group title={t.settingsGeneral}>
                <Row
                  label={lang === "fr" ? "Configuration rapide" : "Quick setup"}
                  hint={
                    lang === "fr"
                      ? "Assistant guidé : dossier du jeu, profil PC, build de départ, dépendances et sauvegardes."
                      : "Guided wizard: game folder, PC preset, starter build, dependencies and saves."
                  }
                >
                  <Button size="sm" variant="primary" onClick={() => useStore.getState().open({ kind: "quickSetup" })}>
                    <Sparkles /> {lang === "fr" ? "Lancer l'assistant" : "Open wizard"}
                  </Button>
                </Row>
              </Group>

              <Group title={t.privacy}>
                <Row label={t.screenshotMode} hint={t.screenshotHint}>
                  <Switch checked={screenshot} onCheckedChange={setScreenshot} aria-label={t.screenshotMode} />
                </Row>
                <Row label={t.showNukedLabel} hint={t.showNukedHint}>
                  <Switch
                    checked={s.show_nuked}
                    onCheckedChange={(v) => void run({ type: "set_list_options", show_nuked: v, sort: s.list_sort, tier: s.list_tier })}
                    aria-label={t.showNukedLabel}
                  />
                </Row>
                <Row label={t.showHiddenLabel} hint={t.showHiddenHint}>
                  <Switch
                    checked={Boolean(s.show_hidden)}
                    onCheckedChange={(v) => void run({ type: "set_show_hidden", value: v })}
                    aria-label={t.showHiddenLabel}
                  />
                </Row>
                <Row label={t.includeExact60Label} hint={t.includeExact60Hint}>
                  <Switch
                    checked={s.include_exact_60_fps}
                    onCheckedChange={(include) => void run({ type: "set_include_exact_60_fps", include })}
                    aria-label={t.includeExact60Label}
                  />
                </Row>
                <NeverAskShareRow />
                <Row
                  label={lang === "fr" ? "Profil LauncherVI" : "LauncherVI profile"}
                  hint={
                    lang === "fr"
                      ? "Exporte ou restaure en 1 fichier vos builds locaux, settings_path, switches LARP_*/DARNER_* et réglages d'apparence."
                      : "Export or restore local builds, settings_path, LARP_*/DARNER_* switches, and appearance settings in 1 file."
                  }
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={() => exportFullProfile(snap, profileExportProps)}>
                      <Download /> {lang === "fr" ? "Exporter" : "Export"}
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => profileFileRef.current?.click()}>
                      <Upload /> {lang === "fr" ? "Importer" : "Import"}
                    </Button>
                    <input
                      ref={profileFileRef}
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) void importFullProfile(f, lang === "fr")
                        e.target.value = ""
                      }}
                    />
                  </div>
                </Row>
              </Group>

              <Group title={t.pcSpecTitle} description={t.pcSpecHint}>
                <Row label={t.specRamLabel}>
                  <Input
                    value={ramSpec}
                    onChange={(e) => setRamSpec(e.target.value)}
                    placeholder={snap.system?.ram_gb != null ? String(Math.round(snap.system.ram_gb)) : "32"}
                    className="w-24 font-mono text-caption"
                    aria-label={t.specRamLabel}
                  />
                </Row>
                <Row label={t.specVramLabel}>
                  <div className="flex items-center gap-2">
                    <Input
                      value={vramSpec}
                      onChange={(e) => setVramSpec(e.target.value)}
                      placeholder={snap.system?.gpus[0]?.vram_gb != null ? String(snap.system.gpus[0].vram_gb) : "16"}
                      className="w-24 font-mono text-caption"
                      aria-label={t.specVramLabel}
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const r = ramSpec.trim() ? Number(ramSpec.trim()) : null
                        const v = vramSpec.trim() ? Number(vramSpec.trim()) : null
                        void run({
                          type: "set_spec",
                          ram_gb: r != null && Number.isFinite(r) && r > 0 ? r : null,
                          vram_gb: v != null && Number.isFinite(v) && v > 0 ? v : null,
                        })
                      }}
                    >
                      {t.specSaveBtn}
                    </Button>
                  </div>
                </Row>
              </Group>
            </>
          )}

          {section === "appearance" && (
            <>
              <Group title={t.appearance} description={t.appearanceDesc}>
                <Row label={t.uiModeLabel} hint={t.uiModeHint}>
                  <Segmented
                    label={t.uiModeLabel}
                    size="sm"
                    value={uiMode}
                    options={[
                      { value: "simple", label: t.uiModeSimple },
                      { value: "minimalist", label: "Minimalist" },
                      { value: "advanced", label: t.uiModeAdvanced },
                    ]}
                    onChange={(v) => setUiMode(v as UiMode)}
                  />
                </Row>
                <Row stacked label={t.look} hint={t.lookHint}>
                  <div className="flex flex-wrap gap-1.5">
                    {looks.map((look) => {
                      const active = theme === look.value
                      return (
                        <button
                          key={look.value}
                          type="button"
                          onClick={() => setTheme(look.value as Theme)}
                          className={cn(
                            "h-8 cursor-pointer rounded-lg border px-3 text-secondary font-medium transition-colors",
                            active
                              ? "border-accent/50 bg-accent-soft text-accent-fg"
                              : "border-line bg-fill-1 text-fg-2 hover:border-line-2 hover:text-fg",
                          )}
                        >
                          {look.label}
                        </button>
                      )
                    })}
                  </div>
                </Row>
                <Row label={t221("settings.language.label")} hint={t.languageHint}>
                  <LanguageSelect />
                </Row>
                <Row
                  label={lang === "fr" ? "Échelle de l'interface" : "Interface scale"}
                  hint={lang === "fr" ? "Agrandit ou réduit la taille globale de l'interface." : "Scales the overall UI size up or down."}
                >
                  <Select
                    label={lang === "fr" ? "Échelle de l'interface" : "Interface scale"}
                    value={String(uiScale)}
                    onChange={(v) => setUiScale(Number(v))}
                    options={[
                      { value: "0.85", label: "85%" },
                      { value: "0.9", label: "90%" },
                      { value: "1", label: lang === "fr" ? "100% (Défaut)" : "100% (Default)" },
                      { value: "1.1", label: "110%" },
                      { value: "1.25", label: "125%" },
                    ]}
                    className="h-8 w-40"
                  />
                </Row>
                <Row
                  label={lang === "fr" ? "Mode grand écran (Ultrawide / 4K)" : "Wide display mode (Ultrawide / 4K)"}
                  hint={lang === "fr" ? "Élargit les vues sur les écrans larges (21:9, 32:9, 4K)." : "Expands page containers on wide and high-resolution displays."}
                >
                  <Switch
                    checked={wideLayout}
                    onCheckedChange={setWideLayout}
                    aria-label={lang === "fr" ? "Mode grand écran" : "Wide display mode"}
                  />
                </Row>
              </Group>
              <Group title={t221("settings.appearance.background")}>
                <BackdropPicker />
                {!screenshot && (
                  <Row
                    label={t.backgroundPictures}
                    hint={`${t.backgroundPicturesHint} (${snap.backgrounds.length})`}
                  >
                    <Button size="sm" variant="ghost" onClick={() => void run({ type: "open", what: "backgrounds" })}>
                      <FolderOpen /> {t.openFolder}
                    </Button>
                  </Row>
                )}
              </Group>
            </>
          )}

          {section === "game" && (
            screenshot ? <p className="text-body text-fg-3">{t.hiddenInScreenshot}</p> : (
              <>
                <Group title={t.gameFilesTitle} description={t.gameFilesDesc}>
                  <Row stacked label={t.folderLabel}>
                    <Input value={gameDir} onChange={(e) => setGameDir(e.target.value)} placeholder={t.chooseGameFolder} className="font-mono text-secondary" aria-label={t.gameFilesTitle} />
                    <Button size="md" onClick={async () => { const d = await pickFolder(t.chooseGameFolder); if (d) void run({ type: "set_game_dir", path: d }) }}>
                      <FolderOpen /> {t.browse}
                    </Button>
                    <Button size="md" variant="ghost" disabled={snap.files.searching} onClick={() => void run({ type: "find_game_files" })}>
                      {snap.files.searching ? <Spinner /> : <Search />} {snap.files.searching ? t.scanning : t.find}
                    </Button>
                    {s.game_dir && (
                      <Button size="md" variant="secondary" onClick={() => void run({ type: "open", what: "game_dir" })}>
                        <FolderOpen /> {t.openFolder}
                      </Button>
                    )}
                  </Row>
                  <Row label={t.statusLabel} hint={snap.files.find_error ?? undefined}>
                    <FilesStatus />
                  </Row>
                </Group>

                <Group title={t.buildToolsTitle} description={t.buildToolsDesc}>
                  <Row
                    label={!snap.tools ? t.checking : snap.tools.ready ? t.allReady : `${t.missingTools} ${snap.tools.missing.join(", ")}`}
                  >
                    {snap.tools && !snap.tools.ready && (
                      <Button size="sm" variant="primary" disabled={busy} onClick={() => void run({ type: "install_tools" })}>
                        {t.installMissingTools}
                      </Button>
                    )}
                    {snap.tools?.ready && <Dot ok />}
                  </Row>
                  {snap.tools && (
                    <div className="flex flex-wrap gap-2 px-4 py-3">
                      {[
                        { name: "Git", ok: snap.tools.git },
                        { name: "Rust (Cargo)", ok: snap.tools.cargo },
                        { name: "C++ Build Tools (MSVC)", ok: snap.tools.msvc },
                      ].map((tool) => (
                        <span
                          key={tool.name}
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-caption font-medium ${
                            tool.ok ? "border-ok/25 bg-ok/10 text-ok" : "border-bad/25 bg-bad/10 text-bad"
                          }`}
                        >
                          <Dot ok={Boolean(tool.ok)} /> {tool.name}
                        </span>
                      ))}
                    </div>
                  )}
                </Group>
              </>
            )
          )}

          {section === "graphics" && (
            <div className="space-y-6">
              <div className="px-1">
                <h2 className="font-display text-section font-semibold text-fg">{t.defaultGraphics}</h2>
                <p className="mt-0.5 text-secondary text-fg-3">{t.defaultGraphicsDesc}</p>
              </div>
              <GraphicsGroups graphics={s.graphics} onChange={(graphics) => void run({ type: "set_default_graphics", graphics })} />
              {[...snap.custom, ...snap.list.items].some((p) => p.launch_profile) && (
                <RuntimeGroup graphics={s.graphics} onChange={(graphics) => void run({ type: "set_default_graphics", graphics })} />
              )}
            </div>
          )}

          {section === "launch" && (
            screenshot ? <p className="text-body text-fg-3">{t.hiddenInScreenshot}</p> : (
              <Group title={t.shadersLaunch} description={t.shadersLaunchDesc}>
                <Row label={t.warmBeforePlay} hint={t.warmBeforePlayHint}>
                  <Switch checked={s.warm_before_play} onCheckedChange={(v) => void run({ type: "set_settings", patch: { warm_before_play: v } })} aria-label={t.warmBeforePlay} />
                </Row>
                <Row label={t.warmPipelines} hint={t.warmPipelinesHint}>
                  <Switch checked={s.warm_pipelines} onCheckedChange={(v) => void run({ type: "set_settings", patch: { warm_pipelines: v } })} aria-label={t.warmPipelines} />
                </Row>
                <Row label={t.autoPlayLabel} hint={t.autoPlayHint}>
                  <Switch checked={s.play_on_open || s.auto_play} onCheckedChange={(v) => void run({ type: "set_settings", patch: { play_on_open: v } })} aria-label={t.autoPlayLabel} />
                </Row>
                <IngameBarRow />
                <Row label={t221("settings.nvidia.title")} hint={s.nvidia.status ?? (s.nvidia.ready ? t221("settings.nvidia.ready") : s.nvidia.dir)}>
                  {s.nvidia.ready ? (
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-ok/15 px-2.5 py-1 text-caption font-medium text-ok">
                        <CheckCircle2 className="size-3.5" /> {lang === "fr" ? "Installé" : "Installed"}
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={s.nvidia.busy}
                        title={lang === "fr" ? "Retélécharger les fichiers NVIDIA" : "Re-download NVIDIA files"}
                        aria-label={lang === "fr" ? "Retélécharger les fichiers NVIDIA" : "Re-download NVIDIA files"}
                        onClick={() => void run({ type: "get_nvidia_files" })}
                      >
                        {s.nvidia.busy ? <Spinner /> : <RefreshCw />}
                      </Button>
                    </div>
                  ) : (
                    <Button size="sm" variant="secondary" disabled={s.nvidia.busy} onClick={() => void run({ type: "get_nvidia_files" })}>
                      {s.nvidia.busy ? <Spinner /> : null} {t221("settings.nvidia.get")}
                    </Button>
                  )}
                </Row>
                <Row label={t221("settings.fsr.title")} hint={s.fsr_dll ?? t221("settings.fsr.none")}>
                  {s.fsr_dll ? (
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-ok/15 px-2.5 py-1 text-caption font-medium text-ok">
                        <CheckCircle2 className="size-3.5" /> {lang === "fr" ? "Installé" : "Installed"}
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        title={lang === "fr" ? "Changer la DLL FSR" : "Change FSR DLL"}
                        aria-label={lang === "fr" ? "Changer la DLL FSR" : "Change FSR DLL"}
                        onClick={async () => {
                          const path = await pickFile(t221("settings.fsr.pickTitle"), [{ name: "DLL", extensions: ["dll"] }])
                          if (path) void run({ type: "set_fsr_dll", path })
                        }}
                      >
                        <RefreshCw />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        title={t221("settings.fsr.clear")}
                        aria-label={t221("settings.fsr.clear")}
                        onClick={() => void run({ type: "set_fsr_dll", path: null })}
                      >
                        <X />
                      </Button>
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      onClick={async () => {
                        const path = await pickFile(t221("settings.fsr.pickTitle"), [{ name: "DLL", extensions: ["dll"] }])
                        if (path) void run({ type: "set_fsr_dll", path })
                      }}
                    >
                      {t221("settings.fsr.choose")}
                    </Button>
                  )}
                </Row>
                <Row stacked label={t.defaultArgsLabel} hint={t.defaultArgsHint}>
                  <Input value={args} onChange={(e) => setArgs(e.target.value)} placeholder="--strict -- -title-argument" className="font-mono text-secondary" aria-label={t.defaultArgsLabel} />
                </Row>
                <Row stacked label={t.defaultSwitchesLabel} hint={t.defaultSwitchesHint}>
                  <Textarea value={env} onChange={(e) => setEnv(e.target.value)} placeholder="VICTORY_NAME=value" rows={3} className="font-mono text-secondary" aria-label={t.defaultSwitchesLabel} />
                </Row>
              </Group>
            )
          )}

          {section === "launch" && snap.brand.platform === "macos" && <MacRunnerGroup runner={s.mac_runner} />}
          {section === "launch" && snap.brand.platform === "linux" && <LinuxRunnerGroup runner={s.mac_runner} />}

          {section === "network" && (
            screenshot ? <p className="text-body text-fg-3">{t.hiddenInScreenshot}</p> : (
              <>
                <ControllerKeysGroup />
                {s.ps_pads.available && (
                  <Group title={t221("settings.psPads.title")}>
                    <Row label={t.psPadsLabel} hint={t.psPadsHint}>
                      <Switch
                        checked={s.ps_pads.on}
                        onCheckedChange={(on) => void run({ type: "set_ps_pads", on })}
                        aria-label={t.psPadsLabel}
                      />
                    </Row>
                  </Group>
                )}
              </>
            )
          )}

          {section === "mods" && (
            screenshot ? <p className="text-body text-fg-3">{t.hiddenInScreenshot}</p> : <ModsGroups />
          )}

          {section === "storage" && (
            screenshot ? <p className="text-body text-fg-3">{t.hiddenInScreenshot}</p> : (
              <>
                <Group title={t.storageSection}>
                  <Row label={t.installFolder} hint={<span className="font-mono break-all" data-selectable>{s.workspace}</span>}>
                    <Button size="sm" onClick={() => void run({ type: "open", what: "workspace" })}><FolderOpen /> {t.openFolder}</Button>
                    <Button size="sm" variant="secondary" disabled={busy} onClick={async () => { const d = await pickFolder(t.installFolder); if (d) void run({ type: "choose_install_dir", path: d }) }}>{t.changeBtn}</Button>
                    {s.install_dir_custom && <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run({ type: "use_default_install_dir" })}>{t.useDefault}</Button>}
                  </Row>
                  <Row label={t221("settings.storage.cacheFolder")} hint={<span className="font-mono break-all" data-selectable>{s.cache_dir}</span>}>
                    <Button size="sm" onClick={() => void run({ type: "open", what: "cache" })}><FolderOpen /> {t.openFolder}</Button>
                    <Button size="sm" variant="secondary" disabled={busy} onClick={async () => { const d = await pickFolder(t221("settings.storage.cacheFolder")); if (d) void run({ type: "choose_cache_dir", path: d }) }}>{t.changeBtn}</Button>
                    {s.cache_dir_custom && <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run({ type: "use_default_cache_dir" })}>{t.useDefault}</Button>}
                  </Row>
                  <Row label={t.savesFolder} hint={<span className="font-mono break-all" data-selectable>{s.saves_dir}</span>}>
                    <Button size="sm" onClick={() => void run({ type: "open", what: "saves_dir" })}><FolderOpen /> {t.openFolder}</Button>
                    <Button size="sm" variant="secondary" disabled={busy} onClick={async () => { const d = await pickFolder(t.savesFolder); if (d) void run({ type: "choose_saves_dir", path: d }) }}>{t.changeBtn}</Button>
                    {s.saves_shared && <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run({ type: "use_default_saves_dir" })}>{t.useDefault}</Button>}
                  </Row>
                  {s.app_dir && (
                    <Row label={t.appInstallFolder} hint={<span className="font-mono break-all" data-selectable>{s.app_dir}</span>}>
                      <Button size="sm" onClick={() => void run({ type: "open", what: "app_dir" })}><FolderOpen /> {t.openFolder}</Button>
                    </Row>
                  )}
                  <Row label={t.configFolder} hint={<span className="font-mono break-all" data-selectable>{s.config_dir}</span>}>
                    <Button size="sm" onClick={() => void run({ type: "open", what: "config_dir" })}><FolderOpen /> {t.openFolder}</Button>
                  </Row>
                  <Row label={t.saveProtectionLabel} hint={t.saveProtectionHint}>
                    <Switch
                      checked={s.save_protection}
                      onCheckedChange={(enabled) => void run({ type: "set_save_protection", enabled })}
                      aria-label={t.saveProtectionLabel}
                    />
                  </Row>
                </Group>
                <DiskSpace />
              </>
            )
          )}

          {section === "developer" && (
            screenshot ? <p className="text-body text-fg-3">{t.hiddenInScreenshot}</p> : <DeveloperGroups />
          )}

          {section === "about" && (
            <>
              <Group title={t.aboutSection}>
                <Row label={`${snap.brand.name} v${snap.version}`} hint="GPL-3.0-or-later">
                  <Button size="sm" variant="ghost" onClick={() => void openUrl(snap.brand.source)}><ExternalLink /> GitHub</Button>
                </Row>
                <Row label={lang === "fr" ? "Basé sur VILauncher" : "Based on VILauncher"}>
                  <Button size="sm" variant="ghost" onClick={() => void openUrl(snap.brand.site)}><ExternalLink /> {snap.brand.site_label}</Button>
                </Row>
                <Row label={lang === "fr" ? "Soutenir le projet" : "Support the project"} hint={lang === "fr" ? "Ajoute une étoile au dépôt GitHub si LauncherVI t'est utile." : "Star the repository on GitHub if you enjoy LauncherVI."}>
                  <Button size="sm" variant="secondary" onClick={() => void openUrl(snap.brand.source)}>
                    <Star /> {lang === "fr" ? "Star le projet sur GitHub" : "Star on GitHub"}
                  </Button>
                </Row>
                <Row label={t.legalNotice}>
                  <Button size="sm" variant="ghost" onClick={() => useStore.getState().open({ kind: "notice" })}>{t.readBtn}</Button>
                </Row>
              </Group>
              <UpdatesGroup />
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function UpdatesGroup() {
  const snap = useStore((s) => s.snap!)
  const { t } = useT()
  const u = snap.updater
  const busy = snap.job.running
  return (
    <Group title={t.updatesSection}>
      <Row
        label={
          u.state === "available"
            ? `${snap.brand.name} ${u.tag} ${t.updateAvailable}`
            : u.state === "downloaded"
              ? t.updateReady
              : u.state === "checking"
                ? t.checkingUpdates
                : u.state === "downloading"
                  ? t.downloadingUpdate
                  : u.state === "failed"
                    ? t.updateCheckFailed
                    : t.upToDate
        }
        hint={u.restart_error ?? u.error ?? `${snap.brand.name} v${snap.version}`}
      >
        {u.state === "available" && <Button size="sm" variant="primary" disabled={busy} onClick={() => void run({ type: "update_now" })}>{t.updateRestartBtn}</Button>}
        {u.state === "downloaded" && <Button size="sm" variant="primary" disabled={busy} onClick={() => void run({ type: "restart_to_update" })}>{t.restartNowBtn}</Button>}
        {(u.state === "checking" || u.state === "downloading") && <Spinner />}
        {!["available", "downloaded", "checking", "downloading"].includes(u.state) && <Button size="sm" onClick={() => void run({ type: "check_update" })}>{t.checkNowBtn}</Button>}
        <Button size="sm" variant="ghost" onClick={() => void openUrl(u.releases)}>{t.releaseNotesBtn}</Button>
      </Row>
      <Row label={t.autoUpdateLabel} hint={t.autoUpdateHint}>
        <Switch
          checked={snap.settings.auto_update}
          onCheckedChange={(v) => void run({ type: "set_settings", patch: { auto_update: v } })}
          aria-label={t.autoUpdateLabel}
        />
      </Row>
      <Row label={t.warnBeforeUpdate} hint={t.warnBeforeUpdateHint}>
        <Switch
          checked={!snap.settings.skip_update_warning}
          onCheckedChange={(v) => void run({ type: "set_update_warning", show: v })}
          aria-label={t.warnBeforeUpdate}
        />
      </Row>
    </Group>
  )
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ["KB", "MB", "GB", "TB"]
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return `${value.toFixed(1)} ${units[unit]}`
}

function DiskSpace() {
  const busy = useStore((s) => s.snap!.job.running)
  const { t } = useT()
  const [view, setView] = useState<StorageView | null>(null)
  const [scanning, setScanning] = useState(false)
  const [armed, setArmed] = useState<string | null>(null)

  const scan = useCallback(async () => {
    setScanning(true)
    const next = await run<StorageView>({ type: "storage_scan" })
    if (next) setView(next)
    setScanning(false)
  }, [])

  useEffect(() => {
    void scan()
  }, [scan])

  const clear = async (kind: "cache" | "previous", repo: string, key: string) => {
    if (armed !== key) {
      setArmed(key)
      return
    }
    setArmed(null)
    await run(kind === "cache" ? { type: "clear_cache", repo } : { type: "clear_previous", repo })
    await scan()
  }

  const activeProjects = (view?.projects ?? []).filter(
    (row) => row.sources + row.builds + row.previous + row.cache + row.saves > 0,
  )

  return (
    <Group title={t.diskSpaceTitle} description={t.diskSpaceDesc}>
      <Row
        label={view ? `${formatBytes(view.total_bytes)}` : t.scanning}
        hint={view && view.free_bytes != null ? `${formatBytes(view.free_bytes)} ${t.freeOnDrive}` : undefined}
      >
        <Button size="sm" variant="ghost" disabled={scanning} onClick={() => void scan()}>
          {scanning ? <Spinner /> : <RefreshCw />} {t.refreshBtn}
        </Button>
      </Row>
      {view && (
        activeProjects.length === 0 ? (
          <Row label={<span className="text-fg-3">{t.noStorageProjects}</span>} />
        ) : (
        <div className="overflow-x-auto px-4 py-3">
          <table className="w-full min-w-[560px] text-secondary">
            <thead>
              <tr className="text-left text-fg-3">
                <th className="pb-2 font-normal">{t.buildsCol}</th>
                <th className="pb-2 text-right font-normal">{t.sourcesCol}</th>
                <th className="pb-2 text-right font-normal">{t.buildsCol}</th>
                <th className="pb-2 text-right font-normal">{t.rollbackCol}</th>
                <th className="pb-2 text-right font-normal">{t.shadersCol}</th>
                <th className="pb-2 text-right font-normal">{t.savesCol}</th>
              </tr>
            </thead>
            <tbody>
              {activeProjects.map((row) => {
                const cacheKey = `cache:${row.slug}`
                const previousKey = `previous:${row.slug}`
                return (
                  <Fragment key={row.slug}>
                    <tr className="text-fg-2">
                      <td className="py-1.5 text-body text-fg">{row.label}</td>
                      <td className="py-1.5 text-right tabular-nums">{formatBytes(row.sources)}</td>
                      <td className="py-1.5 text-right tabular-nums">{formatBytes(row.builds)}</td>
                      <td className="py-1.5 text-right tabular-nums">{formatBytes(row.previous)}</td>
                      <td className="py-1.5 text-right tabular-nums">{formatBytes(row.cache)}</td>
                      <td className="py-1.5 text-right tabular-nums">{formatBytes(row.saves)}</td>
                    </tr>
                    <tr>
                      <td colSpan={6} className="pb-3">
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button size="sm" variant="ghost" disabled={busy || scanning || row.previous === 0} onClick={() => void clear("previous", row.repo, previousKey)}>
                            {armed === previousKey ? t.confirmClearRollback : t.clearRollback}
                          </Button>
                          <Button size="sm" variant="ghost" disabled={busy || scanning || row.cache === 0} onClick={() => void clear("cache", row.repo, cacheKey)}>
                            {armed === cacheKey ? t.confirmClearCache : t.clearCache}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
        )
      )}
    </Group>
  )
}

function Dot({ ok }: { ok: boolean }) {
  return <span className={ok ? "size-2 rounded-full bg-ok" : "size-2 rounded-full bg-bad"} aria-hidden />
}

function FilesStatus() {
  const f = useStore((s) => s.snap!.files)
  const { t } = useT()
  if (!f.chosen) return <span className="text-secondary text-fg-3">{t.noFolderSelected}</span>
  if (f.ok) return <span className="flex items-center gap-2 text-secondary text-ok"><Dot ok /> {t.allArchivesVerified}</span>
  if (f.unplugged) return <span className="flex items-center gap-2 text-secondary text-bad"><Dot ok={false} /> {t.driveUnplugged}</span>
  return (
    <span className="flex max-w-80 flex-wrap items-center justify-end gap-x-2 text-secondary text-bad">
      <Dot ok={false} /> {t.missingFilesCount}: <span className="font-mono text-caption text-fg-2">{f.missing.join(", ")}</span>
    </span>
  )
}
