import type en from "../en/larp"
import type { Translation } from "../../types"

export default {
  optionsTitle: "Opciones de CNF / Larp",
  optionsDesc: "Interruptores rápidos escritos en las opciones LARP_* de esta compilación.",
  dsTriggers: "Gatillos adaptativos de DualSense",
  dsTriggersHint: "Activa los gatillos adaptativos de PS5 por USB y Bluetooth (LARP_DS_TRIGGERS=1).",
  pipelineWait: "Presupuesto de pipelines sin tirones (8 ms)",
  pipelineWaitHint: "Limita la espera de pipelines por frame al conducir (LARP_PIPELINE_WAIT_MS=8).",
  hdr: "Salida HDR10 nativa",
  hdrHint: "Activa la salida HDR10 cuando Windows HDR está activo (LARP_HDR=1).",
  directMouse: "Cámara de ratón 1:1 directa",
  directMouseHint: "Cámara de ratón sin suavizado de stick (LARP_MOUSE_CAMERA=direct).",
  firstPerson: "Vista en primera persona (F7)",
  firstPersonHint: "Activa el cambio a primera persona en la compilación 1.0.2.1 (LARP_FIRST_PERSON=1).",
  psPrompts: "Iconos de botones PlayStation",
  psPromptsHint: "Fuerza los símbolos de PlayStation (LARP_PROMPTS=playstation).",
  kbDriving: "Conducción con teclado",
  kbDrivingHint: "W/S acelerar/frenar, Mayús/Ctrl inclinar, clic der./izq. LB/RB (LARP_KEYBOARD_DRIVING=1).",
  mfgUnlocker: "MFG Unlocker (RTX 30)",
  mfgUnlockerHint: "Carga winmm.dll desde mfg\\ para desbloquear DLSS Frame Gen (LARP_MFG_UNLOCKER=1).",
  trainer: "Mantener el mando en el trainer Z-ROX",
  trainerHint: "Asigna la página compartida del trainer para que el menú pause el mando en el juego (LARP_TRAINER=1).",
  noAdvisor: "Desactivar el aviso de inicio",
  noAdvisorHint: "Silencia los avisos de heap NVIDIA y velocidad de RAM al iniciar (LARP_NO_ADVISOR=1).",
} satisfies Translation<typeof en>
