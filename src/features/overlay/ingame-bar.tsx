import { useEffect, useRef, useState } from "react"
import type * as React from "react"
import { Maximize2, Monitor, Move, Music, Pause, Power, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX, X } from "lucide-react"
import { useT } from "@/i18n"
import { inTauri } from "@/lib/api"
import { useGamepadNavigation } from "@/lib/gamepad"
import { cn } from "@/lib/utils"
import { barDo, barInfo, playedFor, type BarAction, type BarInfo } from "./bar"

/** How often the bar asks the launcher what to show; the time played moves with it. */
const POLL_MS = 1000

/**
 * The in-game bar, in its own small window at the top of the game's screen (src-tauri/src/
 * ingame_bar.rs): the build's name and version, how long it has run, Show launcher and Stop, on
 * one dark translucent strip. The window never takes the keyboard from the game; Ctrl+Shift+H
 * hides it. In the browser mock, ?view=ingame-bar shows it over a stand-in for the game.
 */
export function IngameBar() {
  const t = useT()
  const [info, setInfo] = useState<BarInfo | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [asked, setAsked] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)

  const refresh = () => {
    barInfo()
      .then((next) => {
        setInfo(next)
        setNow(Date.now())
      })
      .catch(() => undefined)
  }

  useEffect(() => {
    let live = true
    const tick = () => {
      barInfo()
        .then((next) => {
          if (!live) return
          setInfo(next)
          setNow(Date.now())
        })
        .catch(() => undefined)
    }
    tick()
    const timer = setInterval(tick, POLL_MS)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [])

  useGamepadNavigation({
    enabled: Boolean(info),
    container: panelRef,
    onBack: () => void barDo("hide").catch(() => undefined),
  })

  const fire = (what: BarAction) => {
    void barDo(what)
      .then(refresh)
      .catch(() => undefined)
  }

  const strip = info && (
    <div ref={panelRef}>
      <Strip
        info={info}
        now={now}
        stopping={info.stopping || asked}
        onStop={() => {
          setAsked(true)
          barDo("stop").catch(() => setAsked(false))
        }}
        onAction={fire}
        t={t}
      />
    </div>
  )

  if (inTauri) return strip
  // The browser mock: a dark stand-in for the game behind the 540 × 215 window.
  return (
    <div className="grid h-full place-items-start justify-center bg-[#2b2e35] pt-3">
      <div className="w-[540px]">{strip}</div>
    </div>
  )
}

function Strip({
  info,
  now,
  stopping,
  onStop,
  onAction,
  t,
}: {
  info: BarInfo
  now: number
  stopping: boolean
  onStop(): void
  onAction(what: BarAction): void
  t: ReturnType<typeof useT>
}) {
  const played = playedFor(info.started_at, now)
  const time =
    played.kind === "justStarted"
      ? t("overlay.bar.justStarted")
      : played.kind === "minutes"
        ? t("overlay.bar.minutes", { minutes: played.minutes })
        : t("overlay.bar.hours", { hours: played.hours, minutes: played.minutes })
  return (
    <div
      role="toolbar"
      aria-label={t("overlay.bar.label")}
      className="flex w-full flex-col gap-2.5 rounded-xl border border-white/[0.12] bg-[rgb(12_11_18/0.94)] p-3 text-white shadow-2xl"
    >
      <div className="flex items-center gap-2.5">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="truncate font-display text-[14px] leading-[18px] font-semibold">{info.name}</span>
          {info.build && (
            <span dir="ltr" className="shrink-0 font-mono text-[11.5px] leading-[16px] text-white/45">
              {info.build}
            </span>
          )}
        </div>
        <span aria-hidden className="h-4 w-px shrink-0 bg-white/15" />
        <span className="shrink-0 text-[12px] leading-[16px] text-white/65 tabular-nums">{stopping ? t("overlay.bar.stopping") : time}</span>
        <span className="ml-auto rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-white/60">
          {info.hotkey_label || "F8"}
        </span>
        <BarButton onClick={() => onAction("hide")} aria-label="Hide menu">
          <X className="size-3.5" />
        </BarButton>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <BarButton onClick={() => onAction("fullscreen")}>
          <Maximize2 className="size-3.5" /> Fullscreen
        </BarButton>
        <BarButton onClick={() => onAction("borderless")}>
          <Monitor className="size-3.5" /> Borderless
        </BarButton>
        <BarButton onClick={() => onAction("recenter")}>
          <Move className="size-3.5" /> Recenter
        </BarButton>
        <BarButton onClick={() => onAction("mute")}>
          {info.muted ? <VolumeX className="size-3.5 text-amber-400" /> : <Volume2 className="size-3.5" />}
          {info.muted ? "Unmute" : "Mute"}
        </BarButton>
        <BarButton disabled={stopping} onClick={() => onAction("restart")}>
          <RotateCcw className="size-3.5" /> Restart
        </BarButton>
        <BarButton disabled={stopping} onClick={onStop} className="text-rose-300 hover:bg-rose-500/20 hover:text-rose-200">
          <Power className="size-3.5" /> {t("overlay.bar.stop")}
        </BarButton>
      </div>

      {info.spotify_installed && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/[0.08] px-2.5 py-1.5">
          <Music className="size-3.5 shrink-0 text-emerald-400" />
          <span className="min-w-0 flex-1 truncate text-[11.5px] text-emerald-200">
            {info.spotify_track || "Spotify Radio"}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <BarButton onClick={() => onAction("spotify_prev")} className="h-7 px-2" aria-label="Previous track">
              <SkipBack className="size-3" />
            </BarButton>
            <BarButton onClick={() => onAction("spotify_play_pause")} className="h-7 px-2" aria-label="Play / Pause">
              <Pause className="size-3" />
            </BarButton>
            <BarButton onClick={() => onAction("spotify_next")} className="h-7 px-2" aria-label="Next track">
              <SkipForward className="size-3" />
            </BarButton>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
        <BarButton onClick={() => onAction("rpc_toggle")}>
          Discord RPC: {info.rpc_enabled ? "ON" : "OFF"}
        </BarButton>
        {info.rpc_enabled && (
          <BarButton onClick={() => onAction("rpc_build_toggle")}>
            Build: {info.rpc_show_build ? "Shown" : "Hidden"}
          </BarButton>
        )}
        <BarButton onClick={() => onAction("launcher")} className="ml-auto">
          {t("overlay.bar.showLauncher")}
        </BarButton>
      </div>
    </div>
  )
}

function BarButton({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "flex h-8 items-center justify-center gap-1.5 rounded-md border border-white/[0.06] bg-white/[0.04] px-2.5 text-[12px] leading-[16px] font-medium text-white/80 transition-colors duration-150 hover:bg-white/12 hover:text-white focus:ring-2 focus:ring-white/70 focus:outline-none disabled:pointer-events-none disabled:opacity-40",
        className,
      )}
      {...props}
    />
  )
}
