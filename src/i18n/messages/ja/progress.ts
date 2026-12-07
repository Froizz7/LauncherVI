// How far a long job is (src/components/shell/job-progress.tsx, src-tauri/src/progress.rs).
export default {
  /** What the job is doing, by progress.rs's phase. */
  phase: {
    receiving: "ダウンロード中",
    resolving: "展開中",
    checking_out: "ファイル書き込み中",
    compiling: "ビルド中",
    translating: "シェーダー準備中",
    pipelines: "パイプライン準備中",
    storing: "パイプライン保存中",
  },
  /** "Building · 120 of 340" */
  count: "{phase} · {total} 件中 {done}",
  /** A count with no total known: "Preparing shaders · 4,000" */
  counted: "{phase} · {done}",
  /** A download, as a share: "Downloading · 42%" ({percent} is written with its sign). */
  percent: "{phase} · {percent}",
  failed: { one: "{count} 件が作成できませんでした", other: "{count} 件が作成できませんでした" },
} as const
