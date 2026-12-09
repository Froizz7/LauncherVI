import type en from "../en/build"
import type { Translation } from "../../types"

export default {
  sections: "构建与 Victory 分区",
  openDarner: "打开 Darner 文件夹",
  openLarp: "打开 Larp 文件夹",
  folderMissing: "文件夹 {root} 尚不存在。请先启动此构建。",
  settings: {
    empty: "（空）",
    notFound: "在 {root} 中找不到 {file}",
    known: "已知设置",
    pickDarner: "选择 Darner 设置…",
    pickLarp: "选择 CNF / Larp 设置…",
    pickAny: "选择设置…",
    newValue: "新设置值",
  },
  saves: {
    exportTitle: "导出 Victory 存档",
    saveSlot: "存档位 {n}",
  },
} satisfies Translation<typeof en>
