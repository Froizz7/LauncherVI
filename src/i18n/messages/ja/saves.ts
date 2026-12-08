import type en from "../en/saves"
import type { Translation } from "../../types"

export default {
  slotsFound: "ゲーム内セーブスロット",
  slotsHint: "下のゲーム内スロットはすべて使用中のセーブフォルダーに保存され、「続ける」で読み込まれます。",
  protectionLabel: "セーブ保護",
  protectionHint: "更新やロールバックの前に使用中のセーブの検証済みチェックポイントを作成し、バックアップに失敗したら中止します。",
  logBtn: "整形済みログを保存",
  checkpointHereBtn: "お気に入りに保存",
} satisfies Translation<typeof en>
