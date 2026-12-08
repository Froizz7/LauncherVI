import type en from "../en/saves"
import type { Translation } from "../../types"

export default {
  slotsFound: "ranuras de partida del juego",
  slotsHint: "Todas las ranuras del juego de abajo se guardan en la carpeta de la partida activa y se cargan con Continuar.",
  protectionLabel: "Protección de partidas",
  protectionHint: "Crea un punto de control verificado de la partida activa antes de cualquier actualización o reversión, y aborta si falla la copia.",
  logBtn: "Guardar el registro limpio",
  checkpointHereBtn: "Guardar en favoritos",
} satisfies Translation<typeof en>
