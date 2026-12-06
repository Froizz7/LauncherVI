import { t } from "@/i18n"
import { featuresCheck } from "./hardware"
import type { Project, SystemInfo } from "./types"

/**
 * How a build suits the player's PC, from what is known: the cards it was
 * made for, and the memory its author reported it using. Reported use is not
 * a minimum, so the words stay careful: "below what the author reported",
 * never "won't run".
 *
 * The verdicts are the ones "Can my PC run GTA VI?" (portwatch-vi, lib/pc-check.ts)
 * gives a part: yes, close, no. A part is yes at 95% of what is wanted (benchmark
 * suites differ by about that much) and close at 80%. `concern` is the "no".
 */
export type Level = "good" | "close" | "concern" | "unknown"

export interface Check {
  level: Level
  label: string
  value: string | null
  note: string
}

export interface Assessment {
  level: Level
  headline: string
  /** One line for a build that doesn't fit (or only just does): what to watch for. Null when it fits. */
  warning: string | null
  gpu: Check
  ram: Check
  vram: Check
  commit: Check
  features: Check | null
}

type Gpu = SystemInfo["gpus"][number]

/** The card that plays games: a discrete NVIDIA or AMD one before integrated graphics. */
export function mainGpu(system: SystemInfo | null): Gpu | null {
  if (!system || system.gpus.length === 0) return null
  const rank = (g: Gpu) => (g.vendor === "NVIDIA" ? 0 : g.vendor === "AMD" ? 1 : g.vendor === "Intel" ? 2 : 3)
  return [...system.gpus].sort((a, b) => rank(a) - rank(b) || (b.vram_gb ?? 0) - (a.vram_gb ?? 0))[0]
}

/** Whether `p` was made for the player's card: null when either is unknown. */
export function matchesCard(p: Project, system: SystemInfo | null): boolean | null {
  const gpu = mainGpu(system)
  if (!gpu || p.gpu.length === 0 || (gpu.vendor !== "NVIDIA" && gpu.vendor !== "AMD" && gpu.vendor !== "Intel")) return null
  return p.gpu.some((g) => g.toLowerCase() === gpu.vendor.toLowerCase())
}

/**
 * The PC the fit is judged on: what the launcher found, with the player's own RAM and
 * video memory where they set them under "By PC spec" (Settings are in the filter menu).
 */
export function withSpec(
  system: SystemInfo | null,
  spec: { spec_ram_gb: number | null; spec_vram_gb: number | null } | undefined,
): SystemInfo | null {
  if (!spec || (spec.spec_ram_gb == null && spec.spec_vram_gb == null)) return system
  const base: SystemInfo = system ?? { gpus: [], ram_gb: null, cpu: null, cpu_cores: null }
  const gpus = base.gpus.map((g, i) => (i === 0 && spec.spec_vram_gb != null ? { ...g, vram_gb: spec.spec_vram_gb } : g))
  if (base.gpus.length === 0 && spec.spec_vram_gb != null) gpus.push({ name: "Unknown", vendor: "Other", vram_gb: spec.spec_vram_gb })
  return { ...base, gpus, ram_gb: spec.spec_ram_gb ?? base.ram_gb }
}

export function isLocalSource(p: Project): boolean {
  return p.kind === "local" || p.kind === "local_src" || p.kind === "zip"
}

export interface GpuCapability {
  tier: string
  meshShaders: Level
  meshNote: string
  frameGen: string
  dlss: boolean
}

