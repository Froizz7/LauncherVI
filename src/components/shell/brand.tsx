import { PawPrint } from "lucide-react"
import { useRef } from "react"
import { toast } from "sonner"
import { useT } from "@/i18n"
import { pawsUnlocked, unlockPaws, useTheme } from "@/lib/theme"

/** LauncherVI emblem and geometric wordmark. */
export function Brand() {
  const t = useT()
  const theme = useTheme()
  const clicks = useRef(0)
  const onLogo = () => {
    clicks.current += 1
    if (clicks.current < 7 || pawsUnlocked()) return
    unlockPaws()
    toast.success(t("shell.unlocked"))
  }
  return (
    <div className="flex items-center gap-2.5">
      <img
        src="/logo.png"
        alt="LauncherVI" // i18n-ignore: the product's name
        onClick={onLogo}
        className="no-drag size-7 rounded-[7px] ring-1 ring-white/10"
        draggable={false}
      />
      <span className="flex items-center gap-1 leading-none">
        {/* i18n-ignore: the product's wordmark */}
        <span className="font-display text-[17px] font-bold tracking-[-0.025em] text-fg">Launcher</span>
        <span className="rounded-md border border-accent/35 bg-accent-soft px-1.5 py-0.5 font-display text-[12px] font-extrabold tracking-[0.04em] text-accent-fg">
          VI
        </span>
      </span>
      {theme === "paws" && <PawPrint aria-hidden className="ml-0.5 size-3.5 text-accent-fg" />}
    </div>
  )
}
