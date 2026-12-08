import type en from "../en/mods"
import type { Translation } from "../../types"

export default {
  empty: "Aún no hay DLL de mods en %LOCALAPPDATA%\\victory\\mods.",
  addDll: "Añadir DLL…",
  openFolder: "Abrir la carpeta de mods",
  catalogTitle: "Catálogo comunitario de mods (ViL-mods)",
  catalogEmpty: "El catálogo comunitario está vacío por ahora.",
  catalogContribute: "Añadir un mod al catálogo",
  catalogInstalled: "Instalado",
  filterGradeB: "Grado B",
  filterGradeC: "Grado C",
  filterGradeD: "Grado D",
  runtimeLabel: "Runtime de mods",
  copyTo: "Copiar a",
  conflictsTitle: "Detector de conflictos y orden de carga",
  wins: "gana",
  config: "Configuración",
  copiedToast: "{count} mod(s) copiados de {from} a {to}.",
  alreadyToast: "Todos los mods de {from} ya están en {to}.",
} satisfies Translation<typeof en>
