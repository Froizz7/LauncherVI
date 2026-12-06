import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useT } from "@/i18n"
import { openUrl } from "@/lib/api"
import { useT as useLegacyT } from "@/lib/i18n"
import { run, useStore } from "@/lib/store"

/** The release the player put off with "Later". Only that release is hidden; the next one shows. */
const LATER = "vilauncher.launcher-update-later"
/** The release announced with a notice, so the notice shows once per state+tag. */
const ANNOUNCED = "vilauncher.launcher-update-announced"

/**
 * Headless update toast notifier mounted at app root so notifications fire in both
 * Simple and Advanced modes, even when the sidebar is folded or Settings is open.
 */
export function LauncherUpdateToast() {
  const u = useStore((s) => s.snap?.updater)
  const t = useT()
  const { t: lt } = useLegacyT()

  useEffect(() => {
    if (!u || !u.tag) return
    if (u.state !== "available" && u.state !== "downloaded") return
    const key = `${u.state}:${u.tag}`
    if (localStorage.getItem(ANNOUNCED) === key) return
    localStorage.setItem(ANNOUNCED, key)
    if (u.state === "downloaded") {
      toast(t("shell.update.ready", { tag: u.tag }), {
        duration: 15000,
        action: { label: t("shell.update.restart"), onClick: () => void run({ type: "restart_to_update" }) },
      })
    } else {
      toast(t("shell.update.out", { tag: u.tag }), {
        description: t("shell.update.outHint"),
        duration: 12000,
        action: { label: lt.updateRestartBtn, onClick: () => void run({ type: "download_update" }) },
      })
    }
  }, [u?.state, u?.tag, t, lt.updateRestartBtn])

  return null
}

/**
 * A new release of LauncherVI itself: a card in the sidebar while it is available, downloading or
 * ready. Nothing installs until the player presses Update.
 */
export function LauncherUpdate() {
  const u = useStore((s) => s.snap?.updater)
  const t = useT()
  const { t: lt } = useLegacyT()
  const [, rerender] = useState(0)

  if (!u || !u.tag) return null
  const tag = u.tag
  if (u.state === "available") {
    if (localStorage.getItem(LATER) === tag) return null
    return (
      <Card>
        <p className="text-caption text-fg-2">{t("shell.update.out", { tag })}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Button size="sm" variant="primary" onClick={() => void run({ type: "download_update" })}>{lt.updateRestartBtn}</Button>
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
          <Button size="sm" variant="primary" onClick={() => void run({ type: "restart_to_update" })}>{t("shell.update.restart")}</Button>
        </div>
      </Card>
    )
  }
  return null
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-line bg-fill-2 px-3 py-2.5">{children}</div>
}
