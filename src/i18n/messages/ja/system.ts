import type en from "../en/system"
import type { Translation } from "../../types"

export default {
  pcCompatTitle: "PC と DirectX 12 の互換性",
  pcCompatSubtitle: "VIctory / DirectX 12 Ultimate に対するハードウェアと OS の要件を確認します。",
  runtimeToolsTitle: "共有ランタイム、SDK、ゲームログ",
  runtimeToolsSubtitle: "%LOCALAPPDATA%\\victory と LauncherVI\\sdk に保存される共有 DLL とライブ日誌。",
  osBuildLabel: "Windows / OS",
  hagsLabel: "ハードウェア GPU スケジューリング（HAGS）",
  avx2Label: "CPU AVX2",
  vcRedistLabel: "Visual C++ ランタイム（vcruntime140_1）",
  meshShadersLabel: "メッシュシェーダー（SM 6.6）",
  frameGenLabel: "Frame Generation 対応",
  mfgUnlockerLabel: "NVIDIA MFG Unlocker（dlssg_to_fsr3）",
  diskFreeLabel: "ディスクの空き容量",
  victoryLogsTitle: "プレイログとクラッシュ（%LOCALAPPDATA%\\victory）",
  victoryLogsEmpty: "victory-play のログやクラッシュファイルはまだ見つかっていません。",
  resetVictorySettings: "victory-settings.txt をリセット",
  resetVictorySettingsDone: "victory-settings.txt をリセットしました",
  openVictoryHome: "%LOCALAPPDATA%\\victory を開く",
  openVictoryLogs: "ログフォルダーを開く",
  refreshRuntime: "状態を更新",
} satisfies Translation<typeof en>
