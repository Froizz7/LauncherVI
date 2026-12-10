import { Search } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { Dialog } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useT } from "@/i18n"
import { allProjects, useStore, type View } from "@/lib/store"
import { matches } from "@/lib/search"
import { cn } from "@/lib/utils"

interface Item {
  id: string
  label: string
  detail?: string
  kind: "page" | "project"
  run(): void
}

/** Ctrl+K (or Cmd+K): jump to a page or a project from anywhere. */
export function CommandPalette() {
  const t = useT()
  const snap = useStore((s) => s.snap)
  const setView = useStore((s) => s.setView)
  const openProject = useStore((s) => s.openProject)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setOpen((shown) => !shown)
      }
    }
    // The Start button of a controller opens it too (gamepad.ts).
    const onPad = () => setOpen((shown) => !shown)
    window.addEventListener("keydown", onKey)
    window.addEventListener("launcher://command-palette", onPad)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("launcher://command-palette", onPad)
    }
  }, [])

  useEffect(() => {
    if (open) {
      setQuery("")
      setActive(0)
    }
  }, [open])

  const items = useMemo<Item[]>(() => {
    const pages: { id: View; label: string }[] = [
      { id: "dashboard", label: t("legacy.navOverview") },
      { id: "library", label: t("shell.nav.library") },
      { id: "build", label: t("legacy.navBuild") },
      { id: "tools", label: t("legacy.navTools") },
      { id: "storage", label: t("legacy.navStorage") },
      { id: "settings", label: t("shell.nav.settings") },
    ]
    return ([
      ...pages.map((page) => ({
        id: `page:${page.id}`,
        label: page.label,
        kind: "page" as const,
        run: () => setView(page.id),
      })),
      ...(snap
        ? allProjects(snap).map((p) => ({
            id: `project:${p.repo}`,
            label: p.name,
            detail: p.repo,
            kind: "project" as const,
            run: () => openProject(p.repo),
          }))
        : []),
    ] as Item[]).filter((item) => matches(query, item.label, item.detail))
  }, [query, snap, setView, openProject, t])

  const current = Math.min(active, Math.max(items.length - 1, 0))
  const pick = (item: Item) => {
    setOpen(false)
    item.run()
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setActive(items.length ? (current + 1) % items.length : 0)
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setActive(items.length ? (current - 1 + items.length) % items.length : 0)
    } else if (e.key === "Enter" && items[current]) {
      e.preventDefault()
      pick(items[current])
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen} title={t("shell.palette.title")}>
      <Input
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setActive(0)
        }}
        onKeyDown={onKey}
        placeholder={t("shell.palette.placeholder")}
        aria-label={t("shell.palette.title")}
      />
      <ul role="listbox" aria-label={t("shell.palette.title")} className="mt-3 mb-2 max-h-80 overflow-y-auto">
        {items.length === 0 && <li className="px-2 py-6 text-center text-caption text-fg-3">{t("shell.palette.noResults", { query })}</li>}
        {items.map((item, i) => (
          <li key={item.id} role="option" aria-selected={i === current}>
            <button
              type="button"
              onClick={() => pick(item)}
              onMouseEnter={() => setActive(i)}
              className={cn(
                "flex w-full cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-start text-body transition-colors",
                i === current ? "bg-fill-2 text-fg" : "text-fg-2",
              )}
            >
              <Search className="size-3.5 shrink-0 text-fg-3" />
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {item.detail && <span className="max-w-[45%] truncate font-mono text-caption text-fg-4">{item.detail}</span>}
              <span className="shrink-0 text-caption text-fg-4">{item.kind === "page" ? t("shell.palette.page") : t("shell.palette.project")}</span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  )
}
