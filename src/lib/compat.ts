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

/** A hardware-fit index based on GPU target, feature support and memory headroom. */
export function hardwareFitScore(fit: Assessment): number | null {
  const signals = [
    { level: fit.gpu.level, weight: 50 },
    { level: fit.features?.level ?? "unknown", weight: 20 },
    { level: fit.vram.level, weight: 15 },
    { level: fit.ram.level, weight: 10 },
    { level: fit.commit.level, weight: 5 },
  ] as const
  if (signals.every(({ level }) => level === "unknown")) return null

  // A GPU target alone gives a partial score. Ratings use five-point bands.
  const credit: Record<Level, number> = { good: 1, close: 0.65, concern: 0.2, unknown: 0.5 }
  const points = signals.reduce((total, { level, weight }) => total + credit[level] * weight, 0)
  const belowMemory = [fit.vram, fit.ram, fit.commit].some(({ level }) => level === "concern")
  const ceiling = fit.features?.level === "concern" ? 10 : fit.gpu.level === "concern" ? 20 : belowMemory ? 60 : 100
  return Math.min(ceiling, Math.round(points / 5) * 5)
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
    return { tier: t("format.compat.unknown"), meshShaders: "unknown", meshNote: t("format.compat.capability.notDetected"), frameGen: t("format.compat.unknown"), dlss: false }
  }
  const n = gpu.name.toUpperCase()
  if (gpu.vendor === "NVIDIA") {
    if (/RTX\s*50\d{2}/.test(n)) {
      return {
        tier: t("format.compat.tier.blackwell"),
        meshShaders: "good",
        meshNote: t("format.compat.capability.meshFp8"),
        frameGen: t("format.compat.frameGen.dlss4"),
        dlss: true,
      }
    }
    if (/RTX\s*40\d{2}/.test(n)) {
      return {
        tier: t("format.compat.tier.ada"),
        meshShaders: "good",
        meshNote: t("format.compat.capability.mesh"),
        frameGen: t("format.compat.frameGen.dlss3"),
        dlss: true,
      }
    }
    if (/RTX\s*(20|30)\d{2}|RTX\s/.test(n)) {
      return {
        tier: t("format.compat.tier.turingAmpere"),
        meshShaders: "good",
        meshNote: t("format.compat.capability.mesh"),
        frameGen: t("format.compat.frameGen.dlssFsr3"),
        dlss: true,
      }
    }
    if (/GTX\s*16\d{2}/.test(n)) {
      return {
        tier: t("format.compat.tier.turing"),
        meshShaders: "good",
        meshNote: t("format.compat.capability.meshTuring"),
        frameGen: t("format.compat.frameGen.fsr3NoDlss"),
        dlss: false,
      }
    }
    if (/GTX\s*(9|10)\d{2}/.test(n)) {
      return {
        tier: t("format.compat.tier.pascal"),
        meshShaders: "concern",
        meshNote: t("format.compat.capability.meshMissing"),
        frameGen: t("format.compat.frameGen.fsr3Fallback"),
        dlss: false,
      }
    }
    return {
      tier: t("format.compat.tier.geforce"),
      meshShaders: "unknown",
      meshNote: t("format.compat.capability.meshRequiresTuring"),
      frameGen: t("format.compat.frameGen.arch"),
      dlss: true,
    }
  }
  if (gpu.vendor === "AMD") {
    if (/RX\s*(6|7|8|9)\d{2}/.test(n) || /RDNA\s*[234]/.test(n)) {
      return {
        tier: t("format.compat.tier.rdna"),
        meshShaders: "good",
        meshNote: t("format.compat.capability.mesh"),
        frameGen: t("format.compat.frameGen.amd"),
        dlss: false,
      }
    }
    if (/RX\s*5\d{2}/.test(n)) {
      return {
        tier: t("format.compat.tier.amdOlder"),
        meshShaders: "concern",
        meshNote: t("format.compat.capability.meshMissingRdna2"),
        frameGen: t("format.compat.frameGen.fsr3"),
        dlss: false,
      }
    }
    return {
      tier: t("format.compat.tier.radeon"),
      meshShaders: "unknown",
      meshNote: t("format.compat.capability.meshRequiresRdna2"),
      frameGen: "AMD FSR 3",
      dlss: false,
    }
  }
  if (gpu.vendor === "Intel") {
    if (/ARC/.test(n)) {
      return {
        tier: t("format.compat.tier.arc"),
        meshShaders: "good",
        meshNote: t("format.compat.capability.mesh"),
        frameGen: t("format.compat.frameGen.xess"),
        dlss: false,
      }
    }
    return {
      tier: t("format.compat.tier.intelOlder"),
      meshShaders: "concern",
      meshNote: t("format.compat.capability.meshIntegrated"),
      frameGen: t("format.compat.frameGen.limited"),
      dlss: false,
    }
  }
  return {
    tier: gpu.vendor,
    meshShaders: "unknown",
    meshNote: t("format.compat.capability.meshVerify"),
    frameGen: "FSR 3",
    dlss: false,
  }
}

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
    label: t("format.compat.gpu"),
    value: gpu ? gpu.name.replace(/^(NVIDIA|AMD|Intel\(R\)) /, "") : t("format.compat.unknown"),
    level: match === true ? "good" : match === false ? "concern" : "unknown",
    note:
      match === true
        ? t("format.compat.madeForYours", { vendor: gpu!.vendor })
        : match === false
          ? t("format.compat.madeFor", { cards: p.gpu.join(" · ") })
          : p.gpu.length === 0
            ? t("format.compat.noCards")
            : t("format.compat.madeFor", { cards: p.gpu.join(" · ") }),
  }
  const memory = (label: string, have: number | null | undefined, used: number | null): Check => {
    const level: Level = have && used ? ratio(have, used) : "unknown"
    return {
      label,
      value: have ? gb(have) : t("format.compat.unknown"),
      level,
      note: !used
        ? t("format.compat.noUsage")
        : !have
          ? t("format.compat.reported", { amount: gb(used) })
          : level === "good"
            ? t("format.compat.above", { amount: gb(used) })
            : level === "close"
              ? t("format.compat.close", { amount: gb(used) })
              : t("format.compat.below", { amount: gb(used) }),
    }
  }
  const ram = memory(t("format.compat.ram"), system?.ram_gb, p.reported.ram_gb)
  const vram = memory(t("format.compat.vram"), gpu?.vram_gb, p.reported.vram_gb)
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
        ? t("format.compat.headline.card", { cards: p.gpu.join(" · ") })
        : features?.level === "concern"
          ? t("hardware.headline")
          : t("format.compat.headline.memory")
      : level === "close"
        ? t("format.compat.headline.close")
        : level === "good"
          ? t("format.compat.headline.good")
          : t("format.compat.headline.unknown")
  const warning =
    gpuCheck.level === "concern"
      ? t("format.compat.warning.card", { cards: p.gpu.join(" · "), vendor: gpu!.vendor })
      : features?.level === "concern"
        ? features.note
        : ram.level === "concern"
          ? t("format.compat.warning.ram", { used: gb(p.reported.ram_gb!), have: gb(system!.ram_gb!) })
          : vram.level === "concern"
            ? t("format.compat.warning.vram", { used: gb(p.reported.vram_gb!), have: gb(gpu!.vram_gb!) })
            : commit.level === "concern"
              ? t("format.compat.warning.commit", { used: gb(commitPeak!), have: gb(system!.commit_limit_gb!) })
              : features?.level === "close"
                ? features.note
                : level === "close"
                  ? t("format.compat.warning.close")
                  : null
  return { level, headline, warning, gpu: gpuCheck, ram, vram, commit, features }
}
