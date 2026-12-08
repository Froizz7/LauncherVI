import type en from "../en/sdk"
import type { Translation } from "../../types"

export default {
  title: "DLSS と FSR 3 の SDK",
  desc: "VICTORY_STREAMLINE_DIR / VICTORY_FIDELITYFX_DIR を通じて全ビルドで一度だけ共有されます。",
  dlssLabel: "NVIDIA DLSS（Streamline）",
  fsrLabel: "AMD FSR 3（FidelityFX）",
  readyLocal: "準備完了 · ローカル",
  readyShared: "準備完了 · 共有キャッシュ",
  missing: "DLL が不足",
  installBtn: "SDK をインストール",
  openCacheBtn: "SDK キャッシュを開く",
  scriptsUnavailable: "インストーラースクリプトが見つかりません",
} satisfies Translation<typeof en>
