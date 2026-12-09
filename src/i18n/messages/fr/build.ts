import type en from "../en/build"
import type { Translation } from "../../types"

export default {
  sections: "Sections Build & Victory",
  openDarner: "Ouvrir le dossier Darner",
  openLarp: "Ouvrir le dossier Larp",
  folderMissing: "Le dossier {root} n'existe pas encore. Lance d'abord ce build.",
  settings: {
    empty: "(vide)",
    notFound: "{file} introuvable dans {root}",
    known: "Paramètres connus",
    pickDarner: "Choisir un paramètre Darner…",
    pickLarp: "Choisir un paramètre CNF / Larp…",
    pickAny: "Choisir un paramètre…",
    newValue: "Nouvelle valeur du paramètre",
  },
  saves: {
    exportTitle: "Exporter les sauvegardes Victory",
    saveSlot: "Emplacement {n}",
  },
} satisfies Translation<typeof en>
