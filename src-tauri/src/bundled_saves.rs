//! Chapter saves bundled from AmericasLauncher, imported as checkpoints into any build.

use serde::Serialize;
use std::path::Path;

#[derive(Clone, Debug, Serialize)]
pub(crate) struct BundledSave {
    pub id: &'static str,
    pub label: &'static str,
    pub bytes: usize,
}

struct Entry {
    id: &'static str,
    label: &'static str,
    data: &'static [u8],
}

const SAVES: &[Entry] = &[
    Entry {
        id: "ch1-jason",
        label: "Chapter 1 - Jason House",
        data: include_bytes!("../assets/saves/Chapter 1 - Jason House.zip"),
    },
    Entry {
        id: "ch1-1-19",
        label: "Chapter 1 - Missions 1-19",
        data: include_bytes!("../assets/saves/Chapter 1 - Missions 1-19.zip"),
    },
    Entry {
        id: "ch2-both",
        label: "Chapter 2 - Both Characters",
        data: include_bytes!("../assets/saves/Chapter 2 - Can control both characters.zip"),
    },
    Entry {
        id: "ch2-1-10",
        label: "Chapter 2 - Missions 1-10",
        data: include_bytes!("../assets/saves/Chapter 2 - Missions 1-10.zip"),
    },
    Entry {
        id: "ch3-start",
        label: "Chapter 3 - Start",
        data: include_bytes!("../assets/saves/Chapter 3 - Start.zip"),
    },
    Entry {
        id: "ch3-1-5",
        label: "Chapter 3 - Missions 1-5",
        data: include_bytes!("../assets/saves/Chapter 3 - Missions 1-5.zip"),
    },
    Entry {
        id: "story-20",
        label: "20% Story",
        data: include_bytes!("../assets/saves/%20 Story.zip"),
    },
    Entry {
        id: "story-50",
        label: "50% Story",
        data: include_bytes!("../assets/saves/%50 Story.zip"),
    },
    Entry {
        id: "story-70",
        label: "70% Story",
        data: include_bytes!("../assets/saves/%70 Story.zip"),
    },
    Entry {
        id: "story-100",
        label: "100% Story",
        data: include_bytes!("../assets/saves/%100 Story.zip"),
    },
    Entry {
        id: "modded-max",
        label: "Modded Starter - Maxed Everything",
        data: include_bytes!("../assets/saves/Modded Starter - Maxed Everything!!!!.zip"),
    },
];

pub(crate) fn list() -> Vec<BundledSave> {
    SAVES
        .iter()
        .map(|s| BundledSave {
            id: s.id,
            label: s.label,
            bytes: s.data.len(),
        })
        .collect()
}

pub(crate) fn import(id: &str, checkpoints_dir: &Path) -> Result<String, String> {
    let entry = SAVES
        .iter()
        .find(|s| s.id == id)
        .ok_or_else(|| format!("Unknown bundled save: {id}"))?;
    let tmp = std::env::temp_dir().join(format!(
        "launchervi-bundled-save-{}-{}.zip",
        entry.id,
        std::process::id()
    ));
    std::fs::write(&tmp, entry.data)
        .map_err(|e| format!("Could not stage bundled save: {e}"))?;
    let res = crate::save_zip::import(checkpoints_dir, &tmp)
        .map(|(name, _)| name)
        .map_err(|e| format!("Could not import bundled save: {e}"));
    let _ = std::fs::remove_file(&tmp);
    res
}
