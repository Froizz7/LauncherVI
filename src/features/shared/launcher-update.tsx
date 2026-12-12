import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useT } from "@/i18n"
import { openUrl } from "@/lib/api"
import { run, useStore } from "@/lib/store"

/** The release the player put off with "Later". Only that release is hidden; the next one shows. */
const LATER = "palmetto.launcher-update-later"

/**
 * A new release of Palmetto Launcher itself: a card in the sidebar while it is available, downloading or
 * ready. Nothing installs until the player presses Update.
 */
export function LauncherUpdate() {
  const u = useStore((s) => s.snap?.updater)
  const busy = useStore((s) => s.snap?.job.running ?? false)
  const t = useT()
  const [, rerender] = useState(0)
  const [restarting, setRestarting] = useState(false)

  if (!u || !u.tag) return null
  const tag = u.tag
  if (u.state === "available") {
    if (localStorage.getItem(LATER) === tag) return null
    return (
      <Card>
        <p className="text-caption text-fg-2">{t("shell.update.out", { tag })}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Button size="sm" variant="primary" disabled={busy} onClick={() => void run({ type: "download_update" })}>{t("shell.update.restart")}</Button>
          {busy && <p className="w-full text-caption text-fg-3">{t("shell.update.closeGame")}</p>}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              localStorage.setItem(LATER, tag)
              rerender((n) => n + 1)
            }}
          >
            {t("shell.update.notNow")}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => void openUrl(u.releases)}>{t("shell.update.notes")}</Button>
        </div>
      </Card>
    )
  }
  if (u.state === "downloading") {
    return (
      <Card>
        <p className="flex items-center gap-2 text-caption text-fg-2"><Spinner className="size-3" /> {t("shell.update.downloading", { tag })}</p>
      </Card>
    )
  }
  if (u.state === "downloaded") {
    return (
      <Card>
        <p className="text-caption text-fg-2">{t("shell.update.ready", { tag })}</p>
        <div className="mt-2">
          <Button
            size="sm"
            variant="primary"
            disabled={restarting || busy}
            onClick={async () => {
              setRestarting(true)
              await run({ type: "restart_to_update" })
              setRestarting(false)
            }}
          >
            {restarting && <Spinner className="size-3" />} {t("shell.update.restart")}
          </Button>
          {busy && <p className="mt-2 text-caption text-fg-3">{t("shell.update.closeGame")}</p>}
        </div>
      </Card>
    )
  }
  return null
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-line bg-fill-2 px-3 py-2.5">{children}</div>
}
