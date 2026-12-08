import type en from "../en/darner"
import type { Translation } from "../../types"

export default {
  optionsTitle: "Options Darner",
  optionsDesc: "Raccourcis écrits directement dans les variables DARNER_* de ce build.",
  pareto: "Profil Pareto Residency",
  paretoHint: "Applique les optimisations mémoire/GPU de Play-Darner.cmd.",
  nativeMouse: "Visée souris 1:1 native",
  nativeMouseHint: "Caméra souris brute et survol des menus (DARNER_NATIVE_MOUSE=1).",
  menuPad: "Navigation F1 à la manette",
  menuPadHint: "Piloter le menu F1 avec la croix/A/B (DARNER_MENU_PAD=menu).",
  trainer: "Menu mod Z-ROX à la manette",
  trainerHint: "Ouvre avec RB + Gauche (DARNER_TRAINER=1).",
  mfgUnlocker: "MFG Unlocker (RTX 20/30)",
  mfgUnlockerHint: "Mod tiers pour activer DLSS Frame Gen sur RTX 20/30.",
  psPrompts: "Icônes PlayStation",
  psPromptsHint: "Force les boutons DualSense/DualShock (DARNER_PROMPTS=playstation).",
  skipStart: "Passer l'écran d'accueil",
  skipStartHint: "Appuie automatiquement sur A jusqu'au chargement du monde (DARNER_SKIP_START=1).",
  reflexBoost: "NVIDIA Reflex Boost",
  reflexBoostHint: "Mode faible latence sans frame generation (DARNER_REFLEX=boost).",
  rangeLock: "Read-back textures ciblé",
  rangeLockHint: "Attend uniquement les remaps de la même plage mémoire (DARNER_RANGE_LOCK=1).",
  noUpdateCheck: "Désactiver la vérif de MAJ Darner",
  noUpdateCheckHint: "Ignore la vérification de mise à jour interne de Darner (DARNER_UPDATE_CHECK=0).",
} satisfies Translation<typeof en>
