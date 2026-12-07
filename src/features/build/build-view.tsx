import {
  Bookmark,
  Check,
  Code2,
  Download,
  Eye,
  FolderOpen,
  HardDrive,
  Keyboard,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  Trash2,
} from "lucide-react"
import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input, Textarea } from "@/components/ui/input"
import { Segmented } from "@/components/ui/segmented"
import { Select } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { VictoryLogBrowser } from "@/features/shared/victory-log-browser"
import { GitHubIcon } from "@/components/art/smooth-backdrop"
import { act, openUrl, pickFile, saveFile } from "@/lib/api"
import { formatBytes, formatSaveSlotTitle } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { run, useStore } from "@/lib/store"
import type { CatalogView, VictoryHomeView } from "@/lib/types"
import { cn } from "@/lib/utils"

type BuildTab = "settings" | "bindings" | "saves" | "data" | "logs" | "mods"

interface ParsedSettingLine {
  lineIndex: number
  key: string
  value: string
}

interface VictorySettingSpec {
  label: { en: string; fr: string }
  options?: readonly { value: string; label: string }[]
  placeholder?: string
}

const UNSET_TOKEN = "__unset__"
const toSelectVal = (v: string) => (v === "" ? UNSET_TOKEN : v)
const fromSelectVal = (v: string) => (v === UNSET_TOKEN ? "" : v)

const YES_NO_UNSET = [
  { value: UNSET_TOKEN, label: "OFF" },
  { value: "1", label: "ON" },
] as const

const ON_UNSET = [
  { value: "1", label: "ON" },
  { value: UNSET_TOKEN, label: "OFF" },
] as const

const STAGES_3 = [
  { value: "2", label: "2" },
  { value: "1", label: "1" },
  { value: "0", label: "0 (OFF)" },
] as const

/** Official F1 menu options from VIctory-NVIDIA (crates/victory-gpu/src/host/menu.rs). */
const VICTORY_SETTING_SPECS: Record<string, VictorySettingSpec> = {
  VICTORY_MENU_DLSS: {
    label: { en: "DLSS Mode", fr: "Mode DLSS" },
    options: [
      { value: "quality", label: "Quality" },
      { value: "balanced", label: "Balanced" },
      { value: "performance", label: "Performance" },
      { value: "dlaa", label: "DLAA (Native)" },
      { value: "off", label: "Off" },
    ],
  },
  VICTORY_MENU_FRAMEGEN: {
    label: { en: "Frame Generation", fr: "Frame Generation" },
    options: [
      { value: "0", label: "Off" },
      { value: "2", label: "2x" },
      { value: "3", label: "3x" },
      { value: "4", label: "4x" },
      { value: "5", label: "5x" },
      { value: "6", label: "6x (Max)" },
    ],
  },
  VICTORY_MENU_FG_TYPE: {
    label: { en: "Frame Gen Type", fr: "Type de Frame Gen" },
    options: [
      { value: "auto", label: "Auto" },
      { value: "dlss", label: "DLSS" },
      { value: "fsr", label: "FSR 3" },
    ],
  },
  VICTORY_MFG_UNLOCKER: {
    label: { en: "MFG Unlocker (RTX 20/30)", fr: "MFG Unlocker (RTX 20/30)" },
    options: YES_NO_UNSET,
  },
  VICTORY_MENU_FPS: {
    label: { en: "Frame Rate Cap", fr: "Limite FPS" },
    options: [
      { value: "1000", label: "Unlimited (1000)" },
      { value: "120", label: "120 FPS" },
      { value: "60", label: "60 FPS" },
      { value: "30", label: "30 FPS" },
    ],
  },
  VICTORY_FPS_LINE: {
    label: { en: "FPS Top Line", fr: "Ligne FPS en haut" },
    options: [
      { value: "1", label: "ON" },
      { value: "0", label: "OFF" },
    ],
  },
  VICTORY_PANEL: {
    label: { en: "Stats Panel (F3)", fr: "Panneau stats (F3)" },
    options: [
      { value: "0", label: "OFF" },
      { value: "1", label: "ON" },
    ],
  },
  VICTORY_FULLSCREEN: {
    label: { en: "Borderless Fullscreen", fr: "Plein écran sans bordure" },
    options: YES_NO_UNSET,
  },
  VICTORY_MOUSE_CAPTURE: {
    label: { en: "Mouse Capture", fr: "Capture souris" },
    options: YES_NO_UNSET,
  },
  VICTORY_MNK: {
    label: { en: "Mouse & Keyboard", fr: "Clavier & Souris" },
    options: YES_NO_UNSET,
  },
  VICTORY_IME_ENGLISH: {
    label: { en: "English Keyboard Layout", fr: "Clavier anglais (IME)" },
    options: YES_NO_UNSET,
  },
  VICTORY_PROMPTS: {
    label: { en: "Button Prompts", fr: "Icônes de touches" },
    options: [
      { value: UNSET_TOKEN, label: "Auto (Keyboard / Gamepad)" },
      { value: "gamepad", label: "Gamepad (Xbox)" },
      { value: "keyboard", label: "Keyboard" },
    ],
  },
  VICTORY_NATIVE_MOUSE: {
    label: { en: "Native 1:1 Mouse Aim", fr: "Visée souris native 1:1" },
    options: [
      { value: "1", label: "ON (Default)" },
      { value: "0", label: "OFF (Legacy / bindings.ini)" },
    ],
  },
  VICTORY_MOUSE_INVERT_Y: {
    label: { en: "Invert Mouse Y", fr: "Inverser axe Y souris" },
    options: YES_NO_UNSET,
  },
  VICTORY_WHEEL_SCROLL_INVERT: {
    label: { en: "Invert Wheel Scroll", fr: "Inverser molette (roue)" },
    options: YES_NO_UNSET,
  },
  VICTORY_VEHICLE_AUTO_CENTER: {
    label: { en: "Vehicle Camera Auto-Center", fr: "Recentrage caméra véhicule" },
    options: YES_NO_UNSET,
  },
  VICTORY_MENU_PAD: {
    label: { en: "F1 Controller Nav", fr: "Navigation manette F1" },
    options: [
      { value: UNSET_TOKEN, label: "OFF" },
      { value: "menu", label: "Menu only" },
      { value: "1", label: "Menu + L3/R3" },
    ],
  },
  VICTORY_GENERIC_PADS: {
    label: { en: "Generic USB/HID Pads", fr: "Manettes génériques USB/HID" },
    options: [
      { value: UNSET_TOKEN, label: "ON (Default)" },
      { value: "0", label: "OFF" },
    ],
  },
  VICTORY_DUALSENSE: {
    label: { en: "DualSense Native", fr: "DualSense natif" },
    options: [
      { value: UNSET_TOKEN, label: "ON (Default)" },
      { value: "0", label: "OFF" },
    ],
  },
  VICTORY_KEEP_AWAKE: {
    label: { en: "Keep Display Awake", fr: "Empêcher veille écran" },
    options: [
      { value: UNSET_TOKEN, label: "ON (Default)" },
      { value: "0", label: "OFF" },
    ],
  },
  VICTORY_WATER_VOLUME_PORTALS: {
    label: { en: "Water Volume Portals (Exp.)", fr: "Portails volume eau (Exp.)" },
    options: YES_NO_UNSET,
  },
  LEONIDA_UPSCALE: {
    label: { en: "Upscaler (Leonida)", fr: "Upscaler (Leonida)" },
    options: [
      { value: "dlss", label: "DLSS" },
      { value: "stretch", label: "Stretch" },
      { value: UNSET_TOKEN, label: "Game Own (FSR)" },
    ],
  },
  LEONIDA_RENDER_SCALE: {
    label: { en: "Render Scale / DLSS Mode", fr: "Échelle / Mode DLSS" },
    options: [
      { value: UNSET_TOKEN, label: "Game Default" },
      { value: "0.6667", label: "0.667 (Quality)" },
      { value: "0.6", label: "0.6 (Balanced)" },
      { value: "0.5", label: "0.5 (Performance)" },
      { value: "0.3333", label: "0.333 (Ultra Perf.)" },
      { value: "0.75", label: "0.75" },
    ],
  },
  LEONIDA_FRAME_GEN: {
    label: { en: "Frame Generation (Leonida)", fr: "Frame Generation (Leonida)" },
    options: [
      { value: UNSET_TOKEN, label: "Off" },
      { value: "2", label: "2x" },
      { value: "3", label: "3x" },
      { value: "4", label: "4x" },
      { value: "5", label: "5x" },
      { value: "6", label: "6x (Max)" },
    ],
  },
  LEONIDA_MENU_CONSOLE: {
    label: { en: "Console Profile (Leonida)", fr: "Profil console (Leonida)" },
    options: [
      { value: "series-x", label: "Series X" },
      { value: "series-s", label: "Series S" },
    ],
  },
  LEONIDA_DLSS_PRESET: {
    label: { en: "DLSS Model", fr: "Modèle DLSS" },
    options: [
      { value: UNSET_TOKEN, label: "Default (K)" },
      { value: "K", label: "K Transformer" },
      { value: "J", label: "J Transformer" },
      { value: "M", label: "M Transformer" },
      { value: "L", label: "L Transformer" },
    ],
  },
  LEONIDA_DLSS_SHARPNESS: {
    label: { en: "DLSS Sharpness", fr: "Netteté DLSS" },
    options: [
      { value: "0", label: "0" },
      { value: "0.25", label: "0.25" },
      { value: "0.5", label: "0.5" },
      { value: "0.75", label: "0.75" },
      { value: "1", label: "1" },
    ],
  },
  LEONIDA_FPS_CAP: {
    label: { en: "Frame Rate Cap (Leonida)", fr: "Limite FPS (Leonida)" },
    options: [
      { value: UNSET_TOKEN, label: "Game (60)" },
      { value: "30", label: "30 FPS" },
      { value: "60", label: "60 FPS" },
      { value: "120", label: "120 FPS" },
      { value: "0", label: "Unlimited" },
    ],
  },
  LEONIDA_FPS_LINE: {
    label: { en: "FPS Top Line", fr: "Ligne FPS en haut" },
    options: [
      { value: "1", label: "ON" },
      { value: "0", label: "OFF" },
    ],
  },
  LEONIDA_BVH_BUILDER: {
    label: { en: "Ray Tracing (BVH)", fr: "Ray Tracing (BVH)" },
    options: YES_NO_UNSET,
  },
  LEONIDA_PANEL: {
    label: { en: "Stats Panel (F3)", fr: "Panneau stats (F3)" },
    options: YES_NO_UNSET,
  },
  LEONIDA_FULLSCREEN: {
    label: { en: "Borderless Fullscreen", fr: "Plein écran sans bordure" },
    options: YES_NO_UNSET,
  },
  VICTORY_MENU_CONSOLE: {
    label: { en: "Console Profile", fr: "Profil console" },
    options: [
      { value: "series-x", label: "Series X" },
      { value: "series-s", label: "Series S (Faster)" },
    ],
  },
  VICTORY_MENU_RES: {
    label: { en: "Series X Picture", fr: "Résolution Series X" },
    options: [
      { value: "1440", label: "2560x1440" },
      { value: "1080to1440", label: "1080p to 1440p" },
      { value: "4k", label: "3840x2160 (4K)" },
    ],
  },
  VICTORY_MENU_S_RES: {
    label: { en: "Series S Picture", fr: "Résolution Series S" },
    options: [
      { value: "1080", label: "1920x1080 (DLAA)" },
      { value: "720", label: "1280x720" },
      { value: "626", label: "1113x626" },
      { value: "540", label: "960x540 (Fastest)" },
    ],
  },
  VICTORY_DLSS_PRESET: {
    label: { en: "DLSS Model Preset", fr: "Modèle DLSS" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "k", label: "Preset K" },
      { value: "j", label: "Preset J" },
      { value: "m", label: "Preset M" },
      { value: "l", label: "Preset L" },
    ],
  },
  VICTORY_AMBIENT: {
    label: { en: "Light Estimate", fr: "Estimation lumière" },
    options: [
      { value: "0.8", label: "0.8" },
      { value: "1", label: "1.0" },
      { value: "0.5", label: "0.5" },
      { value: UNSET_TOKEN, label: "OFF" },
    ],
  },
  VICTORY_AMBIENT_SPECULAR: {
    label: { en: "Reflection Estimate", fr: "Estimation reflets" },
    options: ON_UNSET,
  },
  VICTORY_AMBIENT_AIR: {
    label: { en: "Fog Cap", fr: "Plafond brouillard" },
    options: [
      { value: "1.5", label: "1.5" },
      { value: "1", label: "1.0" },
      { value: "2", label: "2.0" },
      { value: UNSET_TOKEN, label: "None" },
    ],
  },
  VICTORY_BVH_BUILDER: {
    label: { en: "Ray Tracing (BVH)", fr: "Ray Tracing (BVH)" },
    options: YES_NO_UNSET,
  },
  VICTORY_WATER_LIGHT: {
    label: { en: "Water Light", fr: "Éclairage eau" },
    options: [
      { value: UNSET_TOKEN, label: "ON" },
      { value: "0", label: "OFF" },
    ],
  },
  VICTORY_LEAVE_OUT: {
    label: { en: "Heat Haze & Decal Defrag", fr: "Heat Haze & Decal Defrag" },
    options: [
      { value: "02384a60fda6f2d0,731a39171b568298", label: "Left out (Fast)" },
      { value: UNSET_TOKEN, label: "Run (Slower)" },
    ],
  },
  VICTORY_EARLY_DEPTH: { label: { en: "Early Depth Test", fr: "Early Depth Test" }, options: ON_UNSET },
  VICTORY_WC_NO_BACK: { label: { en: "Skip Big Copy-backs", fr: "Skip Big Copy-backs" }, options: ON_UNSET },
  VICTORY_SOFT_VIEWS: {
    label: { en: "Soft Views", fr: "Soft Views" },
    options: [
      { value: "copies", label: "ON (copies)" },
      { value: UNSET_TOKEN, label: "OFF" },
    ],
  },
  VICTORY_TEXTURE_NO_WAIT: { label: { en: "Texture No Wait", fr: "Texture No Wait" }, options: ON_UNSET },
  VICTORY_RELAY: { label: { en: "Relay", fr: "Relay" }, options: STAGES_3 },
  VICTORY_CARD_STEPS: { label: { en: "Card Steps", fr: "Card Steps" }, options: STAGES_3 },
  VICTORY_INDIRECT_BATCH: { label: { en: "Indirect Batch", fr: "Indirect Batch" }, options: STAGES_3 },
  VICTORY_CARD_BUFFERS_MIN_KB: {
    label: { en: "Card Compares From (KB)", fr: "Card Compares From (Ko)" },
    options: [
      { value: "64", label: "64 KB" },
      { value: "1024", label: "1024 KB" },
    ],
  },
  VICTORY_PORT_CONSTANTS: { label: { en: "Constants Heap In Place", fr: "Constants Heap In Place" }, options: YES_NO_UNSET },
  VICTORY_THIN: { label: { en: "Thin Lists", fr: "Thin Lists" }, options: ON_UNSET },
  VICTORY_JOIN_PARTS: {
    label: { en: "Join Parts", fr: "Join Parts" },
    options: [
      { value: "8", label: "8" },
      { value: UNSET_TOKEN, label: "1 (OFF)" },
    ],
  },
  VICTORY_ASYNC_SUBMIT: { label: { en: "Async Submit", fr: "Async Submit" }, options: YES_NO_UNSET },
}

