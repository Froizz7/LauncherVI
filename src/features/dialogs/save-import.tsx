import { FolderOpen } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { formatBytes, intlLocale, t as translate, useT } from "@/i18n"
import { inTauri, pickFolder } from "@/lib/api"
import { run, useStore } from "@/lib/store"
import type { SaveBackup, SaveTransferSlot, SaveTransferSource, WgsScan } from "@/lib/types"
import { cn } from "@/lib/utils"

const seconds = () => Math.floor(Date.now() / 1000)

function when(at: number): string {
  return new Intl.DateTimeFormat(intlLocale(), { dateStyle: "medium", timeStyle: "short" }).format(new Date(at * 1000))
}

/** A backup's name for the player: what it was made before, and when. */
export function backupName(b: Pick<SaveBackup, "at" | "reason">): string {
  return translate(`saveImport.backupName.${b.reason}`, { time: when(b.at) })
}

/** The system's folder picker; the browser mock has none, so it answers with a sample folder. */
export async function chooseXboxFolder(): Promise<string | null> {
  if (!inTauri) return "C:\\Users\\player\\Saves\\wgs" // i18n-ignore: the mock's sample folder
  return pickFolder(translate("saveImport.pick"))
}

/** Puts a backup back, then says which backup now holds the save it replaced. */
export async function restoreBackup(repo: string, id: string): Promise<boolean> {
  const done = await run<{ backup: string | null }>({ type: "save_restore", repo, id, at: seconds() })
  if (!done) return false
  toast.success(translate("saveImport.backups.restored"), {
    description: done.backup ? translate("saveImport.kept", { backup: nameOfId(done.backup) }) : undefined,
  })
  return true
}

/** `<unix seconds>-<reason>[-n]`, as saves.rs names a backup. */
export function nameOfId(id: string): string {
  const [at, reason] = id.split("-")
  return reason === "import" || reason === "restore" || reason === "rename" ? backupName({ at: Number(at), reason }) : id
}

/**
 * The slots of an Xbox save folder the player chose, to copy into this build's save. The
 * confirm step names the backup Palmetto Launcher makes first; the toast after offers Restore.
 */
