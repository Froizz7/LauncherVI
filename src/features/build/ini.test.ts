import { describe, expect, it } from "vitest"
import { mapBrowserKey, parseIniEntries, removeLineAt, setLineValue, upsertKey } from "./ini"

describe("parseIniEntries", () => {
  it("keeps key = value lines with their real line index", () => {
    const text = "# comment\n\nSensitivity = 0.135\nMoveUp=W\nbad line\n=no key"
    expect(parseIniEntries(text)).toEqual([
      { lineIndex: 2, key: "Sensitivity", value: "0.135" },
      { lineIndex: 3, key: "MoveUp", value: "W" },
    ])
  })

  it("keeps an empty value and the first = of a value that has one", () => {
    expect(parseIniEntries("Empty=\nUrl=http://host?a=b")).toEqual([
      { lineIndex: 0, key: "Empty", value: "" },
      { lineIndex: 1, key: "Url", value: "http://host?a=b" },
    ])
  })
})

describe("setLineValue / removeLineAt", () => {
  it("replaces one line and keeps the others", () => {
    const text = "A=1\nB=2\nC=3"
    expect(setLineValue(text, 1, "B", "9")).toBe("A=1\nB=9\nC=3")
    expect(setLineValue(text, 1, "B", "9", true)).toBe("A=1\nB = 9\nC=3")
  })

  it("removes the line at the index", () => {
    expect(removeLineAt("A=1\nB=2\nC=3", 1)).toBe("A=1\nC=3")
  })
})

describe("upsertKey", () => {
  it("replaces a key whatever its case and spacing", () => {
    expect(upsertKey("A=1\n  moveUp = W\nB=2\n", "MoveUp", "Z")).toBe("A=1\nMoveUp=Z\nB=2\n")
  })

  it("appends a missing key once, with a final newline", () => {
    expect(upsertKey("A=1", "New", "x")).toBe("A=1\nNew=x\n")
    expect(upsertKey("", "New", "x")).toBe("New=x\n")
  })

  it("does nothing for a blank key", () => {
    expect(upsertKey("A=1", "  ", "x")).toBe("A=1")
  })
})

describe("mapBrowserKey", () => {
  const key = (key: string) => ({ key }) as KeyboardEvent
  it("names the keys the game knows", () => {
    expect(mapBrowserKey(key("Escape"))).toBeNull()
    expect(mapBrowserKey(key(" "))).toBe("Space")
    expect(mapBrowserKey(key("Control"))).toBe("Ctrl")
    expect(mapBrowserKey(key("ArrowUp"))).toBe("Up")
    expect(mapBrowserKey(key("Enter"))).toBe("Enter")
    expect(mapBrowserKey(key("a"))).toBe("A")
    expect(mapBrowserKey(key("F5"))).toBe("F5")
  })
})
