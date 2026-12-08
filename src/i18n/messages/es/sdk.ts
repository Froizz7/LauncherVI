import type en from "../en/sdk"
import type { Translation } from "../../types"

export default {
  title: "SDK de DLSS y FSR 3",
  desc: "Compartido una vez entre todas las compilaciones mediante VICTORY_STREAMLINE_DIR / VICTORY_FIDELITYFX_DIR.",
  dlssLabel: "NVIDIA DLSS (Streamline)",
  fsrLabel: "AMD FSR 3 (FidelityFX)",
  readyLocal: "Listo · Local",
  readyShared: "Listo · Caché compartida",
  missing: "Faltan DLL",
  installBtn: "Instalar SDK",
  openCacheBtn: "Abrir la caché del SDK",
  scriptsUnavailable: "Aún no se encuentra el script del instalador",
} satisfies Translation<typeof en>
