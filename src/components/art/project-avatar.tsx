import { FolderGit2, HardDrive, Package } from "lucide-react"
import { useState } from "react"
import type { Project } from "@/lib/types"
import { cn } from "@/lib/utils"

/** The GitHub account picture at `px` pixels. Big uses share one size, so the hero's cover and its wash load one file. */
export function avatarUrl(owner: string, px: number) {
  return `https://github.com/${owner}.png?size=${px}`
}

function AvatarImage({ owner, size }: { owner: string; size: number }) {
  const [status, setStatus] = useState<"loading" | "ok" | "err">("loading")
  if (status === "err") return null
  return (
    <img
      src={avatarUrl(owner, size > 48 ? 256 : size * 3)}
      alt=""
      draggable={false}
      onLoad={() => setStatus("ok")}
      onError={() => setStatus("err")}
      className={cn(
        "absolute inset-0 size-full object-cover transition-opacity duration-150",
        status === "ok" ? "opacity-100" : "opacity-0",
      )}
    />
  )
}

/** The project's face: its GitHub account's picture, with instant icon fallback until loaded or on error. */
export function ProjectAvatar({ project, owner, size = 28, className }: { project: Project; owner: string | null; size?: number; className?: string }) {
  const style = { width: size, height: size, borderRadius: size * 0.24 }
  const Icon = project.kind === "zip" ? Package : project.kind === "local" ? HardDrive : FolderGit2
  return (
    <span style={style} className={cn("relative grid shrink-0 place-items-center overflow-hidden bg-fill-3 text-fg-2 ring-1 ring-line ring-inset", className)}>
      <Icon style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={1.75} />
      {owner && <AvatarImage key={owner} owner={owner} size={size} />}
    </span>
  )
}
