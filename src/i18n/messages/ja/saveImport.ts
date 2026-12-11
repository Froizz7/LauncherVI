// Importing saves from an Xbox save folder, and save backups (src/features/dialogs/save-import.tsx).
export default {
  /** The Saves dialog's Import menu. */
  menu: {
    zip: "セーブ ZIP…",
    folder: "Xbox セーブフォルダ…",
    transfer: "別のランチャーから…",
    backups: "バックアップ",
  },
  /** The folder picker's title. */
  pick: "Xbox セーブフォルダを選択",
  title: "Xbox セーブフォルダからインポート",
  description: "このビルドのセーブにコピーするスロットを選択してください。Palmetto Launcher は選択したフォルダを読み取るだけで、ダウンロードやアンロックは一切行いません。",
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
  confirm: "まず Palmetto Launcher は、このビルドの現在のセーブをバックアップ「{backup}」として保存します。バックアップからいつでも元に戻せます。",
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
    rename: "名前変更前、{time}",
  },
  transfer: {
    title: "別のランチャーからインポート",
    description: "他のランチャーが保持するセーブをこのビルドのセーブにコピーします。Palmetto Launcher はそのランチャーのフォルダーを読むだけで、変更しません。",
    sources: "セーブがあるランチャー",
    kinds: {
      larp: "larp",
      larp_env: "larp (LARP_DATA_DIR)",
      darner: "Darner",
      ignition: "Ignition"
    },
    count: {
      one: "{count} 個のセーブ",
      other: "{count} 個のセーブ"
    },
    newest: "最新 {time}",
    empty: "通常の場所に他のランチャーのセーブが見つかりませんでした。他のランチャーのフォルダーを選んでください。",
    hint: "一覧にない場合はフォルダーを選んでください。Ignition の場合は Ignition.exe があるフォルダーです。",
    pick: "フォルダーを選ぶ…",
    pickTitle: "他のランチャーのフォルダーを選ぶ",
    choose: {
      one: "{count} 個のセーブをインポート",
      other: "{count} 個のセーブをインポート"
    },
    replacing: {
      one: "同じ名前のセーブ {count} 個が置き換えられます。",
      other: "同じ名前のセーブ {count} 個が置き換えられます。"
    },
    storage: "storage フォルダーも一緒にコピーします。設定と一時ファイルはゲームがクラッシュするため残します。",
    left: "設定と一時ファイルはゲームがクラッシュするため残します。",
    imported: {
      one: "{count} 個のセーブをインポートしました",
      other: "{count} 個のセーブをインポートしました"
    }
  },
  slotList: {
    open: "スロット",
    title: "このセーブのスロット",
    description: "ゲームに表示されるセーブです。名前を変えるとゲームに表示される名前だけが変わります。Palmetto Launcher は先にこのビルドのセーブをバックアップします。",
    empty: "スロットはまだありません。ゲームがセーブするとここに表示されます。",
    rename: "名前を変更",
    name: "スロット名",
    rule: "200 文字まで。",
    save: "名前を保存",
    renamed: "スロットの名前を変更しました",
    closeGame: "ゲームを閉じてください。実行中はセーブが書き込まれることがあります。",
    picture: "このスロットに保存された画像"
  },
  backups: {
    title: "セーブのバックアップ",
    description: "インポートや復元で置き換えられる前に保存された、このビルドのセーブのコピーです。",
    empty: "バックアップはまだありません。Palmetto Launcher はこのビルドのセーブが置き換えられる前に必ず作成します。",
    confirm: "「{name}」をこのビルドのセーブとして戻しますか? 現在のセーブは先にバックアップとして保存されます。",
    restored: "バックアップを復元しました",
  },
} as const
