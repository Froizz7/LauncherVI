import { motion } from "motion/react"
import { Download, ExternalLink, FolderOpen, RefreshCw, X } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Group, Row } from "@/components/ui/group"
import { Input } from "@/components/ui/input"
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu"
import { Select } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { useT } from "@/i18n"
import { openUrl, pickFile, pickFolder } from "@/lib/api"
import { shortCommit } from "@/lib/format"
import { run, useAlias } from "@/lib/store"
import type { CommunityView, Project, RuntimeReport, VodkaConfigView, VodkaRuntime } from "@/lib/types"
import { cn } from "@/lib/utils"
import { DEFAULT_PRESET, PRESETS, presetName, tagOf } from "./presets"

type Card = "details" | "folders" | "dependencies" | "vodka" | "players" | "about"

const communityCache = new Map<string, CommunityView>()

/**
 * The four cards Americas Launcher shows under its Launch banner: details, folders, the players
 * on the same card, and what the build is. Each one is read from the build's own data; the
 * players card asks the launcher's benchmark community (bench_community).
 */
export function BuildDetails({ project: p }: { project: Project }) {
  const t = useT()
  const alias = useAlias()(p)
  const [card, setCard] = useState<Card>("details")
  const isVodka = p.engine === "vodka" || p.launch.selected_preset === "Vodka"
  const tabs: { id: Card; label: string }[] = [
    { id: "details", label: t("shell.launch.details") },
    { id: "folders", label: t("shell.launch.folders") },
    { id: "dependencies", label: t("shell.launch.dependencies.title") },
    ...(isVodka ? [{ id: "vodka" as const, label: t("shell.launch.vodka.title") }] : []),
    { id: "players", label: t("shell.launch.players") },
    { id: "about", label: t("shell.launch.about") },
  ]
  return (
    <div className="mt-5">
      <div role="tablist" aria-label={t("shell.launch.details")} className="flex gap-1 border-b border-white/8">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={card === item.id}
            onClick={() => setCard(item.id)}
            className={cn(
              "relative -mb-px h-9 shrink-0 cursor-pointer whitespace-nowrap px-3 text-[13px] font-medium transition-colors",
              card === item.id ? "text-white" : "text-fg-3 hover:text-white",
            )}
          >
            {item.label}
            {card === item.id && (
              <motion.span layoutId="launch-card-line" className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-accent" />
            )}
          </button>
        ))}
      </div>
      <motion.div
        key={card}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16 }}
        className="grid gap-4 pt-4 lg:grid-cols-2"
      >
        {card === "details" && <Details p={p} />}
        {card === "folders" && <Folders p={p} />}
        {card === "dependencies" && <Dependencies p={p} />}
        {card === "vodka" && <VodkaConfig p={p} />}
        {card === "players" && <Players p={p} />}
        {card === "about" && <About p={p} />}
      </motion.div>
      <span className="sr-only">{alias.name}</span>
    </div>
  )
}

