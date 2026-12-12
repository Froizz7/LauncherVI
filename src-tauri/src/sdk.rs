//! Detects NVIDIA DLSS (Streamline) and AMD FSR 3 (FidelityFX) SDK DLLs across
//! project-local folders, %LOCALAPPDATA%\victory, and Palmetto Launcher's shared cache.

use serde::Serialize;
use std::path::{Path, PathBuf};

pub(crate) const NVIDIA_DLLS: &[&str] = &[
    "sl.interposer.dll",
    "sl.common.dll",
    "sl.dlss.dll",
    "sl.dlss_g.dll",
    "sl.reflex.dll",
    "sl.pcl.dll",
    "nvngx_dlss.dll",
    "nvngx_dlssg.dll",
];

pub(crate) const AMD_DLLS: &[&str] = &[
    "amd_fidelityfx_loader_dx12.dll",
    "amd_fidelityfx_framegeneration_dx12.dll",
];

#[derive(Clone, Serialize)]
pub(crate) struct SdkView {
    pub dlss_ready: bool,
    pub dlss_shared: bool,
    pub dlss_script: bool,
    pub dlss_present: usize,
    pub dlss_total: usize,
    pub fsr_ready: bool,
    pub fsr_shared: bool,
    pub fsr_script: bool,
    pub fsr_present: usize,
    pub fsr_total: usize,
    pub cache_dir: String,
}

pub(crate) struct SharedSdk {
    pub cache_dir: PathBuf,
    pub dlss_bin: PathBuf,
    pub dlss_present: usize,
    pub dlss_ready: bool,
    pub fsr_bin: PathBuf,
    pub fsr_present: usize,
    pub fsr_ready: bool,
}

pub(crate) struct ResolvedSdk {
    pub dlss_dir: Option<PathBuf>,
    pub dlss_shared: bool,
    pub dlss_present: usize,
    pub dlss_script: Option<PathBuf>,
    pub fsr_dir: Option<PathBuf>,
    pub fsr_shared: bool,
    pub fsr_present: usize,
    pub fsr_script: Option<PathBuf>,
}

/// Official `victory.exe play` home (`%VICTORY_HOME%`, else `%LOCALAPPDATA%\victory`).
pub(crate) fn victory_home() -> PathBuf {
    if let Some(custom) = std::env::var_os("VICTORY_HOME").filter(|v| !v.is_empty()) {
        return PathBuf::from(custom);
    }
    crate::brand::local_base().join("victory")
}

pub(crate) fn sdk_root(ws: &Path) -> PathBuf {
    ws.join("sdk")
}

pub(crate) fn shared_nvidia_root(ws: &Path) -> PathBuf {
    sdk_root(ws).join("nvidia-sdk")
}

pub(crate) fn shared_nvidia_bin(ws: &Path) -> PathBuf {
    shared_nvidia_root(ws)
        .join("Streamline")
        .join("bin")
        .join("x64")
}

pub(crate) fn shared_amd_bin(ws: &Path) -> PathBuf {
    sdk_root(ws).join("amd-sdk").join("FidelityFX").join("bin")
}

fn victory_nvidia_bin() -> PathBuf {
    victory_home()
        .join("nvidia-sdk")
        .join("Streamline")
        .join("bin")
        .join("x64")
}

fn victory_amd_bin() -> PathBuf {
    victory_home().join("amd-fidelityfx")
}

fn count_dlls(dir: &Path, dlls: &[&str]) -> usize {
    if !dir.is_dir() {
        return 0;
    }
    dlls.iter().filter(|dll| dir.join(dll).is_file()).count()
}

