// The Changes tab's list of versions to install (src/features/library/versions-list.tsx).
export default {
  title: "バージョン",
  intro: "このプロジェクトの以前または新しいバージョンをインストールできます。たとえば、動作していたバージョンに戻すときに使います。",
  introRelease: "この PC 向けのダウンロードがある、このプロジェクトのリリースです。",
  show: "バージョンを表示",
  loading: "バージョンを読み込み中…",
  empty: "表示できるバージョンはありません。",
  installed: "インストール済み",
  install: "このバージョンをインストール",
  commit: "コミット {commit}",
  prerelease: "プレリリース",
  showAll: "すべて表示 ({count})",
  retry: "再試行",
  error: {
    rateLimit: "GitHub がこのネットワークからのリクエストを制限しています。数分後に再試行してください。",
    unavailable: "このプロジェクトのバージョン一覧を取得できません。",
    error: "バージョンを読み込めませんでした。",
  },
  confirm: {
    title: "{version} をインストールしますか?",
    kept: "現在のビルドは前のビルドとして保持されるため、このタブから復元できます。",
    replaced: "これにより、現在のバージョンが置き換えられます。",
    action: "インストール",
  },
} as const
