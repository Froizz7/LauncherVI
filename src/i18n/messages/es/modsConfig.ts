import type en from "../en/modsConfig"
import type { Translation } from "../../types"

export default {
  trainerTitle: "ScriptHook VI Trainer (.cfg)",
  wheelTitle: "Volante G920 (.cfg)",
  chaosTitle: "Chaos Mod Menu (.cfg)",
  spotifyTitle: "Spotify Radio (.cfg)",
  crosshairTitle: "Crosshair HUD (.cfg)",
  menuKey: "Tecla del menú",
  noclipSpeed: "Velocidad de noclip",
  fov: "FOV",
  preset: "Preajuste (0-2)",
  noclipStart: "Noclip al empezar (0/1)",
  rotation: "Rotación (°)",
  deadzone: "Zona muerta",
  linearity: "Linealidad",
  ffbGain: "Ganancia de FFB",
  steerScale: "Escala de dirección",
  autoChaos: "Caos automático (0/1)",
  interval: "Intervalo (s)",
  radioSlot: "Índice de la emisora",
  toggleKey: "Tecla de alternancia",
  size: "Tamaño (px)",
  style: "Estilo (punto/cruz)",
  description: "Ajustes guardados directamente en la carpeta de mods del runtime.",
  savedToast: "{id}.cfg guardado ({runtime})",
} satisfies Translation<typeof en>