export function SaveImportDialog({ repo, folder, hasSave, eyebrow, onBack, onClose }: { repo: string; folder: string; hasSave: boolean; eyebrow?: string; onBack(): void; onClose(): void }) {
  const t = useT()
  const [scan, setScan] = useState<WgsScan | null>(null)
  const [chosen, setChosen] = useState<string[]>([])
  // The time the backup is named by, fixed when the confirm step shows it.
  const [confirmAt, setConfirmAt] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    void run<WgsScan>({ type: "save_wgs_scan", repo, folder }).then((found) => {
      // `run` has already shown why; go back to the Saves dialog.
      if (!found) return onBack()
      setScan(found)
      setChosen(found.slots.map((s) => s.name))
    })
  }, [repo, folder])
  const slots = scan?.slots ?? []
  const replacing = slots.filter((s) => s.replaces && chosen.includes(s.name)).length

  const doImport = async () => {
    if (!scan || confirmAt == null) return
    setBusy(true)
    const done = await run<{ backup: string | null; imported: number }>({ type: "save_wgs_import", repo, folder: scan.folder, names: chosen, at: confirmAt })
    setBusy(false)
    if (!done) return
    const backup = done.backup
    toast.success(t("saveImport.imported", { count: done.imported }), {
      description: backup ? t("saveImport.kept", { backup: nameOfId(backup) }) : undefined,
      action: backup ? { label: t("saveImport.restore"), onClick: () => void restoreBackup(repo, backup) } : undefined,
      duration: 10_000,
    })
    onBack()
  }

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      eyebrow={eyebrow}
      title={t("saveImport.title")}
      description={t("saveImport.description")}
      className="w-[min(560px,calc(100vw-48px))]"
      footer={
        confirmAt != null ? (
          <>
            <Button variant="primary" disabled={busy} onClick={() => void doImport()}>
              {busy && <Spinner />} {t("saveImport.importNow")}
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setConfirmAt(null)}>{t("common.back")}</Button>
          </>
        ) : (
          <>
            <Button variant="primary" disabled={chosen.length === 0} onClick={() => setConfirmAt(seconds())}>
              {t("saveImport.choose", { count: chosen.length })}
            </Button>
            <Button variant="ghost" onClick={onBack}>{t("common.back")}</Button>
          </>
        )
      }
    >
      {!scan && <p className="flex items-center gap-2 text-secondary text-fg-3"><Spinner /> {t("saveImport.reading")}</p>}
      {scan && slots.length === 0 && <p className="py-6 text-center text-secondary text-fg-3">{t("saveImport.empty")}</p>}
      {confirmAt != null ? (
        <div className="space-y-3 text-body text-fg-2">
          <p>{hasSave ? t("saveImport.confirm", { backup: backupName({ at: confirmAt, reason: "import" }) }) : t("saveImport.confirmNone")}</p>
          {replacing > 0 && <p>{t("saveImport.replacing", { count: replacing })}</p>}
        </div>
      ) : (
        slots.length > 0 && (
          <div role="group" aria-label={t("saveImport.slots")} className="divide-y divide-line border-y border-line">
            {slots.map((s) => {
              const on = chosen.includes(s.name)
              const facts = [s.modified != null ? when(s.modified) : null, formatBytes(s.bytes), s.replaces ? t("saveImport.replaces") : null].filter(Boolean)
              return (
                <label key={s.name} className="flex cursor-pointer items-center gap-3 py-3 transition-colors duration-150 hover:bg-fill-1">
                  <input
                    type="checkbox"
                    className="size-4 shrink-0"
                    checked={on}
                    onChange={() => setChosen((c) => (on ? c.filter((n) => n !== s.name) : [...c, s.name]))}
                  />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate text-body font-medium", on ? "text-fg" : "text-fg-2")}>{s.display}</span>
                    <span className="block truncate text-secondary text-fg-3 tabular-nums">{facts.join(" · ")}</span>
                  </span>
                </label>
              )
            })}
          </div>
        )
      )}
      {confirmAt == null && scan && scan.skipped.length > 0 && (
        <div className="mt-4">
          <p className="text-secondary text-fg-2">{t("saveImport.skipped", { count: scan.skipped.length })}</p>
          <ul className="mt-1 space-y-1">
            {scan.skipped.map((s, i) => (
              <li key={i} className="text-caption text-fg-3">
                <span className="text-fg-2">{s.name}</span> {t(`saveImport.reasons.${s.reason}`)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Dialog>
  )
}

/** This build's save backups, newest first, each one a Restore away. */
export function SaveBackupsDialog({ repo, eyebrow, onBack, onClose }: { repo: string; eyebrow?: string; onBack(): void; onClose(): void }) {
  const t = useT()
  const [list, setList] = useState<SaveBackup[] | null>(null)
  const [confirming, setConfirming] = useState<SaveBackup | null>(null)
  const [busy, setBusy] = useState(false)
  const load = () => void run<SaveBackup[]>({ type: "save_backups", repo }).then((l) => setList(l ?? []))
  useEffect(load, [repo])
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      eyebrow={eyebrow}
      title={t("saveImport.backups.title")}
      description={t("saveImport.backups.description")}
      className="w-[min(560px,calc(100vw-48px))]"
      footer={
        confirming ? (
          <>
            <Button
              variant="primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                const ok = await restoreBackup(repo, confirming.id)
                setBusy(false)
                if (ok) onBack()
              }}
            >
              {busy && <Spinner />} {t("saveImport.restore")}
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setConfirming(null)}>{t("common.back")}</Button>
          </>
        ) : (
          <Button variant="ghost" onClick={onBack}>{t("common.back")}</Button>
        )
      }
    >
      {!list && <p className="flex items-center gap-2 text-secondary text-fg-3"><Spinner /> {t("dialogs.saves.looking")}</p>}
      {list && list.length === 0 && <p className="py-6 text-center text-secondary text-fg-3">{t("saveImport.backups.empty")}</p>}
      {confirming ? (
        <p className="text-body text-fg-2">{t("saveImport.backups.confirm", { name: backupName(confirming) })}</p>
      ) : (
        list &&
        list.length > 0 && (
          <div className="divide-y divide-line border-y border-line">
            {list.map((b) => (
              <div key={b.id} className="flex items-center gap-3 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-medium text-fg">{backupName(b)}</span>
                  <span className="block text-secondary text-fg-3 tabular-nums">{formatBytes(b.bytes)}</span>
                </span>
                <Button size="sm" variant="ghost" onClick={() => setConfirming(b)}>{t("saveImport.restore")}</Button>
              </div>
            ))}
          </div>
        )
      )}
    </Dialog>
  )
}

/** The toast after a change that made a backup: which backup holds the earlier save, and Restore. */
function doneToast(title: string, repo: string, backup: string | null, t: ReturnType<typeof useT>) {
  toast.success(title, {
    description: backup ? t("saveImport.kept", { backup: nameOfId(backup) }) : undefined,
    action: backup ? { label: t("saveImport.restore"), onClick: () => void restoreBackup(repo, backup) } : undefined,
    duration: 10_000,
  })
}