pub(crate) fn shared_status(ws: &Path) -> SharedSdk {
    let launcher_dlss = shared_nvidia_bin(ws);
    let vic_dlss = victory_nvidia_bin();
    let (dlss_bin, dlss_present) = {
        let l_cnt = count_dlls(&launcher_dlss, NVIDIA_DLLS);
        let v_cnt = count_dlls(&vic_dlss, NVIDIA_DLLS);
        if v_cnt == NVIDIA_DLLS.len() || v_cnt > l_cnt {
            (vic_dlss, v_cnt)
        } else {
            (launcher_dlss, l_cnt)
        }
    };

    let launcher_fsr = shared_amd_bin(ws);
    let vic_fsr = victory_amd_bin();
    let (fsr_bin, fsr_present) = {
        let l_cnt = count_dlls(&launcher_fsr, AMD_DLLS);
        let v_cnt = count_dlls(&vic_fsr, AMD_DLLS);
        if v_cnt == AMD_DLLS.len() || v_cnt > l_cnt {
            (vic_fsr, v_cnt)
        } else {
            (launcher_fsr, l_cnt)
        }
    };

    SharedSdk {
        cache_dir: sdk_root(ws),
        dlss_bin,
        dlss_present,
        dlss_ready: dlss_present == NVIDIA_DLLS.len(),
        fsr_bin,
        fsr_present,
        fsr_ready: fsr_present == AMD_DLLS.len(),
    }
}

/// Searches the project root and direct versioned/branch subfolders (e.g. `VIctory-NVIDIA-2026.11.27.2`).
fn candidate_dirs(root: &Path) -> Vec<PathBuf> {
    let mut dirs = vec![root.to_path_buf()];
    let Ok(rd) = std::fs::read_dir(root) else {
        return dirs;
    };
    let mut subs: Vec<PathBuf> = rd
        .flatten()
        .filter(|e| e.file_type().is_ok_and(|t| t.is_dir()))
        .filter(|e| {
            e.file_name().to_str().is_some_and(|n| {
                !matches!(
                    n.to_ascii_lowercase().as_str(),
                    ".git" | "target" | "node_modules" | "crates" | "apps" | "docs" | "tests"
                )
            })
        })
        .map(|e| e.path())
        .collect();
    subs.sort_by_key(|p| {
        let name = p
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("")
            .to_ascii_lowercase();
        (name.ends_with("-main"), name)
    });
    dirs.extend(subs);
    dirs
}

pub(crate) fn resolve_project_sdk(project_root: Option<&Path>, shared: &SharedSdk) -> ResolvedSdk {
    let mut local_dlss_bin = None;
    let mut local_dlss_count = 0usize;
    let mut dlss_script = None;

    let mut local_fsr_bin = None;
    let mut local_fsr_count = 0usize;
    let mut fsr_script = None;

    if let Some(root) = project_root.filter(|r| r.is_dir()) {
        for cand in candidate_dirs(root) {
            let dlss_bin = cand
                .join("nvidia-sdk")
                .join("Streamline")
                .join("bin")
                .join("x64");
            let count = count_dlls(&dlss_bin, NVIDIA_DLLS);
            if count > local_dlss_count {
                local_dlss_count = count;
                local_dlss_bin = Some(dlss_bin);
            }
            if dlss_script.is_none() {
                let ps1 = cand.join("scripts").join("get-nvidia-sdks.ps1");
                if ps1.is_file() {
                    dlss_script = Some(ps1);
                } else {
                    let cmd = cand.join("Get-NVIDIA-DLSS.cmd");
                    if cmd.is_file() {
                        dlss_script = Some(cmd);
                    }
                }
            }

            for fsr_bin in [
                cand.join("amd-sdk").join("FidelityFX").join("bin"),
                cand.join("fidelityfx"),
            ] {
                let fcount = count_dlls(&fsr_bin, AMD_DLLS);
                if fcount > local_fsr_count {
                    local_fsr_count = fcount;
                    local_fsr_bin = Some(fsr_bin);
                }
            }
            if fsr_script.is_none() {
                let ps1 = cand.join("scripts").join("get-amd-fsr.ps1");
                if ps1.is_file() {
                    fsr_script = Some(ps1);
                } else {
                    let cmd = cand.join("Get-AMD-FSR.cmd");
                    if cmd.is_file() {
                        fsr_script = Some(cmd);
                    }
                }
            }
        }
    }

    let (dlss_dir, dlss_shared, dlss_present) = if local_dlss_count == NVIDIA_DLLS.len() {
        (local_dlss_bin, false, local_dlss_count)
    } else if shared.dlss_ready {
        (Some(shared.dlss_bin.clone()), true, shared.dlss_present)
    } else {
        (None, false, local_dlss_count.max(shared.dlss_present))
    };

    let (fsr_dir, fsr_shared, fsr_present) = if local_fsr_count == AMD_DLLS.len() {
        (local_fsr_bin, false, local_fsr_count)
    } else if shared.fsr_ready {
        (Some(shared.fsr_bin.clone()), true, shared.fsr_present)
    } else {
        (None, false, local_fsr_count.max(shared.fsr_present))
    };

    ResolvedSdk {
        dlss_dir,
        dlss_shared,
        dlss_present,
        dlss_script,
        fsr_dir,
        fsr_shared,
        fsr_present,
        fsr_script,
    }
}

