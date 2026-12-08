import type en from "../en/modsConfig"
import type { Translation } from "../../types"

export default {
  trainerTitle: "ScriptHook VI Trainer (.cfg)",
  wheelTitle: "G920 Wheel (.cfg)",
  chaosTitle: "Chaos Mod Menu (.cfg)",
  spotifyTitle: "Spotify Radio (.cfg)",
  crosshairTitle: "Crosshair HUD (.cfg)",
  menuKey: "Touche du menu",
  noclipSpeed: "Vitesse du noclip",
  fov: "FOV",
  preset: "Préréglage (0-2)",
  noclipStart: "Noclip au démarrage (0/1)",
  rotation: "Rotation (°)",
  deadzone: "Zone morte",
  linearity: "Linéarité",
  ffbGain: "Gain FFB",
  steerScale: "Échelle de direction",
  autoChaos: "Chaos auto (0/1)",
  interval: "Intervalle (sec)",
  radioSlot: "Index du slot radio",
  toggleKey: "Touche d'activation",
  size: "Taille (px)",
  style: "Style (point/croix)",
  description: "Réglages enregistrés directement dans le dossier mods du runtime.",
  savedToast: "{id}.cfg enregistré ({runtime})",
} satisfies Translation<typeof en>