/** Darner-specific F1 / runtime options verified from darner-gpu/src/host/menu.rs & play.rs. */
const DARNER_ONLY_SPECS: Record<string, VictorySettingSpec> = {
  DARNER_ASPECT: {
    label: { en: "Aspect Ratio", fr: "Format d'image (Aspect Ratio)" },
    options: [
      { value: UNSET_TOKEN, label: "Auto (16:9)" },
      { value: "16:9", label: "16:9" },
      { value: "16:10", label: "16:10" },
      { value: "21:9", label: "21:9 (Ultrawide)" },
      { value: "32:9", label: "32:9 (Super Ultrawide)" },
      { value: "4:3", label: "4:3" },
    ],
  },
  DARNER_REFLEX: {
    label: { en: "NVIDIA Reflex", fr: "NVIDIA Reflex" },
    options: [
      { value: "off", label: "OFF" },
      { value: "on", label: "ON" },
      { value: "boost", label: "ON + Boost" },
    ],
  },
  DARNER_SKIP_START: {
    label: { en: "Skip Start Screen", fr: "Passer l'écran d'accueil" },
    options: YES_NO_UNSET,
  },
  DARNER_UPDATE_CHECK: {
    label: { en: "Startup Update Check", fr: "Vérif MAJ au lancement" },
    options: [
      { value: UNSET_TOKEN, label: "ON (Default)" },
      { value: "0", label: "OFF" },
    ],
  },
  DARNER_RANGE_LOCK: {
    label: { en: "Range-Locked Texture Read-back", fr: "Read-back textures ciblé" },
    options: YES_NO_UNSET,
  },
  DARNER_RDNA_FLOAT: {
    label: { en: "Short Shader Float (RDNA)", fr: "Shader Float court (RDNA)" },
    options: [
      { value: UNSET_TOKEN, label: "Auto" },
      { value: "2", label: "2 (Force short float)" },
    ],
  },
  DARNER_NO_VIGNETTE: {
    label: { en: "Disable Vignette", fr: "Désactiver le vignettage" },
    options: YES_NO_UNSET,
  },
  DARNER_NO_AIM_VIGNETTE: {
    label: { en: "Disable Aiming Vignette", fr: "Désactiver vignettage visée" },
    options: YES_NO_UNSET,
  },
  DARNER_NO_SCREEN_GRADIENT: {
    label: { en: "Disable Dark Screen Edges", fr: "Désactiver bords sombres" },
    options: YES_NO_UNSET,
  },
  DARNER_NO_SCREEN_OVERLAY: {
    label: { en: "Disable Screen Overlay", fr: "Désactiver overlay écran" },
    options: YES_NO_UNSET,
  },
  DARNER_NO_LENS_FLARE: {
    label: { en: "Disable Lens Flare", fr: "Désactiver Lens Flare" },
    options: YES_NO_UNSET,
  },
  DARNER_NO_DOF: {
    label: { en: "Disable Depth of Field", fr: "Désactiver profondeur de champ" },
    options: YES_NO_UNSET,
  },
  DARNER_FORCE_MFG_RTX40: {
    label: { en: "Force MFG on RTX 40", fr: "Forcer MFG sur RTX 40" },
    options: YES_NO_UNSET,
  },
  DARNER_HUD_SIDE: {
    label: { en: "FPS / Stats Position", fr: "Position FPS / Stats" },
    options: [
      { value: UNSET_TOKEN, label: "Auto (Top)" },
      { value: "left", label: "Top Left" },
      { value: "right", label: "Top Right" },
      { value: "bottom-left", label: "Bottom Left" },
      { value: "bottom-right", label: "Bottom Right" },
    ],
  },
  DARNER_ADVISOR: {
    label: { en: "Memory Advisor (F2)", fr: "Conseiller mémoire (F2)" },
    options: YES_NO_UNSET,
  },
}

