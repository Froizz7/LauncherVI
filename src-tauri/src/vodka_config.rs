//! The Vodka build's own `launcher-config.json`, owned here the way Vodka's launcher owns it:
//! read beside `vodka.exe` (or the game), every missing field filled from Vodka's own defaults,
//! and written back whole. The build never has to have run its launcher first.
//!
//! Source of truth: `vodka-main/launcher/src-tauri/src/config.rs` (`Paths`, `LaunchOptions`,
//! `Theme`) and `launcher/src/controls.ts` for the field labels.

use serde_json::{json, Value};
use std::path::{Path, PathBuf};

/// The file Vodka's launcher reads and writes, beside its `vodka.exe`.
pub const FILE: &str = "launcher-config.json";

/// The runtimes Vodka's launcher installs, in the order its own Runtimes tab lists them.
/// `folder` is where it unpacks them inside the runtime root.
pub const RUNTIMES: &[(&str, &str, &str, &str)] = &[
    ("agility", "Direct3D 12 Agility SDK", "Microsoft's Direct3D 12 runtime.", "D3D12"),
    ("sdl", "SDL3", "Window and controller support.", ""),
    ("dlss", "NVIDIA DLSS", "DLSS upscaling for GeForce RTX.", "dlss"),
    ("dlss-rr", "NVIDIA DLSS Ray Reconstruction", "Reduces noise in reflections and lighting on RTX cards.", "dlss"),
    ("dlss-int8", "DLSS INT8 Accelerator", "Speeds up DLSS on RTX 20 and 30 series cards.", "dlss-int8"),
    ("fsr", "AMD FidelityFX", "FSR upscaling and frame generation.", "fsr"),
    ("xess", "Intel XeSS", "XeSS upscaling and frame generation.", "xess"),
    ("streamline", "NVIDIA Streamline", "DLSS frame generation and NVIDIA Reflex.", "streamline"),
    ("mfg", "Universal MFG-Unlocker", "Enables DLSS frame generation on RTX 20, 30 and 40 series cards.", "mfg"),
];

/// `paths`, in the shape Vodka writes it (camelCase, empty strings when unset).
fn default_paths() -> Value {
    json!({
        "gameDir": "",
        "larpExe": "",
        "dataDir": "",
        "cacheDir": "",
        "bindings": "",
        "shaderReplace": "",
    })
}

/// `launch`, the full `LaunchOptions` default from Vodka's `config.rs`.
fn default_launch() -> Value {
    json!({
        "console": "series-s",
        "resolution": "",
        "skipIntro": true,
        "streamBudget": null,
        "cardBudget": null,
        "keptMipsMb": null,
        "ultimateEdition": false,
        "viceCityPack": false,
        "dlssPreset": "",
        "dlssInt8": "off",
        "rt": "hardware",
        "mipBias": null,
        "subrenderWorkers": 8,
        "lazyPipelines": false,
        "perfOverlay": false,
        "hidePipelineBanner": false,
        "autoMinimize": true,
        "gameLanguage": "auto",
        "ultrawide": false,
        "allowTearing": true,
        "vsync": false,
        "asyncCompute": true,
        "weatherFix": false,
        "dsTriggers": true,
        "dsTriggerStrength": "strong",
        "dsLightbar": "dynamic",
        "dsHaptics": true,
        "dstorageCacheGb": null,
        "useMfgUnlocker": true,
        "mfgUnlocker": "",
    })
}

fn defaults() -> Value {
    json!({
        "paths": default_paths(),
        "launch": default_launch(),
        "theme": { "preset": "ember", "colors": {} },
        "language": "auto",
    })
}

/// Fills every missing key of `current` from `base`, recursively, keeping what the build wrote.
fn merge(base: Value, current: Value) -> Value {
    match (base, current) {
        (Value::Object(mut base), Value::Object(current)) => {
            for (key, value) in current {
                let merged = merge(base.remove(&key).unwrap_or(Value::Null), value);
                base.insert(key, merged);
            }
            Value::Object(base)
        }
        (_, current) => current,
    }
}

/// The base Vodka puts its config in: the folder with `vodka.exe`, else the build's folder.
pub fn root(exe: Option<&Path>) -> Option<PathBuf> {
    exe.and_then(Path::parent).map(Path::to_owned)
}

pub fn read(root: &Path) -> Value {
    let path = root.join(FILE);
    let current = std::fs::read_to_string(&path)
        .ok()
        .and_then(|text| serde_json::from_str::<Value>(&text).ok())
        .unwrap_or(Value::Null);
    merge(defaults(), current)
}

pub fn write(root: &Path, value: &Value) -> Result<PathBuf, String> {
    let path = root.join(FILE);
    let mut bytes = serde_json::to_vec_pretty(value).map_err(|e| e.to_string())?;
    bytes.push(b'\n');
    std::fs::write(&path, bytes).map_err(|e| format!("Could not write {}: {e}", path.display()))?;
    Ok(path)
}

