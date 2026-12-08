import { describe, expect, it } from "vitest"
import { poseAt, transformOf, type Drift } from "./drift"

const drift: Drift = {
  from: { x: 0, y: 0, scale: 1, rotate: 0 },
  to: { x: 10, y: -4, scale: 1.2, rotate: 90 },
  duration: 8,
}

describe("poseAt", () => {
  it("starts at from, reaches to at half the duration, and starts over after it", () => {
    expect(poseAt(drift, 0)).toEqual(drift.from)
    expect(poseAt(drift, 4000)).toEqual(drift.to)
    expect(poseAt(drift, 8000)).toEqual(drift.from)
  })

  it("goes there and back within one duration", () => {
    const quarter = poseAt(drift, 2000)
    const threeQuarters = poseAt(drift, 6000)
    expect(quarter.x).toBeCloseTo(threeQuarters.x)
    expect(quarter.x).toBeGreaterThan(0)
    expect(quarter.x).toBeLessThan(10)
  })

  it("stays between the two poses", () => {
    for (let ms = 0; ms <= 8000; ms += 250) {
      const p = poseAt(drift, ms)
      expect(p.x).toBeGreaterThanOrEqual(0)
      expect(p.x).toBeLessThanOrEqual(10)
      expect(p.rotate).toBeGreaterThanOrEqual(0)
      expect(p.rotate).toBeLessThanOrEqual(90)
    }
  })
})

describe("transformOf", () => {
  it("writes the pose as a CSS transform with fixed precision", () => {
    expect(transformOf({ x: 1.23456, y: -2, scale: 1, rotate: 45 })).toBe(
      "translateX(1.235%) translateY(-2.000%) scale(1.0000) rotate(45.000deg)",
    )
  })
})
