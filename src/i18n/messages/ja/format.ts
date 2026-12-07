// Shared labels and wording from src/lib (format.ts, compat.ts, theme.ts).
export default {
  /** Short job stages, by the launcher's stage_kind. */
  stage: {
    update_failed: "更新に失敗しました",
    failed: "失敗",
    downloading: "ダウンロード中",
    building: "ビルド中",
    warming: "準備中",
    installing_tools: "ツールをインストール中",
    uninstalling: "アンインストール中",
    moving: "移動中",
    importing: "インポート中",
    checking: "確認中",
    queued: "待機中",
    playing: "プレイ中",
  },
  /** Graphics modes (MODES in src/lib/format.ts). */
  mode: {
    fast: { label: "高速", detail: "Series S を半分の解像度で、メモリ節約を有効化。VRAM 8 GB または RAM 16 GB 環境向け" },
    balanced: { label: "バランス", detail: "Series S を 3/4 の解像度で、画面に合わせて表示" },
    best: { label: "最高品質", detail: "Series X をフル解像度で、画面に合わせて表示" },
  },
  /** Output resolutions (OUTPUTS); the others are written as numbers ("1080p"). */
  output: {
    default: "ゲームのデフォルト",
    screen: "画面に合わせる (16:9)",
  },
  /** Memory saver levels (MEMORY_SAVERS in src/lib/format.ts). */
  memory: {
    Normal: "通常",
    Light: "軽量 (RAM 16 GB)",
    VeryLight: "最軽量 (テクスチャを減精美)",
  },
  /** The launcher's looks (THEMES in src/lib/theme.ts). */
  theme: {
    dark: "ダーク",
    light: "ライト",
    calm: "カーム",
    paws: "Paws",
  },
  /** The project list's orders (SORTS in src/lib/compat.ts). */
  sort: {
    personalFps: "個人 FPS",
    listing: "VIPortLive 順",
    name: "名前",
    fps: "フレームレート",
    stars: "スター数",
    commits: "最近のコミット",
  },
  /** How a build suits the player's PC (src/lib/compat.ts). {amount} is a size such as "8 GB". */
  compat: {
    gpu: "グラフィックカード",
    ram: "システムメモリ",
    vram: "ビデオメモリ",
    commit: "コミット制限",
    noCommitUsage: "作者はピークコミットを報告していません",
    commitUnknown: "この PC ではコミット制限を読み取れませんでした",
    commitAbove: "作者が報告した {amount} のピークコミットを、余裕をもって上回っています",
    commitBelow: "作者が報告した {amount} のピークコミットより、安全マージン込みで下回っています",
    madeForYours: "お使いの {vendor} カード向けに作られています",
    madeFor: "{cards} カード向けに作られています",
    noCards: "どのカードで動作するかは作者から発表されていません",
    noUsage: "使用量の報告はありません",
    reported: "作者の報告では約 {amount}",
    above: "作者が報告した {amount} を上回っています",
    close: "作者が報告した {amount} に近い値です",
    below: "作者が報告した {amount} を下回っています",
    headline: {
      card: "{cards} 向けに作られているため、お使いのカードでは起動しない、または動作が遅くなる可能性があります。",
      memory: "お使いの PC では動作が遅くなる可能性があります。作者の PC ではより多くのメモリを使用しました。",
      close: "お使いの PC のスペックに近いため、作者の環境よりやや動作が遅くなる可能性があります。",
      good: "作者の報告によれば、お使いの PC との相性は良好です。",
      unknown: "お使いの PC と比較するにはまだ情報が足りません。",
    },
    warning: {
      card: "{cards} カード向けであり、{vendor} は対象外です",
      ram: "作者の PC ではメモリを {used} 使用。お使いの PC は {have}",
      vram: "作者の PC ではビデオメモリを {used} 使用。お使いの PC は {have}",
      commit: "作者の PC でのピークコミットは {used}。この PC のコミット制限は {have}",
      close: "お使いの PC の上限に近いため、やや動作が遅くなる可能性があります",
    },
  },
} as const
