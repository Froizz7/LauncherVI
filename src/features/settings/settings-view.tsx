import { Fragment, useCallback, useEffect, useRef, useState } from "react"
import { CheckCircle2, Download, ExternalLink, FolderOpen, RefreshCw, Search, Sparkles, Star, Trash2, Upload, X } from "lucide-react"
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
import { DiscordRpcRow } from "@/features/overlay/settings-row"
import { BackdropPicker } from "@/features/settings/backdrop-picker"
import { DeveloperGroups } from "@/features/settings/developer"
import { LinuxRunnerGroup, MacRunnerGroup } from "@/features/settings/mac-runner"
import { ModsGroups } from "@/features/settings/mods"
import { useSettingsSection } from "@/features/settings/sections"

// i18n-ignore: example launch arguments and switches.
const ARGS_EXAMPLE = "--strict -- -title-argument"
const ENV_EXAMPLE = "VICTORY_NAME=value"
import { LanguageSelect } from "@/features/shared/language-select"
import { useT as useT221 } from "@/i18n"
import { openUrl, pickFile, pickFolder } from "@/lib/api"
import { exportFullProfile, importFullProfile, useProfileExportProps } from "@/lib/profile"
import { useDraft } from "@/lib/hooks"
import { useT, useLocale } from "@/i18n"
import { setTheme, THEMES, type Theme, useTheme } from "@/lib/theme"
import { run, type UiMode, useStore } from "@/lib/store"
import type { StorageView } from "@/lib/types"
import { cn } from "@/lib/utils"

