import { ExternalLink, RotateCcw } from "lucide-react"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Group, Row } from "@/components/ui/group"
import { openUrl, projectUpdateNotes } from "@/lib/api"
import { shortCommit } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { run, useStore } from "@/lib/store"
import type { Project, UpdateNotes } from "@/lib/types"
import { VersionsList } from "./versions-list"

export function ChangesTab({ project: p }: { project: Project }) {
  const busy = useStore((s) => s.snap?.job.running)
  const screenshot = useStore((s) => s.screenshot)
  const { t } = useT()
  const [confirm, setConfirm] = useState(false)
  const [notes, setNotes] = useState<UpdateNotes | null>(null)

  useEffect(() => {
    setNotes(null)
    if (!p.update || screenshot) return
    let cancelled = false
    projectUpdateNotes(p.repo)
      .then((res) => { if (!cancelled) setNotes(res) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [p.repo, p.update, screenshot])

  const baseUrl = p.web_url?.replace(/\/+$/, "") ?? (p.kind === "git" && !p.repo.includes("://") ? `https://github.com/${p.repo}` : null)
  const compareUrl =
    baseUrl && p.built && p.update && baseUrl.includes("github.com")
      ? `${baseUrl}/compare/${p.built}...${p.update}`
      : null
  const releasesUrl = baseUrl ? `${baseUrl}/releases` : null

  return (
    <div className="max-w-2xl space-y-6">
      <Group title={t.tabChanges}>
        <Row label={t.changesInstalled} hint={<span className="font-mono">{screenshot ? "Hidden" : shortCommit(p.built) ?? "—"}</span>} />
        <Row label={t.changesAvailable} hint={<span className="font-mono">{screenshot ? "Hidden" : shortCommit(p.update) ?? "—"}</span>} />
        <Row label={t.changesPrevious} hint={<span className="font-mono">{screenshot ? "Hidden" : shortCommit(p.previous_build) ?? "—"}</span>} />
      </Group>

      <div className="flex flex-wrap gap-2">
        {compareUrl && (
          <Button size="sm" variant="secondary" onClick={() => void openUrl(compareUrl)}>
            <ExternalLink /> {t.changesCompare}
          </Button>
        )}
        {releasesUrl && (
          <Button size="sm" variant="ghost" onClick={() => void openUrl(releasesUrl)}>
            <ExternalLink /> {t.changesReleases}
          </Button>
        )}
        {p.previous_build && (
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => setConfirm(true)}>
            <RotateCcw /> {t.restorePreviousBtn}
          </Button>
        )}
      </div>

      {notes && notes.commits.length > 0 && !screenshot && (
        <Group title={`${t.whatsNew} (${notes.total} · ${notes.files} files)`}>
          {notes.commits.slice(0, 15).map((c) => (
            <Row key={c.sha} label={c.title} hint={<span className="font-mono">{c.sha.slice(0, 7)}</span>} />
          ))}
        </Group>
      )}

      <VersionsList project={p} />

      <Dialog open={confirm} onOpenChange={setConfirm} title={t.restorePreviousBtn}>
        <div className="space-y-4">
          <p className="text-body text-fg-2">
            {shortCommit(p.built) ?? "?"} → {shortCommit(p.previous_build) ?? "?"}
          </p>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>{t.cancelBtn}</Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setConfirm(false)
                void run({ type: "rollback", repo: p.repo })
              }}
            >
              {t.restorePreviousBtn}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