/** Hardware capability assessment aligned with VIctory GPU requirements (SM 6.6 Mesh Shaders / Frame Gen). */
export function gpuCapabilities(gpu: Gpu | null): GpuCapability {
  if (!gpu) {
    return { tier: "Unknown", meshShaders: "unknown", meshNote: "GPU not detected yet.", frameGen: "Unknown", dlss: false }
  }
  const n = gpu.name.toUpperCase()
  if (gpu.vendor === "NVIDIA") {
    if (/RTX\s*50\d{2}/.test(n)) {
      return {
        tier: "Blackwell (RTX 50)",
        meshShaders: "good",
        meshNote: "Hardware Mesh Shaders (SM 6.6) & FP8 native.",
        frameGen: "DLSS 4 Multi-Frame Gen (2x–6x)",
        dlss: true,
      }
    }
    if (/RTX\s*40\d{2}/.test(n)) {
      return {
        tier: "Ada Lovelace (RTX 40)",
        meshShaders: "good",
        meshNote: "Hardware Mesh Shaders (SM 6.6).",
        frameGen: "DLSS 3 Frame Gen (2x) + MFG Unlocker option",
        dlss: true,
      }
    }
    if (/RTX\s*(20|30)\d{2}|RTX\s/.test(n)) {
      return {
        tier: "Turing / Ampere (RTX 20/30)",
        meshShaders: "good",
        meshNote: "Hardware Mesh Shaders (SM 6.6).",
        frameGen: "DLSS Super Resolution + FSR 3 Frame Gen (or MFG Unlocker)",
        dlss: true,
      }
    }
    if (/GTX\s*16\d{2}/.test(n)) {
      return {
        tier: "Turing (GTX 16)",
        meshShaders: "good",
        meshNote: "Hardware Mesh Shaders supported (Turing).",
        frameGen: "FSR 3 Frame Gen (no DLSS cores)",
        dlss: false,
      }
    }
    if (/GTX\s*(9|10)\d{2}/.test(n)) {
      return {
        tier: "Pascal / Maxwell (legacy)",
        meshShaders: "concern",
        meshNote: "Missing D3D12 Ultimate Mesh Shaders — DX12 builds may fail to boot.",
        frameGen: "FSR 3 fallback only",
        dlss: false,
      }
    }
    return {
      tier: "NVIDIA GeForce",
      meshShaders: "unknown",
      meshNote: "Requires Turing (RTX 20 / GTX 16) or newer for Mesh Shaders.",
      frameGen: "DLSS / FSR 3 depending on architecture",
      dlss: true,
    }
  }
  if (gpu.vendor === "AMD") {
    if (/RX\s*(6|7|8|9)\d{2}/.test(n) || /RDNA\s*[234]/.test(n)) {
      return {
        tier: "AMD RDNA 2/3/4",
        meshShaders: "good",
        meshNote: "Hardware Mesh Shaders (SM 6.6).",
        frameGen: "AMD FSR 3 Frame Generation",
        dlss: false,
      }
    }
    if (/RX\s*5\d{2}/.test(n)) {
      return {
        tier: "AMD older architecture",
        meshShaders: "concern",
        meshNote: "Pre-RDNA 2 cards lack hardware Mesh Shaders (SM 6.6).",
        frameGen: "FSR 3",
        dlss: false,
      }
    }
    return {
      tier: "AMD Radeon",
      meshShaders: "unknown",
      meshNote: "RDNA 2 (RX 6000) or newer required for Mesh Shaders.",
      frameGen: "AMD FSR 3",
      dlss: false,
    }
  }
  if (gpu.vendor === "Intel") {
    if (/ARC/.test(n)) {
      return {
        tier: "Intel Arc (Alchemist / Battlemage)",
        meshShaders: "good",
        meshNote: "Hardware Mesh Shaders (SM 6.6).",
        frameGen: "FSR 3 / XeSS",
        dlss: false,
      }
    }
    return {
      tier: "Intel integrated / older",
      meshShaders: "concern",
      meshNote: "Integrated GPUs generally lack bandwidth and Mesh Shaders needed.",
      frameGen: "Limited",
      dlss: false,
    }
  }
  return {
    tier: gpu.vendor,
    meshShaders: "unknown",
    meshNote: "Verify DirectX 12 Ultimate (Mesh Shaders SM 6.6).",
    frameGen: "FSR 3",
    dlss: false,
  }
}

/** The list's order. 0 keeps the order the launcher was given (VIPortLive's), the rest sort by it. */
export const SORTS = ["VIPortLive order", "Name", "Frame rate", "Stars", "Recent commits", "Source (Catalog / Local)", "Last push"] as const

/** A stable sort of a project list by the chosen order; unknown values sort last. */
export function sortProjects(list: Project[], sort: number): Project[] {
  if (sort === 0) return list
  if (sort === 5) {
    const rank = (p: Project) =>
      p.kind === "git" && !p.custom ? 0 : p.kind === "git" ? 1 : p.kind === "local_src" ? 2 : p.kind === "local" ? 3 : 4
    return [...list].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
  }
  if (sort === 6) {
    return [...list].sort((a, b) => {
      const x = a.listing.pushed_at
      const y = b.listing.pushed_at
      if (!x && !y) return 0
      if (!x) return 1
      if (!y) return -1
      return y.localeCompare(x)
    })
  }
  const key: Record<number, (p: Project) => number | string | null> = {
    1: (p) => p.name.toLowerCase(),
    2: (p) => p.fps,
    3: (p) => p.listing.stars,
    4: (p) => p.listing.commits7d,
  }
  const k = key[sort]
  if (!k) return list
  return [...list].sort((a, b) => {
    const x = k(a)
    const y = k(b)
    if (x == null || y == null) return x == null && y == null ? 0 : x == null ? 1 : -1
    if (typeof x === "string" && typeof y === "string") return x.localeCompare(y)
    return (y as number) - (x as number)
  })
}