/**
 * The saves other launchers keep (larp on its own, Darner, larp forks), or the ones in a folder
 * the player picks (Ignition's), to copy into this build's save. Adapted from Ignition's
 * Transfer saves (SavesPage.cs).
 */
export function SaveTransferDialog({ repo, hasSave, eyebrow, onBack, onClose }: { repo: string; hasSave: boolean; eyebrow?: string; onBack(): void; onClose(): void }) {
  const t = useT()
  const [sources, setSources] = useState<SaveTransferSource[] | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  // The time the backup is named by, fixed when the confirm step shows it.
  const [confirmAt, setConfirmAt] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    void run<{ sources: SaveTransferSource[] }>({ type: "save_transfer_scan", repo }).then((found) => {
      const list = found?.sources ?? []
      setSources(list)
      setPicked(list[0]?.path ?? null)
    })
  }, [repo])
  const source = sources?.find((s) => s.path === picked)

  const chooseFolder = async () => {
    const folder = inTauri ? await pickFolder(t("saveImport.transfer.pickTitle")) : "C:\\Games\\Ignition" // i18n-ignore: the mock's sample folder
    if (!folder) return
    const found = await run<{ sources: SaveTransferSource[] }>({ type: "save_transfer_scan", repo, folder })
    const one = found?.sources[0]
    if (!one) return
    setSources((list) => [...(list ?? []).filter((s) => s.path !== one.path), one])
    setPicked(one.path)
  }

  const doImport = async () => {
    if (!source || confirmAt == null) return
    setBusy(true)
    const done = await run<{ backup: string | null; imported: number }>({ type: "save_transfer_import", repo, path: source.path, at: confirmAt })
    setBusy(false)
    if (!done) return
    doneToast(t("saveImport.transfer.imported", { count: done.imported }), repo, done.backup, t)
    onBack()
  }

  const name = (s: SaveTransferSource) => (s.kind === "fork" || s.kind === "folder" ? s.name : t(`saveImport.transfer.kinds.${s.kind}`))

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      eyebrow={eyebrow}
      title={t("saveImport.transfer.title")}
      description={t("saveImport.transfer.description")}
      className="w-[min(560px,calc(100vw-48px))]"
      footer={
        confirmAt != null ? (
          <>
            <Button variant="primary" disabled={busy} onClick={() => void doImport()}>
              {busy && <Spinner />} {t("saveImport.importNow")}
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setConfirmAt(null)}>{t("common.back")}</Button>
          </>
        ) : (
          <>
            <Button variant="primary" disabled={!source} onClick={() => setConfirmAt(seconds())}>
              {t("saveImport.transfer.choose", { count: source?.saves ?? 0 })}
            </Button>
            <Button variant="ghost" onClick={onBack}>{t("common.back")}</Button>
            <div className="me-auto">
              <Button size="sm" variant="ghost" disabled={sources == null} onClick={() => void chooseFolder()}>
                <FolderOpen /> {t("saveImport.transfer.pick")}
              </Button>
            </div>
          </>
        )
      }
    >
      {!sources && <p className="flex items-center gap-2 text-secondary text-fg-3"><Spinner /> {t("dialogs.saves.looking")}</p>}
      {confirmAt != null && source ? (
        <div className="space-y-3 text-body text-fg-2">
          <p>{hasSave ? t("saveImport.confirm", { backup: backupName({ at: confirmAt, reason: "import" }) }) : t("saveImport.confirmNone")}</p>
          {source.replaces > 0 && <p>{t("saveImport.transfer.replacing", { count: source.replaces })}</p>}
          <p>{source.storage ? t("saveImport.transfer.storage") : t("saveImport.transfer.left")}</p>
        </div>
      ) : (
        sources && (
          <>
            {sources.length === 0 ? (
              <p className="py-6 text-center text-secondary text-fg-3">{t("saveImport.transfer.empty")}</p>
            ) : (
              <div role="radiogroup" aria-label={t("saveImport.transfer.sources")} className="divide-y divide-line border-y border-line">
                {sources.map((s) => {
                  const on = s.path === picked
                  const facts = [t("saveImport.transfer.count", { count: s.saves }), s.newest != null ? t("saveImport.transfer.newest", { time: when(s.newest) }) : null, formatBytes(s.bytes)].filter(Boolean)
                  return (
                    <label key={s.path} className="flex cursor-pointer items-center gap-3 py-3 transition-colors duration-150 hover:bg-fill-1">
                      <input type="radio" name="save-source" className="size-4 shrink-0" checked={on} onChange={() => setPicked(s.path)} />
                      <span className="min-w-0 flex-1">
                        <span className={cn("block truncate text-body font-medium", on ? "text-fg" : "text-fg-2")}>{name(s)}</span>
                        <span className="block truncate text-secondary text-fg-3 tabular-nums">{facts.join(" · ")}</span>
                      </span>
                    </label>
                  )
                })}
              </div>
            )}
            <p className="mt-3 text-caption text-fg-3">{t("saveImport.transfer.hint")}</p>
          </>
        )
      )}
    </Dialog>
  )
}

