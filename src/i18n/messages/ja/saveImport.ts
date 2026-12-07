// Importing saves from an Xbox save folder, and save backups (src/features/dialogs/save-import.tsx).
export default {
  /** The Saves dialog's Import menu. */
  menu: {
    zip: "セーブ ZIP…",
    folder: "Xbox セーブフォルダ…",
    backups: "バックアップ",
  },
  /** The folder picker's title. */
  pick: "Xbox セーブフォルダを選択",
  title: "Xbox セーブフォルダからインポート",
  description: "このビルドのセーブにコピーするスロットを選択してください。LauncherVI は選択したフォルダを読み取るだけで、ダウンロードやアンロックは一切行いません。",
  reading: "フォルダを読み込み中",
  empty: "このフォルダにはインポートできるスロットがありません。",
  slots: "スロット",
  replaces: "このビルドのスロットを置き換えます",
  skipped: { one: "{count} 個のスロットはインポートできません", other: "{count} 個のスロットはインポートできません" },
  /** Why a slot can't be imported. */
  reasons: {
    missing: "ファイルがこの PC 上にありません。クラウドのみに保存されている可能性があります。Xbox アプリで一度ゲームを起動してダウンロードしてください。",
    damaged: "ファイルが破損しています。",
    unsupported: "その名前はこのビルドのセーブでは使用できません。",
  },
  choose: { one: "{count} 個のスロットをインポート", other: "{count} 個のスロットをインポート" },
  confirm: "まず LauncherVI は、このビルドの現在のセーブをバックアップ「{backup}」として保存します。バックアップからいつでも元に戻せます。",
  confirmNone: "このビルドにはまだセーブがないため、バックアップするものはありません。",
  replacing: { one: "同じ名前の {count} 個のスロットが置き換えられます。", other: "同じ名前の {count} 個のスロットが置き換えられます。" },
  importNow: "インポート",
  imported: { one: "{count} 個のスロットをインポートしました", other: "{count} 個のスロットをインポートしました" },
  kept: "以前のセーブは「{backup}」として保存されています。",
  restore: "復元",
  /** A backup's name: what it was made before, and when. */
  backupName: {
    import: "インポート前、{time}",
    restore: "復元前、{time}",
  },
  backups: {
    title: "セーブのバックアップ",
    description: "インポートや復元で置き換えられる前に保存された、このビルドのセーブのコピーです。",
    empty: "バックアップはまだありません。LauncherVI はこのビルドのセーブが置き換えられる前に必ず作成します。",
    confirm: "「{name}」をこのビルドのセーブとして戻しますか? 現在のセーブは先にバックアップとして保存されます。",
    restored: "バックアップを復元しました",
  },
} as const
