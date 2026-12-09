import { useEffect, useRef, useState } from "react"
import type * as React from "react"
import {
  Camera,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Maximize2,
  Monitor,
  Move,
  Music,
  Pause,
  Power,
  RotateCcw,
  Save,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from "lucide-react"
import { useT } from "@/i18n"
import { inTauri } from "@/lib/api"
import { useGamepadNavigation } from "@/lib/gamepad"
import { cn } from "@/lib/utils"
import {
  barCapture,
  barCheckpoint,
  barDo,
  barInfo,
  barLayout,
  barSetDevice,
  barSetVolume,
  playedFor,
  type BarAction,
  type BarInfo,
} from "./bar"

/** How often the bar asks the launcher what to show; the time played moves with it. */
const POLL_MS = 1000

/** The bar's size steps, as the launcher saves them (src-tauri/src/ingame_bar.rs `SCALES`). */
const SCALES = [1, 1.25, 1.5]

/** The delay choices before a screenshot, in seconds. */
const DELAYS = [2, 3, 5]

const TABS = ["game", "music", "settings", "stats"] as const
type Tab = (typeof TABS)[number]

const TAB_KEYS = {
  game: "overlay.bar.tabs.game",
  music: "overlay.bar.tabs.music",
  settings: "overlay.bar.tabs.settings",
  stats: "overlay.bar.tabs.stats",
} as const

/**
 * The in-game bar, in its own small window at the top of the game's screen (src-tauri/src/
 * ingame_bar.rs): tabs for the game, music, its settings and live stats, with the build's name,
 * how long it has run, and Stop. The window never takes the keyboard from the game; the hotkey
 * (F8 by default) hides it. LB/RB switch tabs on a gamepad. In the browser mock,
 * ?view=ingame-bar shows it over a stand-in for the game.
 */
export function IngameBar() {
  const t = useT()
  const [info, setInfo] = useState<BarInfo | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [asked, setAsked] = useState(false)
  const [tab, setTab] = useState<Tab>("game")
  const [compact, setCompact] = useState(false)
  const [delay, setDelay] = useState(3)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null)
  const [pendingVolume, setPendingVolume] = useState<number | null>(null)
  const [drag, setDrag] = useState<{ from: [number, number]; by: [number, number] } | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const noteTimer = useRef<number | undefined>(undefined)

  const say = (text: string, bad = false) => {
    setNote({ text, bad })
    window.clearTimeout(noteTimer.current)
    noteTimer.current = window.setTimeout(() => setNote(null), 6000)
  }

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
    onShoulder: (direction) =>
      setTab((current) => TABS[(TABS.indexOf(current) + direction + TABS.length) % TABS.length]),
  })

  // The screenshot's countdown, then the picture.
  useEffect(() => {
    if (countdown == null) return
    if (countdown <= 0) {
      setCountdown(null)
      barCapture()
        .then((path) => say(path))
        .catch((error) => say(String(error), true))
      return
    }
    const timer = setTimeout(() => setCountdown((n) => (n == null ? null : n - 1)), 1000)
    return () => clearTimeout(timer)
  }, [countdown])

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
        t={t}
        tab={tab}
        setTab={setTab}
        compact={compact}
        setCompact={setCompact}
        delay={delay}
        setDelay={setDelay}
        countdown={countdown}
        onScreenshot={() => countdown == null && setCountdown(delay)}
        note={note}
        say={say}
        pendingVolume={pendingVolume}
        setPendingVolume={setPendingVolume}
        drag={drag}
        setDrag={setDrag}
        stopping={info.stopping || asked}
        onStop={() => {
          setAsked(true)
          barDo("stop").catch(() => setAsked(false))
        }}
        onAction={fire}
        onCheckpoint={() =>
          barCheckpoint()
            .then((name) => say(name))
            .catch((error) => say(String(error), true))
        }
      />
    </div>
  )

  if (inTauri) return strip
  // The browser mock: a dark stand-in for the game behind the bar's window.
  return (
    <div className="grid h-full place-items-start justify-center bg-[#2b2e35] pt-3">
      <div className="w-[540px]">{strip}</div>
    </div>
  )
}

