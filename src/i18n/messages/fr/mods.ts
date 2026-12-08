import type en from "../en/mods"
import type { Translation } from "../../types"

export default {
  empty: "Aucune DLL de mod dans %LOCALAPPDATA%\\victory\\mods.",
  addDll: "Ajouter une DLL…",
  openFolder: "Ouvrir le dossier mods",
  catalogTitle: "Catalogue de mods (ViL-mods)",
  catalogEmpty: "Le catalogue communautaire est vide pour l'instant.",
  catalogContribute: "Ajouter un mod au catalogue",
  catalogInstalled: "Installé",
  filterGradeB: "Note B",
  filterGradeC: "Note C",
  filterGradeD: "Note D",
  runtimeLabel: "Runtime des mods",
  copyTo: "Copier vers",
  conflictsTitle: "Détecteur de conflits & priorité",
  wins: "gagne",
  config: "Config",
  copiedToast: "{count} mod(s) copiés de {from} vers {to}.",
  alreadyToast: "Tous les mods de {from} sont déjà présents dans {to}.",
} satisfies Translation<typeof en>
