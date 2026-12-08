import type en from "../en/system"
import type { Translation } from "../../types"

export default {
  pcCompatTitle: "PC 与 DirectX 12 兼容性",
  pcCompatSubtitle: "对照 VIctory / DirectX 12 Ultimate 检查硬件和系统要求。",
  runtimeToolsTitle: "共享运行时、SDK 与游戏日志",
  runtimeToolsSubtitle: "保存在 %LOCALAPPDATA%\\victory 和 LauncherVI\\sdk 中的共享 DLL 与实时日志。",
  osBuildLabel: "Windows / 系统",
  hagsLabel: "硬件 GPU 调度（HAGS）",
  avx2Label: "CPU AVX2",
  vcRedistLabel: "Visual C++ 运行时（vcruntime140_1）",
  meshShadersLabel: "网格着色器（SM 6.6）",
  frameGenLabel: "帧生成支持",
  mfgUnlockerLabel: "NVIDIA MFG Unlocker（dlssg_to_fsr3）",
  diskFreeLabel: "可用磁盘空间",
  victoryLogsTitle: "游玩日志与崩溃（%LOCALAPPDATA%\\victory）",
  victoryLogsEmpty: "尚未找到 victory-play 日志或崩溃文件。",
  resetVictorySettings: "重置 victory-settings.txt",
  resetVictorySettingsDone: "victory-settings.txt 已重置",
  openVictoryHome: "打开 %LOCALAPPDATA%\\victory",
  openVictoryLogs: "打开日志文件夹",
  refreshRuntime: "刷新状态",
} satisfies Translation<typeof en>
