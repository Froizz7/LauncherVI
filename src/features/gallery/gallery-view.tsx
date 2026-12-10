import { convertFileSrc } from "@tauri-apps/api/core"
import { FolderOpen, Images } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useT } from "@/i18n"
import { run, useStore } from "@/lib/store"

/** The in-game screenshots, newest first, with a button to open their folder. */
export function GalleryView() {
  const t = useT()
  const screenshots = useStore((s) => s.snap?.screenshots ?? [])
  return (
    <div className="h-full overflow-y-auto bg-ground px-8 py-8">
      <div className="mx-auto w-full max-w-[1440px]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-page font-semibold text-fg">{t("shell.nav.gallery")}</h1>
          <Button size="sm" variant="secondary" onClick={() => void run({ type: "open", what: "screenshots" })}>
            <FolderOpen /> {t("common.openFolder")}
          </Button>
        </div>
        {screenshots.length === 0 ? (
          <p className="flex items-center gap-2 text-body text-fg-3">
            <Images className="size-4" /> {t("shell.gallery.empty")}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {screenshots.map((path) => (
              <img
                key={path}
                src={convertFileSrc(path)}
                alt=""
                loading="lazy"
                className="aspect-video w-full rounded-lg border border-line bg-fill-1 object-contain"
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