pub(crate) fn view_for(
    project_root: Option<&Path>,
    shared: &SharedSdk,
    any_script: (bool, bool),
) -> SdkView {
    let r = resolve_project_sdk(project_root, shared);
    SdkView {
        dlss_ready: r.dlss_dir.is_some(),
        dlss_shared: r.dlss_shared,
        dlss_script: r.dlss_script.is_some() || any_script.0,
        dlss_present: r.dlss_present,
        dlss_total: NVIDIA_DLLS.len(),
        fsr_ready: r.fsr_dir.is_some(),
        fsr_shared: r.fsr_shared,
        fsr_script: r.fsr_script.is_some() || any_script.1,
        fsr_present: r.fsr_present,
        fsr_total: AMD_DLLS.len(),
        cache_dir: shared.cache_dir.display().to_string(),
    }
}

pub(crate) fn find_ps1_installer(
    primary: Option<&Path>,
    fallback_roots: &[PathBuf],
    kind: &str,
) -> Option<PathBuf> {
    let rel = match kind {
        "dlss" => Path::new("scripts").join("get-nvidia-sdks.ps1"),
        "fsr" => Path::new("scripts").join("get-amd-fsr.ps1"),
        _ => return None,
    };
    let roots = primary
        .into_iter()
        .chain(fallback_roots.iter().map(PathBuf::as_path));
    for root in roots {
        if !root.is_dir() {
            continue;
        }
        for cand in candidate_dirs(root) {
            let script = cand.join(&rel);
            if script.is_file() {
                return Some(script);
            }
        }
    }
    None
}

#[derive(Clone, Serialize)]
pub(crate) struct VictoryLogEntry {
    pub name: String,
    pub path: String,
    pub size: u64,
    pub modified: u64,
    pub modified_text: Option<String>,
}

fn format_modified(secs: u64) -> Option<String> {
    #[cfg(windows)]
    return crate::build_activity::local_time(secs);
    #[cfg(not(windows))]
    {
        let _ = secs;
        None
    }
}

#[derive(Clone, Serialize)]
pub(crate) struct RuntimeToolsView {
    pub victory_home: String,
    pub logs_dir: String,
    pub crashes_path: String,
    pub sdk_dir: String,
    pub dlss_ready: bool,
    pub dlss_present: usize,
    pub dlss_total: usize,
    pub fsr_ready: bool,
    pub fsr_present: usize,
    pub fsr_total: usize,
    pub mfg_ready: bool,
    pub settings_exists: bool,
    pub crashes_exists: bool,
    pub game_free_bytes: Option<u64>,
    pub workspace_free_bytes: Option<u64>,
    pub logs: Vec<VictoryLogEntry>,
}

pub(crate) fn crashes_log_file() -> PathBuf {
    let local_caps = crate::brand::local_base()
        .join("VIctory")
        .join("data")
        .join("7952987A")
        .join("crashes.log");
    if local_caps.is_file() {
        return local_caps;
    }
    victory_home()
        .join("data")
        .join("7952987A")
        .join("crashes.log")
}