/** yes at 95% of what the author used, close at 80%, else no (the same marks as the GTA VI check). */
export function ratio(have: number, used: number): Level {
  return have >= used * 0.95 ? "good" : have >= used * 0.8 ? "close" : "concern"
}

const gb = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} GB`

export function assess(p: Project, system: SystemInfo | null): Assessment {
  const gpu = mainGpu(system)
  const match = matchesCard(p, system)
  const gpuCheck: Check = {
    label: "Graphics card",
    value: gpu ? gpu.name.replace(/^(NVIDIA|AMD|Intel\(R\)) /, "") : "Unknown",
    level: match === true ? "good" : match === false ? "concern" : "unknown",
    note:
      match === true
        ? `Made for ${gpu!.vendor} cards, like yours`
        : match === false
          ? `Made for ${p.gpu.join(" and ")} cards`
          : p.gpu.length === 0
            ? "The author hasn't said which cards it runs on"
            : `Made for ${p.gpu.join(" and ")} cards`,
  }
  const memory = (label: string, have: number | null | undefined, used: number | null): Check => {
    const level: Level = have && used ? ratio(have, used) : "unknown"
    return {
      label,
      value: have ? gb(have) : "Unknown",
      level,
      note: !used
        ? "No usage reported"
        : !have
          ? `The author reported about ${gb(used)}`
          : level === "good"
            ? `Above the ${gb(used)} the author reported`
            : level === "close"
              ? `Close to the ${gb(used)} the author reported`
              : `Below the ${gb(used)} the author reported`,
    }
  }
  const ram = memory("System memory", system?.ram_gb, p.reported.ram_gb)
  const vram = memory("Video memory", gpu?.vram_gb, p.reported.vram_gb)
  const commitPeak = p.reported.commit_gb ?? null
  const commit: Check = {
    label: t("format.compat.commit"),
    value: system?.commit_limit_gb ? gb(system.commit_limit_gb) : null,
    level: p.commit_short == null ? "unknown" : p.commit_short ? "concern" : "good",
    note:
      commitPeak == null
        ? t("format.compat.noCommitUsage")
        : p.commit_short == null
          ? t("format.compat.commitUnknown")
          : p.commit_short
            ? t("format.compat.commitBelow", { amount: gb(commitPeak) })
            : t("format.compat.commitAbove", { amount: gb(commitPeak) }),
  }
  const features = featuresCheck(p, system)
  const checks = [gpuCheck, ram, vram, commit, ...(features ? [features] : [])]
  const level: Level = checks.some((c) => c.level === "concern")
    ? "concern"
    : checks.some((c) => c.level === "close")
      ? "close"
      : checks.some((c) => c.level === "good")
        ? "good"
        : "unknown"
  const headline =
    level === "concern"
      ? gpuCheck.level === "concern"
        ? `Made for ${p.gpu.join(" and ")}: it may not start, or run slowly, on your card.`
        : features?.level === "concern"
          ? t("hardware.headline")
          : "It may run slowly on your PC: it used more memory on the author's."
      : level === "close"
        ? "Close to what your PC has: it may run a little slower than the author's."
        : level === "good"
          ? "A good match for your PC, from what its author reported."
          : "Not enough is known yet to compare it with your PC."
  const warning =
    gpuCheck.level === "concern"
      ? `Made for ${p.gpu.join(" and ")} cards, not ${gpu!.vendor}`
      : features?.level === "concern"
        ? features.note
        : ram.level === "concern"
          ? `Used ${gb(p.reported.ram_gb!)} of memory on the author's PC; yours has ${gb(system!.ram_gb!)}`
          : vram.level === "concern"
            ? `Used ${gb(p.reported.vram_gb!)} of video memory on the author's PC; yours has ${gb(gpu!.vram_gb!)}`
            : commit.level === "concern"
              ? t("format.compat.warning.commit", { used: gb(commitPeak!), have: gb(system!.commit_limit_gb!) })
              : features?.level === "close"
                ? features.note
                : level === "close"
                  ? "Close to your PC's limits: it may run a little slower"
                  : null
  return { level, headline, warning, gpu: gpuCheck, ram, vram, commit, features }
}
