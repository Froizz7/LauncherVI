import { Textarea } from "@/components/ui/input"
import { useDraft } from "@/lib/hooks"
import { useT } from "@/lib/i18n"
import { run } from "@/lib/store"
import type { Project } from "@/lib/types"

export function NotesTab({ project: p }: { project: Project }) {
  const [notes, setNotes] = useDraft(p.launch.notes, (v) => void run({ type: "set_project_notes", repo: p.repo, notes: v }))
  const { t } = useT()
  return (
    <div className="max-w-[760px]">
      <p className="mb-3 text-secondary text-fg-3">{t.notesHint}</p>
      <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={12} placeholder={t.notesPlaceholder} aria-label="Notes" className="min-h-64 text-body" />
    </div>
  )
}
