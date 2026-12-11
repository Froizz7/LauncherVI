import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

/**
 * Crossfades smoothly between background images when `src` changes, and only once the new
 * picture has loaded, so a slow file never pops in at full opacity.
 */
export function SmoothBackdrop({
  src,
  objectPosition,
  className,
}: {
  src: string
  objectPosition?: string
  className?: string
}) {
  const [prev, setPrev] = useState<{ src: string; pos?: string } | null>(null)
  const [visible, setVisible] = useState(false)
  const lastRef = useRef<{ src: string; pos?: string }>({ src, pos: objectPosition })
  const imgRef = useRef<HTMLImageElement | null>(null)
  const timer = useRef<number | null>(null)

  const reveal = useCallback(() => {
    setVisible(true)
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setPrev(null), 1100)
  }, [])

  // Before paint: the new picture starts hidden and the old one stays under it.
  useLayoutEffect(() => {
    if (lastRef.current.src !== src) {
      setPrev(lastRef.current)
      setVisible(false)
    }
    lastRef.current = { src, pos: objectPosition }
  }, [src, objectPosition])

  // A picture already in memory may never fire onLoad; fade it in on the next frame.
  useEffect(() => {
    if (imgRef.current?.complete) {
      const raf = requestAnimationFrame(reveal)
      return () => cancelAnimationFrame(raf)
    }
    setVisible(false)
  }, [src, reveal])

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current)
  }, [])

  return (
    <>
      {prev && (
        <img
          src={prev.src}
          alt=""
          draggable={false}
          style={{ objectPosition: prev.pos }}
          className={cn("pointer-events-none absolute inset-0 size-full object-cover", className)}
        />
      )}
      <img
        key={src}
        ref={imgRef}
        src={src}
        alt=""
        draggable={false}
        onLoad={reveal}
        style={{ objectPosition }}
        className={cn(
          "pointer-events-none absolute inset-0 size-full object-cover transition-opacity duration-1000 ease-out",
          visible ? "opacity-100" : "opacity-0",
          className,
        )}
      />
    </>
  )
}

export function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-4 fill-current", className)} aria-hidden>
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14 0 1.55-.01 2.79-.01 3.17 0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  )
}
