import type en from "../en/build"
import type { Translation } from "../../types"

export default {
  sections: "Secciones Build y Victory",
  openDarner: "Abrir carpeta Darner",
  openLarp: "Abrir carpeta Larp",
  folderMissing: "La carpeta {root} aún no existe. Inicia este build primero.",
  settings: {
    empty: "(vacío)",
    notFound: "{file} no encontrado en {root}",
    known: "Ajustes conocidos",
    pickDarner: "Elegir un ajuste de Darner…",
    pickLarp: "Elegir un ajuste CNF / Larp…",
    pickAny: "Elegir un ajuste…",
    newValue: "Nuevo valor del ajuste",
  },
  saves: {
    exportTitle: "Exportar guardados de Victory",
    saveSlot: "Ranura {n}",
  },
} satisfies Translation<typeof en>
