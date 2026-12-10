import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { act, pickFile } from "@/lib/api"
import { useT } from "@/i18n"
import { run } from "@/lib/store"
import type { CatalogView } from "@/lib/types"

export function useModCatalog(tab: string, activeRuntime: string) {
  const t = useT()
  const [catalog, setCatalog] = useState<CatalogView | null>(null)
  const [modQuery, setModQuery] = useState("")
  const [modFilter, setModFilter] = useState<
    "all" | "gradeA" | "gradeB" | "gradeC" | "gradeD" | "tool" | "menu"
  >("all")

  const filteredMods = useMemo(() => {
    const list = catalog?.mods ?? []
    const q = modQuery.trim().toLowerCase()
    return list.filter((m) => {
      if (modFilter === "gradeA" && m.grade !== "A") return false
      if (modFilter === "gradeB" && m.grade !== "B") return false
      if (modFilter === "gradeC" && m.grade !== "C") return false
      if (modFilter === "gradeD" && m.grade !== "D") return false
      if (modFilter === "tool" && m.kind !== "tool" && m.kind !== "utility") return false
      if (modFilter === "menu" && m.kind !== "menu" && m.kind !== "framework" && m.kind !== "script") return false
      if (!q) return true
      return (
        m.name.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.authors.some((a) => a.name.toLowerCase().includes(q))
      )
    })
  }, [catalog?.mods, modFilter, modQuery])

  const loadCatalog = useCallback(async (refreshCatalog: boolean) => {
    try {
      const next = await act<CatalogView>({ type: "mod_catalog", refresh: refreshCatalog })
      setCatalog(next)
    } catch (e) {
      toast.error(String(e))
    }
  }, [])

  const addModDll = useCallback(async () => {
    const path = await pickFile(t("mods.addDll"), [{ name: "DLL", extensions: ["dll"] }])
    if (!path) return
    await run({ type: "mod_add", path, runtime: activeRuntime })
  }, [t("mods.addDll"), activeRuntime])

  useEffect(() => {
    if (tab === "mods") void loadCatalog(false)
  }, [tab, loadCatalog])

  useEffect(() => {
    if (tab !== "mods" || !catalog?.fetching) return
    const id = window.setTimeout(() => void loadCatalog(false), 500)
    return () => window.clearTimeout(id)
  }, [tab, catalog?.fetching, loadCatalog])

  return {
    catalog,
    filteredMods,
    loadCatalog,
    addModDll,
    modQuery,
    setModQuery,
    modFilter,
    setModFilter,
  }
}

export type ModCatalogState = ReturnType<typeof useModCatalog>
