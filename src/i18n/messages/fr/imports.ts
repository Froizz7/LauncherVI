import type en from "../en/imports"
import type { Translation } from "../../types"

export default {
  profileBtn: "Importer un profil (.zip)",
  title: "Importer ou détecter des projets",
  desc: "Ajoute un lien Git, scanne un dossier local (ex. C:\\Jeux\\Builds-VIctory) ou importe une archive ZIP.",
  selected: "Importer la sélection",
  safetyWarn: "Palmetto Launcher compile et exécute ce code sur ton PC. N'ajoute que des projets de confiance.",
} satisfies Translation<typeof en>
