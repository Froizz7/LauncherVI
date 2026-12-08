import type en from "../en/sdk"
import type { Translation } from "../../types"

export default {
  title: "DLSS 与 FSR 3 SDK",
  desc: "通过 VICTORY_STREAMLINE_DIR / VICTORY_FIDELITYFX_DIR 在所有构建间共享一次。",
  dlssLabel: "NVIDIA DLSS（Streamline）",
  fsrLabel: "AMD FSR 3（FidelityFX）",
  readyLocal: "就绪 · 本地",
  readyShared: "就绪 · 共享缓存",
  missing: "缺少 DLL",
  installBtn: "安装 SDK",
  openCacheBtn: "打开 SDK 缓存",
  scriptsUnavailable: "尚未找到安装脚本",
} satisfies Translation<typeof en>
