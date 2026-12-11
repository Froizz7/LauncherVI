import { describe, expect, it } from "vitest"
import { matches } from "./search"

describe("matches", () => {
  it("matches everything for an empty query", () => {
    expect(matches("", "Library")).toBe(true)
    expect(matches("   ")).toBe(true)
  })

  it("matches any field, ignoring case", () => {
    expect(matches("lib", "Library")).toBe(true)
    expect(matches("FROIZZ", "Scarlett", "Froizz7/Palmetto-Launcher")).toBe(true)
    expect(matches("zzz", "Library", "owner/repo")).toBe(false)
  })

  it("skips missing fields", () => {
    expect(matches("page", "Page", undefined)).toBe(true)
    expect(matches("x", undefined)).toBe(false)
  })
})
