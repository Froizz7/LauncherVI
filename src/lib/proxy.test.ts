import { describe, expect, it } from "vitest"
import { validProxy } from "./proxy"

describe("validProxy", () => {
  it("takes a plain http address with a port", () => {
    expect(validProxy("http://127.0.0.1:8080")).toBe(true)
    expect(validProxy("  http://proxy.local:3128/  ")).toBe(true)
    expect(validProxy("http://[::1]:1080")).toBe(true)
  })

  it("refuses anything the launcher would not dial", () => {
    for (const bad of [
      "",
      "127.0.0.1:8080",
      "https://127.0.0.1:8080",
      "socks5://127.0.0.1:1080",
      "http://127.0.0.1",
      "http://127.0.0.1:0",
      "http://127.0.0.1:65536",
      "http://user:pass@127.0.0.1:8080",
      "http://127.0.0.1:8080/path",
      "http://127.0.0.1:8080?x=1",
      "http://127.0.0.1:8080#x",
    ]) {
      expect(validProxy(bad), bad).toBe(false)
    }
  })
})