pub(crate) fn runtime_tools_view(
    ws: &Path,
    workspace_free: Option<u64>,
    game_free: Option<u64>,
) -> RuntimeToolsView {
    let home = victory_home();
    let logs_dir = home.join("logs");
    let crashes = crashes_log_file();
    let shared = shared_status(ws);
    let mfg_ready = home.join("mfg-unlocker").join("MFGUnlocker.dll").is_file()
        || home.join("mods").join("MFGUnlocker.dll").is_file();
    let settings_exists = home.join("victory-settings.txt").is_file();

    let mut logs = Vec::new();
    if let Ok(rd) = std::fs::read_dir(&logs_dir) {
        for entry in rd.flatten() {
            let path = entry.path();
            if path.is_file()
                && path
                    .extension()
                    .and_then(|e| e.to_str())
                    .is_some_and(|e| e.eq_ignore_ascii_case("log"))
            {
                let meta = std::fs::metadata(&path).ok();
                let modified = meta
                    .as_ref()
                    .and_then(|m| m.modified().ok())
                    .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                    .map_or(0, |d| d.as_secs());
                logs.push(VictoryLogEntry {
                    name: entry.file_name().to_string_lossy().into_owned(),
                    path: path.display().to_string(),
                    size: meta.map_or(0, |m| m.len()),
                    modified,
                    modified_text: format_modified(modified),
                });
            }
        }
    }
    logs.sort_by_key(|a| std::cmp::Reverse(a.modified));
    logs.truncate(10);
    if crashes.is_file() {
        if let Ok(meta) = std::fs::metadata(&crashes) {
            let modified = meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                .map_or(0, |d| d.as_secs());
            logs.push(VictoryLogEntry {
                name: "crashes.log".into(),
                path: crashes.display().to_string(),
                size: meta.len(),
                modified,
                modified_text: format_modified(modified),
            });
            logs.sort_by_key(|a| std::cmp::Reverse(a.modified));
        }
    }

    RuntimeToolsView {
        victory_home: home.display().to_string(),
        logs_dir: logs_dir.display().to_string(),
        crashes_path: crashes.display().to_string(),
        sdk_dir: shared.cache_dir.display().to_string(),
        dlss_ready: shared.dlss_ready,
        dlss_present: shared.dlss_present,
        dlss_total: NVIDIA_DLLS.len(),
        fsr_ready: shared.fsr_ready,
        fsr_present: shared.fsr_present,
        fsr_total: AMD_DLLS.len(),
        mfg_ready,
        settings_exists,
        crashes_exists: crashes.is_file(),
        game_free_bytes: game_free,
        workspace_free_bytes: workspace_free,
        logs,
    }
}

pub(crate) fn read_victory_log_file(path: &str) -> Result<String, String> {
    let target =
        std::fs::canonicalize(Path::new(path.trim())).map_err(|e| format!("Log not found: {e}"))?;
    let home = std::fs::canonicalize(victory_home()).ok();
    let legacy_data = std::fs::canonicalize(crate::brand::local_base().join("VIctory")).ok();
    let allowed = [home.as_deref(), legacy_data.as_deref()]
        .into_iter()
        .flatten()
        .any(|root| target.starts_with(root));
    if !allowed || !target.is_file() {
        return Err("Log is outside %LOCALAPPDATA%\\victory.".into());
    }
    let bytes = std::fs::read(&target).map_err(|e| format!("Could not read log: {e}"))?;
    let max_tail = 128 * 1024;
    let slice = if bytes.len() > max_tail {
        &bytes[bytes.len() - max_tail..]
    } else {
        &bytes[..]
    };
    Ok(String::from_utf8_lossy(slice).into_owned())
}

pub(crate) fn reset_victory_settings() -> Result<bool, String> {
    let path = victory_home().join("victory-settings.txt");
    if !path.is_file() {
        return Ok(false);
    }
    std::fs::remove_file(&path).map_err(|e| format!("Could not delete {}: {e}", path.display()))?;
    Ok(true)
}

#[derive(Clone, Serialize)]
pub(crate) struct VictoryFolderEntry {
    pub id: String,
    pub path: String,
    pub size: u64,
    pub exists: bool,
}

#[derive(Clone, Serialize)]
pub(crate) struct VictoryHomeView {
    pub root: String,
    pub exists: bool,
    pub total_bytes: u64,
    pub cache_bytes: u64,
    pub settings_path: String,
    pub settings_exists: bool,
    pub settings_text: String,
    pub bindings_path: String,
    pub bindings_exists: bool,
    pub bindings_text: String,
    pub game_settings_path: Option<String>,
    pub game_settings_text: Option<String>,
    pub saves_dir: Option<String>,
    pub folders: Vec<VictoryFolderEntry>,
    pub save_slots: Vec<crate::saves::SaveSlot>,
    pub logs: Vec<VictoryLogEntry>,
}

