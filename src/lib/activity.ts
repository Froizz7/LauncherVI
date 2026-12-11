/**
 * actiVIty's ranked builds (activity.wtf/api/v1/builds): the same list the site shows, retired
 * builds left out and ranked like the API ranks them.
 */
export interface ActivityBuild {
  key: string
  rank: number
  name: string
  score: number | null
  status: string | null
  os: string | null
  url: string | null
  repoUrl: string | null
  stars: number | null
  fps: number | null
  vendors: string[]
  summary: string
  events7d: number | null
  updatedAt: string | null
}

export const ACTIVITY_SITE = "https://activity.wtf/"

const object = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null)
const count = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null)
const https = (value: unknown): string | null => {
  const url = text(value)
  return url && url.startsWith("https://") ? url : null
}

/** The builds in actiVIty's answer: a list, or an object holding it. */
export function readActivityBuilds(root: unknown): ActivityBuild[] {
  const body = object(root) ?? {}
  const list = Array.isArray(root) ? root : (Array.isArray(body.builds) ? body.builds : Array.isArray(body.data) ? body.data : Array.isArray(body.items) ? body.items : [])
  const builds: ActivityBuild[] = []
  list.forEach((value, at) => {
    const b = object(value)
    if (!b || b.retiredAt != null) return
    const repo = object(b.repo) ?? {}
    const key = text(b.id) ?? text(b.slug) ?? `build-${at}`
    const vendors = Array.isArray(b.vendors) ? b.vendors.filter((v): v is string => typeof v === "string") : []
    builds.push({
      key,
      rank: count(b.rank) ?? at + 1,
      name: text(b.name) ?? key,
      score: count(b.score),
      status: text(b.status),
      os: text(b.os),
      url: https(b.url),
      repoUrl: https(repo.url),
      stars: count(repo.stars),
      fps: count(object(b.benchmark)?.avgFps),
      vendors,
      summary: text(b.summary) ?? "",
      events7d: count(repo.eventsLast7d),
      updatedAt: text(b.updatedAt),
    })
  })
  return builds.sort((a, b) => a.rank - b.rank)
}
