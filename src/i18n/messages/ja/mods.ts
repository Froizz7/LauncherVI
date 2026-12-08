import type en from "../en/mods"
import type { Translation } from "../../types"

export default {
  empty: "%LOCALAPPDATA%\\victory\\mods に mod の DLL はまだありません。",
  addDll: "DLL を追加…",
  openFolder: "mod フォルダーを開く",
  catalogTitle: "コミュニティ mod カタログ（ViL-mods）",
  catalogEmpty: "コミュニティカタログは現在空です。",
  catalogContribute: "カタログに mod を追加",
  catalogInstalled: "インストール済み",
  filterGradeB: "グレード B",
  filterGradeC: "グレード C",
  filterGradeD: "グレード D",
  runtimeLabel: "Mod ランタイム",
  copyTo: "コピー先",
  conflictsTitle: "競合と読み込み順の検出",
  wins: "優先",
  config: "設定",
  copiedToast: "{count} 個の mod を {from} から {to} にコピーしました。",
  alreadyToast: "{from} の mod はすべて {to} にあります。",
} satisfies Translation<typeof en>