fn collect_logs_in(home: &Path) -> Vec<VictoryLogEntry> {
    let mut logs = Vec::new();
    let push_log = |logs: &mut Vec<VictoryLogEntry>, path: PathBuf| {
        if !path.is_file() {
            return;
        }
        let Some(name) = path.file_name().map(|n| n.to_string_lossy().into_owned()) else {
            return;
        };
        let meta = std::fs::metadata(&path).ok();
        let modified = meta
            .as_ref()
            .and_then(|m| m.modified().ok())
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map_or(0, |d| d.as_secs());
        logs.push(VictoryLogEntry {
            name,
            path: path.display().to_string(),
            size: meta.map_or(0, |m| m.len()),
            modified,
            modified_text: format_modified(modified),
        });
    };

    if let Ok(rd) = std::fs::read_dir(home.join("logs")) {
        for entry in rd.flatten() {
            let path = entry.path();
            if path
                .extension()
                .and_then(|e| e.to_str())
                .is_some_and(|e| e.eq_ignore_ascii_case("log"))
            {
                push_log(&mut logs, path);
            }
        }
    }
    if let Ok(rd) = std::fs::read_dir(home.join("data").join("7952987A").join("temp")) {
        for entry in rd.flatten() {
            let path = entry.path();
            if path
                .extension()
                .and_then(|e| e.to_str())
                .is_some_and(|e| e.eq_ignore_ascii_case("log"))
            {
                push_log(&mut logs, path);
            }
        }
    }
    let crashes = home.join("data").join("7952987A").join("crashes.log");
    push_log(&mut logs, crashes);
    logs.sort_by(|a, b| {
        b.modified
            .cmp(&a.modified)
            .then_with(|| a.name.cmp(&b.name))
    });
    logs.truncate(20);
    logs
}

/// The folder that really holds a build's `settings.ini` / `bindings.ini`: its home, or the
/// save profile under it (`<home>\profiles\<id>\7952987A`), which is where the game and Vodka's
/// own launcher read and write it. Looking only at the home found no file and declared it absent.
pub(crate) fn settings_home(home: &Path, file: &str) -> PathBuf {
    if home.join(file).is_file() {
        return home.to_path_buf();
    }
    for profiles in [home.join("profiles"), home.join("data").join("profiles")] {
        let Ok(entries) = std::fs::read_dir(&profiles) else {
            continue;
        };
        for entry in entries.flatten() {
            let id = entry.path();
            for candidate in [id.join("7952987A"), id] {
                if candidate.join(file).is_file() {
                    return candidate;
                }
            }
        }
    }
    home.to_path_buf()
}

fn resolve_settings_name(home: &Path, engine_hint: Option<&str>) -> &'static str {
    if engine_hint == Some("darner")
        || home
            .file_name()
            .is_some_and(|n| n.eq_ignore_ascii_case("darner"))
        || home.join("darner-settings.txt").is_file()
    {
        "darner-settings.txt"
    } else if matches!(engine_hint, Some("larp") | Some("larpcity") | Some("cnf") | Some("vodka"))
        || home
            .file_name()
            .is_some_and(|n| n.eq_ignore_ascii_case("larp"))
        || home.join("settings.ini").is_file()
    {
        "settings.ini"
    } else {
        "victory-settings.txt"
    }
}