type Section = "general" | "appearance" | "game" | "graphics" | "launch" | "mods" | "storage" | "developer" | "about"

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
  const lang = useLocale() === "fr" ? "fr" : "en"; const t = useT()
  const t221 = useT221()
  const activeSection = useSettingsSection((x) => x.active)
  const setActiveSection = useSettingsSection((x) => x.setActive)
  const section: Section =
    activeSection === "general" ||
    activeSection === "appearance" ||
    activeSection === "game" ||
    activeSection === "graphics" ||
    activeSection === "launch" ||
    activeSection === "mods" ||
    activeSection === "storage" ||
    activeSection === "developer" ||
    activeSection === "about"
      ? activeSection
      : activeSection === "background"
        ? "appearance"
        : "general"
  const setSection = (next: Section) => setActiveSection(next)
  const s = snap.settings
  const theme = useTheme()
  const looks = THEMES.map((th) => ({ value: th.id as string, label: th.label }))
  const [gameDir, setGameDir] = useDraft(s.game_dir, (v) => void run({ type: "set_game_dir", path: v }), 600)
  const [args, setArgs] = useDraft(s.launch_args, (v) => void run({ type: "set_settings", patch: { launch_args: v } }))
  const [env, setEnv] = useDraft(s.extra_env, (v) => void run({ type: "set_settings", patch: { extra_env: v } }))
  const [ramSpec, setRamSpec] = useState(s.spec_ram_gb != null ? String(s.spec_ram_gb) : "")
  const [vramSpec, setVramSpec] = useState(s.spec_vram_gb != null ? String(s.spec_vram_gb) : "")
  const profileFileRef = useRef<HTMLInputElement | null>(null)
  const profileExportProps = useProfileExportProps(lang === "fr")
  const busy = snap.job.running

  const sections: { id: Section; label: string }[] = [
    { id: "general", label: t("settings.nav.general") },
    { id: "appearance", label: t("legacy.appearance") },
    { id: "game", label: t("settings.gameFiles.title") },
    { id: "graphics", label: t("settings.graphics.title") },
    { id: "launch", label: t("settings.shaders.title") },
    ...(s.mods ? [{ id: "mods" as const, label: t("settings.nav.mods") }] : []),
    { id: "storage", label: t("settings.storage.title") },
    { id: "developer", label: t221("settings.developer.title") },
    { id: "about", label: t("settings.about.title") },
  ]

  return (
    <div className="flex h-full min-h-0">
      <aside className="flex w-56 shrink-0 flex-col border-r border-line bg-bg-1/40 px-3 py-6">
        <p className="mb-3 px-3 text-caption font-semibold uppercase tracking-wider text-fg-3">{t("settings.title")}</p>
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
              <Group title={t("settings.nav.general")}>
                <Row label={t("legacy.settingsQuickSetup")} hint={t("legacy.settingsQuickSetupHint")}>
                  <Button size="sm" variant="primary" onClick={() => useStore.getState().open({ kind: "quickSetup" })}>
                    <Sparkles /> {t("legacy.settingsQuickSetupBtn")}
                  </Button>
                </Row>
              </Group>

              <Group title={t("legacy.discordGroup")} description={t("legacy.discordGroupDesc")}>
                <DiscordRpcRow />
              </Group>

              <Group title={t("legacy.listsGroup")} description={t("legacy.listsGroupDesc")}>
                <Row label={t("shell.filter.showTakenDown")} hint={t("legacy.showNukedHint")}>
                  <Switch
                    checked={s.show_nuked}
                    onCheckedChange={(v) => void run({ type: "set_list_options", show_nuked: v, sort: s.list_sort, tier: s.list_tier })}
                    aria-label={t("shell.filter.showTakenDown")}
                  />
                </Row>
                <Row label={t("legacy.showHiddenLabel")} hint={t("legacy.showHiddenHint")}>
                  <Switch
                    checked={Boolean(s.show_hidden)}
                    onCheckedChange={(v) => void run({ type: "set_show_hidden", value: v })}
                    aria-label={t("legacy.showHiddenLabel")}
                  />
                </Row>
                <Row label={t("legacy.includeExact60Label")} hint={t("legacy.includeExact60Hint")}>
                  <Switch
                    checked={s.include_exact_60_fps}
                    onCheckedChange={(include) => void run({ type: "set_include_exact_60_fps", include })}
                    aria-label={t("legacy.includeExact60Label")}
                  />
                </Row>
              </Group>

              <Group title={t("settings.privacy.title")}>
                <Row label={t("settings.privacy.screenshot")} hint={t("settings.privacy.screenshotHint")}>
                  <Switch checked={screenshot} onCheckedChange={setScreenshot} aria-label={t("settings.privacy.screenshot")} />
                </Row>
                <NeverAskShareRow />
              </Group>

              <Group title={t("legacy.profileGroup")}>
                <Row label={t("legacy.profileGroup")} hint={t("legacy.settingsProfileHint")}>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={() => exportFullProfile(snap, profileExportProps)}>
                      <Download /> {t("common.export")}
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => profileFileRef.current?.click()}>
                      <Upload /> {t("common.import")}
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

              <Group title={t("legacy.pcSpecTitle")} description={t("legacy.pcSpecHint")}>
                <Row label={t("legacy.specRamLabel")}>
                  <Input
                    value={ramSpec}
                    onChange={(e) => setRamSpec(e.target.value)}
                    placeholder={snap.system?.ram_gb != null ? String(Math.round(snap.system.ram_gb)) : "32"}
                    className="w-24 font-mono text-caption"
                    aria-label={t("legacy.specRamLabel")}
                  />
                </Row>
                <Row label={t("legacy.specVramLabel")}>
                  <div className="flex items-center gap-2">
                    <Input
                      value={vramSpec}
                      onChange={(e) => setVramSpec(e.target.value)}
                      placeholder={snap.system?.gpus[0]?.vram_gb != null ? String(snap.system.gpus[0].vram_gb) : "16"}
                      className="w-24 font-mono text-caption"
                      aria-label={t("legacy.specVramLabel")}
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
                      {t("library.advice.apply")}
                    </Button>
                  </div>
                </Row>
              </Group>
            </>
          )}

          {section === "appearance" && (
            <>
              <Group title={t("legacy.appearance")} description={t("legacy.appearanceDesc")}>
                <Row label={t("legacy.uiModeLabel")} hint={t("legacy.uiModeHint")}>
                  <Segmented
                    label={t("legacy.uiModeLabel")}
                    size="sm"
                    value={uiMode}
                    options={[
                      { value: "simple", label: t("legacy.uiModeSimple") },
                      { value: "advanced", label: t("legacy.uiModeAdvanced") },
                    ]}
                    onChange={(v) => setUiMode(v as UiMode)}
                  />
                </Row>
                <Row stacked label={t("legacy.look")} hint={t("settings.appearance.lookHint")}>
                  <div className="flex flex-wrap gap-1.5">
                    {looks.map((look) => {
                      const active = theme === look.value
                      const swatch = THEMES.find((th) => th.id === look.value)?.swatch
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
                          <span className="flex items-center gap-2">
                            <span
                              aria-hidden
                              className="size-2.5 shrink-0 rounded-full"
                              style={swatch ? { backgroundColor: swatch } : undefined}
                            />
                            {look.label}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </Row>
                <Row label={t221("settings.language.label")} hint={t("legacy.languageHint")}>
                  <LanguageSelect />
                </Row>
                <Row label={t("legacy.settingsUiScale")} hint={t("legacy.settingsUiScaleHint")}>
                  <Select
                    label={t("legacy.settingsUiScale")}
                    value={String(uiScale)}
                    onChange={(v) => setUiScale(Number(v))}
                    options={[
                      { value: "0.85", label: "85%" },
                      { value: "0.9", label: "90%" },
                      { value: "1", label: t("legacy.settingsUiScaleDefault") },
                      { value: "1.1", label: "110%" },
                      { value: "1.25", label: "125%" },
                    ]}
                    className="h-8 w-40"
                  />
                </Row>
                <Row label={t("legacy.settingsWideMode")} hint={t("legacy.settingsWideModeHint")}>
                  <Switch
                    checked={wideLayout}
                    onCheckedChange={setWideLayout}
                    aria-label={t("legacy.settingsWideModeAria")}
                  />
                </Row>
              </Group>
              <Group title={t221("settings.appearance.background")}>
                <BackdropPicker />
                {!screenshot && (
                  <Row
                    label={t("settings.storage.backgrounds")}
                    hint={`${t("settings.storage.backgroundsHint")} (${snap.backgrounds.length})`}
                  >
                    <Button size="sm" variant="ghost" onClick={() => void run({ type: "open", what: "backgrounds" })}>
                      <FolderOpen /> {t("common.openFolder")}
                    </Button>
                  </Row>
                )}
              </Group>
            </>
          )}

          {section === "game" && (
            screenshot ? <p className="text-body text-fg-3">{t("legacy.hiddenInScreenshot")}</p> : (
              <>
                <Group title={t("settings.gameFiles.title")} description={t("settings.gameFiles.description")}>
                  <Row stacked label={t("settings.gameFiles.folder")}>
                    <Input value={gameDir} onChange={(e) => setGameDir(e.target.value)} placeholder={t("legacy.chooseGameFolder")} className="font-mono text-secondary" aria-label={t("settings.gameFiles.title")} />
                    <Button size="md" onClick={async () => { const d = await pickFolder(t("legacy.chooseGameFolder")); if (d) void run({ type: "set_game_dir", path: d }) }}>
                      <FolderOpen /> {t("legacy.browse")}
                    </Button>
                    <Button size="md" variant="ghost" disabled={snap.files.searching} onClick={() => void run({ type: "find_game_files" })}>
                      {snap.files.searching ? <Spinner /> : <Search />} {snap.files.searching ? t("legacy.scanning") : t("common.find")}
                    </Button>
                    {s.game_dir && (
                      <Button size="md" variant="secondary" onClick={() => void run({ type: "open", what: "game_dir" })}>
                        <FolderOpen /> {t("common.openFolder")}
                      </Button>
                    )}
                  </Row>
                  <Row label={t("settings.gameFiles.status")} hint={snap.files.find_error ?? undefined}>
                    <FilesStatus />
                  </Row>
                </Group>

                <Group title={t("settings.tools.title")} description={t("settings.tools.description")}>
                  <Row
                    label={!snap.tools ? t("common.checking") : snap.tools.ready ? t("legacy.allReady") : `${t("hardware.value.missing")} ${snap.tools.missing.join(", ")}`}
                  >
                    {snap.tools && !snap.tools.ready && (
                      <Button size="sm" variant="primary" disabled={busy} onClick={() => void run({ type: "install_tools" })}>
                        {t("settings.tools.install")}
                      </Button>
                    )}
                    {snap.tools?.ready && <Dot ok />}
                  </Row>
                  {snap.tools && (
                    <div className="flex flex-wrap gap-2 px-4 py-3">
                      {[
                        { name: "Git", ok: snap.tools.git },
                        { name: "Rust (Cargo)", ok: snap.tools.cargo },
                        { name: t("system.msvc"), ok: snap.tools.msvc },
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
                <h2 className="font-display text-section font-semibold text-fg">{t("settings.graphics.title")}</h2>
                <p className="mt-0.5 text-secondary text-fg-3">{t("settings.graphics.description")}</p>
              </div>
              <GraphicsGroups graphics={s.graphics} onChange={(graphics) => void run({ type: "set_default_graphics", graphics })} />
              {[...snap.custom, ...snap.list.items].some((p) => p.launch_profile) && (
                <RuntimeGroup graphics={s.graphics} onChange={(graphics) => void run({ type: "set_default_graphics", graphics })} />
              )}
            </div>
          )}

          {section === "launch" && (
            screenshot ? <p className="text-body text-fg-3">{t("legacy.hiddenInScreenshot")}</p> : (
              <>
                <Group title={t("legacy.shadersGroup")} description={t("legacy.shadersLaunchDesc")}>
                  <Row label={t("settings.shaders.warm")} hint={t("legacy.warmBeforePlayHint")}>
                    <Switch checked={s.warm_before_play} onCheckedChange={(v) => void run({ type: "set_settings", patch: { warm_before_play: v } })} aria-label={t("settings.shaders.warm")} />
                  </Row>
                  <Row label={t("settings.shaders.pipelines")} hint={t("legacy.warmPipelinesHint")}>
                    <Switch checked={s.warm_pipelines} onCheckedChange={(v) => void run({ type: "set_settings", patch: { warm_pipelines: v } })} aria-label={t("settings.shaders.pipelines")} />
                  </Row>
                </Group>

                <Group title={t("legacy.graphicsEnhancements")}>
                    <Row label={t221("settings.nvidia.title")} hint={s.nvidia.status ?? (s.nvidia.ready ? t221("settings.nvidia.ready") : s.nvidia.dir)}>
                    {s.nvidia.ready ? (
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-ok/15 px-2.5 py-1 text-caption font-medium text-ok">
                          <CheckCircle2 className="size-3.5" /> {t("legacy.settingsInstalled")}
                        </span>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={s.nvidia.busy}
                          title={t("legacy.settingsNvidiaRedownload")}
                          aria-label={t("legacy.settingsNvidiaRedownload")}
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
                        <CheckCircle2 className="size-3.5" /> {t("legacy.settingsInstalled")}
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        title={t("legacy.settingsFsrChange")}
                        aria-label={t("legacy.settingsFsrChange")}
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
                </Group>

                <Group title={t("legacy.launchGroup")}>
                  <Row label={t("legacy.autoPlayLabel")} hint={t("legacy.autoPlayHint")}>
                    <Switch checked={s.play_on_open || s.auto_play} onCheckedChange={(v) => void run({ type: "set_settings", patch: { play_on_open: v } })} aria-label={t("legacy.autoPlayLabel")} />
                  </Row>
                  <IngameBarRow />
                  <Row stacked label={t("settings.shaders.args")} hint={t("legacy.defaultArgsHint")}>
                  <Input value={args} onChange={(e) => setArgs(e.target.value)} placeholder={ARGS_EXAMPLE} className="font-mono text-secondary" aria-label={t("settings.shaders.args")} />
                </Row>
                <Row stacked label={t("settings.shaders.switches")} hint={t("settings.shaders.switchesHint")}>
                  <Textarea value={env} onChange={(e) => setEnv(e.target.value)} placeholder={ENV_EXAMPLE} rows={3} className="font-mono text-secondary" aria-label={t("settings.shaders.switches")} />
                </Row>
                </Group>
              </>
            )
          )}

          {section === "launch" && snap.brand.platform === "macos" && <MacRunnerGroup runner={s.mac_runner} />}
          {section === "launch" && snap.brand.platform === "linux" && <LinuxRunnerGroup runner={s.mac_runner} />}

          {section === "mods" && (
            screenshot ? <p className="text-body text-fg-3">{t("legacy.hiddenInScreenshot")}</p> : <ModsGroups />
          )}

          {section === "storage" && (
            screenshot ? <p className="text-body text-fg-3">{t("legacy.hiddenInScreenshot")}</p> : (
              <>
                <Group title={t("settings.storage.title")}>
                  <Row label={t("settings.storage.installFolder")} hint={<span className="font-mono break-all" data-selectable>{s.workspace}</span>}>
                    <Button size="sm" onClick={() => void run({ type: "open", what: "workspace" })}><FolderOpen /> {t("common.openFolder")}</Button>
                    <Button size="sm" variant="secondary" disabled={busy} onClick={async () => { const d = await pickFolder(t("settings.storage.installFolder")); if (d) void run({ type: "choose_install_dir", path: d }) }}>{t("common.change")}</Button>
                    {s.install_dir_custom && <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run({ type: "use_default_install_dir" })}>{t("settings.storage.useDefault")}</Button>}
                  </Row>
                  <Row label={t221("settings.storage.cacheFolder")} hint={<span className="font-mono break-all" data-selectable>{s.cache_dir}</span>}>
                    <Button size="sm" onClick={() => void run({ type: "open", what: "cache" })}><FolderOpen /> {t("common.openFolder")}</Button>
                    <Button size="sm" variant="secondary" disabled={busy} onClick={async () => { const d = await pickFolder(t221("settings.storage.cacheFolder")); if (d) void run({ type: "choose_cache_dir", path: d }) }}>{t("common.change")}</Button>
                    {s.cache_dir_custom && <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run({ type: "use_default_cache_dir" })}>{t("settings.storage.useDefault")}</Button>}
                  </Row>
                  <Row label={t("settings.storage.savesFolder")} hint={<span className="font-mono break-all" data-selectable>{s.saves_dir}</span>}>
                    <Button size="sm" onClick={() => void run({ type: "open", what: "saves_dir" })}><FolderOpen /> {t("common.openFolder")}</Button>
                    <Button size="sm" variant="secondary" disabled={busy} onClick={async () => { const d = await pickFolder(t("settings.storage.savesFolder")); if (d) void run({ type: "choose_saves_dir", path: d }) }}>{t("common.change")}</Button>
                    {s.saves_shared && <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run({ type: "use_default_saves_dir" })}>{t("settings.storage.useDefault")}</Button>}
                  </Row>
                  {s.app_dir && (
                    <Row label={t("legacy.appInstallFolder")} hint={<span className="font-mono break-all" data-selectable>{s.app_dir}</span>}>
                      <Button size="sm" onClick={() => void run({ type: "open", what: "app_dir" })}><FolderOpen /> {t("common.openFolder")}</Button>
                    </Row>
                  )}
                  <Row label={t("legacy.configFolder")} hint={<span className="font-mono break-all" data-selectable>{s.config_dir}</span>}>
                    <Button size="sm" onClick={() => void run({ type: "open", what: "config_dir" })}><FolderOpen /> {t("common.openFolder")}</Button>
                  </Row>
                  <Row label={t("saves.protectionLabel")} hint={t("saves.protectionHint")}>
                    <Switch
                      checked={s.save_protection}
                      onCheckedChange={(enabled) => void run({ type: "set_save_protection", enabled })}
                      aria-label={t("saves.protectionLabel")}
                    />
                  </Row>
                </Group>
                <DiskSpace />
              </>
            )
          )}

          {section === "developer" && (
            screenshot ? <p className="text-body text-fg-3">{t("legacy.hiddenInScreenshot")}</p> : <DeveloperGroups />
          )}

          {section === "about" && (
            <>
              <Group title={t("settings.about.title")}>
                <Row label={`${snap.brand.name} v${snap.version}`} hint={t("legacy.settingsLicense")}>
                  <Button size="sm" variant="ghost" onClick={() => void openUrl(snap.brand.source)}><ExternalLink /> GitHub</Button>
                </Row>
                <Row label={t("legacy.settingsBasedOn")}>
                  <Button size="sm" variant="ghost" onClick={() => void openUrl(snap.brand.site)}><ExternalLink /> {snap.brand.site_label}</Button>
                </Row>
                <Row label={t("legacy.settingsSupportProject")} hint={t("legacy.settingsSupportHint")}>
                  <Button size="sm" variant="secondary" onClick={() => void openUrl(snap.brand.source)}>
                    <Star /> {t("legacy.settingsStarGithub")}
                  </Button>
                </Row>
                <Row label={t("settings.about.legal")}>
                  <Button size="sm" variant="ghost" onClick={() => useStore.getState().open({ kind: "notice" })}>{t("common.read")}</Button>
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
  const t = useT()
  const u = snap.updater
  const busy = snap.job.running
  return (
    <Group title={t("settings.updates.title")}>
      <Row
        label={
          u.state === "available"
            ? `${snap.brand.name} ${u.tag} ${t("update.available")}`
            : u.state === "downloaded"
              ? t("settings.updates.ready")
              : u.state === "checking"
                ? t("settings.updates.checking")
                : u.state === "downloading"
                  ? t("settings.updates.downloading")
                  : u.state === "failed"
                    ? t("settings.updates.failed")
                    : t("settings.updates.current")
        }
        hint={u.restart_error ?? u.error ?? `${snap.brand.name} v${snap.version}`}
      >
        {u.state === "available" && <Button size="sm" variant="primary" disabled={busy} onClick={() => void run({ type: "update_now" })}>{t("settings.updates.install")}</Button>}
        {u.state === "downloaded" && <Button size="sm" variant="primary" disabled={busy} onClick={() => void run({ type: "restart_to_update" })}>{t("shell.update.restart")}</Button>}
        {(u.state === "checking" || u.state === "downloading") && <Spinner />}
        {!["available", "downloaded", "checking", "downloading"].includes(u.state) && <Button size="sm" onClick={() => void run({ type: "check_update" })}>{t("settings.updates.check")}</Button>}
        <Button size="sm" variant="ghost" onClick={() => void openUrl(u.releases)}>{t("settings.updates.notes")}</Button>
      </Row>
      <Row label={t("legacy.autoUpdateLabel")} hint={t("legacy.autoUpdateHint")}>
        <Switch
          checked={snap.settings.auto_update}
          onCheckedChange={(v) => void run({ type: "set_settings", patch: { auto_update: v } })}
          aria-label={t("legacy.autoUpdateLabel")}
        />
      </Row>
      <Row label={t("settings.updates.warn")} hint={t("settings.updates.warnHint")}>
        <Switch
          checked={!snap.settings.skip_update_warning}
          onCheckedChange={(v) => void run({ type: "set_update_warning", show: v })}
          aria-label={t("settings.updates.warn")}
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
  const t = useT()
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
    <Group title={t("settings.disk.title")} description={t("legacy.diskSpaceDesc")}>
      <Row
        label={view ? `${formatBytes(view.total_bytes)}` : t("legacy.scanning")}
        hint={view && view.free_bytes != null ? `${formatBytes(view.free_bytes)} ${t("legacy.freeOnDrive")}` : undefined}
      >
        <Button size="sm" variant="ghost" disabled={scanning} onClick={() => void scan()}>
          {scanning ? <Spinner /> : <RefreshCw />} {t("common.refresh")}
        </Button>
      </Row>
      {view && (
        activeProjects.length === 0 ? (
          <Row label={<span className="text-fg-3">{t("legacy.noStorageProjects")}</span>} />
        ) : (
        <div className="overflow-x-auto px-4 py-3">
          <table className="w-full min-w-[560px] text-secondary">
            <thead>
              <tr className="text-left text-fg-3">
                <th className="pb-2 font-normal">{t("shell.nav.builds")}</th>
                <th className="pb-2 text-right font-normal">{t("legacy.sourcesCol")}</th>
                <th className="pb-2 text-right font-normal">{t("shell.nav.builds")}</th>
                <th className="pb-2 text-right font-normal">{t("library.changes.previous")}</th>
                <th className="pb-2 text-right font-normal">{t("legacy.shadersCol")}</th>
                <th className="pb-2 text-right font-normal">{t("legacy.savesCol")}</th>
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
                          <Button
                            size="sm"
                            variant="ghost"
                            title={t("common.openFolder")}
                            aria-label={t("common.openFolder")}
                            onClick={() => void run({ type: "open", what: "project_folder", repo: row.repo })}
                          >
                            <FolderOpen /> {t("common.openFolder")}
                          </Button>
                          <Button size="sm" variant="ghost" disabled={busy || scanning || row.previous === 0} onClick={() => void clear("previous", row.repo, previousKey)}>
                            <Trash2 /> {armed === previousKey ? t("legacy.confirmClearRollback") : t("legacy.clearRollback")}
                          </Button>
                          <Button size="sm" variant="ghost" disabled={busy || scanning || row.cache === 0} onClick={() => void clear("cache", row.repo, cacheKey)}>
                            <Trash2 /> {armed === cacheKey ? t("legacy.confirmClearCache") : t("library.activity.clearCache")}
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
  const t = useT()
  if (!f.chosen) return <span className="text-secondary text-fg-3">{t("legacy.noFolderSelected")}</span>
  if (f.ok) return <span className="flex items-center gap-2 text-secondary text-ok"><Dot ok /> {t("legacy.allArchivesVerified")}</span>
  if (f.unplugged) return <span className="flex items-center gap-2 text-secondary text-bad"><Dot ok={false} /> {t("legacy.driveUnplugged")}</span>
  return (
    <span className="flex max-w-80 flex-wrap items-center justify-end gap-x-2 text-secondary text-bad">
      <Dot ok={false} /> {t("legacy.missingFilesCount")}: <span className="font-mono text-caption text-fg-2">{f.missing.join(", ")}</span>
    </span>
  )
}
