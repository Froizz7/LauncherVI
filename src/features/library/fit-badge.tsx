import { Bone } from "@/components/shell/skeleton"
import { useT } from "@/lib/i18n"
import type { Level } from "@/lib/compat"
import { cn } from "@/lib/utils"

export function FitBadge({ level }: { level: Level }) {
  const { t } = useT()
  const cfg =
    level === "good"
      ? { label: t.goodFit, cls: "border-ok/30 bg-ok/12 text-ok" }
      : level === "close"
        ? { label: t.closeFit, cls: "border-warn/30 bg-warn/12 text-warn" }
        : level === "concern"
          ? { label: t.mismatchFit, cls: "border-bad/30 bg-bad/12 text-bad" }
          : { label: t.unknownFit, cls: "border-line bg-fill-2 text-fg-3" }
  return <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium", cfg.cls)}>{cfg.label}</span>
}

export function LibrarySkeleton() {
  return (
    <div className="h-full overflow-hidden" aria-busy="true" aria-label="Loading">
      <section className="relative shrink-0" style={{ height: "clamp(420px, 60vh, 620px)" }}>
        <div className="flex h-full max-w-[1280px] items-end justify-between gap-10 px-10 pt-16 pb-10">
          <div className="min-w-0 max-w-[640px] flex-1">
            <div className="flex items-center gap-6">
              <Bone className="size-[88px] shrink-0 rounded-xl" />
              <div className="flex-1">
                <Bone className="h-3 w-28" />
                <Bone className="mt-4 h-11 w-[min(320px,80%)] rounded-md" />
              </div>
            </div>
            <Bone className="mt-6 h-3.5 w-[92%]" />
            <Bone className="mt-2 h-3.5 w-[64%]" />
          </div>
        </div>
      </section>
    </div>
  )
}