/** CNF / Larp official switches from docs/environment-variables.md. */
const LARP_ONLY_SPECS: Record<string, VictorySettingSpec> = {
  LARP_CONTROLS: {
    label: { en: "Controls Mode", fr: "Mode contrôles" },
    options: [
      { value: "auto", label: "Auto (KB+M / Pad)" },
      { value: "mnk", label: "Mouse & Keyboard" },
      { value: "pad", label: "Gamepad only" },
    ],
  },
  LARP_PROMPTS: {
    label: { en: "Button Prompts", fr: "Icônes de touches" },
    options: [
      { value: "auto", label: "Auto" },
      { value: "playstation", label: "PlayStation" },
      { value: "keys", label: "PC Keyboard" },
      { value: "xbox", label: "Xbox" },
    ],
  },
  LARP_DS_TRIGGERS: {
    label: { en: "DualSense Adaptive Triggers", fr: "Gâchettes adaptatives DualSense" },
    options: YES_NO_UNSET,
  },
  LARP_DS_TRIGGER_RUMBLE: {
    label: { en: "DualSense Trigger Rumble", fr: "Vibrations gâchettes DualSense" },
    options: YES_NO_UNSET,
  },
  LARP_DISPLAY_MODE: {
    label: { en: "Display Mode", fr: "Mode d'affichage" },
    options: [
      { value: "windowed", label: "Windowed" },
      { value: "borderless", label: "Borderless" },
      { value: "fullscreen", label: "Fullscreen" },
    ],
  },
  LARP_DARK_TITLE: {
    label: { en: "Dark Title Bar", fr: "Barre de titre sombre" },
    options: [
      { value: "auto", label: "Auto" },
      { value: "1", label: "ON" },
      { value: "0", label: "OFF" },
    ],
  },
  LARP_HDR: {
    label: { en: "Native HDR10", fr: "HDR10 natif" },
    options: YES_NO_UNSET,
  },
  LARP_MFG_UNLOCKER: {
    label: { en: "MFG Unlocker (RTX 30)", fr: "MFG Unlocker (RTX 30)" },
    options: YES_NO_UNSET,
  },
  LARP_CVV: {
    label: { en: "NVAPI CPU-Visible VRAM", fr: "NVAPI CPU-Visible VRAM" },
    options: YES_NO_UNSET,
  },
  LARP_FG_HUDLESS: {
    label: { en: "Frame Gen Exclude HUD", fr: "Frame Gen sans HUD" },
    options: [
      { value: UNSET_TOKEN, label: "ON (Default)" },
      { value: "0", label: "OFF" },
    ],
  },
  LARP_MOUSE_CAMERA: {
    label: { en: "Direct 1:1 Mouse Camera", fr: "Caméra souris 1:1 directe" },
    options: [
      { value: UNSET_TOKEN, label: "OFF (Right stick)" },
      { value: "direct", label: "Direct 1:1" },
    ],
  },
  LARP_FIRST_PERSON: {
    label: { en: "First-Person View (F7)", fr: "Vue 1ère personne (F7)" },
    options: YES_NO_UNSET,
  },
  LARP_PIPELINE_WAIT_MS: {
    label: { en: "Pipeline Wait Budget (ms)", fr: "Budget attente pipeline (ms)" },
    options: [
      { value: UNSET_TOKEN, label: "0 (OFF)" },
      { value: "4", label: "4 ms" },
      { value: "8", label: "8 ms (Recommended)" },
      { value: "16", label: "16 ms" },
    ],
  },
  LARP_PRELOAD_THREADS: {
    label: { en: "Preload Threads", fr: "Threads de préchargement" },
    options: [
      { value: "high", label: "High (75%)" },
      { value: "medium", label: "Medium" },
      { value: "low", label: "Low" },
      { value: "max", label: "Max" },
    ],
  },
  LARP_NO_MODS: {
    label: { en: "Disable mods\\ Loader", fr: "Désactiver les mods" },
    options: YES_NO_UNSET,
  },
  LARP_TRAINER: {
    label: { en: "Z-ROX Trainer Hold", fr: "Trainer Z-ROX" },
    options: YES_NO_UNSET,
  },
  LARP_NO_ADVISOR: {
    label: { en: "Silence Hardware Advisor", fr: "Masquer conseiller matériel" },
    options: YES_NO_UNSET,
  },
  LARP_KEYBOARD_DRIVING: {
    label: { en: "Keyboard Driving", fr: "Conduite au clavier" },
    options: YES_NO_UNSET,
  },
  LARP_HEAP_NONUNIFORM: {
    label: { en: "RX 6000 Non-Uniform Heap (AMD)", fr: "Heap non-uniforme RX 6000 (AMD)" },
    options: [
      { value: UNSET_TOKEN, label: "Auto (RX 6000)" },
      { value: "off", label: "OFF" },
      { value: "default,3e7c51f5a390d0f0", label: "RX 6000 + Indirect Light" },
    ],
  },
  LARP_VIEW_HEAP: {
    label: { en: "Descriptor View Heap (AMD)", fr: "Descriptor View Heap (AMD)" },
    options: [
      { value: UNSET_TOKEN, label: "1M (Default)" },
      { value: "uncapped", label: "Uncapped (2M)" },
    ],
  },
  LARP_HOST_MAX_WAVE: {
    label: { en: "Shader Wave Width (AMD)", fr: "Largeur Wave Shader (AMD)" },
    options: [
      { value: UNSET_TOKEN, label: "Auto" },
      { value: "32", label: "Wave32" },
      { value: "64", label: "Wave64" },
    ],
  },
  LARP_CPU_CORES: {
    label: { en: "CPU Cores Mode", fr: "Mode cœurs CPU" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "fast", label: "Fast" },
      { value: "free", label: "Free" },
    ],
  },
  LARP_COMPILE_THREADS: {
    label: { en: "Shader Compile Threads", fr: "Threads compilation shaders" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "max", label: "Max" },
    ],
  },
  LARP_DSP_GAIN: {
    label: { en: "Audio Gain (Crackling fix)", fr: "Gain audio (anti-grésillement)" },
    options: [
      { value: UNSET_TOKEN, label: "Default (1.0)" },
      { value: "0.8", label: "0.8" },
      { value: "0.5", label: "0.5" },
    ],
  },
  LARP_DSP_CONVOLVE: {
    label: { en: "Audio Reverb (DSP)", fr: "Réverbération audio (DSP)" },
    options: YES_NO_UNSET,
  },
  LARP_LEAVE_OUT: {
    label: { en: "Skip Shaders by Hash", fr: "Ignorer shaders (hash)" },
    options: [
      { value: UNSET_TOKEN, label: "None" },
      { value: "3e28ebd6128bd351", label: "3e28ebd6128bd351 (Cutscene)" },
    ],
  },
  LARP_NVIDIA_SHADOW_REPLACE: {
    label: { en: "NVIDIA 616+ Shadow Fix (v1.1.12)", fr: "Fix ombres NVIDIA 616+ (v1.1.12)" },
    options: [
      { value: UNSET_TOKEN, label: "Auto" },
      { value: "od", label: "Blackwell (-Od sidecar)" },
      { value: "o3", label: "Ada / Ampere (-O3)" },
      { value: "1", label: "Force ON" },
      { value: "0", label: "OFF" },
    ],
  },
  LARP_KEEP_DRAWN_PIPELINES: {
    label: { en: "Hot Drawn-Pipeline Residency (v1.1.11+)", fr: "Résidence pipelines actifs (v1.1.11+)" },
    options: [
      { value: UNSET_TOKEN, label: "ON (Default)" },
      { value: "0", label: "OFF" },
    ],
  },
  LARP_UPSCALER: {
    label: { en: "Upscaler Override (v1.2.3+)", fr: "Forcer l'upscaler (v1.2.3+)" },
    options: [
      { value: UNSET_TOKEN, label: "Default (F10)" },
      { value: "off", label: "Off (Game own)" },
      { value: "dlss", label: "DLSS" },
      { value: "fsr", label: "FSR" },
      { value: "dittosr", label: "DittoSR" },
    ],
  },
  LARP_UPSCALER_SCALE: {
    label: { en: "Upscaler Quality Mode (v1.2.3+)", fr: "Qualité upscaler (v1.2.3+)" },
    options: [
      { value: UNSET_TOKEN, label: "Default (F10)" },
      { value: "quality", label: "Quality" },
      { value: "balanced", label: "Balanced" },
      { value: "performance", label: "Performance" },
      { value: "ultra_performance", label: "Ultra Performance" },
    ],
  },
  LARP_FSR_FG_VERSION: {
    label: { en: "FSR Frame Gen Version (AMD RX 9000)", fr: "Version FSR Frame Gen (AMD RX 9000)" },
    options: [
      { value: UNSET_TOKEN, label: "Auto (Newest)" },
      { value: "3.1", label: "3.1 (Stable RX 9000)" },
      { value: "4.0.2", label: "4.0.2" },
    ],
  },
  LARP_DS_LIGHTBAR: {
    label: { en: "DualSense / DS4 Light Bar (v1.2.3+)", fr: "Barre lumineuse DualSense / DS4" },
    options: [
      { value: UNSET_TOKEN, label: "Dynamic (Default)" },
      { value: "off", label: "OFF" },
      { value: "#ff2a85", label: "Vice Pink" },
      { value: "#00b4ff", label: "Cyan" },
    ],
  },
  LARP_DESCRIPTOR_STRIPES: {
    label: { en: "Descriptor Heap Lock Stripes (v1.2.3)", fr: "Bandes de verrous Descriptor Heap" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "1", label: "1 (1,024 locks)" },
      { value: "2", label: "2 (16,384 locks)" },
    ],
  },
  LARP_QUAD_VARIANT_WAIT: {
    label: { en: "Wait for quad_mask Variants (v1.2.1+)", fr: "Attendre variantes quad_mask" },
    options: [
      { value: UNSET_TOKEN, label: "Fallback (No Freeze)" },
      { value: "1", label: "Wait (Opt-out)" },
    ],
  },
  LARP_WAIT_SPIN_US: {
    label: { en: "Worker Wait Spin (µs) (v1.2.1+)", fr: "Spin d'attente worker (µs)" },
    options: [
      { value: UNSET_TOKEN, label: "OFF (Default)" },
      { value: "10", label: "10 µs" },
      { value: "50", label: "50 µs" },
      { value: "100", label: "100 µs" },
    ],
  },
  LARP_TEXTURE_AT_CACHE: {
    label: { en: "Texture-at-Cache Opt-in (v1.2.0+)", fr: "Texture-at-Cache (v1.2.0+)" },
    options: YES_NO_UNSET,
  },
  LARP_COPY_MEMO: {
    label: { en: "Copy Memoization Opt-in (v1.2.0+)", fr: "Mémoïsation des copies (v1.2.0+)" },
    options: YES_NO_UNSET,
  },
  LARP_NO_TEARING: {
    label: { en: "Fix Sync 1-4 Tearing (v1.2.3-amd)", fr: "Fix tearing Sync 1-4" },
    options: YES_NO_UNSET,
  },
  LARP_AMD_GLASS_PREPASS: {
    label: { en: "Linux RADV Glass Prepass (v1.2.3-linux)", fr: "Pré-passe verre Linux RADV" },
    options: YES_NO_UNSET,
  },
  LARP_ANTILAG2: {
    label: { en: "AMD Radeon Anti-Lag 2", fr: "AMD Radeon Anti-Lag 2" },
    options: YES_NO_UNSET,
  },
  LARP_HEAP_FIRST_LANE: {
    label: { en: "AMD Pixel-Shader Heap Scalarization", fr: "Scalarisation Heap AMD (WaveReadLaneFirst)" },
    options: YES_NO_UNSET,
  },
  LARP_COMPILER_GUARD: {
    label: { en: "AMD Compiler Crash Guard (amdxc64)", fr: "Protection crash compilateur AMD (amdxc64)" },
    options: YES_NO_UNSET,
  },
  LARP_NO_LIVE_QUADS: {
    label: { en: "AMD Live-Quads Kill Fix", fr: "Fix Live-Quads AMD (0x887A0006)" },
    options: [
      { value: UNSET_TOKEN, label: "Auto" },
      { value: "all", label: "Force All" },
      { value: "0", label: "OFF" },
    ],
  },
  LARP_FSR_AUTO_EXPOSURE: {
    label: { en: "FSR Auto Exposure (v1.1.12)", fr: "Exposition auto FSR (v1.1.12)" },
    options: [
      { value: UNSET_TOKEN, label: "ON (Default)" },
      { value: "0", label: "OFF" },
    ],
  },
  LARP_FSR_PRE_EXPOSURE: {
    label: { en: "FSR Pre-Exposure (v1.1.12)", fr: "Pré-exposition FSR (v1.1.12)" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "0.5", label: "0.5" },
      { value: "1.0", label: "1.0" },
      { value: "1.5", label: "1.5" },
    ],
  },
  LARP_KEPT_MIPS_MB: {
    label: { en: "Kept Texture Mips Cap (8-12 GB VRAM)", fr: "Limite Mips textures (8-12 Go VRAM)" },
    options: [
      { value: UNSET_TOKEN, label: "Auto" },
      { value: "512", label: "512 MB" },
      { value: "1024", label: "1024 MB" },
    ],
  },
  LARP_REFLEX_SLEEP: {
    label: { en: "Reflex Pre-Tick CPU Sleep", fr: "Veille CPU Reflex pré-tick" },
    options: [
      { value: UNSET_TOKEN, label: "ON (Default)" },
      { value: "0", label: "OFF (0)" },
    ],
  },
  LARP_AUDIO_LOCK: {
    label: { en: "Lock APU Audio Heap (Crackle Fix)", fr: "Verrouiller Heap Audio APU (anti-grésillement)" },
    options: YES_NO_UNSET,
  },
  LARP_CORES: {
    label: { en: "Dual-CCD Ryzen Placement (v1.2.3+)", fr: "Placement CPU Ryzen Dual-CCD (v1.2.3+)" },
    options: [
      { value: UNSET_TOKEN, label: "All Cores (Default)" },
      { value: "ccd", label: "Single-CCD Pin (ccd)" },
      { value: "fast", label: "Fast (1 L3 domain)" },
      { value: "free", label: "Free" },
    ],
  },
  LARP_RADV_TRANSFER_QUEUE: {
    label: { en: "Linux AMD RADV Transfer Queue", fr: "Linux AMD RADV Transfer Queue" },
    options: YES_NO_UNSET,
  },
  LARP_PIPELINE_BLOBS: {
    label: { en: "Linux RADV Pipeline Blobs", fr: "Linux RADV Pipeline Blobs" },
    options: [
      { value: UNSET_TOKEN, label: "ON (Default)" },
      { value: "0", label: "OFF (0)" },
    ],
  },
  LARP_VEHICLE_AUTO_CENTER: {
    label: { en: "Vehicle Camera Auto-Center", fr: "Recentrage caméra véhicule" },
    options: [
      { value: UNSET_TOKEN, label: "ON (Default)" },
      { value: "0", label: "OFF" },
    ],
  },
  LARP_MAP_MOUSE: {
    label: { en: "Mouse on World Map (v1.2.3+)", fr: "Souris sur la carte (v1.2.3+)" },
    options: [
      { value: UNSET_TOKEN, label: "ON (Default)" },
      { value: "wheel", label: "Wheel Zoom Only (wheel)" },
      { value: "0", label: "OFF" },
    ],
  },
  LARP_FG_PACE_MADE: {
    label: { en: "Frame Gen Pace Made", fr: "Cadencement Frame Gen" },
    options: [
      { value: UNSET_TOKEN, label: "ON (Default)" },
      { value: "0", label: "OFF (Legacy)" },
    ],
  },
  LARP_FG_BACKEND: {
    label: { en: "DLSS FG Backend", fr: "Backend DLSS FG" },
    options: [
      { value: "ngx", label: "NGX (Default)" },
      { value: "streamline", label: "Streamline" },
    ],
  },
  LARP_PRELOAD: {
    label: { en: "Preload Pipelines Run", fr: "Mode préchargement pipelines" },
    options: YES_NO_UNSET,
  },
  LARP_WINE_NO_SPARSE: {
    label: { en: "Disable Sparse Buffers (Wine)", fr: "Désactiver Sparse Buffers (Wine)" },
    options: [
      { value: UNSET_TOKEN, label: "Auto (ON on Wine)" },
      { value: "1", label: "ON" },
      { value: "0", label: "OFF" },
    ],
  },
  LARP_D3D12_DRED: {
    label: { en: "D3D12 DRED Crash Data", fr: "Diagnostics D3D12 DRED" },
    options: YES_NO_UNSET,
  },
  LARP_BYTE_VIEWS: {
    label: { en: "Byte-Offset SRVs", fr: "Byte-Offset SRVs" },
    options: [
      { value: UNSET_TOKEN, label: "Auto (ON)" },
      { value: "0", label: "0 (Force element views)" },
    ],
  },
  LARP_SHADER_REPLACE: {
    label: { en: "Replacement Shaders", fr: "Shaders de remplacement" },
    options: [
      { value: UNSET_TOKEN, label: "Default (bin\\shader-replace)" },
      { value: "0", label: "0 (Disable)" },
    ],
  },
  LARP_RESOLUTION: {
    label: { en: "Output Resolution (CNF)", fr: "Résolution de sortie (CNF)" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "3840x2160", label: "3840x2160 (4K)" },
      { value: "3440x1440", label: "3440x1440 (Ultrawide)" },
      { value: "2560x1440", label: "2560x1440 (1440p)" },
      { value: "1920x1080", label: "1920x1080 (1080p)" },
      { value: "1664x936", label: "1664x936 (936p)" },
      { value: "1280x720", label: "1280x720 (720p)" },
    ],
  },
  LARP_FRAME_RATE: {
    label: { en: "Frame-Rate Cap (CNF)", fr: "Limite FPS (CNF)" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "30", label: "30 FPS" },
      { value: "40", label: "40 FPS" },
      { value: "60", label: "60 FPS" },
    ],
  },
  LARP_SHARPENING: {
    label: { en: "Upscaler Sharpening (CNF)", fr: "Netteté Upscaler (CNF)" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "off", label: "Off" },
      { value: "0.2", label: "0.2" },
      { value: "0.5", label: "0.5" },
      { value: "0.8", label: "0.8" },
      { value: "1", label: "1.0" },
    ],
  },
  LARP_FRAME_GENERATION: {
    label: { en: "Frame Generation (CNF)", fr: "Frame Generation (CNF)" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "off", label: "Off" },
      { value: "2x", label: "2x" },
      { value: "3x", label: "3x" },
      { value: "4x", label: "4x" },
    ],
  },
  LARP_FRAME_GENERATOR: {
    label: { en: "Frame Generator Backend (CNF)", fr: "Backend Frame Gen (CNF)" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "dlss", label: "NVIDIA DLSS FG" },
      { value: "fsr", label: "AMD FSR FG" },
    ],
  },
  LARP_REFLEX: {
    label: { en: "NVIDIA Reflex (CNF)", fr: "NVIDIA Reflex (CNF)" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "off", label: "Off" },
      { value: "on", label: "On" },
      { value: "boost", label: "Boost" },
    ],
  },
  LARP_TEXTURE_DETAIL: {
    label: { en: "Texture Detail / VRAM (CNF)", fr: "Détail Textures / VRAM (CNF)" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "full", label: "Full" },
      { value: "1 level down", label: "1 level down (VRAM)" },
      { value: "2 levels down", label: "2 levels down (8 GB)" },
    ],
  },
  LARP_DLSS_PRESET: {
    label: { en: "DLSS Preset (CNF)", fr: "Preset DLSS (CNF)" },
    options: [
      { value: UNSET_TOKEN, label: "Default (M)" },
      { value: "A", label: "A" },
      { value: "B", label: "B" },
      { value: "C", label: "C" },
      { value: "D", label: "D" },
      { value: "E", label: "E" },
      { value: "F", label: "F" },
      { value: "J", label: "J" },
      { value: "K", label: "K" },
      { value: "M", label: "M" },
    ],
  },
  LARP_BCPACK_OLD_BC7: {
    label: { en: "Legacy BC7 Texture Decode (A/B)", fr: "Ancien décodage BC7 (A/B)" },
    options: YES_NO_UNSET,
  },
  LARP_SKIP_BINK: {
    label: { en: "Skip Intro Bink Videos (CNF)", fr: "Passer les vidéos d'intro Bink (CNF)" },
    options: YES_NO_UNSET,
  },
  LARP_MVFG_OFF: {
    label: { en: "Disable Multi-Frame Gen (CNF)", fr: "Désactiver Multi-Frame Gen (CNF)" },
    options: YES_NO_UNSET,
  },
  LARP_LANGUAGE: {
    label: { en: "Game Language (CNF)", fr: "Langue du jeu (CNF)" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "english", label: "English" },
      { value: "french", label: "Français" },
      { value: "spanish", label: "Español" },
      { value: "german", label: "Deutsch" },
      { value: "italian", label: "Italiano" },
      { value: "portuguese", label: "Português" },
      { value: "polish", label: "Polski" },
      { value: "russian", label: "Русский" },
      { value: "japanese", label: "日本語" },
      { value: "korean", label: "한국어" },
      { value: "chinese", label: "中文" },
    ],
  },
  LARP_EXPOSURE: {
    label: { en: "Display Exposure EV (CNF)", fr: "Exposition affichage EV (CNF)" },
    options: [
      { value: UNSET_TOKEN, label: "Default (0)" },
      { value: "-1.0", label: "-1.0" },
      { value: "-0.5", label: "-0.5" },
      { value: "+0.5", label: "+0.5" },
      { value: "+1.0", label: "+1.0" },
      { value: "+1.5", label: "+1.5" },
      { value: "+2.0", label: "+2.0" },
    ],
  },
  LARP_HUD_PLACEMENT: {
    label: { en: "Ultrawide HUD Placement (CNF)", fr: "Placement HUD Ultrawide (CNF)" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "edges", label: "Screen edges" },
      { value: "16:9", label: "Centered 16:9" },
    ],
  },
  LARP_HUD_SCALE: {
    label: { en: "HUD Scale (CNF)", fr: "Échelle HUD (CNF)" },
    options: [
      { value: UNSET_TOKEN, label: "Default (1.0)" },
      { value: "0.85", label: "0.85" },
      { value: "0.9", label: "0.90" },
      { value: "1.0", label: "1.0" },
      { value: "1.1", label: "1.10" },
    ],
  },
  LARP_DSTORAGE_STAGING_MB: {
    label: { en: "DirectStorage Staging Buffer (MB)", fr: "Buffer staging DirectStorage (Mo)" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "64", label: "64 MB" },
      { value: "128", label: "128 MB" },
      { value: "256", label: "256 MB" },
      { value: "512", label: "512 MB" },
    ],
  },
  LARP_DSTORAGE_WORKERS: {
    label: { en: "DirectStorage Workers", fr: "Threads DirectStorage" },
    options: [
      { value: UNSET_TOKEN, label: "Auto" },
      { value: "2", label: "2" },
      { value: "4", label: "4" },
      { value: "6", label: "6" },
      { value: "8", label: "8" },
    ],
  },
  LARP_PERF_OVERLAY: {
    label: { en: "Performance Overlay (CNF)", fr: "Overlay performances (CNF)" },
    options: YES_NO_UNSET,
  },
  LARP_HOST_NAME: {
    label: { en: "Host Display Name (CNF)", fr: "Pseudo hôte (CNF)" },
    placeholder: "Player",
  },
  LARP_DISPLAY_REFRESH: {
    label: { en: "Display Refresh Rate (Hz)", fr: "Taux de rafraîchissement (Hz)" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "60", label: "60 Hz" },
      { value: "120", label: "120 Hz" },
      { value: "144", label: "144 Hz" },
      { value: "165", label: "165 Hz" },
      { value: "240", label: "240 Hz" },
    ],
  },
  LARP_HDR_MAX_NITS: {
    label: { en: "HDR Max Nits", fr: "Luminosité HDR max (Nits)" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "400", label: "400 nits" },
      { value: "600", label: "600 nits" },
      { value: "800", label: "800 nits" },
      { value: "1000", label: "1000 nits" },
      { value: "1200", label: "1200 nits" },
      { value: "1400", label: "1400 nits" },
    ],
  },
  LARP_HDR_PAPER_WHITE: {
    label: { en: "HDR Paper White Nits", fr: "Blanc papier HDR (Nits)" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "100", label: "100 nits" },
      { value: "150", label: "150 nits" },
      { value: "200", label: "200 nits" },
      { value: "250", label: "250 nits" },
      { value: "300", label: "300 nits" },
    ],
  },
  LARP_MOUSE_SENS: {
    label: { en: "Mouse Sensitivity (CNF)", fr: "Sensibilité souris (CNF)" },
    options: [
      { value: UNSET_TOKEN, label: "Default (1.0)" },
      { value: "0.5", label: "0.5" },
      { value: "0.75", label: "0.75" },
      { value: "1.0", label: "1.0" },
      { value: "1.25", label: "1.25" },
      { value: "1.5", label: "1.5" },
      { value: "2.0", label: "2.0" },
    ],
  },
  LARP_MOUSE_INVERT_Y: {
    label: { en: "Invert Mouse Y (CNF)", fr: "Inverser axe Y souris (CNF)" },
    options: YES_NO_UNSET,
  },
  LARP_MOUSE_CAMERA_SENS: {
    label: { en: "Direct Mouse Camera Sensitivity", fr: "Sensibilité caméra souris directe" },
    options: [
      { value: UNSET_TOKEN, label: "Default (1.0)" },
      { value: "0.5", label: "0.5" },
      { value: "0.75", label: "0.75" },
      { value: "1.0", label: "1.0" },
      { value: "1.5", label: "1.5" },
      { value: "2.0", label: "2.0" },
    ],
  },
  LARP_WHEEL_SCROLL_INVERT: {
    label: { en: "Invert Mouse Wheel Scroll", fr: "Inverser molette souris" },
    options: YES_NO_UNSET,
  },
  LARP_FAST_HEAP_TABLES: {
    label: { en: "Fast Heap Tables", fr: "Tables de tas rapides" },
    options: YES_NO_UNSET,
  },
  LARP_GUARD_HOT: {
    label: { en: "Hot Guard", fr: "Garde mémoire rapide" },
    options: YES_NO_UNSET,
  },
  LARP_PRELOAD_FLUSH_S: {
    label: { en: "Preload Flush Interval (s)", fr: "Intervalle flush préchargement (s)" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "5", label: "5 s" },
      { value: "10", label: "10 s" },
      { value: "30", label: "30 s" },
      { value: "60", label: "60 s" },
    ],
  },
  LARP_WORKER_STACK_MB: {
    label: { en: "Worker Stack Size (MB)", fr: "Pile threads workers (Mo)" },
    options: [
      { value: UNSET_TOKEN, label: "Default" },
      { value: "4", label: "4 MB" },
      { value: "8", label: "8 MB" },
      { value: "16", label: "16 MB" },
    ],
  },
  LARP_D3D12_DEBUG: {
    label: { en: "D3D12 Debug Layer", fr: "Couche debug D3D12" },
    options: YES_NO_UNSET,
  },
  LARP_STREAMLINE_LOG: {
    label: { en: "Streamline Log", fr: "Journal Streamline" },
    options: YES_NO_UNSET,
  },
  LARP_STREAMLINE_VERIFY: {
    label: { en: "Verify Streamline DLLs", fr: "Vérifier DLLs Streamline" },
    options: ON_UNSET,
  },
}

