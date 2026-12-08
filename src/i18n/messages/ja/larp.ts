import type en from "../en/larp"
import type { Translation } from "../../types"

export default {
  optionsTitle: "CNF / Larp のオプション",
  optionsDesc: "このビルドの LARP_* 起動スイッチに書き込まれるクイックトグル。",
  dsTriggers: "DualSense のアダプティブトリガー",
  dsTriggersHint: "USB と Bluetooth で PS5 のアダプティブトリガーを有効化（LARP_DS_TRIGGERS=1）。",
  pipelineWait: "カクつき防止のパイプライン予算（8 ms）",
  pipelineWaitHint: "運転中のフレームあたりのパイプライン待ちを制限（LARP_PIPELINE_WAIT_MS=8）。",
  hdr: "ネイティブ HDR10 出力",
  hdrHint: "Windows の HDR が有効なときに HDR10 出力を有効化（LARP_HDR=1）。",
  directMouse: "ダイレクト 1:1 マウスカメラ",
  directMouseHint: "スティック補正なしの生マウスカメラ（LARP_MOUSE_CAMERA=direct）。",
  firstPerson: "一人称視点（F7）",
  firstPersonHint: "ビルド 1.0.2.1 で一人称カメラの切り替えを有効化（LARP_FIRST_PERSON=1）。",
  psPrompts: "PlayStation ボタン表示",
  psPromptsHint: "PlayStation の記号を強制（LARP_PROMPTS=playstation）。",
  kbDriving: "キーボード運転モード",
  kbDrivingHint: "W/S アクセル/ブレーキ、Shift/Ctrl 傾き、右/左クリック LB/RB（LARP_KEYBOARD_DRIVING=1）。",
  mfgUnlocker: "MFG Unlocker（RTX 30）",
  mfgUnlockerHint: "mfg\\ から winmm.dll を読み込み DLSS Frame Gen を解放（LARP_MFG_UNLOCKER=1）。",
  trainer: "Z-ROX トレーナーのゲームパッド長押し",
  trainerHint: "共有トレーナーページを割り当て、ゲーム中のメニューでパッドを一時停止（LARP_TRAINER=1）。",
  noAdvisor: "起動時のアドバイザーを無効化",
  noAdvisorHint: "起動時の NVIDIA ヒープと RAM 速度の警告を消します（LARP_NO_ADVISOR=1）。",
} satisfies Translation<typeof en>
