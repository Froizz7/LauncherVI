import type en from "../en/larp"
import type { Translation } from "../../types"

export default {
  optionsTitle: "CNF / Larp 选项",
  optionsDesc: "写入此构建 LARP_* 启动开关的快捷选项。",
  dsTriggers: "DualSense 自适应扳机",
  dsTriggersHint: "通过 USB 和蓝牙启用 PS5 自适应扳机（LARP_DS_TRIGGERS=1）。",
  pipelineWait: "防卡顿管线预算（8 毫秒）",
  pipelineWaitHint: "限制驾驶时每帧的管线等待（LARP_PIPELINE_WAIT_MS=8）。",
  hdr: "原生 HDR10 输出",
  hdrHint: "Windows HDR 开启时启用 HDR10 输出（LARP_HDR=1）。",
  directMouse: "直接 1:1 鼠标镜头",
  directMouseHint: "无摇杆平滑的原始鼠标镜头（LARP_MOUSE_CAMERA=direct）。",
  firstPerson: "第一人称视角（F7）",
  firstPersonHint: "在构建 1.0.2.1 中启用第一人称切换（LARP_FIRST_PERSON=1）。",
  psPrompts: "PlayStation 按键图标",
  psPromptsHint: "强制使用 PlayStation 符号（LARP_PROMPTS=playstation）。",
  kbDriving: "键盘驾驶模式",
  kbDrivingHint: "W/S 油门/刹车，Shift/Ctrl 倾斜，右/左键 LB/RB（LARP_KEYBOARD_DRIVING=1）。",
  mfgUnlocker: "MFG Unlocker（RTX 30）",
  mfgUnlockerHint: "从 mfg\\ 加载 winmm.dll 解锁 DLSS Frame Gen（LARP_MFG_UNLOCKER=1）。",
  trainer: "Z-ROX 修改器手柄长按",
  trainerHint: "映射共享修改器页面，让菜单在游戏中暂停手柄（LARP_TRAINER=1）。",
  noAdvisor: "关闭启动顾问",
  noAdvisorHint: "静默启动时的 NVIDIA 堆和内存速度警告（LARP_NO_ADVISOR=1）。",
} satisfies Translation<typeof en>
