import { describe, expect, it } from "vitest"
import { readPortStatus } from "./portwatch"

const build = (over: Record<string, unknown> = {}) => ({
  status: "testing",
  name: "Example",
  repo: "owner/example",
  testers: 12,
  withEvidence: 10,
  lab: { score: 50, reached: "world", tracks: { render: 0.8 } },
  gta: { fps: 30, vramGb: 8, ramGb: 16 },
  ...over,
})

const data = (builds: Record<string, unknown>) => ({ updated: "2026-12-08", builds })

describe("readPortStatus", () => {
  it("keeps scored, evidenced builds and ranks them by score then testers", () => {
    const report = readPortStatus(
      data({
        low: build({ name: "Low", lab: { score: 20, reached: "menu" } }),
        high: build({ name: "High", lab: { score: 80, reached: "world" } }),
        tie: build({ name: "Tie", testers: 99, lab: { score: 80 } }),
        untested: build({ withEvidence: 9 }),
        rejected: build({ status: "rejected" }),
        retired: build({ repo: "DexNom/VIctory" }),
        unscored: build({ lab: {} }),
      }),
    )
    expect(report.race.map((r) => r.name)).toEqual(["Tie", "High", "Low"])
    expect(report.race.map((r) => r.rank)).toEqual([1, 2, 3])
    expect(report.top3Average).toBe(60)
    expect(report.updatedAt).toBe("2026-12-08")
  })

  it("shapes one entry with its links and numbers", () => {
    const [only] = readPortStatus(
      data({
        "victory-xmem": build({
          name: "XMem",
          repo: "someone/xmem",
          fpsRange: [24, 40],
          rt: "on",
          byVendor: { NVIDIA: 3, AMD: 1 },
          lab: { score: 61.5, reached: "boots", tracks: { render: 0.75 } },
          gta: { fps: 32, vramGb: 12, ramGb: 32 },
        }),
      }),
    ).race
    expect(only).toMatchObject({
      key: "victory-xmem",
      rank: 1,
      name: "XMem",
      repoUrl: "https://github.com/someone/xmem",
      reportUrl: "https://portwatch-vi.xyz/lab/#report/victory-xmem",
      score: 61.5,
      reached: "boots",
      fps: 32,
      fpsRange: [24, 40],
      render: 0.75,
      vramGb: 12,
      ramGb: 32,
      rt: "on",
      gpus: ["NVIDIA", "AMD"],
    })
  })

  it("keeps at most ten", () => {
    const many = Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`b${i}`, build({ name: `B${i}`, lab: { score: i + 1 } })]))
    expect(readPortStatus(data(many)).race).toHaveLength(10)
  })

  it("gives an empty report for junk", () => {
    for (const junk of [null, 3, "x", [], {}]) {
      expect(readPortStatus(junk)).toEqual({ updatedAt: "", top3Average: 0, race: [] })
    }
  })
})
