import type en from "../en/sdk"
import type { Translation } from "../../types"

export default {
  title: "SDK DLSS & FSR 3",
  desc: "Cache partagé entre tous les builds (VICTORY_STREAMLINE_DIR / VICTORY_FIDELITYFX_DIR).",
  dlssLabel: "NVIDIA DLSS (Streamline)",
  fsrLabel: "AMD FSR 3 (FidelityFX)",
  readyLocal: "Prêt · Dossier local",
  readyShared: "Prêt · Cache partagé",
  missing: "DLL manquantes",
  installBtn: "Installer SDK",
  openCacheBtn: "Ouvrir cache SDK",
  scriptsUnavailable: "Script d'installation introuvable",
} satisfies Translation<typeof en>
