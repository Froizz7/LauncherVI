import { describe, expect, it } from "vitest"
import { readControls, setBinding } from "./larp-controls"

const text = `; Optional custom Mouse & Keyboard configuration
profile = classic
sensitivity = 1.0
invert_y = 0
move_up = W
move_left = A, LEFT
# comment
rt = Mouse1
`

describe("readControls", () => {
  it("reads the profile and the bindings, not the options", () => {
    expect(readControls(text)).toEqual({
      profile: "classic",
      bindings: [
        { key: "move_up", values: ["W"] },
        { key: "move_left", values: ["A", "LEFT"] },
        { key: "rt", values: ["Mouse1"] },
      ],
    })
  })

  it("has no profile or bindings in an empty file", () => {
    expect(readControls("")).toEqual({ profile: null, bindings: [] })
  })
})

describe("setBinding", () => {
  it("replaces an action's keys", () => {
    expect(setBinding(text, "move_up", ["Z", "UP"])).toContain("move_up = Z, UP")
  })

  it("adds a missing action at the top", () => {
    expect(setBinding(text, "jump", ["Space"]).startsWith("jump = Space\n")).toBe(true)
  })

  it("removes an action with an empty list", () => {
    expect(setBinding(text, "rt", [])).not.toContain("rt =")
    expect(setBinding(text, "missing", [])).toBe(text)
  })
})