function Strip({
  info,
  now,
  t,
  tab,
  setTab,
  compact,
  setCompact,
  delay,
  setDelay,
  countdown,
  onScreenshot,
  note,
  say,
  pendingVolume,
  setPendingVolume,
  drag,
  setDrag,
  stopping,
  onStop,
  onAction,
  onCheckpoint,
}: {
  info: BarInfo
  now: number
  t: ReturnType<typeof useT>
  tab: Tab
  setTab(tab: Tab): void
  compact: boolean
  setCompact(compact: boolean): void
  delay: number
  setDelay(delay: number): void
  countdown: number | null
  onScreenshot(): void
  note: { text: string; bad: boolean } | null
  say(text: string, bad?: boolean): void
  pendingVolume: number | null
  setPendingVolume(volume: number | null): void
  drag: { from: [number, number]; by: [number, number] } | null
  setDrag(drag: { from: [number, number]; by: [number, number] } | null): void
  stopping: boolean
  onStop(): void
  onAction(what: BarAction): void
  onCheckpoint(): void
}) {
  const played = playedFor(info.started_at, now)
  const time =
    played.kind === "justStarted"
      ? t("overlay.bar.justStarted")
      : played.kind === "minutes"
        ? t("overlay.bar.minutes", { minutes: played.minutes })
        : t("overlay.bar.hours", { hours: played.hours, minutes: played.minutes })
  const scale = SCALES[info.scale] ?? 1
  const volume = Math.round((pendingVolume ?? info.volume) * 100)
  const defaultDevice = info.devices.find((device) => device.default)?.id ?? ""
  const stats = info.stats

  const startDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ from: [e.clientX, e.clientY], by: [0, 0] })
  }
  const moveDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!drag) return
    setDrag({ from: drag.from, by: [e.clientX - drag.from[0], e.clientY - drag.from[1]] })
  }
  const endDrag = () => {
    if (!drag) return
    const [dx, dy] = drag.by
    setDrag(null)
    if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return
    void barLayout(null, [info.offset[0] + Math.round(dx), info.offset[1] + Math.round(dy)])
  }

  return (
    <div
      role="toolbar"
      aria-label={t("overlay.bar.label")}
      className="relative flex w-full flex-col gap-2 rounded-xl border border-white/[0.12] bg-[rgb(12_11_18/0.94)] p-3 text-white shadow-2xl"
      style={{
        zoom: scale,
        transform: drag ? `translate(${drag.by[0]}px, ${drag.by[1]}px)` : undefined,
      }}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={t("overlay.bar.drag")}
          title={t("overlay.bar.drag")}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="cursor-grab touch-none text-white/35 hover:text-white/70 active:cursor-grabbing"
        >
          <GripVertical className="size-3.5" />
        </button>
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
        <span className="ml-auto rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-white/60">{info.hotkey_label || "F8"}</span>
        <BarButton onClick={() => onAction("hide")} aria-label={t("overlay.bar.hideMenu")}>
          <X className="size-3.5" />
        </BarButton>
      </div>

      {!compact && (
        <>
          <div className="flex items-center gap-1 border-b border-white/10 pb-2" role="tablist">
            {TABS.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                  tab === id ? "bg-white/12 text-white" : "text-white/50 hover:bg-white/6 hover:text-white/80",
                )}
              >
                {t(TAB_KEYS[id])}
              </button>
            ))}
            <span className="ml-auto pr-1 text-[10px] text-white/30">LB/RB</span>
          </div>

          {tab === "game" && (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-3 gap-1.5">
                <BarButton onClick={() => onAction("fullscreen")}>
                  <Maximize2 className="size-3.5" /> {t("overlay.bar.fullscreen")}
                </BarButton>
                <BarButton onClick={() => onAction("borderless")}>
                  <Monitor className="size-3.5" /> {t("overlay.bar.borderless")}
                </BarButton>
                <BarButton onClick={() => onAction("recenter")}>
                  <Move className="size-3.5" /> {t("overlay.bar.recenter")}
                </BarButton>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5">
                <BarButton onClick={() => onAction("mute")} className="h-7 border-0 bg-transparent px-1" aria-label={info.muted ? t("overlay.bar.unmute") : t("overlay.bar.mute")}>
                  {info.muted ? <VolumeX className="size-3.5 text-amber-400" /> : <Volume2 className="size-3.5" />}
                </BarButton>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={volume}
                  aria-label={t("overlay.bar.volume")}
                  onChange={(e) => {
                    const next = Number(e.target.value) / 100
                    setPendingVolume(next)
                    void barSetVolume(next)
                  }}
                  onPointerUp={() => setPendingVolume(null)}
                  onKeyUp={() => setPendingVolume(null)}
                  className="h-1 flex-1 cursor-pointer accent-white"
                />
                <span className="w-8 shrink-0 text-right font-mono text-[11px] text-white/55 tabular-nums">{volume}%</span>
              </div>
              {info.devices.length > 0 && (
                <label className="flex items-center gap-2 text-[11.5px] text-white/60">
                  <span className="shrink-0">{t("overlay.bar.device")}</span>
                  <select
                    value={defaultDevice}
                    onChange={(e) => {
                      void barSetDevice(e.target.value)
                        .then(() => say(t("overlay.bar.deviceChanged")))
                        .catch((error) => say(String(error), true))
                    }}
                    className="min-w-0 flex-1 truncate rounded-md border border-white/10 bg-[rgb(20_19_28)] px-2 py-1 text-[11.5px] text-white/80"
                  >
                    {info.devices.map((device) => (
                      <option key={device.id} value={device.id}>
                        {device.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="grid grid-cols-2 gap-1.5">
                <div className="flex items-center gap-1.5">
                  <BarButton onClick={onScreenshot} disabled={countdown != null} className="flex-1">
                    <Camera className="size-3.5" />
                    {countdown != null ? t("overlay.bar.capturing", { seconds: countdown }) : t("overlay.bar.screenshot")}
                  </BarButton>
                  <select
                    value={delay}
                    onChange={(e) => setDelay(Number(e.target.value))}
                    aria-label={t("overlay.bar.delay")}
                    className="h-8 rounded-md border border-white/10 bg-[rgb(20_19_28)] px-1.5 text-[11px] text-white/70"
                  >
                    {DELAYS.map((seconds) => (
                      <option key={seconds} value={seconds}>
                        {seconds} s
                      </option>
                    ))}
                  </select>
                </div>
                <BarButton onClick={onCheckpoint}>
                  <Save className="size-3.5" /> {t("overlay.bar.checkpoint")}
                </BarButton>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <HoldButton disabled={stopping} onHold={() => onAction("restart")}>
                  <RotateCcw className="size-3.5" /> {t("overlay.bar.restart")}
                </HoldButton>
                <HoldButton disabled={stopping} onHold={onStop} className="text-rose-300 hover:bg-rose-500/20 hover:text-rose-200">
                  <Power className="size-3.5" /> {t("overlay.bar.stop")}
                </HoldButton>
              </div>
            </div>
          )}

          {tab === "music" && (
            <div className="flex flex-col gap-2">
              {info.spotify_installed ? (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/[0.08] px-2.5 py-1.5">
                  <Music className="size-3.5 shrink-0 text-emerald-400" />
                  <span className="min-w-0 flex-1 truncate text-[11.5px] text-emerald-200">{info.spotify_track || t("overlay.bar.spotifyRadio")}</span>
                  <div className="flex shrink-0 items-center gap-1">
                    <BarButton onClick={() => onAction("spotify_prev")} className="h-7 px-2" aria-label={t("overlay.bar.prevTrack")}>
                      <SkipBack className="size-3" />
                    </BarButton>
                    <BarButton onClick={() => onAction("spotify_play_pause")} className="h-7 px-2" aria-label={t("overlay.bar.playPause")}>
                      <Pause className="size-3" />
                    </BarButton>
                    <BarButton onClick={() => onAction("spotify_next")} className="h-7 px-2" aria-label={t("overlay.bar.nextTrack")}>
                      <SkipForward className="size-3" />
                    </BarButton>
                  </div>
                </div>
              ) : (
                <p className="text-[11.5px] text-white/40">{t("overlay.bar.noSpotify")}</p>
              )}
              <div className="flex flex-wrap items-center gap-1.5">
                <BarButton onClick={() => onAction("rpc_toggle")}>{info.rpc_enabled ? t("overlay.bar.rpcOn") : t("overlay.bar.rpcOff")}</BarButton>
                {info.rpc_enabled && (
                  <BarButton onClick={() => onAction("rpc_build_toggle")}>{info.rpc_show_build ? t("overlay.bar.buildShown") : t("overlay.bar.buildHidden")}</BarButton>
                )}
              </div>
            </div>
          )}

          {tab === "settings" && (
            <div className="flex flex-col gap-1.5">
              <p className="text-[11px] text-white/40">{info.hotkey ? t("overlay.bar.hint") : t("overlay.bar.hintNoKey")}</p>
              <div className="flex flex-wrap items-center gap-1.5">
                <BarButton onClick={() => void barLayout((info.scale + 1) % SCALES.length, null)}>
                  {t("overlay.bar.scale")} · {Math.round(scale * 100)}%
                </BarButton>
                <BarButton onClick={() => setCompact(true)}>
                  <ChevronUp className="size-3.5" /> {t("overlay.bar.compact")}
                </BarButton>
                <BarButton onClick={() => onAction("launcher")} className="ml-auto">
                  {t("overlay.bar.showLauncher")}
                </BarButton>
              </div>
            </div>
          )}

          {tab === "stats" && (
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11.5px]">
              <Stat label={t("overlay.bar.stats.cpu")} value={`${stats.cpu.toFixed(0)} %`} />
              <Stat label={t("overlay.bar.stats.memory")} value={`${stats.memory_mb} MB`} />
              <Stat label={t("overlay.bar.stats.resolution")} value={stats.width && stats.height ? `${stats.width}×${stats.height}` : "–"} />
              <Stat label={t("overlay.bar.stats.uptime")} value={time} />
              <Stat label={t("overlay.bar.stats.build")} value={info.build ?? "–"} />
              <Stat label={t("overlay.bar.stats.repo")} value={info.repo} />
            </dl>
          )}
        </>
      )}

      {compact && (
        <BarButton onClick={() => setCompact(false)} className="self-start">
          <ChevronDown className="size-3.5" /> {t("overlay.bar.expand")}
        </BarButton>
      )}

      {note && <p className={cn("truncate text-[11px]", note.bad ? "text-rose-300" : "text-emerald-300")}>{note.text}</p>}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-2 rounded bg-white/[0.04] px-2 py-1">
      <dt className="shrink-0 text-white/45">{label}</dt>
      <dd className="truncate font-mono text-white/80">{value}</dd>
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

/** A button that only fires after being held a second, so a slip cannot kill the game. */
function HoldButton({
  onHold,
  disabled,
  className,
  children,
}: {
  onHold(): void
  disabled?: boolean
  className?: string
  children: React.ReactNode
}) {
  const [holding, setHolding] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const cancel = () => {
    setHolding(false)
    window.clearTimeout(timer.current)
  }
  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={() => {
        if (disabled) return
        setHolding(true)
        timer.current = window.setTimeout(() => {
          setHolding(false)
          onHold()
        }, 1000)
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      className={cn(
        "relative flex h-8 items-center justify-center gap-1.5 overflow-hidden rounded-md border border-white/[0.06] bg-white/[0.04] px-2.5 text-[12px] leading-[16px] font-medium text-white/80 transition-colors duration-150 hover:bg-white/12 hover:text-white focus:ring-2 focus:ring-white/70 focus:outline-none disabled:pointer-events-none disabled:opacity-40",
        className,
      )}
    >
      {children}
      <span
        aria-hidden
        className="absolute bottom-0 left-0 h-0.5 bg-current"
        style={{ width: holding ? "100%" : "0%", transitionProperty: "width", transitionDuration: holding ? "1000ms" : "0ms", transitionTimingFunction: "linear" }}
      />
    </button>
  )
}