function Details({ p }: { p: Project }) {
  const t = useT()
  const alias = useAlias()(p)
  const [picked, setPicked] = useState<string | null>(null)
  // apply_preset stores the plain label ("Default", "LarpCity", "Vodka"); tagOf maps it back.
  const applied = tagOf(picked ?? p.launch.selected_preset)
  return (
    <Group title={t("shell.launch.details")} className="lg:col-span-2">
      <Row label={t("shell.launch.preset")}>
        <Menu>
          <MenuTrigger asChild>
            <Button size="sm" variant="ghost">
              {presetName(applied ?? DEFAULT_PRESET, t)}
            </Button>
          </MenuTrigger>
          <MenuContent align="end" className="w-56">
            {PRESETS.map((tag) => (
              <MenuItem
                key={tag}
                onSelect={() => {
                  void run<string | null>({ type: "apply_preset", repo: p.repo, name: tag }).then((name) => {
                    if (name) setPicked(name)
                  })
                }}
              >
                {presetName(tag, t)}
              </MenuItem>
            ))}
          </MenuContent>
        </Menu>
      </Row>
      <Row label={t("library.menu.checkUpdates")}>
        <Button size="icon-sm" variant="ghost" aria-label={t("library.menu.checkUpdates")} title={t("library.menu.checkUpdates")} onClick={() => void run({ type: "check_repo", repo: p.repo })}>
          <RefreshCw />
        </Button>
      </Row>
      <Row label={t("library.details.source")} hint={p.custom ? t("library.hero.addedByLink") : p.repo} />
      {(p.kind === "git" || p.web_url) && (
        <Row label={t("library.details.repository")} hint={<span className="break-all">{p.web_url ?? alias.repo}</span>}>
          {p.web_url && (
            <Button size="icon-sm" variant="ghost" aria-label={t("library.hero.openRepo")} onClick={() => void openUrl(p.web_url!)}>
              <ExternalLink />
            </Button>
          )}
        </Row>
      )}
      {p.version && <Row label={t("legacy.versionLabel")} hint={<span className="font-mono">{p.version}</span>} />}
      <Row
        label={t("legacy.installed")}
        hint={p.installed ? (shortCommit(p.built) ?? t("common.yes")) : t("library.details.notYet")}
      />
      {p.listing.pushed_at && <Row label={t("legacy.lastPushLabel")} hint={<span className="tabular-nums">{p.listing.pushed_at.slice(0, 10)}</span>} />}
      {(p.listing.stars != null || p.listing.forks != null || p.listing.commits7d != null) && (
        <Row
          label={t("legacy.githubStatsLabel")}
          hint={[
            p.listing.stars != null ? `★ ${p.listing.stars}` : null,
            p.listing.forks != null ? `${p.listing.forks} forks` : null,
            p.listing.commits7d != null ? `${p.listing.commits7d} commits/7d` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        />
      )}
      {p.listing.verification && (
        <Row
          label={t("legacy.verificationLabel")}
          hint={p.listing.verification === "portwatch" ? t("legacy.verificationPortWatch") : p.listing.verification === "self-reported" ? t("legacy.verificationSelf") : p.listing.verification}
        />
      )}
    </Group>
  )
}

function Folders({ p }: { p: Project }) {
  const t = useT()
  return (
    <Group title={t("library.folders.title")} description={t("library.folders.hint")} className="lg:col-span-2">
      <FolderRow label={t("library.folders.game")} hint={t("library.folders.gameHint")} what="game_dir" />
      <FolderRow label={t("library.folders.saves")} hint={t("library.folders.savesHint")} what="saves_dir" repo={p.repo} />
      <FolderRow label={t("library.folders.logs")} hint={t("library.folders.logsHint")} what="logs" />
      {p.local_path && <FolderRow label={t("legacy.localFolderLabel")} hint={p.local_path} what="project_folder" repo={p.repo} />}
    </Group>
  )
}

/** The `runtime_deps` rows every build shows: the parts the program needs around it on this PC. */
function DepsList({ p }: { p: Project }) {
  const t = useT()
  const [report, setReport] = useState<RuntimeReport | null>(null)
  useEffect(() => {
    let cancelled = false
    run<RuntimeReport>({ type: "runtime_deps", repo: p.repo })
      .then((res) => {
        if (res && !cancelled) setReport(res)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [p.repo])
  return (
    <>
      <Row label={t("shell.launch.dependencies.dlss")} hint={p.sdk.dlss_ready ? `${p.sdk.dlss_present}/${p.sdk.dlss_total}` : undefined}>
        <span className={cn("text-secondary", p.sdk.dlss_ready ? "text-ok" : "text-fg-4")}>
          {p.sdk.dlss_ready ? t("settings.developer.runtime.found") : t("settings.developer.runtime.absent")}
        </span>
      </Row>
      <Row label={t("shell.launch.dependencies.fsr")} hint={p.sdk.fsr_ready ? `${p.sdk.fsr_present}/${p.sdk.fsr_total}` : undefined}>
        <span className={cn("text-secondary", p.sdk.fsr_ready ? "text-ok" : "text-fg-4")}>
          {p.sdk.fsr_ready ? t("settings.developer.runtime.found") : t("settings.developer.runtime.absent")}
        </span>
      </Row>
      {p.reshade && (
        <Row label={t("shell.launch.dependencies.reshade")} hint={p.reshade.version ?? undefined}>
          <span className={cn("text-secondary", p.reshade.on ? "text-ok" : "text-fg-4")}>
            {p.reshade.on ? t("settings.developer.runtime.found") : t("settings.developer.runtime.absent")}
          </span>
        </Row>
      )}
      {p.engine === "vodka" || p.launch.selected_preset === "Vodka" ? (
        <>
          <Row label={t("shell.launch.dependencies.vodkaCore")} hint={p.compiled_path ?? undefined}>
            <span className={cn("text-secondary", p.installed ? "text-ok" : "text-fg-4")}>
              {p.installed ? t("settings.developer.runtime.found") : t("settings.developer.runtime.absent")}
            </span>
          </Row>
          {/* i18n-ignore: file name */}
          <Row label={t("shell.launch.dependencies.gameDump")} hint="game_scarlett_master.exe">
            <span className={cn("text-secondary", p.installed ? "text-ok" : "text-fg-4")}>
              {p.installed ? t("settings.developer.runtime.found") : t("settings.developer.runtime.absent")}
            </span>
          </Row>
        </>
      ) : null}
      {!report && <Row label={t("shell.launch.dependencies.checking")}>{<Spinner />}</Row>}
      {report?.deps.map((dep) => (
        <Row key={dep.id} label={dep.name} hint={dep.detail ?? undefined}>
          <span className={cn("text-secondary", dep.found ? "text-fg-3" : dep.required ? "text-bad" : "text-fg-4")}>
            {dep.found ? t("settings.developer.runtime.found") : dep.required ? t("settings.developer.runtime.missing") : t("settings.developer.runtime.absent")}
          </span>
        </Row>
      ))}
    </>
  )
}

/**
 * The components Vodka's own launcher installs beside `vodka.exe`, with the same Install action:
 * each row says what it needs and installs only that one, verified before it lands.
 */
function VodkaRuntimes({ p }: { p: Project }) {
  const t = useT()
  const [rows, setRows] = useState<VodkaRuntime[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let cancelled = false
    run<VodkaRuntime[]>({ type: "vodka_runtimes", repo: p.repo })
      .then((res) => {
        if (res && !cancelled) setRows(res)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [p.repo])

  const install = (id: string) => {
    setBusy(id)
    setError(null)
    run<VodkaRuntime[]>({ type: "install_vodka_runtime", repo: p.repo, id })
      .then((res) => {
        if (res) setRows(res)
      })
      .catch((e: unknown) => setError(String(e)))
      .finally(() => setBusy(null))
  }

  const status = (r: VodkaRuntime) =>
    r.status === "verified"
      ? t("shell.launch.dependencies.runtimeVerified")
      : r.status === "installed"
        ? t("shell.launch.dependencies.runtimeInstalled")
        : t("shell.launch.dependencies.runtimeMissing")

  return (
    <Group title={t("shell.launch.dependencies.runtimesTitle")} description={t("shell.launch.dependencies.runtimesHint")}>
      {!rows && <Row label={t("shell.launch.dependencies.checking")}><Spinner /></Row>}
      {error && <Row label={t("shell.launch.dependencies.installFailed")} hint={<span className="break-all">{error}</span>} />}
      {rows?.map((r) => (
        <Row key={r.id} label={r.name} hint={r.detail}>
          <span className={cn("text-secondary", r.status === "verified" ? "text-ok" : r.status === "installed" ? "text-fg-3" : "text-fg-4")}>
            {status(r)}
          </span>
          <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => install(r.id)}>
            {busy === r.id ? <Spinner /> : <Download className="size-4" />}
            {t("shell.launch.dependencies.install")}
          </Button>
        </Row>
      ))}
    </Group>
  )
}

function Dependencies({ p }: { p: Project }) {
  const t = useT()
  const isVodka = p.engine === "vodka" || p.launch.selected_preset === "Vodka"
  return (
    <>
      <Group title={t("shell.launch.dependencies.title")} description={t("shell.launch.dependencies.hint")}>
        <DepsList p={p} />
      </Group>
      {isVodka && <VodkaRuntimes p={p} />}
    </>
  )
}

const labelKey = (key: string) => key.split(".").pop() ?? key

/** Vodka's own launcher tabs: the fields each one shows, in its order (controls.ts). */
const VODKA_CARDS = [
  {
    id: "graphics",
    // i18n-ignore: keys into shell.launch.vodka
    title: "graphicsTitle", hint: "graphicsHint",
    keys: ["console", "resolution", "ultrawide", "allowTearing", "vsync", "perfOverlay", "hidePipelineBanner"],
  },
  {
    id: "upscaling",
    // i18n-ignore: keys into shell.launch.vodka
    title: "upscalingTitle", hint: "upscalingHint",
    keys: ["dlssPreset", "dlssInt8", "useMfgUnlocker", "mfgUnlocker"],
  },
  {
    id: "controls",
    // i18n-ignore: keys into shell.launch.vodka
    title: "controlsTitle", hint: "controlsHint",
    keys: ["dsTriggers", "dsTriggerStrength", "dsLightbar", "dsHaptics"],
  },
  {
    id: "game",
    // i18n-ignore: keys into shell.launch.vodka
    title: "gameTitle", hint: "gameHint",
    keys: ["gameLanguage", "autoMinimize", "skipIntro", "weatherFix"],
  },
  {
    id: "advanced",
    // i18n-ignore: keys into shell.launch.vodka
    title: "advancedTitle", hint: "advancedHint",
    keys: [
      "asyncCompute",
      "lazyPipelines",
      "subrenderWorkers",
      "mipBias",
      "streamBudget",
      "cardBudget",
      "keptMipsMb",
      "dstorageCacheGb",
      "ultimateEdition",
      "viceCityPack",
    ],
  },
] as const

const VODKA_PATHS = ["gameDir", "larpExe", "dataDir", "cacheDir", "bindings", "shaderReplace"]

/** Stands for "leave the field empty", which Vodka reads as Auto. */
const AUTO = "__auto__"

/** The values Vodka's launcher offers for its choice fields (controls.ts, `choices`). */
const VODKA_CHOICES: Record<string, string[]> = {
  console: ["series-s", "series-x"],
  resolution: [AUTO, "1280x720", "1600x900", "1920x1080", "2560x1440", "3840x2160"],
  dsTriggerStrength: ["strong", "medium", "weak", "off"],
  dsLightbar: ["dynamic", "off", "blue", "red", "amber", "magenta", "white"],
  gameLanguage: ["auto", "en-US", "fr-FR", "de-DE", "it-IT", "es-ES", "es-MX", "pt-BR", "pt-PT", "ru-RU", "pl-PL", "ko-KR", "zh-CN", "zh-TW"],
  subrenderWorkers: ["5", "6", "7", "8"],
  dlssPreset: ["default", "M", "L", "K", "J", "E", "D", "C", "B", "A"],
  dlssInt8: ["off", "auto-precision", "auto-performance", "m-int8", "m-perf", "l-int8", "l-perf"],
}

/** The numeric fields Vodka leaves empty for "Auto"; each gets a short list of usual values. */
const VODKA_NUMBERS: Record<string, string[]> = {
  streamBudget: ["2048", "4096", "6144", "8192", "12288", "16384"],
  cardBudget: ["2048", "4096", "6144", "8192", "12288", "16384"],
  keptMipsMb: ["256", "512", "1024", "2048", "4096"],
  dstorageCacheGb: ["16", "32", "64", "128", "256"],
  mipBias: ["-2", "-1", "0", "1", "2", "3", "4"],
}

/** The path fields: which dialog picks them, and what it accepts. */
const VODKA_PICKERS: Record<string, "folder" | "exe" | "file" | "dll"> = {
  gameDir: "folder",
  larpExe: "exe",
  dataDir: "folder",
  cacheDir: "folder",
  bindings: "file",
  shaderReplace: "folder",
  mfgUnlocker: "dll",
}

/**
 * Vodka's own control for each field (`controls.ts`, `control`). Read from the table rather than
 * from the stored value: `rt` comes back null until Vodka writes it, and a null is not a bool.
 */
const VODKA_TOGGLES = new Set([
  "skipIntro",
  "ultimateEdition",
  "viceCityPack",
  "lazyPipelines",
  "perfOverlay",
  "hidePipelineBanner",
  "autoMinimize",
  "ultrawide",
  "allowTearing",
  "vsync",
  "asyncCompute",
  "weatherFix",
  "dsTriggers",
  "dsHaptics",
  "useMfgUnlocker",
])

/** Vodka's hardware ray tracing is the only other `rt` value it accepts (config.rs). */
const VODKA_RT = ["hardware", "off"]

/** The label Vodka shows for each choice; `-` becomes a nested key. */
const choiceLabel = (name: string, value: string, t: (k: string) => string) => {
  const key = `shell.launch.vodka.choices.${name}.${value}`
  const label = t(key)
  return label === key ? value : label
}

/** Vodka's own launcher config, owned here: it reads and writes `launcher-config.json` itself. */
function VodkaConfig({ p }: { p: Project }) {
  const t = useT()
  const [view, setView] = useState<VodkaConfigView | null>(null)
  const [saving, setSaving] = useState(false)
  const [draft, setDraft] = useState<Record<string, string>>({})
  useEffect(() => {
    let cancelled = false
    run<VodkaConfigView>({ type: "read_vodka_config", repo: p.repo })
      .then((res) => {
        if (!res || cancelled) return
        setView(res)
        setDraft(Object.fromEntries(res.rows.map((r) => [r.key, r.value === null ? "" : String(r.value)])))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [p.repo])

  const save = (key: string) => {
    const next = draft[key] ?? ""
    setSaving(true)
    run<VodkaConfigView>({ type: "write_vodka_config", repo: p.repo, key, value: next })
      .then((res) => {
        if (!res) return
        setView((v) => (v ? { ...v, path: res.path, exists: true, rows: res.rows } : v))
      })
      .catch(() => {})
      .finally(() => setSaving(false))
  }

  const rows = useMemo(() => new Map((view?.rows ?? []).map((r) => [labelKey(r.key), r])), [view?.rows])

  /** Picks a folder, an executable or a DLL for a path field, and returns what the dialog gave. */
  const pick = async (name: string): Promise<string | null> => {
    const kind = VODKA_PICKERS[name]
    if (kind === "folder") return pickFolder(labelOf(name))
    if (kind === "exe") return pickFile(labelOf(name), [{ name: "Executable", extensions: ["exe"] }])
    if (kind === "dll") return pickFile(labelOf(name), [{ name: "DLL", extensions: ["dll"] }])
    return pickFile(labelOf(name), [])
  }

  const labelOf = (name: string) => (t as (k: string) => string)(`shell.launch.vodka.labels.${name}`)

  const field = (name: string) => {
    const r = rows.get(name)
    if (!r) return null
    const label = labelOf(name)
    const hint = (t as (k: string) => string)(`shell.launch.vodka.hints.${name}`)
    const value = draft[r.key] ?? ""
    const isBool = VODKA_TOGGLES.has(name)
    const saved = r.value === null ? "" : String(r.value)
    const dirty = value !== saved
    const picked = VODKA_PICKERS[name]
    const numbers = VODKA_NUMBERS[name]
    // Empty numeric fields are Auto in Vodka, so they sit at the top of their list.
    const base = VODKA_CHOICES[name] ?? (name === "rt" ? VODKA_RT : numbers ? [AUTO, ...numbers] : null)
    // A value Vodka wrote that is not in our short list still has to show: keep it as an option.
    let options = base && value !== "" && !base.includes(value) ? [...base, value] : base
    // An empty choice (`dlssPreset` starts blank) must show as Auto, not as an empty box.
    if (options && value === "" && !options.includes(AUTO)) options = [AUTO, ...options]
    const current = options?.includes(AUTO) && value === "" ? AUTO : value
    const set = (next: string) => setDraft((d) => ({ ...d, [r.key]: next }))
    return (
      <div key={r.key} className="space-y-2 px-4 py-3">
        <div>
          <div className="text-body text-fg">{label}</div>
          {hint && <div className="mt-0.5 text-caption text-fg-3">{hint}</div>}
        </div>
        {/* The control fills the row so Save always sits on the same right edge. */}
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center">
          {isBool ? (
            <Switch className="ml-auto" checked={value === "true"} onCheckedChange={(on) => set(String(on))} aria-label={label} />
          ) : options ? (
            <Select
              value={current}
              options={options.map((c) => ({
                value: c,
                label: c === AUTO ? t("common.auto") : choiceLabel(name, c, t as (k: string) => string),
              }))}
              onChange={(c) => set(c === AUTO ? "" : c)}
              label={label}
              className="w-full"
            />
          ) : picked ? (
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" className="max-w-full justify-start truncate" onClick={() => void pick(name).then((p) => p && set(p))}>
                <FolderOpen /> {value || t("common.choose")}
              </Button>
              {value && (
                <Button size="sm" variant="ghost" aria-label={t("common.clear")} onClick={() => set("")}>
                  <X />
                </Button>
              )}
            </div>
          ) : (
            <Input value={value} onChange={(e) => set(e.target.value)} className="h-8 w-full text-secondary" aria-label={label} />
          )}
          </div>
          <Button size="sm" variant="ghost" disabled={!dirty || saving} onClick={() => save(r.key)}>
            {t("common.save")}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <>
      <Group title={t("shell.launch.vodka.title")} description={t("shell.launch.vodka.hint")} className="lg:col-span-2">
        {!view && <Row label={t("shell.launch.dependencies.checking")}><Spinner /></Row>}
        {view && (
          <Row label={t("shell.launch.vodka.configFile")} hint={<span className="break-all">{view.settingsPath}</span>}>
            <span className={cn("text-secondary", view.settingsExists ? "text-ok" : "text-fg-4")}>
              {view.settingsExists ? t("shell.launch.vodka.written") : t("shell.launch.vodka.defaults")}
            </span>
          </Row>
        )}
      </Group>
      {view && (
        <>
          <Group title={t("shell.launch.vodka.pathsTitle")} description={t("shell.launch.vodka.pathsHint")}>
            {VODKA_PATHS.map(field)}
          </Group>
          {VODKA_CARDS.map((card) => (
            <Group key={card.id} title={t(`shell.launch.vodka.${card.title}` as never)} description={t(`shell.launch.vodka.${card.hint}` as never)}>
              {card.keys.map(field)}
            </Group>
          ))}
        </>
      )}
    </>
  )
}

function FolderRow({ label, hint, what, repo }: { label: string; hint: string; what: "game_dir" | "saves_dir" | "logs" | "project_folder"; repo?: string }) {
  const t = useT()
  return (
    <Row label={label} hint={<span className="break-all">{hint}</span>}>
      <Button size="icon-sm" variant="ghost" aria-label={t("common.openFolder")} onClick={() => void run({ type: "open", what, repo })}>
        <FolderOpen />
      </Button>
    </Row>
  )
}

function Players({ p }: { p: Project }) {
  const t = useT()
  const [community, setCommunity] = useState<CommunityView | null>(() => communityCache.get(p.repo) ?? null)
  useEffect(() => {
    const cached = communityCache.get(p.repo)
    setCommunity(cached ?? null)
    let cancelled = false
    run<CommunityView>({ type: "bench_community", repo: p.repo })
      .then((res) => {
        if (res) {
          communityCache.set(p.repo, res)
          if (!cancelled) setCommunity(res)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [p.repo])
  const yours = community?.classes.find((c) => c.gpu === community.your_class)
  const row = yours?.rows.find((r) => r.yours) ?? yours?.rows[0]
  return (
    <>
      <Group title={t("shell.launch.players")} description={t("shell.launch.playersHint")}>
        {row && yours ? (
          <>
            <Row label="GPU" hint={yours.gpu} />
            <Row label="FPS" hint={row.fps ? `${row.fps.med.toFixed(1)} (${t("library.pc.runs", { count: row.n })})` : t("library.pc.runs", { count: row.n })} />
            {row.fps && <Row label={t("library.pc.fpsLow")} hint={`${row.fps.p1.toFixed(1)} fps`} />}
          </>
        ) : (
          <Row label={t("legacy.communityBenchEmpty")} />
        )}
      </Group>
      <Group title={t("bench.community.title")}>
        {community?.classes.length ? (
          community.classes.slice(0, 6).map((cls) => {
            const b = cls.rows[0]
            return (
              <Row
                key={cls.gpu}
                label={cls.gpu}
                hint={b?.fps ? `${b.fps.med.toFixed(1)} fps (${b.n})` : b ? t("library.pc.runs", { count: b.n }) : "—"}
              />
            )
          })
        ) : (
          <Row label={t("legacy.communityBenchEmpty")} />
        )}
      </Group>
    </>
  )
}

function About({ p }: { p: Project }) {
  const t = useT()
  const alias = useAlias()(p)
  return (
    <Group title={t("shell.launch.about")} className="lg:col-span-2">
      <Row label={alias.name} hint={<span className="whitespace-pre-line">{p.summary || t("library.overview.aboutNone")}</span>} />
      {p.highlights.length > 0 && <Row label={t("library.overview.works")} hint={<span className="whitespace-pre-line">{p.highlights.join("\n")}</span>} />}
      {p.blockers.length > 0 && <Row label={t("library.overview.issues")} hint={<span className="whitespace-pre-line">{p.blockers.join("\n")}</span>} />}
    </Group>
  )
}
