import type en from "../en/darner"
import type { Translation } from "../../types"

export default {
  optionsTitle: "Darner のオプション",
  optionsDesc: "このビルドの DARNER_* 起動スイッチに書き込まれるトグルとプリセット。",
  pareto: "Pareto Residency プリセット",
  paretoHint: "Play-Darner.cmd のメモリと GPU バッチのスイッチを適用します。",
  nativeMouse: "ネイティブ 1:1 マウスエイム",
  nativeMouseHint: "生のマウスカメラとメニューホバー（DARNER_NATIVE_MOUSE=1）。",
  menuPad: "F1 メニューのゲームパッド操作",
  menuPadHint: "十字キー/A/B で F1 を操作（DARNER_MENU_PAD=menu）。",
  trainer: "Z-ROX mod メニューのゲームパッド対応",
  trainerHint: "RB + 十字キー左で開きます（DARNER_TRAINER=1）。",
  mfgUnlocker: "MFG Unlocker（RTX 20/30）",
  mfgUnlockerHint: "RTX 20/30 で DLSS Frame Generation を使うサードパーティ mod。",
  psPrompts: "PlayStation ボタン表示",
  psPromptsHint: "DualSense/DualShock のアイコンを強制（DARNER_PROMPTS=playstation）。",
  skipStart: "スタート画面をスキップ",
  skipStartHint: "ワールドが読み込まれるまで自動で A を押します（DARNER_SKIP_START=1）。",
  reflexBoost: "NVIDIA Reflex Boost",
  reflexBoostHint: "フレーム生成なしの低遅延モード（DARNER_REFLEX=boost）。",
  rangeLock: "範囲固定テクスチャ読み戻し",
  rangeLockHint: "重なるリマップだけを待ちます（DARNER_RANGE_LOCK=1）。",
  noUpdateCheck: "Darner の更新確認を無効化",
  noUpdateCheckHint: "起動時の Darner の更新案内をスキップ（DARNER_UPDATE_CHECK=0）。",
} satisfies Translation<typeof en>
