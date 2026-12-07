// Graphics features a build needs (src/lib/hardware.ts): the row on a project's Overview
// and the reason it gives. Resizable BAR, GeForce, Radeon and Arc are names, kept as they are.
export default {
  label: "グラフィック機能",
  value: {
    ready: "対応済み",
    missing: "未対応",
  },
  ready: "このビルドに必要なグラフィック機能を備えています",
  unknown: "この PC では読み取れませんでした",
  headline: "この PC には、このビルドに必要なグラフィック機能がありません",
  /** Why a build can't have what it needs, by `Missing` in src/lib/hardware.ts. */
  need: {
    mesh: "より新しいグラフィックカードが必要です: GeForce GTX 16 または RTX、Radeon RX 6000、Intel Arc 以降",
    driver: "より新しいグラフィックドライバーが必要です",
    rebarCard: "Resizable BAR のため、GeForce RTX 30 以降のカードが必要です",
    windows: "Windows 11 24H2 と Resizable BAR が必要です",
    rebar: "PC の BIOS で Resizable BAR を有効にする必要があります",
  },
} as const
