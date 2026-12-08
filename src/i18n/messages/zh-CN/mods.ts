import type en from "../en/mods"
import type { Translation } from "../../types"

export default {
  empty: "%LOCALAPPDATA%\\victory\\mods 中还没有 mod DLL。",
  addDll: "添加 DLL…",
  openFolder: "打开 mod 文件夹",
  catalogTitle: "社区 mod 目录（ViL-mods）",
  catalogEmpty: "社区目录目前为空。",
  catalogContribute: "向目录添加 mod",
  catalogInstalled: "已安装",
  filterGradeB: "B 级",
  filterGradeC: "C 级",
  filterGradeD: "D 级",
  runtimeLabel: "Mod 运行时",
  copyTo: "复制到",
  conflictsTitle: "冲突与加载顺序检测",
  wins: "优先",
  config: "配置",
  copiedToast: "已将 {count} 个 mod 从 {from} 复制到 {to}。",
  alreadyToast: "{from} 的所有 mod 都已在 {to} 中。",
} satisfies Translation<typeof en>