fn find_game_settings_xml(data_dir: &Path) -> Option<PathBuf> {
    let direct = data_dir
        .join("7952987A")
        .join("storage")
        .join("settings")
        .join("settings.xml");
    if direct.is_file() {
        return Some(direct);
    }
    let profiles = data_dir.join("profiles");
    if let Ok(entries) = std::fs::read_dir(profiles) {
        for entry in entries.flatten() {
            let candidate = entry
                .path()
                .join("7952987A")
                .join("storage")
                .join("settings")
                .join("settings.xml");
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }
    None
}

pub(crate) fn victory_home_view_for(home: &Path, engine_hint: Option<&str>) -> VictoryHomeView {
    let exists = home.is_dir();
    let settings_name = resolve_settings_name(home, engine_hint);
    let settings_dir = settings_home(home, settings_name);
    let settings_file = settings_dir.join(settings_name);
    let settings_exists = settings_file.is_file();
    let settings_text = std::fs::read_to_string(&settings_file).unwrap_or_default();

    let bindings_file = settings_home(home, "bindings.ini").join("bindings.ini");
    let bindings_exists = bindings_file.is_file();
    let bindings_text = std::fs::read_to_string(&bindings_file).unwrap_or_default();

    let data_dir = if home.join("data").is_dir() {
        home.join("data")
    } else if home.join("profiles").is_dir() || home.join("7952987A").is_dir() {
        home.to_path_buf()
    } else {
        home.join("data")
    };
    let game_settings_file = find_game_settings_xml(&data_dir);
    let (game_settings_path, game_settings_text) = match game_settings_file {
        Some(path) => {
            let text = std::fs::read(&path).ok().map(|b| {
                let slice = if b.len() > 64 * 1024 {
                    &b[..64 * 1024]
                } else {
                    &b[..]
                };
                String::from_utf8_lossy(slice).into_owned()
            });
            (Some(path.display().to_string()), text)
        }
        None => (None, None),
    };

    let saves_path = crate::saves::save_folder(&data_dir);
    let save_slots = saves_path
        .as_deref()
        .map(crate::saves::scan_save_slots)
        .unwrap_or_default();

    let specs = [
        ("data", data_dir.clone()),
        ("cache", home.join("cache")),
        ("warmed", home.join("warmed")),
        ("logs", home.join("logs")),
        ("nvidia-sdk", home.join("nvidia-sdk")),
        ("amd-fidelityfx", home.join("amd-fidelityfx")),
    ];
    let mut folders = Vec::with_capacity(specs.len());
    let mut total_bytes = 0u64;
    let mut cache_bytes = 0u64;
    for (id, path) in specs {
        let dir_exists = path.is_dir();
        let size = if dir_exists {
            crate::storage::dir_size(&path)
        } else {
            0
        };
        total_bytes += size;
        if id == "cache" || id == "warmed" {
            cache_bytes += size;
        }
        folders.push(VictoryFolderEntry {
            id: id.to_owned(),
            path: path.display().to_string(),
            size,
            exists: dir_exists,
        });
    }

    VictoryHomeView {
        root: home.display().to_string(),
        exists,
        total_bytes,
        cache_bytes,
        settings_path: settings_file.display().to_string(),
        settings_exists,
        settings_text,
        bindings_path: bindings_file.display().to_string(),
        bindings_exists,
        bindings_text,
        game_settings_path,
        game_settings_text,
        saves_dir: saves_path.map(|p| p.display().to_string()),
        folders,
        save_slots,
        logs: collect_logs_in(home),
    }
}

pub(crate) fn save_victory_settings_for(
    home: &Path,
    engine_hint: Option<&str>,
    text: &str,
) -> Result<(), String> {
    let settings_name = resolve_settings_name(home, engine_hint);
    if text.len() > 256 * 1024 {
        return Err(format!("{settings_name} exceeds 256 KB."));
    }
    let dir = settings_home(home, settings_name);
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("Could not create {}: {e}", dir.display()))?;
    let path = dir.join(settings_name);
    let normalized = text.replace("\r\n", "\n");
    std::fs::write(&path, normalized)
        .map_err(|e| format!("Could not write {}: {e}", path.display()))
}

pub(crate) fn save_victory_bindings_in(home: &Path, text: &str) -> Result<(), String> {
    if text.len() > 256 * 1024 {
        return Err("bindings.ini exceeds 256 KB.".into());
    }
    let dir = settings_home(home, "bindings.ini");
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("Could not create {}: {e}", dir.display()))?;
    let path = dir.join("bindings.ini");
    let normalized = text.replace("\r\n", "\n");
    std::fs::write(&path, normalized)
        .map_err(|e| format!("Could not write {}: {e}", path.display()))
}

