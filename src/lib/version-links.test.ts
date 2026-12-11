import { describe, expect, it } from "vitest"
import { githubVersionLinks } from "./version-links"

describe("githubVersionLinks", () => {
  it("links a real GitHub repository's releases and a valid compare", () => {
    expect(githubVersionLinks("https://github.com/Froizz7/Palmetto-Launcher", "0123456", "abcdef0")).toEqual({
      releases: "https://github.com/Froizz7/Palmetto-Launcher/releases",
      compare: "https://github.com/Froizz7/Palmetto-Launcher/compare/0123456...abcdef0",
    })
  })

  it("drops a trailing slash and .git", () => {
    expect(githubVersionLinks("https://github.com/owner/repo.git/", null, null)?.releases).toBe(
      "https://github.com/owner/repo/releases",
    )
  })

  it("has no compare without two different valid commits", () => {
    const same = githubVersionLinks("https://github.com/owner/repo", "0123456", "0123456")
    expect(same?.compare).toBeNull()
    expect(githubVersionLinks("https://github.com/owner/repo", "abc", "0123456")?.compare).toBeNull()
    expect(githubVersionLinks("https://github.com/owner/repo", null, "0123456")?.compare).toBeNull()
  })

  it("refuses anything that is not a plain https GitHub repository", () => {
    for (const url of [
      null,
      "",
      "not a url",
      "http://github.com/owner/repo",
      "https://gitlab.com/owner/repo",
      "https://user@github.com/owner/repo",
      "https://github.com/owner/repo?tab=readme",
      "https://github.com/owner/repo#readme",
      "https://github.com/owner",
      "https://github.com/owner/repo/tree/main",
    ]) {
      expect(githubVersionLinks(url, null, null), String(url)).toBeNull()
    }
  })
})
