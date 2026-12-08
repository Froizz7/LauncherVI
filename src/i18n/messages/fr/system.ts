import type en from "../en/system"
import type { Translation } from "../../types"

export default {
  pcCompatTitle: "Compatibilité PC & DirectX 12",
  pcCompatSubtitle: "Vérification matériel, OS et fonctionnalités requises par VIctory / DirectX 12 Ultimate.",
  runtimeToolsTitle: "SDKs partagés, Runtimes & Logs du jeu",
  runtimeToolsSubtitle: "DLLs partagées (Streamline / FidelityFX) et journaux dans %LOCALAPPDATA%\\victory.",
  osBuildLabel: "Système Windows / Build",
  hagsLabel: "Planification GPU matérielle (HAGS)",
  avx2Label: "Processeur AVX2",
  vcRedistLabel: "Visual C++ Redistributable",
  meshShadersLabel: "Mesh Shaders (SM 6.6)",
  frameGenLabel: "Frame Generation disponible",
  mfgUnlockerLabel: "NVIDIA MFG Unlocker (dlssg_to_fsr3)",
  diskFreeLabel: "Espace disque libre",
  victoryLogsTitle: "Logs de session & crashs (%LOCALAPPDATA%\\victory)",
  victoryLogsEmpty: "Aucun log victory-play ni crashes.log détecté pour l'instant.",
  resetVictorySettings: "Réinitialiser victory-settings.txt",
  resetVictorySettingsDone: "victory-settings.txt supprimé / réinitialisé",
  openVictoryHome: "Ouvrir %LOCALAPPDATA%\\victory",
  openVictoryLogs: "Ouvrir le dossier logs",
  refreshRuntime: "Actualiser",
} satisfies Translation<typeof en>
