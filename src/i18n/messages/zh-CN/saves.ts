import type en from "../en/saves"
import type { Translation } from "../../types"

export default {
  slotsFound: "游戏内存档槽",
  slotsHint: "下方所有游戏内槽位都保存在当前存档文件夹中，并随“继续”加载。",
  protectionLabel: "存档保护",
  protectionHint: "在任何更新或回滚前为当前存档创建已验证的检查点，备份失败则中止。",
  logBtn: "保存清理后的日志",
  checkpointHereBtn: "保存到收藏",
} satisfies Translation<typeof en>
