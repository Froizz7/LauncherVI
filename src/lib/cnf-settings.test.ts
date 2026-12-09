import { describe, expect, it } from "vitest"
import { readCnfRows, withProfile } from "./cnf-settings"

const ini = `[picture]
; Render scale. Shown as a percentage.
; Values: default, 50, 75, 100.
render_scale = 75
; Untested section, no annotation.
untested = 1

[layer]
; Frame rate cap.
; Values: default, 30, 40, 60. The game's own is 30.
frame_rate = 60
; A range of values.
; Values: default, 0 to 3.
workers = 2
; Bad range (too wide).
; Values: default, 0 to 999.
wide = 1
; No default first.
; Values: 1, 2.
no_default = 1
`

describe("readCnfRows", () => {
  it("reads rows with their section and value", () => {
    expect(readCnfRows("[layer]\nframe_rate = 60\n")).toEqual([
      { section: "layer", key: "frame_rate", value: "60", setting: null },
    ])
  })

  it("reads an annotated key: label, hint and choices", () => {
    const rows = readCnfRows(ini)
    const render = rows.find((r) => r.key === "render_scale")!
    expect(render.setting).toEqual({
      key: "render_scale",
      label: "Render scale",
      hint: "Render scale. Shown as a percentage. Values: default, 50, 75, 100.",
      values: [
        { value: "default", text: "default" },
        { value: "50", text: "50" },
        { value: "75", text: "75" },
        { value: "100", text: "100" },
      ],
    })
  })

  it("expands a small range", () => {
    const workers = readCnfRows(ini).find((r) => r.key === "workers")!
    expect(workers.setting?.values.map((v) => v.value)).toEqual(["default", "0", "1", "2", "3"])
  })

  it("refuses a range that is too wide, or values without default", () => {
    const rows = readCnfRows(ini)
    expect(rows.find((r) => r.key === "wide")!.setting).toBeNull()
    expect(rows.find((r) => r.key === "no_default")!.setting).toBeNull()
    expect(rows.find((r) => r.key === "untested")!.setting).toBeNull()
  })

  it("keeps a comment out of the value", () => {
    expect(readCnfRows("[a]\nk = v ; note\n")[0].value).toBe("v")
  })
})

describe("withProfile", () => {
  it("replaces the existing profile line", () => {
    expect(withProfile("profile = classic\nsensitivity = 1\n", "modern")).toBe("profile = modern\nsensitivity = 1\n")
  })

  it("adds one at the top when there is none", () => {
    expect(withProfile("sensitivity = 1\n", "classic")).toBe("profile = classic\nsensitivity = 1\n")
  })
})
