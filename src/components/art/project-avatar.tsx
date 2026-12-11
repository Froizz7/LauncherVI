import { convertFileSrc } from "@tauri-apps/api/core"
import { FolderGit2, HardDrive, Package } from "lucide-react"
import { useState } from "react"
import type { Project } from "@/lib/types"
import { cn } from "@/lib/utils"

/** The GitHub account picture at `px` pixels. Big uses share one size, so the hero's cover and its wash load one file. */
export function avatarUrl(owner: string, px: number) {
  return `https://avatars.githubusercontent.com/${encodeURIComponent(owner)}?size=${px}`
}

/** The old `github.com/<owner>.png` redirect, tried when the avatars host has no picture. */
export function githubAvatarUrl(owner: string, px: number) {
  return `https://github.com/${encodeURIComponent(owner)}.png?size=${px}`
}

function AvatarImage({ src, altSrc, fallbackSrc }: { src: string; altSrc?: string; fallbackSrc: string }) {
  const sources = altSrc ? [src, altSrc, fallbackSrc] : [src, fallbackSrc]
  const [index, setIndex] = useState(0)
  const [status, setStatus] = useState<"loading" | "ok" | "err">("loading")
  if (status === "err") return null
  return (
    <img
      key={sources[index]}
      src={sources[index]}
      alt=""
      draggable={false}
      onLoad={() => setStatus("ok")}
      onError={() => {
        if (index < sources.length - 1) {
          setIndex(index + 1)
          setStatus("loading")
        } else {
          setStatus("err")
        }
      }}
      className={cn(
        "absolute inset-0 size-full object-cover transition-opacity duration-150",
        status === "ok" ? "opacity-100" : "opacity-0",
      )}
    />
  )
}

/** The project's face: custom local image if set, else its GitHub account's picture, else a built-in launcher badge. */
export function ProjectAvatar({ project, owner, size = 28, className }: { project: Project; owner: string | null; size?: number; className?: string }) {
  const style = { width: size, height: size, borderRadius: size * 0.24 }
  const isLocal = project.kind === "local" || project.kind === "local_src" || project.kind === "zip"
  const Icon = project.kind === "zip" ? Package : project.kind === "local" ? HardDrive : FolderGit2
  const fallbackSrc = isLocal ? "/avatars/local-build.png" : "/avatars/catalog-build.png"
  const customSrc = project.image ? convertFileSrc(project.image) : null
  const px = size > 48 ? 256 : size * 3
  const src = customSrc ?? (owner ? avatarUrl(owner, px) : fallbackSrc)
  const altSrc = !customSrc && owner ? githubAvatarUrl(owner, px) : undefined
  return (
    <span style={style} className={cn("relative grid shrink-0 place-items-center overflow-hidden bg-fill-3 text-fg-2 ring-1 ring-line ring-inset", className)}>
      <Icon style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={1.75} />
      <AvatarImage key={`${src}|${altSrc ?? ""}`} src={src} altSrc={altSrc} fallbackSrc={fallbackSrc} />
    </span>
  )
}
