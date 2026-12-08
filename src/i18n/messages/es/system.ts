import type en from "../en/system"
import type { Translation } from "../../types"

export default {
  pcCompatTitle: "Compatibilidad con PC y DirectX 12",
  pcCompatSubtitle: "Requisitos de hardware y SO comprobados con VIctory / DirectX 12 Ultimate.",
  runtimeToolsTitle: "Runtimes, SDK y registros del juego compartidos",
  runtimeToolsSubtitle: "DLL compartidas y registros en vivo guardados en %LOCALAPPDATA%\\victory y LauncherVI\\sdk.",
  osBuildLabel: "Windows / SO",
  hagsLabel: "Planificación de GPU por hardware (HAGS)",
  avx2Label: "AVX2 de la CPU",
  vcRedistLabel: "Runtime de Visual C++ (vcruntime140_1)",
  meshShadersLabel: "Mesh Shaders (SM 6.6)",
  frameGenLabel: "Compatibilidad con Frame Generation",
  mfgUnlockerLabel: "NVIDIA MFG Unlocker (dlssg_to_fsr3)",
  diskFreeLabel: "Espacio libre en disco",
  victoryLogsTitle: "Registros de partida y cierres (%LOCALAPPDATA%\\victory)",
  victoryLogsEmpty: "Aún no se encontró ningún registro victory-play ni archivo de cierre.",
  resetVictorySettings: "Restablecer victory-settings.txt",
  resetVictorySettingsDone: "victory-settings.txt restablecido",
  openVictoryHome: "Abrir %LOCALAPPDATA%\\victory",
  openVictoryLogs: "Abrir la carpeta de registros",
  refreshRuntime: "Actualizar estado",
} satisfies Translation<typeof en>