function findSettingSpec(key: string): VictorySettingSpec | undefined {
  const k = key.trim().toUpperCase()
  if (DARNER_ONLY_SPECS[k]) return DARNER_ONLY_SPECS[k]
  if (LARP_ONLY_SPECS[k]) return LARP_ONLY_SPECS[k]
  if (VICTORY_SETTING_SPECS[k]) return VICTORY_SETTING_SPECS[k]
  if (k.startsWith("DARNER_")) {
    return VICTORY_SETTING_SPECS[`VICTORY_${k.slice("DARNER_".length)}`]
  }
  if (k.startsWith("LARP_")) {
    return VICTORY_SETTING_SPECS[`VICTORY_${k.slice("LARP_".length)}`]
  }
  return undefined
}

const SUGGESTED_KEYS = [
  "VICTORY_MENU_DLSS",
  "VICTORY_MENU_FRAMEGEN",
  "VICTORY_MENU_FG_TYPE",
  "VICTORY_MNK",
  "VICTORY_FULLSCREEN",
  "VICTORY_MENU_FPS",
  "VICTORY_DLSS_PRESET",
  "VICTORY_WATER_LIGHT",
  "VICTORY_BVH_BUILDER",
]

const DARNER_SUGGESTED_KEYS = [
  "DARNER_MENU_DLSS",
  "DARNER_MENU_FRAMEGEN",
  "DARNER_REFLEX",
  "DARNER_ASPECT",
  "DARNER_FULLSCREEN",
  "DARNER_MENU_FPS",
  "DARNER_SKIP_START",
  "DARNER_NO_VIGNETTE",
  "DARNER_NO_LENS_FLARE",
  "DARNER_NO_DOF",
  "DARNER_UPDATE_CHECK",
]

const LARP_SUGGESTED_KEYS = [
  "LARP_RESOLUTION",
  "LARP_FRAME_RATE",
  "LARP_UPSCALER",
  "LARP_UPSCALER_SCALE",
  "LARP_FRAME_GENERATION",
  "LARP_FRAME_GENERATOR",
  "LARP_REFLEX",
  "LARP_TEXTURE_DETAIL",
  "LARP_CONTROLS",
  "LARP_PROMPTS",
  "LARP_DS_TRIGGERS",
  "LARP_KEYBOARD_DRIVING",
  "LARP_DISPLAY_MODE",
  "LARP_HDR",
  "LARP_FG_BACKEND",
  "LARP_FG_PACE_MADE",
  "LARP_PIPELINE_WAIT_MS",
  "LARP_MOUSE_CAMERA",
  "LARP_FIRST_PERSON",
  "LARP_FG_HUDLESS",
  "LARP_PRELOAD_THREADS",
  "LARP_DLSS_PRESET",
  "LARP_BCPACK_OLD_BC7",
  "LARP_SKIP_BINK",
  "LARP_MVFG_OFF",
  "LARP_LANGUAGE",
  "LARP_HUD_PLACEMENT",
  "LARP_PERF_OVERLAY",
  "LARP_DSTORAGE_STAGING_MB",
  "LARP_HOST_NAME",
  "LARP_HEAP_NONUNIFORM",
  "LARP_VIEW_HEAP",
  "LARP_HOST_MAX_WAVE",
  "LARP_CPU_CORES",
  "LARP_COMPILE_THREADS",
  "LARP_NVIDIA_SHADOW_REPLACE",
  "LARP_KEEP_DRAWN_PIPELINES",
  "LARP_ANTILAG2",
  "LARP_HEAP_FIRST_LANE",
  "LARP_NO_LIVE_QUADS",
  "LARP_FSR_AUTO_EXPOSURE",
  "LARP_KEPT_MIPS_MB",
  "LARP_AUDIO_LOCK",
  "LARP_CORES",
  "LARP_RADV_TRANSFER_QUEUE",
]

