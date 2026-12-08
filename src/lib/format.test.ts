import { describe, expect, it } from "vitest"
import { MODES, formatBytes, fps, graphicsMode, recommendedMode, shortCommit, withMode } from "./format"
import type { Graphics, Project, SystemInfo } from "./types"

const graphics = (over: Partial<Graphics> = {}): Graphics => ({
  series_s: true,
  render_scale: 0.5,
  fix_8gb: false,
  bright_shadows: false,
  fullscreen: false,
  output: "Default",
  memory: "Light",
  ...over,
})

describe("formatBytes", () => {
  it("writes bytes, then 1024-based units with one decimal", () => {
    expect(formatBytes(0)).toBe("0 B")
    expect(formatBytes(1023)).toBe("1023 B")
    expect(formatBytes(1024)).toBe("1.0 KB")
    expect(formatBytes(1536)).toBe("1.5 KB")
    expect(formatBytes(1024 ** 3)).toBe("1.0 GB")
    expect(formatBytes(1024 ** 5)).toBe("1024.0 TB")
  })
})

describe("graphicsMode", () => {
  it("recognises each mode from its settings", () => {
    for (const mode of MODES) {
      expect(graphicsMode(withMode(graphics(), mode.id))).toBe(mode.id)
    }
  })

  it("is null for settings that match no mode", () => {
    expect(graphicsMode(graphics({ series_s: false, render_scale: 0.9, output: "Screen" }))).toBeNull()
  })
})

describe("recommendedMode", () => {
  const pc = (over: Partial<SystemInfo>) => ({ gpus: [], ram_gb: null, cpu: null, cpu_cores: null, ...over }) as SystemInfo
  it("is fast for small memory and balanced otherwise", () => {
    expect(recommendedMode(pc({ ram_gb: 32, gpus: [{ name: "RTX", vendor: "NVIDIA", vram_gb: 8 }] }))).toBe("fast")
    expect(recommendedMode(pc({ ram_gb: 16, gpus: [{ name: "RTX", vendor: "NVIDIA", vram_gb: 24 }] }))).toBe("fast")
    expect(recommendedMode(pc({ ram_gb: 32, gpus: [{ name: "RTX", vendor: "NVIDIA", vram_gb: 24 }] }))).toBe("balanced")
    expect(recommendedMode(null)).toBe("balanced")
  })
})

describe("small helpers", () => {
  it("rounds a frame rate only when it was measured", () => {
    expect(fps({ fps: null } as Project)).toBeNull()
    expect(fps({ fps: 0.4 } as Project)).toBeNull()
    expect(fps({ fps: 59.6 } as Project)).toBe(60)
  })

  it("shortens a commit to seven characters", () => {
    expect(shortCommit(null)).toBeNull()
    expect(shortCommit("0123456789abcdef")).toBe("0123456")
  })
})
