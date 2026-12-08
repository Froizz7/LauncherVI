import type en from "../en/modsConfig"
import type { Translation } from "../../types"

export default {
  trainerTitle: "ScriptHook VI Trainer（.cfg）",
  wheelTitle: "G920 ホイール（.cfg）",
  chaosTitle: "Chaos Mod Menu（.cfg）",
  spotifyTitle: "Spotify Radio（.cfg）",
  crosshairTitle: "Crosshair HUD（.cfg）",
  menuKey: "メニューキー",
  noclipSpeed: "ノークリップ速度",
  fov: "FOV",
  preset: "プリセット（0-2）",
  noclipStart: "開始時にノークリップ（0/1）",
  rotation: "回転（°）",
  deadzone: "デッドゾーン",
  linearity: "線形性",
  ffbGain: "FFB ゲイン",
  steerScale: "ステアリング倍率",
  autoChaos: "自動カオス（0/1）",
  interval: "間隔（秒）",
  radioSlot: "ラジオスロット番号",
  toggleKey: "切り替えキー",
  size: "サイズ（px）",
  style: "スタイル（点/十字）",
  description: "設定はランタイムの mod フォルダーに直接保存されます。",
  savedToast: "{id}.cfg を保存しました（{runtime}）",
} satisfies Translation<typeof en>
