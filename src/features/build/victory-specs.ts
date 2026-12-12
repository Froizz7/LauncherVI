// i18n-ignore-file: official Victory-NVIDIA setting and value names, kept as the
// config spells them; the label carries the French name (settings-tab.tsx picks it).
export interface VictorySettingSpec {
  label: { en: string; fr: string }
  options?: readonly { value: string; label: string }[]
  placeholder?: string
}

export const UNSET_TOKEN = "__unset__"
export const toSelectVal = (v: string) => (v === "" ? UNSET_TOKEN : v)
export const fromSelectVal = (v: string) => (v === UNSET_TOKEN ? "" : v)

export const YES_NO_UNSET = [
  { value: UNSET_TOKEN, label: "OFF" },
  { value: "1", label: "ON" },
] as const

export const ON_UNSET = [
  { value: "1", label: "ON" },
  { value: UNSET_TOKEN, label: "OFF" },
] as const

const STAGES_3 = [
  { value: "2", label: "2" },
  { value: "1", label: "1" },
  { value: "0", label: "0 (OFF)" },
] as const

/** Official F1 menu options from VIctory-NVIDIA (crates/victory-gpu/src/host/menu.rs). */
export const VICTORY_SETTING_SPECS: Record<string, VictorySettingSpec> = {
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
export const DARNER_ONLY_SPECS: Record<string, VictorySettingSpec> = {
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
export const LARP_ONLY_SPECS: Record<string, VictorySettingSpec> = {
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
  // The same switches the VODKA launcher writes for these options (apps/larp reads them).
  LARP_ULTRAWIDE: {
    label: { en: "Ultrawide", fr: "Ultrawide" },
    options: YES_NO_UNSET,
  },
  LARP_SUBRENDER_WORKERS: {
    label: { en: "Rendering Threads", fr: "Threads de rendu" },
    options: [
      { value: "5", label: "5" },
      { value: "6", label: "6" },
      { value: "7", label: "7" },
      { value: "8", label: "8 (Max)" },
    ],
  },
  LARP_WEATHER_FIX: {
    label: { en: "Dynamic Weather Fix", fr: "Correctif météo dynamique" },
    options: YES_NO_UNSET,
  },
}

export function findSettingSpec(key: string): VictorySettingSpec | undefined {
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

export const SUGGESTED_KEYS = [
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

export const DARNER_SUGGESTED_KEYS = [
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

export const LARP_SUGGESTED_KEYS = [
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
