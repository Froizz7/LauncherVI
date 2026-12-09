// The build's Settings, Saves and logs page (src/features/build).
export default {
  sections: "Build & Victory sections",
  openDarner: "Open Darner folder",
  openLarp: "Open Larp folder",
  folderMissing: "Folder {root} does not exist yet. Launch this build first.",
  settings: {
    empty: "(empty)",
    notFound: "{file} not found in {root}",
    known: "Known settings",
    pickDarner: "Pick a Darner setting…",
    pickLarp: "Pick a CNF / Larp setting…",
    pickAny: "Pick a setting…",
    newValue: "New setting value",
  },
  saves: {
    exportTitle: "Export Victory saves",
    saveSlot: "Save slot {n}",
  },
} as const
