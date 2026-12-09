/**
 * Portwatch VI's community data (portwatch-vi.xyz/data/community.json): the main bar and the
 * race, from PortWatch Lab player tests. Same rules as the site: only builds still "testing"
 * with a score, at least 10 reports with evidence, no repository taken down for a DMCA notice;
 * ranked by score, then by the number of testers.
 */
export interface RaceEntry {
  key: string
  rank: number
  name: string
  repoUrl: string | null
  reportUrl: string
  score: number
  reached: string
  fps: number | null
  fpsRange: [number, number] | null
  render: number | null
  vramGb: number | null
  ramGb: number | null
  rt: "on" | "off" | null
  testers: number
  evidence: number
  gpus: string[]
}

export interface PortStatusReport {
  updatedAt: string
  top3Average: number
  race: RaceEntry[]
}

const RETIRED_REPOS = ["trustno1-coder/VIctory-NVIDIA", "DexNom/VIctory"]
const MIN_EVIDENCE = 10
const REPORT_URL = "https://portwatch-vi.xyz/lab/#report/"
export const PORTWATCH_SITE = "https://portwatch-vi.xyz/"

const object = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null
const text = (value: unknown, fallback = ""): string => (typeof value === "string" ? value : fallback)
const number = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0)
const positive = (value: unknown): number | null => {
  const n = number(value)
  return n > 0 ? n : null
}

interface Ranked {
  build: Record<string, unknown>
  key: string
  name: string
  repo: string
  score: number
  testers: number
  evidence: number
  reached: string
}

function entry(ranked: Ranked, rank: number): RaceEntry {
  const { build } = ranked
  const gta = object(build.gta) ?? {}
  const lab = object(build.lab) ?? {}
  const tracks = object(lab.tracks) ?? {}
  const range = Array.isArray(build.fpsRange) && build.fpsRange.length === 2 ? build.fpsRange : null
  const rt = text(build.rt)
  return {
    key: ranked.key,
    rank,
    name: ranked.name,
    repoUrl: ranked.repo.includes("/") ? `https://github.com/${ranked.repo}` : null,
    reportUrl: REPORT_URL + encodeURIComponent(ranked.key),
    score: ranked.score,
    reached: ranked.reached,
    fps: positive(gta.fps),
    fpsRange: range ? [number(range[0]), number(range[1])] : null,
    render: positive(tracks.render),
    vramGb: positive(gta.vramGb),
    ramGb: positive(gta.ramGb),
    rt: rt === "on" || rt === "off" ? rt : null,
    testers: ranked.testers,
    evidence: ranked.evidence,
    gpus: Object.keys(object(build.byVendor) ?? {}),
  }
}

/** The report in the JSON the site serves; an empty race when it holds no ranked build. */
export function readPortStatus(root: unknown): PortStatusReport {
  const data = object(root) ?? {}
  const ranked: Ranked[] = []
  for (const [key, value] of Object.entries(object(data.builds) ?? {})) {
    const build = object(value)
    if (!build || text(build.status).toLowerCase() !== "testing") continue
    const lab = object(build.lab)
    const score = number(lab?.score)
    if (!lab || score <= 0) continue
    const repo = text(build.repo)
    if (repo && RETIRED_REPOS.some((retired) => retired.toLowerCase() === repo.toLowerCase())) continue
    const evidence = number(build.withEvidence)
    if (evidence < MIN_EVIDENCE) continue
    ranked.push({
      build,
      key,
      name: text(build.name, key),
      repo,
      score,
      testers: number(build.testers),
      evidence,
      reached: text(lab.reached, "groundwork"),
    })
  }
  ranked.sort((a, b) => b.score - a.score || b.testers - a.testers)
  const top3 = ranked.slice(0, 3)
  return {
    updatedAt: text(data.updated),
    top3Average: top3.length ? Math.round((top3.reduce((sum, r) => sum + r.score, 0) / top3.length) * 10) / 10 : 0,
    race: ranked.slice(0, 10).map((r, i) => entry(r, i + 1)),
  }
}
