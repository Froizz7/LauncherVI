import { Globe, RefreshCw } from "lucide-react"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Segmented } from "@/components/ui/segmented"
import { Spinner } from "@/components/ui/spinner"
import { useT, intlLocale } from "@/i18n"
import { act, openUrl } from "@/lib/api"
import { ACTIVITY_SITE, readActivityBuilds, type ActivityBuild } from "@/lib/activity"
import { PORTWATCH_SITE, readPortStatus, type PortStatusReport, type RaceEntry } from "@/lib/portwatch"

/** Gold, silver, bronze for the podium. */
const MEDALS = ["#fbbf24", "#cbd5e1", "#fb923c"]

/** The site's timestamp in the player's language and time zone; a plain date stays readable. */
function updatedText(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(intlLocale(), { dateStyle: "medium", timeStyle: "short" }).format(date)
}

const tone = (score: number) => (score >= 90 ? "var(--color-ok)" : score >= 70 ? "var(--color-warn)" : "var(--color-bad)")

function ScoreBar({ score }: { score: number }) {
  return (
    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-fill-2">
      <div
        className="h-full rounded-full transition-[width]"
        style={{ width: `${Math.min(score, 100)}%`, background: tone(score) }}
      />
    </div>
  )
}

function Details({ r }: { r: RaceEntry }) {
  const t = useT()
  return (
    <p className="flex flex-wrap gap-1.5 text-caption text-fg-3">
      {r.fps != null && (
        <span className="rounded bg-fill-2 px-1.5 py-0.5 font-mono">
          {r.fps} FPS{r.fpsRange ? ` (${r.fpsRange[0]}–${r.fpsRange[1]})` : ""}
        </span>
      )}
      {r.render != null && <span className="rounded bg-fill-2 px-1.5 py-0.5 font-mono">{Math.round(r.render * 100)}%</span>}
      {(r.vramGb != null || r.ramGb != null) && (
        <span className="rounded bg-fill-2 px-1.5 py-0.5 font-mono">
          {[r.vramGb != null ? `${r.vramGb} GB VRAM` : null, r.ramGb != null ? `${r.ramGb} GB RAM` : null].filter(Boolean).join(" · ")}
        </span>
      )}
      {r.rt && <span className="rounded bg-fill-2 px-1.5 py-0.5">{r.rt === "on" ? t("shell.portwatch.rtOn") : t("shell.portwatch.rtOff")}</span>}
      {r.gpus.length > 0 && <span className="rounded bg-fill-2 px-1.5 py-0.5">{r.gpus.join(" / ")}</span>}
    </p>
  )
}

