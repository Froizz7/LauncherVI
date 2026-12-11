import { describe, expect, it } from "vitest"
import { hardwareFitScore, mainGpu, matchesCard, ratio, sortProjects, withSpec } from "./compat"
import type { Assessment, Check, Level } from "./compat"
import type { Project, SystemInfo } from "./types"

const system = (over: Partial<SystemInfo> = {}): SystemInfo => ({
  gpus: [],
  ram_gb: null,
  cpu: null,
  cpu_cores: null,
  ...over,
})

const project = (over: Partial<Project> = {}): Project =>
  ({
    name: "Test",
    gpu: [],
    fps: null,
    kind: "git",
    custom: false,
    listing: { stars: null, commits7d: null, pushed_at: null },
    ...over,
  }) as Project

describe("ratio", () => {
  it("is good at 95% of what was used, close at 80%, else concern", () => {
    expect(ratio(95, 100)).toBe("good")
    expect(ratio(100, 100)).toBe("good")
    expect(ratio(94.9, 100)).toBe("close")
    expect(ratio(80, 100)).toBe("close")
    expect(ratio(79.9, 100)).toBe("concern")
  })
})

describe("mainGpu", () => {
  it("picks the discrete card: NVIDIA, then AMD, then Intel, then the most VRAM", () => {
    expect(mainGpu(null)).toBeNull()
    expect(mainGpu(system())).toBeNull()
    const gpus = [
      { name: "Intel UHD", vendor: "Intel" as const, vram_gb: 32 },
      { name: "RX 7600", vendor: "AMD" as const, vram_gb: 8 },
      { name: "RTX 3060", vendor: "NVIDIA" as const, vram_gb: 12 },
    ]
    expect(mainGpu(system({ gpus }))?.name).toBe("RTX 3060")
    expect(mainGpu(system({ gpus: gpus.slice(0, 2) }))?.name).toBe("RX 7600")
  })
})

describe("matchesCard", () => {
  it("is null when either the card or the build's list is unknown", () => {
    expect(matchesCard(project(), null)).toBeNull()
    expect(matchesCard(project(), system())).toBeNull()
    expect(matchesCard(project({ gpu: [] }), system({ gpus: [{ name: "RTX", vendor: "NVIDIA", vram_gb: 8 }] }))).toBeNull()
  })

  it("compares the main card's maker with the build's, ignoring case", () => {
    const pc = system({ gpus: [{ name: "RTX 3060", vendor: "NVIDIA", vram_gb: 12 }] })
    expect(matchesCard(project({ gpu: ["nvidia"] }), pc)).toBe(true)
    expect(matchesCard(project({ gpu: ["AMD"] }), pc)).toBe(false)
  })
})

describe("withSpec", () => {
  it("leaves the system as is when no spec is set", () => {
    const pc = system({ ram_gb: 16 })
    expect(withSpec(pc, undefined)).toBe(pc)
    expect(withSpec(pc, { spec_ram_gb: null, spec_vram_gb: null })).toBe(pc)
  })

  it("overrides RAM and the first GPU's VRAM, and adds a GPU when none was found", () => {
    const pc = system({ ram_gb: 16, gpus: [{ name: "RTX", vendor: "NVIDIA", vram_gb: 8 }] })
    const spec = withSpec(pc, { spec_ram_gb: 32, spec_vram_gb: 24 })
    expect(spec?.ram_gb).toBe(32)
    expect(spec?.gpus[0].vram_gb).toBe(24)

    const bare = withSpec(null, { spec_ram_gb: 8, spec_vram_gb: 4 })
    expect(bare?.ram_gb).toBe(8)
    expect(bare?.gpus).toEqual([{ name: "Unknown", vendor: "Other", vram_gb: 4 }])
  })
})

describe("hardwareFitScore", () => {
  const check = (level: Level): Check => ({ level, label: "", value: null, note: "" })
  const fit = (over: Partial<Assessment> = {}): Assessment => ({
    level: "good",
    headline: "",
    warning: null,
    gpu: check("good"),
    ram: check("good"),
    vram: check("good"),
    commit: check("good"),
    features: check("good"),
    ...over,
  })

  it("is unknown when nothing is known", () => {
    expect(
      hardwareFitScore(
        fit({ gpu: check("unknown"), ram: check("unknown"), vram: check("unknown"), commit: check("unknown"), features: null }),
      ),
    ).toBeNull()
  })

  it("adds up the weighted bands, to five points", () => {
    expect(hardwareFitScore(fit())).toBe(100)
    expect(hardwareFitScore(fit({ features: null }))).toBe(90)
  })

  it("caps a GPU mismatch and a missing feature at 20 and 10", () => {
    expect(hardwareFitScore(fit({ gpu: check("concern") }))).toBe(20)
    expect(hardwareFitScore(fit({ features: check("concern") }))).toBe(10)
  })

  it("caps a memory shortfall at 60", () => {
    expect(hardwareFitScore(fit({ vram: check("concern") }))).toBe(60)
  })
})

describe("sortProjects", () => {
  const list = [
    project({ name: "Zulu", kind: "local" }),
    project({ name: "alpha", kind: "git" }),
    project({ name: "Beta", kind: "local_src" }),
    project({ name: "custom", kind: "git", custom: true }),
  ]

  it("keeps the given order for sort 0, without copying", () => {
    expect(sortProjects(list, 0)).toBe(list)
  })

  it("sorts by source kind, then by name", () => {
    expect(sortProjects(list, 5).map((p) => p.name)).toEqual(["alpha", "custom", "Beta", "Zulu"])
  })

  it("sorts by name case-insensitively", () => {
    expect(sortProjects(list, 1).map((p) => p.name)).toEqual(["alpha", "Beta", "custom", "Zulu"])
  })

  it("sorts by last push, newest first, unknown last", () => {
    const pushed = [
      project({ name: "old", listing: { pushed_at: "2024-01-01" } as Project["listing"] }),
      project({ name: "none", listing: { pushed_at: null } as Project["listing"] }),
      project({ name: "new", listing: { pushed_at: "2026-01-01" } as Project["listing"] }),
    ]
    expect(sortProjects(pushed, 6).map((p) => p.name)).toEqual(["new", "old", "none"])
  })

  it("sorts numbers high to low, unknown last", () => {
    const fps = [project({ name: "low", fps: 30 }), project({ name: "none", fps: null }), project({ name: "high", fps: 120 })]
    expect(sortProjects(fps, 2).map((p) => p.name)).toEqual(["high", "low", "none"])
  })
})
