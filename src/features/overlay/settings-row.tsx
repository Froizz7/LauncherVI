import { Row } from "@/components/ui/group"
import { Select } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { useT } from "@/i18n"
import { run, useStore } from "@/lib/store"

const HOTKEYS = ["F8", "F9", "F10", "F11", "Insert", "Home", "Ctrl+Shift+H"]

/** Settings › Shaders and launch: in-game F8 menu & hotkey. */
export function IngameBarRow() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const settings = useStore((s) => s.snap?.settings)
  const on = settings?.ingame_bar ?? false
  const hotkey = settings?.overlay_hotkey ?? "F8"
  const windows = useStore((s) => s.snap?.brand.platform === "windows")
  if (!windows) return null
  return (
    <>
      <Row label={t("overlay.settings.label")} hint={t("overlay.settings.hint")}>
        <Switch checked={on} onCheckedChange={(v) => void run({ type: "set_settings", patch: { ingame_bar: v } })} aria-label={t("overlay.settings.label")} />
      </Row>
      <Row
        label={lang === "fr" ? "Touche du menu en jeu" : "In-game menu hotkey"}
        hint={lang === "fr" ? "Ouvre ou masque le menu superposé pendant la partie." : "Toggles the in-game overlay menu while playing."}
      >
        <Select
          label={lang === "fr" ? "Touche du menu en jeu" : "In-game menu hotkey"}
          value={hotkey}
          options={HOTKEYS.map((k) => ({ value: k, label: k }))}
          onChange={(v) => void run({ type: "set_overlay_hotkey", hotkey: v })}
          className="w-[150px]"
        />
      </Row>
    </>
  )
}

/** Settings › General: Discord Rich Presence. */
export function DiscordRpcRow() {
  const lang = useStore((s) => s.lang)
  const settings = useStore((s) => s.snap?.settings)
  const rpc = settings?.discord_rpc ?? true
  const rpcShowBuild = settings?.discord_rpc_show_build ?? true
  return (
    <>
      <Row
        label="Discord Rich Presence"
        hint={lang === "fr" ? "Affiche votre session de jeu sur votre profil Discord." : "Shows your active game session on your Discord profile."}
      >
        <Switch
          checked={rpc}
          onCheckedChange={(v) => void run({ type: "set_discord_rpc", enabled: v, show_build: rpcShowBuild })}
          aria-label="Discord Rich Presence"
        />
      </Row>
      {rpc && (
        <Row
          label={lang === "fr" ? "Afficher le nom du build sur Discord" : "Show build name on Discord"}
          hint={lang === "fr" ? "Désactivez pour afficher simplement « Playing GTA VI »." : "Turn off to show a generic “Playing GTA VI” status."}
        >
          <Switch
            checked={rpcShowBuild}
            onCheckedChange={(v) => void run({ type: "set_discord_rpc", enabled: rpc, show_build: v })}
            aria-label="Show build name on Discord"
          />
        </Row>
      )}
    </>
  )
}
