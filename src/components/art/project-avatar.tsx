import { convertFileSrc } from "@tauri-apps/api/core"
import { FolderGit2, HardDrive, Package } from "lucide-react"
import { useState } from "react"
import type { Project } from "@/lib/types"
import { cn } from "@/lib/utils"

/** The GitHub account picture at `px` pixels. Big uses share one size, so the hero's cover and its wash load one file. */
export function avatarUrl(owner: string, px: number) {
  return `https://github.com/${owner}.png?size=${px}`
}

function AvatarImage({ src }: { src: string }) {
  const [status, setStatus] = useState<"loading" | "ok" | "err">("loading")
  if (status === "err") return null
  return (
    <img
      src={src}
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

/** The project's face: custom local image if set, else its GitHub account's picture, with instant icon fallback. */
export function ProjectAvatar({ project, owner, size = 28, className }: { project: Project; owner: string | null; size?: number; className?: string }) {
  const style = { width: size, height: size, borderRadius: size * 0.24 }
  const Icon = project.kind === "zip" ? Package : project.kind === "local" ? HardDrive : FolderGit2
  const customSrc = project.image ? convertFileSrc(project.image) : null
  const src = customSrc ?? (owner ? avatarUrl(owner, size > 48 ? 256 : size * 3) : null)
  return (
    <span style={style} className={cn("relative grid shrink-0 place-items-center overflow-hidden bg-fill-3 text-fg-2 ring-1 ring-line ring-inset", className)}>
      <Icon style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={1.75} />
      {src && <AvatarImage key={src} src={src} />}
    </span>
  )
}