export function PortwatchView() {
  const t = useT()
  const [source, setSource] = useState<"portwatch" | "activity">("portwatch")
  const [report, setReport] = useState<PortStatusReport | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    act<unknown>({ type: "port_status" })
      .then((data) => {
        if (!cancelled) setReport(readPortStatus(data))
      })
      .catch((e) => {
        if (!cancelled) setError(String(e))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [tick])

  const reached = (key: string) => (t as (key: string) => string)(`shell.portwatch.reached.${key}`)

  return (
    <div className="mx-auto flex h-full w-full max-w-[1100px] flex-col gap-5 overflow-y-auto px-10 py-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="font-display text-page font-semibold text-fg">{t("shell.portwatch.title")}</h1>
        <div className="flex items-center gap-2">
          <Segmented
            label={t("shell.portwatch.source")}
            size="sm"
            value={source}
            options={[
              { value: "portwatch", label: "PortWatch VI" },
              // i18n-ignore: site name.
              { value: "activity", label: "actiVIty" },
            ]}
            onChange={(value) => setSource(value as "portwatch" | "activity")}
          />
          <Button size="sm" variant="ghost" onClick={() => void openUrl(source === "activity" ? ACTIVITY_SITE : PORTWATCH_SITE)}>
            <Globe /> {source === "activity" ? t("shell.portwatch.activityOpenSite") : t("shell.portwatch.openSite")}
          </Button>
          <Button size="sm" variant="secondary" disabled={loading} onClick={() => setTick((n) => n + 1)}>
            {loading ? <Spinner /> : <RefreshCw />} {t("common.refresh")}
          </Button>
        </div>
      </header>

      {source === "activity" ? (
        <ActivityPanel tick={tick} />
      ) : error ? (
        <p className="rounded-lg border border-line bg-fill-1 p-4 text-body text-bad">{t("shell.portwatch.error")}</p>
      ) : !report ? (
        <div className="flex flex-1 items-center justify-center">
          <Spinner />
        </div>
      ) : (
        <>
          <section className="relative overflow-hidden rounded-2xl border border-line bg-fill-1 p-5">
            <div
              className="pointer-events-none absolute -top-28 right-0 size-72 rounded-full"
              style={{ background: "radial-gradient(circle, var(--color-accent-soft), transparent 70%)" }}
            />
            <div className="relative flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-lead font-medium text-fg">
                  {t("shell.portwatch.topAverage", { score: report.top3Average.toFixed(1) })}
                </p>
                {report.updatedAt && <p className="mt-1 text-caption text-fg-3">{t("shell.portwatch.updated", { date: updatedText(report.updatedAt) })}</p>}
              </div>
              <span className="rounded-full border border-line bg-fill-1 px-2.5 py-1 font-mono text-caption text-fg-3">
                {report.race.length}/10
              </span>
            </div>
            <div className="relative mt-3 h-2 overflow-hidden rounded-full bg-fill-2">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(report.top3Average, 100)}%`,
                  background: "linear-gradient(90deg, var(--color-accent), var(--color-accent-fg))",
                }}
              />
            </div>
          </section>

          {report.race.length === 0 ? (
            <p className="text-body text-fg-3">{t("shell.portwatch.empty")}</p>
          ) : (
            <>
              <section className="grid gap-3 md:grid-cols-3">
                {report.race.slice(0, 3).map((r) => (
                  <article
                    key={r.key}
                    className="relative overflow-hidden rounded-xl border border-line bg-fill-1 p-4 transition-colors hover:border-line-2"
                  >
                    <span
                      className="absolute inset-x-0 top-0 h-px"
                      style={{ background: `linear-gradient(90deg, transparent, ${MEDALS[r.rank - 1]}, transparent)` }}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="grid size-7 place-items-center rounded-full text-caption font-bold"
                        style={{ background: `${MEDALS[r.rank - 1]}22`, color: MEDALS[r.rank - 1] }}
                      >
                        {r.rank}
                      </span>
                      <span className="font-mono text-caption font-semibold" style={{ color: tone(r.score) }}>
                        {r.score.toFixed(1)}%
                      </span>
                    </div>
                    <div className="mt-3 min-w-0">
                      {r.repoUrl ? (
                        <button
                          type="button"
                          onClick={() => void openUrl(r.repoUrl!)}
                          className="block max-w-full truncate text-left text-body font-medium text-fg hover:text-accent-fg"
                        >
                          {r.name}
                        </button>
                      ) : (
                        <span className="block max-w-full truncate text-body font-medium text-fg">{r.name}</span>
                      )}
                      <p className="mt-0.5 text-caption text-fg-3">{reached(r.reached)}</p>
                    </div>
                    <ScoreBar score={r.score} />
                    <div className="mt-2">
                      <Details r={r} />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-caption text-fg-4">
                        {t("shell.portwatch.testers", { testers: r.testers, evidence: r.evidence })}
                      </span>
                      <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => void openUrl(r.reportUrl)}>
                        {t("shell.portwatch.report")}
                      </Button>
                    </div>
                  </article>
                ))}
              </section>

              {report.race.length > 3 && (
                <ol className="overflow-hidden rounded-xl border border-line bg-fill-1">
                  {report.race.slice(3).map((r) => (
                    <li key={r.key} className="flex items-start gap-3 border-t border-line px-4 py-3 first:border-t-0">
                      <span className="w-6 shrink-0 pt-0.5 text-center font-mono text-caption text-fg-3">{r.rank}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {r.repoUrl ? (
                            <button
                              type="button"
                              onClick={() => void openUrl(r.repoUrl!)}
                              className="truncate text-left text-body font-medium text-fg hover:text-accent-fg"
                            >
                              {r.name}
                            </button>
                          ) : (
                            <span className="truncate text-body font-medium text-fg">{r.name}</span>
                          )}
                          <span className="ml-auto shrink-0 font-mono text-caption font-semibold" style={{ color: tone(r.score) }}>
                            {r.score.toFixed(1)}%
                          </span>
                        </div>
                        <ScoreBar score={r.score} />
                        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span className="text-caption text-fg-3">{reached(r.reached)}</span>
                          <Details r={r} />
                        </div>
                        <p className="mt-1 text-caption text-fg-4">
                          {t("shell.portwatch.testers", { testers: r.testers, evidence: r.evidence })}
                        </p>
                      </div>
                      <Button size="sm" variant="ghost" className="shrink-0" onClick={() => void openUrl(r.reportUrl)}>
                        {t("shell.portwatch.report")}
                      </Button>
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}

/** actiVIty's ranked builds, read from activity.wtf when its API key is set. */
function ActivityPanel({ tick }: { tick: number }) {
  const t = useT()
  const [builds, setBuilds] = useState<ActivityBuild[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelled = false
    setError(false)
    act<unknown>({ type: "activity_builds" })
      .then((data) => {
        if (!cancelled) setBuilds(readActivityBuilds(data))
      })
      .catch(() => {
        if (!cancelled) setError(true)
      })
    return () => {
      cancelled = true
    }
  }, [tick])

  if (error) {
    return (
      <div className="rounded-lg border border-line bg-fill-1 p-4">
        <p className="text-body text-bad">{t("shell.portwatch.activityError")}</p>
        <p className="mt-1 text-caption text-fg-3">{t("shell.portwatch.activityHint")}</p>
      </div>
    )
  }
  if (!builds) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner />
      </div>
    )
  }
  if (builds.length === 0) return <p className="text-body text-fg-3">{t("shell.portwatch.empty")}</p>

  return (
    <ol className="overflow-hidden rounded-xl border border-line bg-fill-1">
      {builds.map((b) => (
        <li key={b.key} className="flex items-start gap-3 border-t border-line px-4 py-3 first:border-t-0">
          <span className="w-6 shrink-0 pt-0.5 text-center font-mono text-caption text-fg-3">{b.rank}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              {b.url ? (
                <button
                  type="button"
                  onClick={() => void openUrl(b.url!)}
                  className="truncate text-left text-body font-medium text-fg hover:text-accent-fg"
                >
                  {b.name}
                </button>
              ) : (
                <span className="truncate text-body font-medium text-fg">{b.name}</span>
              )}
              {b.score != null && (
                <span className="ml-auto shrink-0 font-mono text-caption font-semibold" style={{ color: tone(b.score) }}>
                  {b.score.toFixed(1)}%
                </span>
              )}
            </div>
            {b.score != null && <ScoreBar score={b.score} />}
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-caption text-fg-3">
              {b.status && <span className="rounded bg-fill-2 px-1.5 py-0.5">{b.status}</span>}
              {b.fps != null && <span className="rounded bg-fill-2 px-1.5 py-0.5 font-mono">{b.fps} FPS</span>}
              {b.vendors.map((v) => (
                <span key={v} className="rounded bg-fill-2 px-1.5 py-0.5">
                  {v}
                </span>
              ))}
              {b.stars != null && <span>{t("shell.portwatch.stars", { count: b.stars })}</span>}
              {b.events7d != null && <span>{t("shell.portwatch.events", { count: b.events7d })}</span>}
              {b.updatedAt && <span>{t("shell.portwatch.updated", { date: updatedText(b.updatedAt) })}</span>}
            </div>
          </div>
          {b.repoUrl && (
            <Button size="sm" variant="ghost" className="shrink-0" onClick={() => void openUrl(b.repoUrl!)}>
              {t("shell.portwatch.repo")}
            </Button>
          )}
        </li>
      ))}
    </ol>
  )
}