const DEFAULT_BINDINGS_INI = `# Edit while the game is closed, or save for your next launch.
# Multiple keys for one button are separated by commas. Mouse1 = left, Mouse2 = right.
# A-Z, 0-9, named keys below, or Windows virtual key codes such as 0xA2.
# Sensitivity is stick deflection per cursor pixel over an 8 ms polling interval.
Sensitivity = 0.135
MoveUp = W
MoveDown = S
MoveLeft = A
MoveRight = D
RT = Mouse1
LT = Mouse2
A = Shift, Enter
B = R, Backspace
X = Space
Y = F
LB = Tab
RB = Q
LS = Ctrl
RS = Mouse3
Menu = Esc
View = V
DpadUp = Up
DpadDown = Down
DpadLeft = Left
DpadRight = Right
`

const BINDING_PRESETS: { id: string; label: string; map: Record<string, string> }[] = [
  {
    id: "qwerty",
    label: "QWERTY (WASD)",
    map: {
      MoveUp: "W",
      MoveDown: "S",
      MoveLeft: "A",
      MoveRight: "D",
      LB: "Tab",
      RB: "Q",
      DpadUp: "Up",
      DpadDown: "Down",
      DpadLeft: "Left",
      DpadRight: "Right",
    },
  },
  {
    id: "azerty",
    label: "AZERTY (ZQSD)",
    map: {
      MoveUp: "Z",
      MoveDown: "S",
      MoveLeft: "Q",
      MoveRight: "D",
      LB: "Tab",
      RB: "A",
      DpadUp: "Up",
      DpadDown: "Down",
      DpadLeft: "Left",
      DpadRight: "Right",
    },
  },
  {
    id: "arrows",
    label: "Flèches / Arrows",
    map: {
      MoveUp: "Up",
      MoveDown: "Down",
      MoveLeft: "Left",
      MoveRight: "Right",
      LB: "Tab",
      RB: "E",
      DpadUp: "I",
      DpadDown: "K",
      DpadLeft: "J",
      DpadRight: "L",
    },
  },
]

const QUICK_MOUSE_KEYS = ["Mouse1", "Mouse2", "Mouse3", "WheelUp", "WheelDown", "Shift", "Space", "Ctrl"]

const BINDING_LABELS: Record<string, { en: string; fr: string }> = {
  MoveUp: { en: "Move forward", fr: "Avancer" },
  MoveDown: { en: "Move backward", fr: "Reculer" },
  MoveLeft: { en: "Move left", fr: "Gauche" },
  MoveRight: { en: "Move right", fr: "Droite" },
  RT: { en: "Shoot / Accelerate (RT)", fr: "Tirer / Accélérer (RT)" },
  LT: { en: "Aim / Brake (LT)", fr: "Viser / Freiner (LT)" },
  A: { en: "Sprint / Confirm (A)", fr: "Sprinter / Confirmer (A)" },
  B: { en: "Reload / Back (B)", fr: "Recharger / Retour (B)" },
  X: { en: "Jump / Cover (X)", fr: "Sauter / Couvert (X)" },
  Y: { en: "Enter / Exit vehicle (Y)", fr: "Entrer / Sortir véhicule (Y)" },
  LB: { en: "Weapon wheel (LB)", fr: "Roue d'armes (LB)" },
  RB: { en: "Cover / Handbrake (RB)", fr: "Frein à main / Couvert (RB)" },
  LS: { en: "Crouch / Stealth (L3)", fr: "S'accroupir / Discrétion (L3)" },
  RS: { en: "Look behind / Special (R3)", fr: "Regarder derrière (R3)" },
  Menu: { en: "Pause Menu", fr: "Menu Pause" },
  View: { en: "Camera / View", fr: "Caméra / Vue" },
  DpadUp: { en: "Phone / D-pad Up", fr: "Téléphone / Croix Haut" },
  DpadDown: { en: "D-pad Down", fr: "Croix Bas" },
  DpadLeft: { en: "D-pad Left", fr: "Croix Gauche" },
  DpadRight: { en: "D-pad Right", fr: "Croix Droite" },
}

function parseIniEntries(text: string): ParsedSettingLine[] {
  const out: ParsedSettingLine[] = []
  text.split("\n").forEach((raw, lineIndex) => {
    const trimmed = raw.trim()
    if (!trimmed || trimmed.startsWith("#")) return
    const eq = raw.indexOf("=")
    if (eq <= 0) return
    out.push({
      lineIndex,
      key: raw.slice(0, eq).trim(),
      value: raw.slice(eq + 1).trim(),
    })
  })
  return out
}

function setLineValue(text: string, lineIndex: number, key: string, value: string, spaced = false): string {
  const lines = text ? text.split("\n") : []
  lines[lineIndex] = spaced ? `${key} = ${value}` : `${key}=${value}`
  return lines.join("\n")
}

function removeLineAt(text: string, lineIndex: number): string {
  const lines = text.split("\n")
  lines.splice(lineIndex, 1)
  return lines.join("\n")
}

function upsertKey(text: string, key: string, value: string, spaced = false): string {
  const cleanKey = key.trim()
  if (!cleanKey) return text
  const lines = text.trim() ? text.replace(/\n+$/, "").split("\n") : []
  const idx = lines.findIndex((l) => {
    const t = l.trim()
    const eq = t.indexOf("=")
    return eq > 0 && t.slice(0, eq).trim().toLowerCase() === cleanKey.toLowerCase()
  })
  const formatted = spaced ? `${cleanKey} = ${value}` : `${cleanKey}=${value}`
  if (idx >= 0) lines[idx] = formatted
  else lines.push(formatted)
  return `${lines.join("\n")}\n`
}

function mapBrowserKey(e: KeyboardEvent): string | null {
  if (e.key === "Escape") return null
  if (e.key === " ") return "Space"
  if (e.key === "Control") return "Ctrl"
  if (e.key === "Shift") return "Shift"
  if (e.key === "Alt") return "Alt"
  if (e.key === "ArrowUp") return "Up"
  if (e.key === "ArrowDown") return "Down"
  if (e.key === "ArrowLeft") return "Left"
  if (e.key === "ArrowRight") return "Right"
  if (e.key === "Enter" || e.key === "Tab" || e.key === "Backspace") return e.key
  if (e.key.length === 1) return e.key.toUpperCase()
  return e.key
}

