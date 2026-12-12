import { Group, Row } from "@/components/ui/group"
import { Select } from "@/components/ui/select"
import { useT } from "@/i18n"
import { run } from "@/lib/store"
import type { Project } from "@/lib/types"

/**
 * The build's kind, stored as `engine` in the launcher's custom metadata. It decides which
 * settings and dependencies the build shows, so it sits first in the build settings.
 */
const KINDS = ["auto", "larpcity", "vodka", "cnf", "darner"] as const
type Kind = (typeof KINDS)[number]

export function BuildKind({ project: p }: { project: Project }) {
  const t = useT()
  const value: Kind = (KINDS as readonly string[]).includes(p.engine ?? "") ? (p.engine as Kind) : "auto"
  return (
    <div className="max-w-[760px] space-y-8">
      <Group title={t("shell.launch.buildKind.title")}>
        <Row label={t("shell.launch.buildKind.kind")} hint={t("shell.launch.buildKind.hint")}>
          <Select
            label={t("shell.launch.buildKind.kind")}
            value={value}
            options={KINDS.map((kind) => ({ value: kind, label: t(`shell.launch.buildKind.${kind}`) }))}
            onChange={(kind) => void run({ type: "set_build_engine", repo: p.repo, engine: kind === "auto" ? null : kind })}
          />
        </Row>
      </Group>
    </div>
  )
}
