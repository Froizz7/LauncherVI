import { AlertTriangle, Check, Download, ExternalLink, Eye, FolderOpen, Minus, RefreshCw, Star } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Group, Row } from "@/components/ui/group"
import { openUrl, projectUpdateNotes } from "@/lib/api"
import { assess, type Check as CompatCheck, gpuCapabilities, type Level, mainGpu, matchesCard, withSpec } from "@/lib/compat"
import { shortCommit } from "@/lib/format"
import { leadSentence } from "./hero"
import { UpdateButton } from "./update-button"
import { useT } from "@/i18n"
import { run, useAlias, useStore } from "@/lib/store"
import type { CommunityView, Project, UpdateNotes } from "@/lib/types"
import { cn } from "@/lib/utils"

const notesCache = new Map<string, UpdateNotes>()
const communityCache = new Map<string, CommunityView>()

export function OverviewTab({ project: p }: { project: Project }) {
  const screenshot = useStore((s) => s.screenshot)
  const busy = useStore((s) => s.snap?.job.running)
  const alias = useAlias()(p)
  const t = useT()
  const [notes, setNotes] = useState<UpdateNotes | null>(() => notesCache.get(`${p.repo}:${p.update ?? ""}`) ?? null)
  const [showAllNotes, setShowAllNotes] = useState(false)
  const [community, setCommunity] = useState<CommunityView | null>(() => communityCache.get(p.repo) ?? null)
  useEffect(() => {
    setShowAllNotes(false)
    if (!p.update || screenshot) {
      setNotes(null)
      return
    }
    const key = `${p.repo}:${p.update}`
    const cached = notesCache.get(key)
    setNotes(cached ?? null)
    if (cached) return
    let cancelled = false
    projectUpdateNotes(p.repo)
      .then((res) => {
        notesCache.set(key, res)
        if (!cancelled) setNotes(res)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [p.repo, p.update, screenshot])
  useEffect(() => {
    if (screenshot) {
      setCommunity(null)
      return
    }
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
    return () => { cancelled = true }
  }, [p.repo, screenshot])
  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1.15fr)_370px_370px]">
      <div className="min-w-0 space-y-8">
        {p.update && (
          <div className="space-y-3 rounded-lg border border-warn/25 bg-warn/8 px-4 py-3">
            <div className="flex items-center gap-4">
              <RefreshCw className="size-4 shrink-0 text-warn" />
              <div className="min-w-0 flex-1">
                <p className="text-body font-medium text-fg">{t("legacy.newBuildOut")}</p>
                <p className="text-caption text-fg-3">{screenshot ? t("library.overview.versionHidden") : t("library.overview.versionLine", { version: shortCommit(p.update) ?? "", current: shortCommit(p.built) ?? t("library.overview.olderBuild") })}</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => void run({ type: "later", repo: p.repo, remote: p.update! })}>{t("common.later")}</Button>
              <UpdateButton repo={p.repo} size="sm" variant="primary" disabled={busy}>{t("update.now")}</UpdateButton>
            </div>
            {notes && notes.commits.length > 0 && !screenshot && (
              <div className="border-t border-warn/20 pt-2.5">
                <p className="text-caption font-medium text-fg-2">
                  {t("library.overview.changes.title")} ({notes.total})
                </p>
                <ul className="mt-1.5 space-y-1 text-caption text-fg-2">
                  {(showAllNotes ? notes.commits : notes.commits.slice(0, 4)).map((c) => (
                    <li key={c.sha} className="truncate">
                      <span className="font-mono text-fg-3">{c.sha.slice(0, 7)}</span> {c.title}
                    </li>
                  ))}
                </ul>
                {notes.commits.length > 4 && !showAllNotes && (
                  <button
                    type="button"
                    className="mt-1.5 text-caption font-medium text-accent-fg hover:underline"
                    onClick={() => setShowAllNotes(true)}
                  >
                    {t("legacy.showAllChanges")} ({notes.commits.length})
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        {p.custom && p.kind === "git" && (
          <div className="flex items-start gap-3 rounded-lg border border-line bg-fill-1 px-4 py-3">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" />
            <p className="text-body text-fg-2">{t("legacy.customRepoWarn")}</p>
          </div>
        )}
        <section>
          <h2 className="font-display text-section font-semibold tracking-[-0.01em] text-fg">{t("library.overview.about")}</h2>
          <p className="mt-3 max-w-[68ch] text-lead text-fg-2" data-selectable>
            {screenshot
              ? t("legacy.descriptionHidden")
              : aboutText(p.summary) || (p.kind === "zip" ? t("library.overview.aboutZip") : p.kind === "local" ? t("library.overview.aboutLocal") : t("library.overview.aboutNone"))}
          </p>
        </section>
        {!screenshot && p.highlights.length > 0 && (
          <List title={t("library.overview.works")} items={p.highlights} mark={<Check className="size-4 text-fg-3" strokeWidth={2.25} />} />
        )}
        {!screenshot && p.blockers.length > 0 && <List title={t("library.overview.issues")} items={p.blockers} mark={<span className="size-1.5 rounded-full bg-fg-4" />} />}
        {!screenshot && p.advice.length > 0 && (
          <section>
            <h3 className="text-lead font-semibold text-fg">{t("legacy.adviceTitle")}</h3>
            <ul className="mt-3 max-w-[68ch] space-y-3" data-selectable>
              {p.advice.map((a) => (
                <li key={a.id} className="flex flex-wrap items-start gap-3 rounded-lg border border-line bg-fill-1 px-4 py-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-body font-medium text-fg">{a.summary}</p>
                    <p className="text-caption text-fg-3">
                      {a.recommended ? t("legacy.adviceRecommended") : t("legacy.advicePossible")} · <span className="font-mono">{a.switch}</span>
                    </p>
                    <p className="text-caption text-fg-3">{a.source}</p>
                  </div>
                  <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => void run({ type: "apply_advice", repo: p.repo, id: a.id })}>
                    {t("library.advice.apply")}
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <div className="grid content-start gap-8 lg:grid-cols-2 xl:grid-cols-1">
        <YourPc project={p} />
        {!p.standalone && !screenshot && <SdkCard project={p} />}
      </div>
      <div className="content-start xl:col-span-2 2xl:col-span-1">
        <Group title={t("library.hero.details")}>
          <Row label={t("library.details.source")} hint={p.kind === "zip" ? t("library.hero.imported") : p.kind === "local" ? t("legacy.sourceLocal") : p.kind === "local_src" ? t("legacy.sourceLocalSrc") : p.custom ? t("library.hero.addedByLink") : t("legacy.sourceVip")} />
          {(p.kind === "git" || p.web_url) && (
            <Row label={t("library.details.repository")} hint={<span className="break-all">{screenshot ? alias.repo : p.web_url ?? p.repo}</span>}>
              {p.web_url && !screenshot && (
                <Button size="icon-sm" variant="ghost" aria-label={t("library.hero.openRepo")} onClick={() => void openUrl(p.web_url!)}>
                  <ExternalLink />
                </Button>
              )}
            </Row>
          )}
          {p.local_path && !screenshot && (
            <Row label={t("legacy.localFolderLabel")} hint={<span className="font-mono break-all" data-selectable>{p.local_path}</span>}>
              <Button size="icon-sm" variant="ghost" aria-label={t("common.openFolder")} onClick={() => void run({ type: "open", what: "project_folder", repo: p.repo })}>
                <FolderOpen />
              </Button>
            </Row>
          )}
          {p.compiled_path && !screenshot && (
            <Row label={t("legacy.compiledBuildFolder")} hint={<span className="font-mono break-all" data-selectable>{p.compiled_path}</span>}>
              <Button size="icon-sm" variant="ghost" aria-label={t("legacy.openCompiledBtn")} onClick={() => void run({ type: "open", what: "build_dir", repo: p.repo })}>
                <FolderOpen />
              </Button>
            </Row>
          )}
          {p.version && !screenshot && (
            <Row label={t("legacy.versionLabel")} hint={<span className="font-mono text-fg-2" data-selectable>{p.version}</span>} />
          )}
          <Row label={t("legacy.installed")} hint={p.installed ? (p.kind === "git" && !screenshot ? t("library.details.version", { version: shortCommit(p.built) ?? t("common.unknown") }) : t("common.yes")) : t("library.details.notYet")} />
          {p.activity && <Row label={t("library.details.updated")} hint={p.activity.updated_ago.replace(/^(Updated|Installed) /, "")} />}
          {p.activity?.last_run && <Row label={t("library.details.lastPlayed")} hint={p.activity.last_run} />}
          {p.listing.verification && (
            <Row
              label={t("legacy.verificationLabel")}
              hint={p.listing.verification === "portwatch" ? t("legacy.verificationPortWatch") : p.listing.verification === "self-reported" ? t("legacy.verificationSelf") : p.listing.verification}
            />
          )}
          {p.listing.pushed_at && !screenshot && (
            <Row label={t("legacy.lastPushLabel")} hint={<span className="tabular-nums">{p.listing.pushed_at.slice(0, 10)}</span>} />
          )}
          {!screenshot && (p.listing.stars != null || p.listing.forks != null || p.listing.commits7d != null) && (
            <Row
              label={t("legacy.githubStatsLabel")}
              hint={[
                p.listing.stars != null ? `★ ${p.listing.stars}` : null,
                p.listing.forks != null ? `${p.listing.forks} forks` : null,
                p.listing.open_issues != null ? `${p.listing.open_issues} issues` : null,
                p.listing.commits7d != null ? `${p.listing.commits7d} commits/7d` : null,
              ].filter(Boolean).join(" · ")}
            />
          )}
          {p.listing.mirror && !screenshot && (
            <Row label={t("shell.row.mirror")} hint={<span className="break-all">{p.listing.mirror}</span>} />
          )}
          <Row label={t("legacy.favoriteBtn")}>
            <div className="flex gap-1.5">
              <Button size="sm" variant={p.favorite ? "primary" : "ghost"} onClick={() => void run({ type: "set_favorite", repo: p.repo, on: !p.favorite })}>
                <Star className={cn(p.favorite && "fill-current")} /> {t("legacy.favoriteBtn")}
              </Button>
              <Button size="sm" variant={p.watched ? "primary" : "ghost"} onClick={() => void run({ type: "set_watched", repo: p.repo, on: !p.watched })}>
                <Eye /> {t("library.menu.watch")}
              </Button>
            </div>
          </Row>
        </Group>
        {!screenshot && (
          <Group title={t("library.folders.title")} description={t("library.folders.hint")}>
            <Row label={t("library.folders.game")} hint={t("library.folders.gameHint")}>
              <Button size="icon-sm" variant="ghost" aria-label={t("common.openFolder")} onClick={() => void run({ type: "open", what: "game_dir" })}>
                <FolderOpen />
              </Button>
            </Row>
            <Row label={t("library.folders.saves")} hint={t("library.folders.savesHint")}>
              <Button size="icon-sm" variant="ghost" aria-label={t("common.openFolder")} onClick={() => void run({ type: "open", what: "saves_dir", repo: p.repo })}>
                <FolderOpen />
              </Button>
            </Row>
            <Row label={t("library.folders.logs")} hint={t("library.folders.logsHint")}>
              <Button size="icon-sm" variant="ghost" aria-label={t("common.openFolder")} onClick={() => void run({ type: "open", what: "logs" })}>
                <FolderOpen />
              </Button>
            </Row>
          </Group>
        )}
        {!screenshot && (
          <Group title={t("bench.community.title")}>
            {community?.classes.length ? (
              (() => {
                const yourCls = community.classes.find((c) => c.gpu === community.your_class) ?? community.classes[0]
                const rows = yourCls?.rows ?? []
                const top = rows.find((r) => r.yours) ?? rows[0]
                return top ? (
                  <>
                    <Row label="GPU" hint={yourCls.gpu} />
                    <Row label="FPS" hint={top.fps ? `${top.fps.med.toFixed(1)} (${t("library.pc.runs", { count: top.n })})` : t("library.pc.runs", { count: top.n })} />
                    {top.fps && <Row label={t("library.pc.fpsLow")} hint={`${top.fps.p1.toFixed(1)} fps`} />}
                    {community.classes.slice(0, 5).map((cls) => {
                      const b = cls.rows[0]
                      if (!b) return null
                      return (
                        <Row
                          key={cls.gpu}
                          label={cls.gpu}
                          hint={b.fps ? `${b.fps.med.toFixed(1)} fps (${b.n})` : t("library.pc.runs", { count: b.n })}
                        />
                      )
                    })}
                  </>
                ) : (
                  <Row label={t("legacy.communityBenchEmpty")} />
                )
              })()
            ) : (
              <Row label={t("legacy.communityBenchEmpty")} />
            )}
          </Group>
        )}
      </div>
    </div>
  )
}

function List({ title, items, mark }: { title: string; items: string[]; mark: React.ReactNode }) {
  return (
    <section>
      <h3 className="text-lead font-semibold text-fg">{title}</h3>
      <ul className="mt-3 max-w-[68ch] space-y-2" data-selectable>
        {items.map((item) => (
          <li key={item} className="flex gap-3 text-body text-fg-2">
            <span className="grid h-5 w-4 shrink-0 place-items-center">{mark}</span>
            <span className="min-w-0">{item}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

const MARK: Record<Level, React.ReactNode> = {
  good: <Check className="size-4 text-ok" strokeWidth={2.25} />,
  close: <Minus className="size-4 text-warn" />,
  concern: <AlertTriangle className="size-4 text-warn" />,
  unknown: <Minus className="size-4 text-fg-4" />,
}

/** How this build suits the player's PC, from the author's report and the launcher's look at the hardware. */
function YourPc({ project: p }: { project: Project }) {
  const t = useT()
  const detected = useStore((s) => s.snap?.system ?? null)
  const spec = useStore((s) => s.snap?.settings)
  const system = useMemo(() => withSpec(detected, spec), [detected, spec])
  const filter = useStore((s) => s.snap?.settings.gpu_filter ?? 0)
  const a = assess(p, system)
  // Builds don't say which processor they need, so the processor is shown, not compared.
  const cpu: CompatCheck = {
    label: t("library.pc.processor"),
    value: system?.cpu ?? t("common.unknown"),
    level: "unknown",
    note: system?.cpu_cores ? t("library.pc.threads", { count: system.cpu_cores }) : t("library.pc.noCpuNeed"),
  }
  const detectedGpu = mainGpu(system)
  const cap = gpuCapabilities(detectedGpu)
  const extraChecks: CompatCheck[] = []
  if (detectedGpu) {
    extraChecks.push({
      label: t("system.meshShadersLabel"),
      value: cap.tier,
      level: cap.meshShaders,
      note: `${cap.meshNote} (${cap.frameGen})`,
    })
  }
  if (system?.os) {
    extraChecks.push({
      label: t("system.osBuildLabel"),
      value: `${system.os}${system.windows_build ? ` (${system.windows_build})` : ""}`,
      level: system.hags === false ? "close" : system.windows_build && system.windows_build >= 19045 ? "good" : "unknown",
      note: system.hags === true ? t("library.pc.hagsOn") : system.hags === false ? t("library.pc.hagsOff") : t("library.pc.hagsUnknown"),
    })
  }
  const vendor = detectedGpu?.vendor
  const target = vendor === "NVIDIA" ? 1 : 2
  const offerFilter = system && a.level === "concern" && matchesCard(p, system) === false && filter !== target
  return (
    <section className="space-y-2">
      <h3 className="px-1 text-body font-semibold text-fg">{t("library.pc.title")}</h3>
      {!system ? (
        <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-fill-1" aria-busy aria-label={t("library.pc.looking")}>
          <div className="px-4 py-3">
            <div className="h-4 w-4/5 animate-pulse rounded-xs bg-fill-3" />
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-2 px-4 py-3">
              <div className="flex justify-between gap-4">
                <div className="h-4 w-24 animate-pulse rounded-xs bg-fill-3" />
                <div className="h-4 w-16 animate-pulse rounded-xs bg-fill-2" />
              </div>
              <div className="h-3 w-40 animate-pulse rounded-xs bg-fill-2" />
            </div>
          ))}
        </div>
      ) : (
        <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-fill-1">
          <p className="px-4 py-3 text-body text-fg">{a.headline}</p>
          {[a.gpu, a.ram, a.vram, a.commit, ...(a.features ? [a.features] : []), cpu, ...extraChecks].map((c) => (
            <CheckRow key={c.label} check={c} />
          ))}
          {offerFilter && (
            <div className="px-4 py-2">
              <Button variant="ghost" size="sm" className="-ml-3" onClick={() => void run({ type: "set_gpu_filter", value: target })}>
                {t("library.pc.showForCard")}
              </Button>
            </div>
          )}
        </div>
      )}
      <p className="px-1 text-caption text-fg-4">{t("library.pc.memoryNote")}</p>
    </section>
  )
}

function SdkRow({
  label,
  ready,
  shared,
  present,
  total,
  canInstall,
  busy,
  onInstall,
}: {
  label: string
  ready: boolean
  shared: boolean
  present: number
  total: number
  canInstall: boolean
  busy: boolean
  onInstall: () => void
}) {
  const t = useT()
  const badge = ready
    ? shared
      ? t("sdk.readyShared")
      : t("sdk.readyLocal")
    : `${t("sdk.missing")} (${present}/${total})`
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
      <div className="min-w-0 space-y-0.5">
        <p className="text-body text-fg">{label}</p>
        <p className={cn("text-caption", ready ? "text-ok" : "text-warn")}>
          {badge} · {present}/{total} DLL
        </p>
      </div>
      {!ready && (
        <Button size="sm" variant="secondary" disabled={busy || !canInstall} onClick={onInstall}>
          <Download /> {canInstall ? t("sdk.installBtn") : t("sdk.scriptsUnavailable")}
        </Button>
      )}
    </div>
  )
}

function SdkCard({ project: p }: { project: Project }) {
  const t = useT()
  const busy = useStore((s) => s.snap?.job.running ?? false)
  const sdk = p.sdk
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <h3 className="text-body font-semibold text-fg">{t("sdk.title")}</h3>
        <button
          type="button"
          onClick={() => void run({ type: "open", what: "sdk_dir" })}
          className="cursor-pointer text-caption text-fg-3 transition-colors hover:text-fg"
        >
          {t("sdk.openCacheBtn")}
        </button>
      </div>
      <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-fill-1">
        <SdkRow
          label={t("sdk.dlssLabel")}
          ready={sdk.dlss_ready}
          shared={sdk.dlss_shared}
          present={sdk.dlss_present}
          total={sdk.dlss_total}
          canInstall={sdk.dlss_script}
          busy={busy}
          onInstall={() => void run({ type: "install_sdk", repo: p.repo, kind: "dlss" })}
        />
        <SdkRow
          label={t("sdk.fsrLabel")}
          ready={sdk.fsr_ready}
          shared={sdk.fsr_shared}
          present={sdk.fsr_present}
          total={sdk.fsr_total}
          canInstall={sdk.fsr_script}
          busy={busy}
          onInstall={() => void run({ type: "install_sdk", repo: p.repo, kind: "fsr" })}
        />
      </div>
      <p className="px-1 text-caption text-fg-4">{t("sdk.desc")}</p>
    </section>
  )
}

function CheckRow({ check: c }: { check: CompatCheck }) {
  const t = useT()
  return (
    <div className="flex gap-3 px-4 py-3">
      <span className="grid h-5 w-4 shrink-0 place-items-center" aria-label={t(`library.pc.mark.${c.level}`)}>{MARK[c.level]}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-4">
          <span className="shrink-0 text-body text-fg">{c.label}</span>
          <span className={cn("min-w-0 truncate text-right text-body", !c.value || c.value === "Unknown" ? "text-fg-4" : "text-fg-2")} title={c.value ?? undefined}>
            {c.value ?? t("common.unknown")}
          </span>
        </div>
        <p className="mt-0.5 text-caption text-fg-3">{c.note}</p>
      </div>
    </div>
  )
}

/** The summary after the sentence the hero already shows, or all of it when the hero shows none. */
function aboutText(summary: string) {
  const lead = leadSentence(summary)
  const rest = lead ? summary.trim().slice(lead.length).trim() : summary
  return rest || summary
}
