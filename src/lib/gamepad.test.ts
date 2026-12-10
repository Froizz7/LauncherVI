import { describe, expect, it } from "vitest"
import { stickDir } from "./gamepad"

describe("stickDir", () => {
  it("enters at 0.55 and holds until the stick comes back under 0.35", () => {
    expect(stickDir(0.5, 0)).toBe(0)
    expect(stickDir(0.6, 0)).toBe(1)
    // Held: 0.4 keeps the direction instead of dropping it.
    expect(stickDir(0.4, 1)).toBe(1)
    expect(stickDir(0.3, 1)).toBe(0)
    expect(stickDir(-0.4, -1)).toBe(-1)
    expect(stickDir(-0.3, -1)).toBe(0)
  })
})