/** One slot's picture, read when it shows; nothing when the slot keeps none. */
function SlotPicture({ repo, slot }: { repo: string; slot: string }) {
  const t = useT()
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    void run<string | null>({ type: "save_picture", repo, slot }).then((u) => live && setUrl(u ?? null))
    return () => {
      live = false
    }
  }, [repo, slot])
  if (!url) return null
  return <img src={url} alt={t("saveImport.slotList.picture")} className="h-9 w-16 shrink-0 rounded-sm object-cover" />
}

/**
 * The slots of this build's active save, as the game lists them, each one a Rename away. A
 * rename writes a new version of the slot the way larp does, after a backup of the save.
 * Adapted from Ignition's save window (SaveWindow.cs).
 */
export function SaveSlotsDialog({ repo, eyebrow, onBack, onClose }: { repo: string; eyebrow?: string; onBack(): void; onClose(): void }) {
  const t = useT()
  const running = useStore((s) => s.snap!.job.running)
  const [slots, setSlots] = useState<SaveTransferSlot[] | null>(null)
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const load = () => void run<SaveTransferSlot[]>({ type: "save_slots", repo }).then((l) => setSlots(l ?? []))
  useEffect(load, [repo])

  const save = async () => {
    if (!editing) return
    setBusy(true)
    const done = await run<{ backup: string | null }>({ type: "save_rename", repo, slot: editing.id, name: editing.name, at: seconds() })
    setBusy(false)
    if (!done) return
    doneToast(t("saveImport.slotList.renamed"), repo, done.backup, t)
    setEditing(null)
    load()
  }

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      eyebrow={eyebrow}
      title={t("saveImport.slotList.title")}
      description={t("saveImport.slotList.description")}
      className="w-[min(560px,calc(100vw-48px))]"
      footer={
        editing ? (
          <>
            <Button variant="primary" disabled={busy || running || !editing.name.trim() || editing.name.trim().length > 200} onClick={() => void save()}>
              {busy && <Spinner />} {t("saveImport.slotList.save")}
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setEditing(null)}>{t("common.back")}</Button>
          </>
        ) : (
          <Button variant="ghost" onClick={onBack}>{t("common.back")}</Button>
        )
      }
    >
      {!slots && <p className="flex items-center gap-2 text-secondary text-fg-3"><Spinner /> {t("dialogs.saves.looking")}</p>}
      {slots && slots.length === 0 && <p className="py-6 text-center text-secondary text-fg-3">{t("saveImport.slotList.empty")}</p>}
      {editing ? (
        <div className="space-y-1.5">
          <Input
            autoFocus
            value={editing.name}
            maxLength={200}
            onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && !busy && !running && editing.name.trim() && void save()}
            aria-label={t("saveImport.slotList.name")}
          />
          <p className="text-caption text-fg-3">{running ? t("saveImport.slotList.closeGame") : t("saveImport.slotList.rule")}</p>
        </div>
      ) : (
        slots &&
        slots.length > 0 && (
          <div className="max-h-80 divide-y divide-line overflow-y-auto border-y border-line">
            {slots.map((s) => (
              <div key={s.id} className="flex items-center gap-3 py-3">
                <SlotPicture repo={repo} slot={s.id} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-medium text-fg">{s.display}</span>
                  <span className="block truncate text-secondary text-fg-3 tabular-nums">{[s.modified != null ? when(s.modified) : null, formatBytes(s.bytes)].filter(Boolean).join(" · ")}</span>
                </span>
                <Button size="sm" variant="ghost" disabled={running} onClick={() => setEditing({ id: s.id, name: s.display })}>{t("saveImport.slotList.rename")}</Button>
              </div>
            ))}
          </div>
        )
      )}
      {!editing && running && slots && slots.length > 0 && <p className="mt-3 text-secondary text-fg-3">{t("saveImport.slotList.closeGame")}</p>}
    </Dialog>
  )
}
