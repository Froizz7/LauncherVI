import type en from "../en/modsConfig"
import type { Translation } from "../../types"

export default {
  trainerTitle: "ScriptHook VI Trainer（.cfg）",
  wheelTitle: "G920 方向盘（.cfg）",
  chaosTitle: "Chaos Mod Menu（.cfg）",
  spotifyTitle: "Spotify Radio（.cfg）",
  crosshairTitle: "Crosshair HUD（.cfg）",
  menuKey: "菜单键",
  noclipSpeed: "穿墙速度",
  fov: "FOV",
  preset: "预设（0-2）",
  noclipStart: "启动时穿墙（0/1）",
  rotation: "旋转（°）",
  deadzone: "死区",
  linearity: "线性度",
  ffbGain: "FFB 增益",
  steerScale: "转向比例",
  autoChaos: "自动混乱（0/1）",
  interval: "间隔（秒）",
  radioSlot: "电台槽位索引",
  toggleKey: "切换键",
  size: "尺寸（px）",
  style: "样式（点/十字）",
  description: "设置直接保存在运行时 mod 文件夹中。",
  savedToast: "{id}.cfg 已保存（{runtime}）",
} satisfies Translation<typeof en>
