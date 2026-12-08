import type en from "../en/darner"
import type { Translation } from "../../types"

export default {
  optionsTitle: "Opciones de Darner",
  optionsDesc: "Interruptores y preajustes escritos en las opciones DARNER_* de esta compilación.",
  pareto: "Preajuste Pareto Residency",
  paretoHint: "Aplica los interruptores de memoria y lotes de GPU de Play-Darner.cmd.",
  nativeMouse: "Apuntado nativo 1:1 del ratón",
  nativeMouseHint: "Cámara y menú del ratón sin procesar (DARNER_NATIVE_MOUSE=1).",
  menuPad: "Navegación del menú F1 con mando",
  menuPadHint: "Navega el menú F1 con la cruceta/A/B (DARNER_MENU_PAD=menu).",
  trainer: "Soporte de mando del menú de mods Z-ROX",
  trainerHint: "Se abre con RB + cruceta izquierda (DARNER_TRAINER=1).",
  mfgUnlocker: "MFG Unlocker (RTX 20/30)",
  mfgUnlockerHint: "Mod de terceros para DLSS Frame Generation en RTX 20/30.",
  psPrompts: "Iconos de botones PlayStation",
  psPromptsHint: "Fuerza los iconos de DualSense/DualShock (DARNER_PROMPTS=playstation).",
  skipStart: "Saltar la pantalla de inicio",
  skipStartHint: "Pulsa A automáticamente hasta que cargue el mundo (DARNER_SKIP_START=1).",
  reflexBoost: "NVIDIA Reflex Boost",
  reflexBoostHint: "Modo de baja latencia sin frame gen (DARNER_REFLEX=boost).",
  rangeLock: "Read-back de texturas con rango fijado",
  rangeLockHint: "Espera solo los remapeos que se solapan (DARNER_RANGE_LOCK=1).",
  noUpdateCheck: "Desactivar la comprobación de actualización de Darner",
  noUpdateCheckHint: "Omite el aviso de actualización de Darner al iniciar (DARNER_UPDATE_CHECK=0).",
} satisfies Translation<typeof en>
