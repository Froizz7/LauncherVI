// The in-game bar over the running game (src/features/overlay, src-tauri/src/ingame_bar.rs).
export default {
  /** The bar itself (src/features/overlay/ingame-bar.tsx). */
  bar: {
    label: "ゲーム内バー",
    /** How long the game has run. */
    justStarted: "起動直後",
    minutes: "{minutes} 分",
    hours: "{hours} 時間 {minutes} 分",
    showLauncher: "ランチャーを表示",
    stop: "停止",
    stopping: "停止中…",
    /** The bar's tooltip. */
    hint: "Ctrl+Shift+H でこのバーの表示/非表示を切り替えられます。",
    hintNoKey: "別のプログラムが Ctrl+Shift+H を使用しているため、今はそのキーでこのバーを隠せません。",
  },
  /** Its row in Settings › Shaders and launch. */
  settings: {
    label: "ゲーム内バー",
    hint: "プレイ中に画面上部に表示される細いバーです。ビルド名、プレイ時間、「ランチャーを表示」と「停止」を示します。ゲームが前面にあるときのみ表示され、Ctrl+Shift+H で隠せます。",
  },
} as const