/// The components Vodka's launcher tracks for a runtime root, each with the file that proves it
/// is there (`""` means the runtime root itself must exist).
pub fn component_present(root: &Path, folder: &str) -> bool {
    root.join(folder).is_dir()
}

/// Which runtimes Vodka's Runtimes tab reports, read from the runtime root it uses.
pub fn components(root: Option<&Path>) -> Vec<Value> {
    let directx = root.map(|r| r.join("D3D12")).is_some_and(|p| p.is_dir());
    RUNTIMES
        .iter()
        .map(|(id, title, detail, folder)| {
            let found = root.map(|r| component_present(r, folder)).unwrap_or(false);
            json!({ "id": id, "name": title, "detail": detail, "folder": folder, "found": found, "directx": directx && *id == "agility" })
        })
        .collect()
}

/// Sets one field, switching the JSON value to match the one already stored there.
pub fn set_field(config: &mut Value, key: &str, raw: &str) -> Result<(), String> {
    let (head, tail) = key.split_once('.').ok_or("Unknown Vodka setting.")?;
    if !matches!(head, "paths" | "launch") {
        return Err("Unknown Vodka setting.".into());
    }
    let table = config.get_mut(head).and_then(Value::as_object_mut).ok_or("Unknown Vodka setting.")?;
    let current = table.get(tail).cloned().unwrap_or(Value::Null);
    let next = match current {
        Value::Bool(_) => Value::Bool(matches!(raw.trim(), "true" | "1" | "on")),
        Value::Number(n) if n.is_u64() => raw
            .trim()
            .parse::<u64>()
            .map(Value::from)
            .map_err(|_| "Enter a whole number.".to_owned())?,
        Value::Null if tail.ends_with("Mb") || tail.ends_with("Gb") || tail == "streamBudget" || tail == "cardBudget" => {
            let trimmed = raw.trim();
            if trimmed.is_empty() || trimmed == "null" {
                Value::Null
            } else {
                Value::from(trimmed.parse::<u64>().map_err(|_| "Enter a whole number.".to_owned())?)
            }
        }
        Value::Null if tail == "mipBias" => {
            let trimmed = raw.trim();
            if trimmed.is_empty() || trimmed == "null" {
                Value::Null
            } else {
                Value::from(trimmed.parse::<f64>().map_err(|_| "Enter a number.".to_owned())?)
            }
        }
        _ => Value::String(raw.to_owned()),
    };
    table.insert(tail.to_owned(), next);
    Ok(())
}

/// The editable rows of Vodka's config: `paths.*` then the `launch.*` toggles and choices.
pub fn rows(config: &Value) -> Vec<Value> {
    const PATHS: &[&str] = &["gameDir", "larpExe", "dataDir", "cacheDir", "bindings", "shaderReplace"];
    const LAUNCH: &[&str] = &[
        "console",
        "resolution",
        "skipIntro",
        "streamBudget",
        "cardBudget",
        "keptMipsMb",
        "ultimateEdition",
        "viceCityPack",
        "dlssPreset",
        "dlssInt8",
        "rt",
        "mipBias",
        "subrenderWorkers",
        "lazyPipelines",
        "perfOverlay",
        "hidePipelineBanner",
        "autoMinimize",
        "ultrawide",
        "allowTearing",
        "vsync",
        "asyncCompute",
        "weatherFix",
        "dsTriggers",
        "dsTriggerStrength",
        "dsLightbar",
        "dsHaptics",
        "dstorageCacheGb",
        "useMfgUnlocker",
        "mfgUnlocker",
        "gameLanguage",
    ];
    let mut out = Vec::new();
    for (head, keys) in [("paths", PATHS), ("launch", LAUNCH)] {
        for key in keys {
            let value = config.get(head).and_then(|t| t.get(*key)).cloned().unwrap_or(Value::Null);
            out.push(json!({ "key": format!("{head}.{key}"), "value": value }));
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fills_missing_fields_keeps_written_ones_and_round_trips() {
        let dir = std::env::temp_dir().join(format!("vodka-config-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join(FILE), r#"{"launch":{"console":"series-x"}}"#).unwrap();

        let mut config = read(&dir);
        assert_eq!(config["launch"]["console"], "series-x");
        assert_eq!(config["launch"]["perfOverlay"], false);
        assert!(config["paths"]["gameDir"].is_string());

        set_field(&mut config, "launch.perfOverlay", "true").unwrap();
        set_field(&mut config, "paths.gameDir", "C:/Games").unwrap();
        let path = write(&dir, &config).unwrap();
        assert!(path.is_file());

        let back = read(&dir);
        assert_eq!(back["launch"]["perfOverlay"], true);
        assert_eq!(back["launch"]["console"], "series-x");
        assert_eq!(back["paths"]["gameDir"], "C:/Games");

        let rows = rows(&back);
        assert!(rows.iter().any(|r| r["key"] == "launch.perfOverlay" && r["value"] == true));
        let _ = std::fs::remove_dir_all(&dir);
    }
}