pub(crate) fn clear_victory_cache_in(home: &Path) -> Result<(), String> {
    for sub in ["cache", "warmed"] {
        let dir = home.join(sub);
        if dir.is_dir() {
            std::fs::remove_dir_all(&dir)
                .map_err(|e| format!("Could not clear {}: {e}", dir.display()))?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_vodka_settings_file_is_found_in_the_save_profile() {
        let root = std::env::temp_dir().join(format!("lvi_sdk_settings_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let home = root.join("skuza-oss_vodka");
        let profile = home.join("profiles").join("1797022504938207400").join("7952987A");
        std::fs::create_dir_all(&profile).unwrap();
        std::fs::write(profile.join("settings.ini"), "display_mode = default\n").unwrap();

        assert_eq!(settings_home(&home, "settings.ini"), profile);
        // Nothing there yet: the home is kept, so a first write lands in a sane place.
        assert_eq!(settings_home(&home, "bindings.ini"), home);
        // A Vodka build reads settings.ini, not the VIctory file.
        assert_eq!(resolve_settings_name(&home, Some("vodka")), "settings.ini");
        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn resolves_local_else_shared_cache_and_finds_nested_script() {
        let root = std::env::temp_dir().join(format!("lvi_sdk_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let ws = root.join("ws");
        let proj = root.join("proj");
        let sub = proj.join("VIctory-NVIDIA-2026.11.27");
        std::fs::create_dir_all(sub.join("scripts")).unwrap();
        let script = sub.join("scripts").join("get-nvidia-sdks.ps1");
        std::fs::write(&script, "# test").unwrap();

        let shared_bin = shared_nvidia_bin(&ws);
        std::fs::create_dir_all(&shared_bin).unwrap();
        for dll in NVIDIA_DLLS {
            std::fs::write(shared_bin.join(dll), b"dll").unwrap();
        }

        let shared = SharedSdk {
            cache_dir: sdk_root(&ws),
            dlss_bin: shared_bin.clone(),
            dlss_present: NVIDIA_DLLS.len(),
            dlss_ready: true,
            fsr_bin: shared_amd_bin(&ws),
            fsr_present: 0,
            fsr_ready: false,
        };
        let res = resolve_project_sdk(Some(&proj), &shared);
        assert_eq!(res.dlss_dir.as_deref(), Some(shared_bin.as_path()));
        assert!(res.dlss_shared);
        assert_eq!(res.dlss_script.as_deref(), Some(script.as_path()));

        let local_bin = sub
            .join("nvidia-sdk")
            .join("Streamline")
            .join("bin")
            .join("x64");
        std::fs::create_dir_all(&local_bin).unwrap();
        for dll in NVIDIA_DLLS {
            std::fs::write(local_bin.join(dll), b"dll").unwrap();
        }
        let res_local = resolve_project_sdk(Some(&proj), &shared);
        assert_eq!(res_local.dlss_dir.as_deref(), Some(local_bin.as_path()));
        assert!(!res_local.dlss_shared);

        let _ = std::fs::remove_dir_all(&root);
    }

    #[test]
    fn saves_settings_and_clears_only_cache_in_victory_home() {
        let root = std::env::temp_dir().join(format!("lvi_vh_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let save_file = root.join("data/7952987A/saves/0009/SARC0000~a/v1/0");
        let cache_file = root.join("cache/shaders/00/a.bin");
        let warmed_file = root.join("warmed/hash");
        std::fs::create_dir_all(save_file.parent().unwrap()).unwrap();
        std::fs::create_dir_all(cache_file.parent().unwrap()).unwrap();
        std::fs::create_dir_all(warmed_file.parent().unwrap()).unwrap();
        std::fs::write(&save_file, b"keep-me").unwrap();
        std::fs::write(&cache_file, b"drop-cache").unwrap();
        std::fs::write(&warmed_file, b"drop-warmed").unwrap();

        save_victory_settings_for(&root, None, "VICTORY_FULLSCREEN=1\r\n").unwrap();
        save_victory_bindings_in(&root, "Sensitivity = 0.135\r\nMoveUp = W\r\n").unwrap();
        let view = victory_home_view_for(&root, None);
        assert!(view.settings_exists);
        assert_eq!(view.settings_text, "VICTORY_FULLSCREEN=1\n");
        assert!(view.bindings_exists);
        assert_eq!(view.bindings_text, "Sensitivity = 0.135\nMoveUp = W\n");
        assert_eq!(view.save_slots.len(), 1);
        assert_eq!(view.cache_bytes, 21);

        clear_victory_cache_in(&root).unwrap();
        assert!(!root.join("cache").exists());
        assert!(!root.join("warmed").exists());
        assert!(save_file.is_file());

        let _ = std::fs::remove_dir_all(&root);
    }
}
