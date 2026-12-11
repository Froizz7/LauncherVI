import type en from "../en/imports"
import type { Translation } from "../../types"

export default {
  profileBtn: "导入配置档案（.zip）",
  title: "导入或检测项目",
  desc: "添加 Git 仓库、从文件夹检测本地构建（例如 C:\\Games\\VIctory-Builds），或导入 ZIP。",
  selected: "导入所选",
  safetyWarn: "Palmetto Launcher 会在你的电脑上构建并运行这段代码。只添加你信任的人的项目。",
} satisfies Translation<typeof en>
