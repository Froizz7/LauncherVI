import type en from "../en/saves"
import type { Translation } from "../../types"

export default {
  slotsFound: "sauvegardes en jeu",
  slotsHint: "Tous ces emplacements font partie du profil actif lancé avec Continuer.",
  protectionLabel: "Protection des sauvegardes",
  protectionHint: "Crée un point de sauvegarde vérifié avant toute mise à jour ou restauration, et annule l'opération si la sauvegarde échoue.",
  logBtn: "Enregistrer le log nettoyé",
  checkpointHereBtn: "Sauver en favori",
} satisfies Translation<typeof en>
