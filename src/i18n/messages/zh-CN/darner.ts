import type en from "../en/darner"
import type { Translation } from "../../types"

export default {
  optionsTitle: "Darner 选项",
  optionsDesc: "写入此构建 DARNER_* 启动开关的选项和预设。",
  pareto: "Pareto Residency 预设",
  paretoHint: "应用 Play-Darner.cmd 的内存和 GPU 批处理开关。",
  nativeMouse: "原生 1:1 鼠标瞄准",
  nativeMouseHint: "原始鼠标镜头和菜单悬停（DARNER_NATIVE_MOUSE=1）。",
  menuPad: "F1 菜单手柄导航",
  menuPadHint: "用十字键/A/B 操作 F1（DARNER_MENU_PAD=menu）。",
  trainer: "Z-ROX mod 菜单手柄支持",
  trainerHint: "用 RB + 十字键左打开（DARNER_TRAINER=1）。",
  mfgUnlocker: "MFG Unlocker（RTX 20/30）",
  mfgUnlockerHint: "让 RTX 20/30 支持 DLSS Frame Generation 的第三方 mod。",
  psPrompts: "PlayStation 按键图标",
  psPromptsHint: "强制使用 DualSense/DualShock 图标（DARNER_PROMPTS=playstation）。",
  skipStart: "跳过开始画面",
  skipStartHint: "自动按 A 直到世界加载完成（DARNER_SKIP_START=1）。",
  reflexBoost: "NVIDIA Reflex Boost",
  reflexBoostHint: "无帧生成的独立低延迟模式（DARNER_REFLEX=boost）。",
  rangeLock: "范围锁定纹理回读",
  rangeLockHint: "只等待重叠的重映射（DARNER_RANGE_LOCK=1）。",
  noUpdateCheck: "关闭 Darner 更新检查",
  noUpdateCheckHint: "跳过启动时 Darner 的更新提示（DARNER_UPDATE_CHECK=0）。",
} satisfies Translation<typeof en>
