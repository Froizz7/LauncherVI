import type en from "../en/larp"
import type { Translation } from "../../types"

export default {
  optionsTitle: "Options CNF / Larp",
  optionsDesc: "Raccourcis écrits directement dans les variables LARP_* de ce build.",
  dsTriggers: "Gâchettes adaptatives DualSense",
  dsTriggersHint: "Active les gâchettes adaptatives PS5 en USB & Bluetooth (LARP_DS_TRIGGERS=1).",
  pipelineWait: "Budget pipeline anti-saccades (8 ms)",
  pipelineWaitHint: "Limite l'attente de compilation par frame en conduite (LARP_PIPELINE_WAIT_MS=8).",
  hdr: "Sortie HDR10 native",
  hdrHint: "Active le HDR10 quand Windows HDR est activé (LARP_HDR=1).",
  directMouse: "Caméra souris 1:1 directe",
  directMouseHint: "Caméra souris brute sans lissage de stick (LARP_MOUSE_CAMERA=direct).",
  firstPerson: "Vue première personne (F7)",
  firstPersonHint: "Active la bascule première personne sur le build 1.0.2.1 (LARP_FIRST_PERSON=1).",
  psPrompts: "Icônes PlayStation",
  psPromptsHint: "Force les symboles PlayStation (LARP_PROMPTS=playstation).",
  kbDriving: "Conduite au clavier",
  kbDrivingHint: "Z/S accélérateur/frein, Shift/Ctrl inclinaison, clic D/G LB/RB (LARP_KEYBOARD_DRIVING=1).",
  mfgUnlocker: "MFG Unlocker (RTX 30)",
  mfgUnlockerHint: "Charge winmm.dll depuis mfg\\ pour débloquer DLSS Frame Gen (LARP_MFG_UNLOCKER=1).",
  trainer: "Support manette Trainer Z-ROX",
  trainerHint: "Met en pause les touches manette en jeu dans le menu (LARP_TRAINER=1).",
  noAdvisor: "Masquer le conseiller au démarrage",
  noAdvisorHint: "Cache les alertes NVIDIA heap et vitesse RAM au lancement (LARP_NO_ADVISOR=1).",
} satisfies Translation<typeof en>
