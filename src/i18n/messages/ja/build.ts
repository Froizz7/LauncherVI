import type en from "../en/build"
import type { Translation } from "../../types"

export default {
  sections: "ビルドと Victory のセクション",
  openDarner: "Darner フォルダーを開く",
  openLarp: "Larp フォルダーを開く",
  folderMissing: "フォルダー {root} はまだ存在しません。先にこのビルドを起動してください。",
  settings: {
    empty: "（空）",
    notFound: "{file} が {root} に見つかりません",
    known: "既知の設定",
    pickDarner: "Darner の設定を選択…",
    pickLarp: "CNF / Larp の設定を選択…",
    pickAny: "設定を選択…",
    newValue: "新しい設定値",
  },
  saves: {
    exportTitle: "Victory のセーブをエクスポート",
    saveSlot: "セーブスロット {n}",
  },
} satisfies Translation<typeof en>