export function BuildView() {
  const snap = useStore((s) => s.snap)!
  const screenshot = useStore((s) => s.screenshot)
  const { lang, t } = useT()
  const busy = snap.job.running
  const selected = useMemo(
    () => snap.list.items.find((p) => p.repo === snap.selected) ?? snap.custom.find((p) => p.repo === snap.selected) ?? null,
    [snap.custom, snap.list.items, snap.selected],
  )

  const [tab, setTab] = useState<BuildTab>("settings")
  const [view, setView] = useState<VictoryHomeView | null>(null)
  const [loading, setLoading] = useState(true)
  const [draftSettings, setDraftSettings] = useState("")
  const [draftBindings, setDraftBindings] = useState("")
  const [rawMode, setRawMode] = useState(false)
  const [rawBindings, setRawBindings] = useState(false)
  const [newKey, setNewKey] = useState("")
  const [newVal, setNewVal] = useState("")
  const [savingSettings, setSavingSettings] = useState(false)
  const [savingBindings, setSavingBindings] = useState(false)
  const [capturingBind, setCapturingBind] = useState<number | null>(null)
  const [armedReset, setArmedReset] = useState(false)
  const [armedCache, setArmedCache] = useState(false)
  const [checkpointName, setCheckpointName] = useState<string | null>(null)
  const [catalog, setCatalog] = useState<CatalogView | null>(null)
  const [modQuery, setModQuery] = useState("")
  const [modFilter, setModFilter] = useState<"all" | "launchervi" | "gradeA" | "tool" | "menu">("all")
  const [installingFw, setInstallingFw] = useState<string | null>(null)
  const [installingMod, setInstallingMod] = useState<string | null>(null)
  const modsView = snap.settings.mods
  const activeRuntime =
    selected?.is_larp || selected?.engine === "larp"
      ? "larp"
      : selected?.is_darner || selected?.engine === "darner"
        ? "darner"
        : "victory"
  const activeRuntimeMods = useMemo(
    () => modsView?.runtimes?.find((r) => r.id === activeRuntime) ?? null,
    [modsView?.runtimes, activeRuntime],
  )
  const activeModsFolder = activeRuntimeMods?.folder ?? modsView?.folder ?? ""
  const activeModItems = activeRuntimeMods?.items ?? modsView?.items ?? []

  const launcherviMods = useMemo(
    () => (catalog?.mods ?? []).filter((m) => m.catalog === "launchervi"),
    [catalog?.mods],
  )

  const filteredMods = useMemo(() => {
    const list = catalog?.mods ?? []
    const q = modQuery.trim().toLowerCase()
    return list.filter((m) => {
      if (modFilter === "launchervi" && m.catalog !== "launchervi") return false
      if (modFilter === "gradeA" && m.grade !== "A") return false
      if (modFilter === "tool" && m.kind !== "tool" && m.kind !== "utility") return false
      if (modFilter === "menu" && m.kind !== "menu" && m.kind !== "framework" && m.kind !== "script") return false
      if (!q) return true
      return (
        m.name.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.authors.some((a) => a.name.toLowerCase().includes(q))
      )
    })
  }, [catalog?.mods, modFilter, modQuery])

  const loadCatalog = useCallback(async (refreshCatalog: boolean) => {
    try {
      const next = await act<CatalogView>({ type: "mod_catalog", refresh: refreshCatalog })
      setCatalog(next)
    } catch (e) {
      toast.error(String(e))
    }
  }, [])

  const addModDll = useCallback(async () => {
    const path = await pickFile(t.modsAddDll, [{ name: "DLL", extensions: ["dll"] }])
    if (!path) return
    await run({ type: "mod_add", path, runtime: activeRuntime })
  }, [t.modsAddDll, activeRuntime])

  useEffect(() => {
    if (tab === "mods") void loadCatalog(false)
  }, [tab, loadCatalog])

  useEffect(() => {
    if (tab !== "mods" || !catalog?.fetching) return
    const id = window.setTimeout(() => void loadCatalog(false), 500)
    return () => window.clearTimeout(id)
  }, [tab, catalog?.fetching, loadCatalog])

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const next = await act<VictoryHomeView>({ type: "inspect_victory_home" })
      setView(next)
      setDraftSettings(next.settings_text)
      setDraftBindings(next.bindings_text)
    } catch (e) {
      toast.error(String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh, snap.job.running, snap.selected])

  const entries = useMemo(() => parseIniEntries(draftSettings), [draftSettings])
  const bindingEntries = useMemo(() => parseIniEntries(draftBindings), [draftBindings])
  const sensitivityEntry = useMemo(
    () => bindingEntries.find((e) => e.key.toLowerCase() === "sensitivity") ?? null,
    [bindingEntries],
  )
  const keyBindingEntries = useMemo(
    () => bindingEntries.filter((e) => e.key.toLowerCase() !== "sensitivity"),
    [bindingEntries],
  )
  const mnkEnabled = useMemo(
    () => entries.some((e) => e.key === "VICTORY_MNK" && e.value === "1"),
    [entries],
  )
  const dirty = view ? draftSettings !== view.settings_text : false
  const dirtyBindings = view ? draftBindings !== view.bindings_text : false
  const sortedFolders = useMemo(
    () => [...(view?.folders ?? [])].sort((a, b) => b.size - a.size || a.id.localeCompare(b.id)),
    [view?.folders],
  )

  useEffect(() => {
    if (capturingBind == null) return
    const target = keyBindingEntries.find((e) => e.lineIndex === capturingBind)
    if (!target) {
      setCapturingBind(null)
      return
    }
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.key === "Escape") {
        setCapturingBind(null)
        return
      }
      const mapped = mapBrowserKey(e)
      if (mapped) {
        setDraftBindings((cur) => setLineValue(cur, target.lineIndex, target.key, mapped, true))
      }
      setCapturingBind(null)
    }
    const onMouse = (e: MouseEvent) => {
      const btn = e.button === 0 ? "Mouse1" : e.button === 2 ? "Mouse2" : e.button === 1 ? "Mouse3" : null
      if (!btn) return
      e.preventDefault()
      e.stopPropagation()
      setDraftBindings((cur) => setLineValue(cur, target.lineIndex, target.key, btn, true))
      setCapturingBind(null)
    }
    const onCtx = (e: MouseEvent) => e.preventDefault()
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY === 0) return
      e.preventDefault()
      e.stopPropagation()
      const key = e.deltaY < 0 ? "WheelUp" : "WheelDown"
      setDraftBindings((cur) => setLineValue(cur, target.lineIndex, target.key, key, true))
      setCapturingBind(null)
    }
    window.addEventListener("keydown", onKey, true)
    const timer = window.setTimeout(() => {
      window.addEventListener("mousedown", onMouse, true)
      window.addEventListener("contextmenu", onCtx, true)
      window.addEventListener("wheel", onWheel, { capture: true, passive: false })
    }, 0)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("keydown", onKey, true)
      window.removeEventListener("mousedown", onMouse, true)
      window.removeEventListener("contextmenu", onCtx, true)
      window.removeEventListener("wheel", onWheel, true)
    }
  }, [capturingBind, keyBindingEntries])

  const saveSettings = async (overrideText?: string) => {
    setSavingSettings(true)
    const res = await run({ type: "save_victory_settings", text: overrideText ?? draftSettings }, t.savedToast)
    setSavingSettings(false)
    if (res !== undefined) void refresh()
  }

  const toggleMnk = async (next: boolean) => {
    const updated = upsertKey(draftSettings, "VICTORY_MNK", next ? "1" : "0")
    setDraftSettings(updated)
    await saveSettings(updated)
  }

  const saveBindings = async (overrideText?: string) => {
    setSavingBindings(true)
    const res = await run({ type: "save_victory_bindings", text: overrideText ?? draftBindings }, t.savedToast)
    setSavingBindings(false)
    if (res !== undefined) void refresh()
  }

  const applyBindingPreset = (map: Record<string, string>) => {
    setDraftBindings((cur) => {
      let next = cur.trim() ? cur : DEFAULT_BINDINGS_INI
      for (const [key, val] of Object.entries(map)) {
        next = upsertKey(next, key, val, true)
      }
      return next
    })
  }

  const resetSettings = async () => {
    if (!armedReset) {
      setArmedReset(true)
      return
    }
    setArmedReset(false)
    const res = await run({ type: "reset_victory_settings" }, t.resetVictorySettingsDone)
    if (res !== undefined) void refresh()
  }

  const clearCache = async () => {
    if (!armedCache) {
      setArmedCache(true)
      return
    }
    setArmedCache(false)
    const res = await run({ type: "clear_victory_cache" }, t.confirmClearVictoryCacheBtn)
    if (res !== undefined) void refresh()
  }

  const openVictoryFolder = (id: string) => {
    const what =
      id === "data"
        ? "victory_data"
        : id === "cache"
          ? "victory_cache"
          : id === "logs"
            ? "victory_logs"
            : "victory_home"
    void run({ type: "open", what })
  }

  const isDarnerSettings = Boolean(view?.settings_path.toLowerCase().endsWith("darner-settings.txt"))
  const isLarpSettings = Boolean(view?.settings_path.toLowerCase().endsWith("settings.ini"))
  const settingsFileName = isDarnerSettings ? "darner-settings.txt" : isLarpSettings ? "settings.ini" : "victory-settings.txt"
  const openHomeLabel = isDarnerSettings
    ? (lang === "fr" ? "Ouvrir le dossier Darner" : "Open Darner folder")
    : isLarpSettings
      ? (lang === "fr" ? "Ouvrir le dossier Larp" : "Open Larp folder")
      : t.openVictoryHome
  const newKeySpec = findSettingSpec(newKey)
  const knownKeys = useMemo(() => {
    const base = Object.keys(VICTORY_SETTING_SPECS).map((k) =>
      isDarnerSettings ? `DARNER_${k.slice("VICTORY_".length)}` : isLarpSettings ? `LARP_${k.slice("VICTORY_".length)}` : k,
    )
    const extra = isDarnerSettings
      ? Object.keys(DARNER_ONLY_SPECS)
      : isLarpSettings
        ? Object.keys(LARP_ONLY_SPECS)
        : []
    return Array.from(new Set([...extra, ...base]))
  }, [isDarnerSettings, isLarpSettings])

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[1360px] space-y-6 px-8 py-6 pb-14">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
          <div>
            <p className="text-caption font-semibold tracking-[0.04em] text-accent-fg uppercase">{t.buildViewEyebrow}</p>
            <h1 className="mt-1 flex flex-wrap items-center gap-2.5 font-display text-page font-bold tracking-[-0.02em] text-fg">
              <span>{t.buildViewTitle}</span>
              {selected && !screenshot && (
                <span className="rounded-full border border-line bg-fill-2 px-2.5 py-0.5 text-caption font-medium text-fg-2">
                  {selected.name}
                </span>
              )}
            </h1>
            <p className="mt-0.5 font-mono text-caption text-fg-3" data-selectable>
              {screenshot ? t.hiddenInScreenshot : view?.root ?? "%LOCALAPPDATA%\\victory"}
              {view ? ` · ${formatBytes(view.total_bytes)}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" disabled={loading} onClick={() => void refresh()}>
              {loading ? <Spinner /> : <RefreshCw />} {t.refreshRuntime}
            </Button>
            {!screenshot && (
              <Button size="sm" variant="secondary" onClick={() => void run({ type: "open", what: "victory_home" })}>
                <FolderOpen /> {openHomeLabel}
              </Button>
            )}
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="Build & Victory sections"
            size="sm"
            value={tab}
            options={[
              { value: "settings", label: settingsFileName },
              { value: "bindings", label: t.buildTabBindings },
              { value: "saves", label: `${t.buildTabSaves} (${view?.save_slots.length ?? 0})` },
              { value: "data", label: t.buildTabData },
              { value: "logs", label: `${t.buildTabLogs} (${view?.logs.length ?? 0})` },
              { value: "mods", label: `${t.buildTabMods} (${activeModItems.length})` },
            ]}
            onChange={(v) => setTab(v)}
          />
        </div>

        {!view && loading ? (
          <div className="flex items-center gap-2 py-8 text-secondary text-fg-3">
            <Spinner /> {t.scanning}
          </div>
        ) : view && !view.exists && tab !== "settings" && tab !== "bindings" && tab !== "mods" ? (
          <div className="rounded-2xl border border-line bg-fill-1 p-8 text-center text-body text-fg-3">
            {lang === "fr"
              ? `Le dossier ${view.root} n'existe pas encore. Lance d'abord ce build.`
              : `Folder ${view.root} does not exist yet. Launch this build first.`}
          </div>
        ) : tab === "settings" ? (
          <div className="space-y-5">
            <section className="space-y-4 rounded-2xl border border-line bg-fill-1 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="flex items-center gap-2 text-body font-semibold text-fg">
                    <Settings className="size-4 text-accent-fg" /> {isDarnerSettings ? "darner-settings.txt" : isLarpSettings ? "settings.ini" : "victory-settings.txt"}
                  </span>
                  <p className="mt-0.5 font-mono text-caption text-fg-3" data-selectable>
                    {screenshot ? t.hiddenInScreenshot : view?.settings_path}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setRawMode((v) => !v)}>
                    {rawMode ? <Eye /> : <Code2 />} {rawMode ? t.structuredModeLabel : t.rawModeLabel}
                  </Button>
                  {view?.settings_exists && (
                    <Button size="sm" variant="ghost" disabled={busy || savingSettings} onClick={() => void resetSettings()}>
                      <RotateCcw /> {armedReset ? t.resetSettingsArmedBtn : t.resetVictorySettings}
                    </Button>
                  )}
                  <Button size="sm" variant="primary" disabled={!dirty || savingSettings} onClick={() => void saveSettings()}>
                    {savingSettings ? <Spinner className="text-white" /> : <Save />} {t.saveBtn}
                  </Button>
                </div>
              </div>

              {rawMode ? (
                <Textarea
                  value={draftSettings}
                  onChange={(e) => {
                    setDraftSettings(e.target.value)
                    setArmedReset(false)
                  }}
                  rows={11}
                  placeholder="VICTORY_MENU_DLSS=performance"
                  className="font-mono text-caption leading-relaxed"
                />
              ) : (
                <div className="space-y-3">
                  {entries.length === 0 ? (
                    <p className="rounded-xl border border-line bg-fill-1 px-4 py-5 text-center text-caption text-fg-3">
                      {view?.settings_exists
                        ? "(empty)"
                        : view?.exists
                          ? `${settingsFileName} introuvable dans ${view.root}`
                          : lang === "fr"
                            ? `Le dossier ${view?.root ?? "%LOCALAPPDATA%\\victory"} n'existe pas encore. Lance d'abord ce build.`
                            : `Folder ${view?.root ?? "%LOCALAPPDATA%\\victory"} does not exist yet. Launch this build first.`}
                    </p>
                  ) : (
                    <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-fill-1">
                      {entries.map((entry) => {
                        const spec = findSettingSpec(entry.key)
                        const selectToken = toSelectVal(entry.value)
                        const opts = spec?.options
                        const hasMatchingOption = opts?.some((o) => o.value === selectToken) ?? false
                        const selectOptions = opts?.length
                          ? hasMatchingOption
                            ? opts
                            : [...opts, { value: selectToken, label: entry.value || "OFF" }]
                          : null
                        const isBool = !spec && (entry.value === "0" || entry.value === "1")
                        return (
                          <div key={`${entry.lineIndex}-${entry.key}`} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                            <div className="min-w-[240px] flex-1">
                              {spec && <p className="text-secondary font-medium text-fg">{spec.label[lang]}</p>}
                              <p className="font-mono text-caption text-fg-3" data-selectable>
                                {entry.key}
                              </p>
                            </div>
                            {selectOptions ? (
                              <Select
                                label={entry.key}
                                value={selectToken}
                                options={selectOptions}
                                onChange={(v) =>
                                  setDraftSettings((cur) => setLineValue(cur, entry.lineIndex, entry.key, fromSelectVal(v)))
                                }
                                className="h-8 min-w-[200px]"
                              />
                            ) : (
                              <>
                                <Input
                                  value={entry.value}
                                  onChange={(e) => setDraftSettings((cur) => setLineValue(cur, entry.lineIndex, entry.key, e.target.value))}
                                  placeholder={t.settingValuePlaceholder}
                                  className="h-8 min-w-[160px] max-w-[260px] font-mono text-caption"
                                />
                                {isBool && (
                                  <Switch
                                    checked={entry.value === "1"}
                                    onCheckedChange={(b) => setDraftSettings((cur) => setLineValue(cur, entry.lineIndex, entry.key, b ? "1" : "0"))}
                                    aria-label={entry.key}
                                  />
                                )}
                              </>
                            )}
                            <Button
                              size="icon-sm"
                              variant="ghost"
                              aria-label={entry.key}
                              onClick={() => setDraftSettings((cur) => removeLineAt(cur, entry.lineIndex))}
                            >
                              <Trash2 className="text-bad" />
                            </Button>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      if (!newKey.trim()) return
                      setDraftSettings((cur) => upsertKey(cur, newKey.toUpperCase(), newVal.trim()))
                      setNewKey("")
                      setNewVal("")
                    }}
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-fill-1 p-3"
                  >
                    <Select
                      label="Known settings"
                      value={knownKeys.includes(newKey.trim().toUpperCase()) ? newKey.trim().toUpperCase() : "__custom"}
                      options={[
                        { value: "__custom", label: isDarnerSettings ? "Choisir un paramètre Darner…" : isLarpSettings ? "Choisir un paramètre CNF / Larp…" : "Choisir un paramètre…" },
                        ...knownKeys.map((k) => {
                          const s = findSettingSpec(k)
                          return { value: k, label: s ? `${s.label[lang]} (${k})` : k }
                        }),
                      ]}
                        onChange={(k) => {
                        if (k === "__custom") return
                        setNewKey(k)
                        const spec = findSettingSpec(k)
                        if (spec?.options?.length) setNewVal(fromSelectVal(spec.options[0].value))
                        else setNewVal("")
                      }}
                      className="h-8 min-w-[220px] flex-1"
                    />
                    <Input
                      value={newKey}
                      onChange={(e) => {
                        const next = e.target.value
                        setNewKey(next)
                        const spec = findSettingSpec(next)
                        if (spec?.options?.length) setNewVal(fromSelectVal(spec.options[0].value))
                      }}
                      placeholder={t.settingKeyPlaceholder}
                      className="h-8 min-w-[180px] flex-1 font-mono text-caption"
                    />
                    {newKeySpec?.options?.length ? (
                      <Select
                        label="New setting value"
                        value={toSelectVal(newVal)}
                        options={newKeySpec.options}
                        onChange={(v) => setNewVal(fromSelectVal(v))}
                        className="h-8 min-w-[180px] flex-1"
                      />
                    ) : (
                      <Input
                        value={newVal}
                        onChange={(e) => setNewVal(e.target.value)}
                        placeholder={newKeySpec?.placeholder ?? t.settingValuePlaceholder}
                        className="h-8 min-w-[140px] flex-1 font-mono text-caption"
                      />
                    )}
                    <Button type="submit" size="sm" variant="secondary" disabled={!newKey.trim()}>
                      <Plus /> {t.addSettingKeyBtn}
                    </Button>
                  </form>

                  <div className="flex flex-wrap gap-1.5">
                    {(isDarnerSettings ? DARNER_SUGGESTED_KEYS : isLarpSettings ? LARP_SUGGESTED_KEYS : SUGGESTED_KEYS).map((k) => {
                      const spec = findSettingSpec(k)
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => {
                            setNewKey(k)
                            if (spec?.options?.length) setNewVal(fromSelectVal(spec.options[0].value))
                            else setNewVal("")
                          }}
                          className="cursor-pointer rounded-md border border-line bg-fill-1 px-2 py-1 font-mono text-[11px] text-fg-3 transition-colors hover:border-line-2 hover:bg-fill-2 hover:text-fg"
                        >
                          + {spec ? spec.label[lang] : k}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </section>

            {view?.game_settings_path && !screenshot && (
              <section className="space-y-3 rounded-2xl border border-line bg-fill-1 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-body font-semibold text-fg">{t.gameSettingsXmlTitle}</span>
                    <p className="font-mono text-caption text-fg-3" data-selectable>
                      {view.game_settings_path}
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => void run({ type: "open", what: "victory_data" })}>
                    <FolderOpen /> {t.openFolder}
                  </Button>
                </div>
                {view.game_settings_text && (
                  <pre className="max-h-48 overflow-auto rounded-xl border border-line bg-black/40 p-3 font-mono text-[11.5px] leading-5 whitespace-pre-wrap text-fg-2" data-selectable>
                    {view.game_settings_text}
                  </pre>
                )}
              </section>
            )}
          </div>
        ) : tab === "bindings" ? (
          <section className="space-y-4 rounded-2xl border border-line bg-fill-1 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="flex items-center gap-2 text-body font-semibold text-fg">
                  <Keyboard className="size-4 text-accent-fg" /> bindings.ini
                </span>
                <p className="mt-0.5 font-mono text-caption text-fg-3" data-selectable>
                  {screenshot ? t.hiddenInScreenshot : view?.bindings_path}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="ghost" onClick={() => setRawBindings((v) => !v)}>
                  {rawBindings ? <Eye /> : <Code2 />} {rawBindings ? t.structuredModeLabel : t.rawModeLabel}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={savingBindings}
                  onClick={() => setDraftBindings(DEFAULT_BINDINGS_INI)}
                >
                  <RotateCcw /> {lang === "fr" ? "Valeurs par défaut" : "Reset defaults"}
                </Button>
                <Button size="sm" variant="primary" disabled={!dirtyBindings || savingBindings} onClick={() => void saveBindings()}>
                  {savingBindings ? <Spinner className="text-white" /> : <Save />} {t.saveBtn}
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-fill-1 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-body font-medium text-fg">
                  {lang === "fr" ? "Mode Clavier & Souris (VICTORY_MNK)" : "Mouse and Keyboard (VICTORY_MNK)"}
                </p>
                <p className="text-caption text-fg-3">
                  {lang === "fr"
                    ? "Doit être activé pour que victory.exe crée et utilise bindings.ini (désactive la manette tant qu'il est actif)."
                    : "Must be ON for victory.exe to create and use bindings.ini (disables controller while active)."}
                </p>
              </div>
              <Switch
                checked={mnkEnabled}
                disabled={savingSettings}
                onCheckedChange={(v) => void toggleMnk(v)}
                aria-label="VICTORY_MNK"
              />
            </div>

            {!view?.bindings_exists && !draftBindings.trim() ? (
              <div className="space-y-3 rounded-xl border border-line bg-fill-1 px-5 py-6 text-center">
                <p className="text-body text-fg-2">
                  {lang === "fr"
                    ? "bindings.ini n'existe pas encore. Active Clavier & Souris et lance le jeu, ou crée-le directement ici avec un preset."
                    : "bindings.ini does not exist yet. Turn on Mouse & Keyboard and launch the game, or create it here with a preset."}
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {BINDING_PRESETS.slice(0, 2).map((preset) => (
                    <Button
                      key={preset.id}
                      size="sm"
                      variant="primary"
                      disabled={savingBindings}
                      onClick={() => {
                        let next = DEFAULT_BINDINGS_INI
                        for (const [k, v] of Object.entries(preset.map)) next = upsertKey(next, k, v, true)
                        setDraftBindings(next)
                        void saveBindings(next)
                      }}
                    >
                      <Plus /> {preset.label}
                    </Button>
                  ))}
                </div>
              </div>
            ) : rawBindings ? (
              <Textarea
                value={draftBindings}
                onChange={(e) => setDraftBindings(e.target.value)}
                rows={16}
                className="font-mono text-caption leading-relaxed"
              />
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-fill-1 px-4 py-3">
                  <div>
                    <p className="text-secondary font-medium text-fg">
                      {lang === "fr" ? "Presets rapides" : "Quick presets"}
                    </p>
                    <p className="text-caption text-fg-3">
                      {lang === "fr"
                        ? "Applique immédiatement la disposition (garde ta sensibilité) puis clique sur Enregistrer."
                        : "Applies layout right away (keeps sensitivity), then click Save."}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {BINDING_PRESETS.map((preset) => (
                      <Button key={preset.id} size="sm" variant="secondary" onClick={() => applyBindingPreset(preset.map)}>
                        {preset.label}
                      </Button>
                    ))}
                  </div>
                </div>

                {sensitivityEntry && (
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-fill-1 px-4 py-3">
                    <div className="min-w-[200px]">
                      <p className="text-body font-medium text-fg">
                        {lang === "fr" ? "Sensibilité souris" : "Mouse sensitivity"}
                      </p>
                      <p className="text-caption text-fg-3">Sensitivity (0.02 – 0.60, {lang === "fr" ? "défaut" : "default"} 0.135)</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={0.02}
                        max={0.6}
                        step={0.005}
                        value={Number.parseFloat(sensitivityEntry.value) || 0.135}
                        onChange={(e) =>
                          setDraftBindings((cur) => setLineValue(cur, sensitivityEntry.lineIndex, sensitivityEntry.key, e.target.value, true))
                        }
                        className="w-40 accent-cyan-400"
                      />
                      <Input
                        value={sensitivityEntry.value}
                        onChange={(e) =>
                          setDraftBindings((cur) => setLineValue(cur, sensitivityEntry.lineIndex, sensitivityEntry.key, e.target.value, true))
                        }
                        className="h-8 w-24 font-mono text-caption"
                      />
                    </div>
                  </div>
                )}

                {capturingBind != null && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent/40 bg-accent-soft px-4 py-2.5 text-caption text-accent-fg">
                    <span>
                      {lang === "fr"
                        ? "Appuie sur une touche du clavier ou un bouton de souris (Échap pour annuler)…"
                        : "Press any keyboard key or mouse button (Esc to cancel)…"}
                    </span>
                    <Button size="sm" variant="ghost" onClick={() => setCapturingBind(null)}>
                      {t.cancelBtn}
                    </Button>
                  </div>
                )}

                <div className="grid gap-2 md:grid-cols-2">
                  {keyBindingEntries.map((entry) => {
                    const label = BINDING_LABELS[entry.key]?.[lang] ?? entry.key
                    const listening = capturingBind === entry.lineIndex
                    return (
                      <div key={`${entry.lineIndex}-${entry.key}`} className="space-y-1.5 rounded-xl border border-line bg-fill-1 px-3.5 py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-secondary font-medium text-fg">{label}</p>
                            <p className="font-mono text-[11px] text-fg-4">{entry.key}</p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <Input
                              value={entry.value}
                              onChange={(e) =>
                                setDraftBindings((cur) => setLineValue(cur, entry.lineIndex, entry.key, e.target.value, true))
                              }
                              className="h-8 w-32 font-mono text-caption"
                            />
                            <Button
                              size="sm"
                              variant={listening ? "primary" : "secondary"}
                              onClick={() => setCapturingBind(listening ? null : entry.lineIndex)}
                            >
                              {listening ? (lang === "fr" ? "Appuie…" : "Press…") : lang === "fr" ? "Définir" : "Bind"}
                            </Button>
                          </div>
                        </div>
                        {listening && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {QUICK_MOUSE_KEYS.map((k) => (
                              <button
                                key={k}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault()
                                  e.stopPropagation()
                                  setDraftBindings((cur) => setLineValue(cur, entry.lineIndex, entry.key, k, true))
                                  setCapturingBind(null)
                                }}
                                className="cursor-pointer rounded border border-line bg-fill-2 px-1.5 py-0.5 font-mono text-[10px] text-fg-2 hover:bg-fill-3 hover:text-fg"
                              >
                                {k}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </section>
        ) : tab === "saves" ? (
          <section className="space-y-4 rounded-2xl border border-line bg-fill-1 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="flex items-center gap-2 text-body font-semibold text-fg">
                  <Bookmark className="size-4 text-accent-fg" /> {t.buildTabSaves}
                </span>
                <p className="mt-0.5 font-mono text-caption text-fg-3" data-selectable>
                  {screenshot ? t.hiddenInScreenshot : view?.saves_dir ?? "%LOCALAPPDATA%\\victory\\data\\7952987A\\saves"}
                </p>
              </div>
              {!screenshot && (
                <div className="flex flex-wrap gap-2">
                  {view?.saves_dir && (
                    <>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setCheckpointName((cur) => (cur == null ? "" : null))}
                      >
                        <Bookmark /> {t.saveCheckpointHereBtn}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          const path = await saveFile("Export Victory saves", "Victory-Saves.zip", [{ name: "ZIP archive", extensions: ["zip"] }])
                          if (path && view.saves_dir) void run({ type: "export_save", source: view.saves_dir, path }, t.savedToast)
                        }}
                      >
                        <Download /> {t.export}
                      </Button>
                    </>
                  )}
                  <Button size="sm" variant="primary" onClick={() => void run({ type: "open", what: "victory_saves" })}>
                    <FolderOpen /> {t.openFolder}
                  </Button>
                </div>
              )}
            </div>

            {checkpointName != null && view?.saves_dir && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (!checkpointName.trim()) return
                  const ok = await run({ type: "checkpoint", name: checkpointName, source: view.saves_dir! }, t.savedToast)
                  if (ok !== undefined) setCheckpointName(null)
                }}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-fill-1 p-3"
              >
                <Input
                  autoFocus
                  value={checkpointName}
                  onChange={(e) => setCheckpointName(e.target.value)}
                  placeholder={t.checkpointNameShortPlaceholder}
                  className="h-8 min-w-[220px] flex-1 text-secondary"
                />
                <Button type="submit" size="sm" variant="primary" disabled={!checkpointName.trim()}>
                  <Check /> {t.saveBtn}
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setCheckpointName(null)}>
                  {t.cancelBtn}
                </Button>
              </form>
            )}

            {!view || view.save_slots.length === 0 ? (
              <p className="py-6 text-center text-body text-fg-3">{t.noBuildSaves}</p>
            ) : (
              <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-fill-1">
                {view.save_slots.map((slot, i) => (
                  <div key={slot.path} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-body font-medium text-fg">
                          {screenshot ? `Save slot ${String(i + 1).padStart(2, "0")}` : formatSaveSlotTitle(slot, lang)}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase",
                            slot.kind === "autosave"
                              ? "bg-accent-soft text-accent-fg"
                              : slot.kind === "slot"
                                ? "bg-ok/15 text-ok"
                                : "bg-fill-3 text-fg-3",
                          )}
                        >
                          {slot.kind}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate font-mono text-caption text-fg-3" data-selectable>
                        {screenshot ? t.hiddenInScreenshot : slot.path}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-caption text-fg-2 tabular-nums">
                        {[slot.modified_text, formatBytes(slot.size)].filter(Boolean).join(" · ")}
                      </span>
                      {!screenshot && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void run({ type: "open", what: "save_slot", repo: slot.path })}
                        >
                          <FolderOpen /> {t.openFolder}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : tab === "data" ? (
          <section className="space-y-4 rounded-2xl border border-line bg-fill-1 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="flex items-center gap-2 text-body font-semibold text-fg">
                  <HardDrive className="size-4 text-accent-fg" /> {t.buildTabData}
                </span>
                <p className="mt-0.5 text-caption text-fg-3">{t.clearVictoryCacheHint}</p>
              </div>
              <Button
                size="sm"
                variant={armedCache ? "danger" : "secondary"}
                disabled={busy || !view || view.cache_bytes === 0}
                onClick={() => void clearCache()}
              >
                <Trash2 /> {armedCache ? t.confirmClearVictoryCacheBtn : t.clearVictoryCacheBtn} ({formatBytes(view?.cache_bytes ?? 0)})
              </Button>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {sortedFolders.map((folder) => (
                <div key={folder.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-fill-1 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-body font-semibold text-fg">{folder.id}</span>
                      <span className="text-caption font-semibold text-fg-2 tabular-nums">{formatBytes(folder.size)}</span>
                    </div>
                    <p className="mt-0.5 truncate font-mono text-caption text-fg-3" data-selectable>
                      {screenshot ? t.hiddenInScreenshot : folder.path}
                    </p>
                  </div>
                  {!screenshot && folder.exists && (
                    <Button size="sm" variant="secondary" onClick={() => openVictoryFolder(folder.id)}>
                      <FolderOpen /> {t.openFolder}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </section>
        ) : tab === "mods" ? (
          <div className="space-y-5">
            <section className="space-y-4 rounded-2xl border border-line bg-fill-1 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-body font-semibold text-fg">{t.buildTabMods}</span>
                    <span className="rounded-full border border-line bg-fill-2 px-2 py-0.5 text-[11px] font-medium text-fg-2 uppercase">
                      {activeRuntime}
                    </span>
                  </div>
                  {activeModsFolder && (
                    <p className="mt-0.5 font-mono text-caption text-fg-3" data-selectable>
                      {screenshot ? t.hiddenInScreenshot : activeModsFolder}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" onClick={() => void addModDll()}>
                    <Plus /> {t.modsAddDll}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => void run({ type: "open", what: "mods", repo: activeRuntime })}>
                    <FolderOpen /> {t.modsOpenFolder} ({activeRuntime})
                  </Button>
                </div>
              </div>
              {activeModItems.length === 0 ? (
                <p className="py-4 text-center text-secondary text-fg-3">{t.modsEmpty}</p>
              ) : (
                <div className="divide-y divide-line rounded-xl border border-line bg-bg-1">
                  {activeModItems.map((mod) => (
                    <div key={mod.entry} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate font-mono text-body text-fg">{mod.file}</p>
                        <p className="text-caption text-fg-3">{formatBytes(mod.bytes)}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Switch
                          checked={mod.on}
                          onCheckedChange={(on) => void run({ type: "mod_set_on", entry: mod.entry, on, runtime: activeRuntime })}
                          aria-label={mod.file}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void run({ type: "mod_remove", entry: mod.entry, runtime: activeRuntime })}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
            <section className="space-y-3 rounded-2xl border border-line bg-fill-1 p-5">
              <span className="text-body font-semibold text-fg">Frameworks de mods (ScriptHook VI & VIper)</span>
              <div className="grid gap-3 md:grid-cols-2">
                {[
                  {
                    id: "viper" as const,
                    name: "VIper",
                    desc: "Framework Rust pour mods & hot-reload (viper.exe + mods/*.dll)",
                    url: "https://github.com/viper-community/viper",
                  },
                  {
                    id: "scripthook-vi" as const,
                    name: "ScriptHook VI",
                    desc: "Hook C/C++ & SDK .asi avec NativeDB & overlay D3D12 (F4)",
                    url: "https://github.com/modpapi/scripthook-vi",
                  },
                ].map((fw) => (
                  <div key={fw.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-bg-1 p-4">
                    <div className="min-w-0">
                      <p className="text-body font-semibold text-fg">{fw.name}</p>
                      <p className="mt-0.5 text-caption text-fg-3">{fw.desc}</p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={installingFw === fw.id}
                        onClick={async () => {
                          setInstallingFw(fw.id)
                          try {
                            const res = await act<{ tag: string; files: number }>({
                              type: "install_mod_framework",
                              framework: fw.id,
                              repo: selected?.repo,
                            })
                            toast.success(`${fw.name} ${res.tag} installé (${res.files} fichiers)`)
                          } catch (e) {
                            toast.error(String(e))
                          } finally {
                            setInstallingFw(null)
                          }
                        }}
                      >
                        {installingFw === fw.id ? <Spinner /> : "Installer"}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => void openUrl(fw.url)}>
                        GitHub ↗
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <section className="space-y-3 rounded-2xl border border-line bg-fill-1 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-body font-semibold text-fg">Mods LauncherVI</span>
                  <span className="rounded bg-accent-soft px-2 py-0.5 font-mono text-[11px] text-accent-fg">
                    Froizz7/mod-launchervi
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={installingMod !== null}
                    onClick={async () => {
                      setInstallingMod("all")
                      try {
                        const res = await act<{ installed: string[]; folder: string }>({
                          type: "install_launchervi_mod",
                          runtime: activeRuntime,
                        })
                        toast.success(`${res.installed.length} mod(s) installé(s) (${activeRuntime})`)
                        void loadCatalog(false)
                      } catch (e) {
                        toast.error(String(e))
                      } finally {
                        setInstallingMod(null)
                      }
                    }}
                  >
                    {installingMod === "all" ? <Spinner /> : <Download />} Tout installer
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void openUrl("https://github.com/Froizz7/mod-launchervi")}
                  >
                    GitHub ↗
                  </Button>
                </div>
              </div>
              {!catalog || (catalog.status === "loading" && launcherviMods.length === 0) ? (
                <div className="flex items-center gap-2 py-3 text-secondary text-fg-3">
                  <Spinner /> {t.scanning}
                </div>
              ) : launcherviMods.length === 0 ? (
                <p className="py-2 text-secondary text-fg-3">
                  Catalogue Froizz7/mod-launchervi indisponible hors ligne.
                </p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {launcherviMods.map((m) => {
                    const isInstalled =
                      !!m.file &&
                      activeModItems.some((item) => item.file.toLowerCase() === m.file!.toLowerCase())
                    return (
                      <div
                        key={m.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-line bg-bg-1 p-4 transition-colors hover:border-fg-4"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-body font-semibold text-fg">{m.name}</p>
                            <div className="flex shrink-0 items-center gap-1.5">
                              {m.version && (
                                <span className="font-mono text-caption text-fg-3">v{m.version}</span>
                              )}
                              {isInstalled && (
                                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-medium text-emerald-400">
                                  Installé
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="mt-1 text-caption text-fg-3">{m.summary}</p>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="truncate font-mono text-[11px] text-fg-3">
                            {m.file ?? m.kind}
                          </span>
                          <div className="flex shrink-0 items-center gap-2">
                            <Button
                              size="sm"
                              variant={isInstalled ? "secondary" : "primary"}
                              disabled={installingMod !== null}
                              onClick={async () => {
                                setInstallingMod(m.id)
                                try {
                                  const res = await act<{ installed: string[] }>({
                                    type: "install_launchervi_mod",
                                    file: m.file ?? undefined,
                                    runtime: activeRuntime,
                                  })
                                  toast.success(`${res.installed.join(", ")} installé dans ${activeRuntime}`)
                                  void loadCatalog(false)
                                } catch (e) {
                                  toast.error(String(e))
                                } finally {
                                  setInstallingMod(null)
                                }
                              }}
                            >
                              {installingMod === m.id ? (
                                <Spinner />
                              ) : isInstalled ? (
                                "Mettre à jour"
                              ) : (
                                "Installer"
                              )}
                            </Button>
                            {m.source && (
                              <Button size="sm" variant="ghost" onClick={() => void openUrl(m.source!)}>
                                GitHub ↗
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
            <section className="space-y-3 rounded-2xl border border-line bg-fill-1 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-body font-semibold text-fg">{t.modsCatalogTitle}</span>
                <div className="flex gap-2">
                  {catalog?.contribute && (
                    <Button size="sm" variant="ghost" onClick={() => void openUrl(catalog.contribute)}>
                      {t.modsCatalogContribute}
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => void loadCatalog(true)} disabled={catalog?.fetching}>
                    <RefreshCw className={cn(catalog?.fetching && "animate-spin")} />
                  </Button>
                </div>
              </div>
              {!catalog || catalog.status === "loading" ? (
                <div className="flex items-center gap-2 py-4 text-secondary text-fg-3">
                  <Spinner /> {t.scanning}
                </div>
              ) : catalog.mods.length === 0 ? (
                <p className="py-2 text-secondary text-fg-3">{t.modsCatalogEmpty}</p>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Input
                      value={modQuery}
                      onChange={(e) => setModQuery(e.target.value)}
                      placeholder="Rechercher un mod…"
                      className="h-8 max-w-xs text-caption"
                    />
                    <div className="flex flex-wrap gap-1.5 text-caption">
                      {([
                        ["all", `Tous (${catalog.mods.length})`],
                        ["launchervi", `LauncherVI (${launcherviMods.length})`],
                        ["gradeA", "Note A"],
                        ["tool", "Outils"],
                        ["menu", "Menus & Scripts"],
                      ] as const).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setModFilter(id)}
                          className={cn(
                            "cursor-pointer rounded-md border px-2.5 py-1 transition-colors",
                            modFilter === id ? "border-accent/50 bg-accent-soft text-accent-fg" : "border-line bg-bg-1 text-fg-3 hover:text-fg",
                          )}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {filteredMods.map((m) => (
                      <div key={m.id} className="flex flex-col overflow-hidden rounded-xl border border-line bg-bg-1 p-4 transition-colors hover:border-fg-4">
                        {m.thumbnail && (
                          <img src={m.thumbnail} alt="" loading="lazy" className="-mx-4 -mt-4 mb-3 aspect-[2/1] w-[calc(100%+2rem)] max-w-none border-b border-line bg-fill-2 object-contain" />
                        )}
                        <div className="flex items-start gap-3">
                          {m.icon ? (
                            <img src={m.icon} alt="" className="size-9 shrink-0 rounded-md bg-fill-2 object-cover" />
                          ) : (
                            <div className="grid size-9 shrink-0 place-items-center rounded-md bg-fill-3 text-sm font-semibold text-fg-2">
                              {m.name.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-body font-medium text-fg">{m.name}</p>
                              {m.version && <span className="shrink-0 font-mono text-caption text-fg-3">v{m.version}</span>}
                              {m.grade && <span className="shrink-0 rounded bg-fill-3 px-1.5 py-0.5 text-[11px] font-medium text-fg">Note {m.grade}</span>}
                            </div>
                            {m.authors.length > 0 && (
                              <p className="truncate text-caption text-fg-3">par {m.authors.map((a) => a.name).join(", ")}</p>
                            )}
                          </div>
                        </div>
                        <p className="mt-2 line-clamp-2 text-caption text-fg-3">{m.summary}</p>
                        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                          <span className="truncate text-caption text-fg-3">
                            {[m.kind, m.license && m.license !== "NOASSERTION" ? m.license : null, m.size > 0 ? formatBytes(m.size) : null, m.installed ? t.modsCatalogInstalled : null].filter(Boolean).join(" · ")}
                          </span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {m.catalog === "launchervi" && (() => {
                              const installedItem = m.file
                                ? activeModItems.find((item) => item.file.toLowerCase() === m.file!.toLowerCase())
                                : undefined
                              return installedItem ? (
                                <>
                                  <Button size="sm" variant="secondary" disabled>
                                    <Check className="size-3.5" /> Installé
                                  </Button>
                                  <Button
                                    size="icon-sm"
                                    variant="ghost"
                                    aria-label="Désinstaller"
                                    title="Désinstaller"
                                    onClick={() => void run({ type: "mod_remove", entry: installedItem.entry, runtime: activeRuntime })}
                                  >
                                    <Trash2 className="size-3.5 text-rose-400" />
                                  </Button>
                                </>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="primary"
                                  disabled={installingMod !== null}
                                  onClick={async () => {
                                    setInstallingMod(m.id)
                                    try {
                                      const res = await act<{ installed: string[] }>({
                                        type: "install_launchervi_mod",
                                        file: m.file ?? undefined,
                                        runtime: activeRuntime,
                                      })
                                      toast.success(`${res.installed.join(", ")} installé dans ${activeRuntime}`)
                                      void loadCatalog(false)
                                    } catch (e) {
                                      toast.error(String(e))
                                    } finally {
                                      setInstallingMod(null)
                                    }
                                  }}
                                >
                                  {installingMod === m.id ? <Spinner /> : "Installer"}
                                </Button>
                              )
                            })()}
                            {m.source && (
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                aria-label="GitHub"
                                title={m.source}
                                onClick={() => void openUrl(m.source!)}
                              >
                                <GitHubIcon />
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        ) : (
          <VictoryLogBrowser
            logs={screenshot ? [] : view?.logs ?? []}
            title={t.victoryLogsTitle}
            emptyText={screenshot ? t.hiddenInScreenshot : t.victoryLogsEmpty}
            actions={
              !screenshot && (
                <>
                  <Button size="sm" variant="ghost" onClick={() => void run({ type: "open", what: "victory_logs" })}>
                    <FolderOpen /> {t.openVictoryLogs}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void run({ type: "open", what: "victory_data" })}>
                    <FolderOpen /> data\7952987A
                  </Button>
                </>
              )
            }
          />
        )}
      </div>
    </div>
  )
}
