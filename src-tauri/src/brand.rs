//! Who Palmetto Launcher is and where it talks to: one place for the names, links
//! and folders, so a fork only has to change this file.

/// The launcher's name, in the title bar, the folders and the updater.
pub const NAME: &str = "Palmetto Launcher";
/// The version players see. The updater still compares the full semver.
pub const VERSION: &str = "3.0";
/// Who makes it.
pub const TEAM: &str = "Palmetto Launcher (fork of VILauncher)";
/// The site the catalog comes from.
pub const SITE: &str = "https://viportlive.com";
pub const SITE_LABEL: &str = "viportlive.com";
/// The launcher's own code and releases on GitHub (`owner/name`).
pub const REPOSITORY: &str = "Froizz7/Palmetto-Launcher";
pub const SOURCE_URL: &str = "https://github.com/Froizz7/Palmetto-Launcher";
/// The release download the updater looks for.
pub const RELEASE_ASSET: &str = "Palmetto.exe";
#[cfg(target_os = "macos")]
pub const RELEASE_ASSET_MAC: &str = "Palmetto-macos.app.tar.gz";

/// Where the list of projects comes from, tried in order: VIPortLive's
/// launcher feed (PortWatch's tracker with VIPortLive's corrections and
/// hidden entries applied), then PortWatch's own file if VIPortLive is down.
pub const PROJECT_SOURCES: &[(&str, &str)] = &[
    ("VIPortLive", "https://viportlive.com/api/launcher"),
    ("PortWatch", "https://portwatch-vi.xyz/data/tracker.json"),
];

/// actiVIty (activity.wtf): its ranked list of community builds, shown beside PortWatch's on
/// the leaderboard page. The key goes in a header, never in a link.
pub const ACTIVITY_BUILDS: &str = "https://activity.wtf/api/v1/builds";
pub const ACTIVITY_NAME: &str = "actiVIty";

/// The actiVIty API key, from the environment when the launcher runs, else when it was built.
pub fn activity_key() -> Option<String> {
    std::env::var("PALMETTO_ACTIVITY_KEY")
        .ok()
        .or_else(|| option_env!("PALMETTO_ACTIVITY_KEY").map(str::to_owned))
        .or_else(|| std::env::var("VILAUNCHER_ACTIVITY_KEY").ok())
        .or_else(|| option_env!("VILAUNCHER_ACTIVITY_KEY").map(str::to_owned))
        .map(|key| key.trim().to_owned())
        .filter(|key| !key.is_empty())
}

/// The mod catalog the Mods page lists (mod_catalog.rs): the index the catalog's CI builds
/// from `main` of github.com/dazacode/ViL-mods and publishes on GitHub Pages.
pub const MOD_CATALOG: &str = "https://dazacode.github.io/ViL-mods/index.json";
pub const MOD_FEED: &str =
    "https://raw.githubusercontent.com/dazacode/gta6-mods-catalog/main/data/index.json";
/// PortWatch VI's mods catalogue (4lwayz/portwatch-vi), a list to discover mods by their repo.
pub const PORTWATCH_MODS: &str =
    "https://raw.githubusercontent.com/4lwayz/portwatch-vi/main/data/mods.json";
pub const MOD_CATALOG_REPO: &str = "https://github.com/dazacode/ViL-mods";
pub const MOD_CATALOG_CONTRIBUTE: &str =
    "https://github.com/dazacode/ViL-mods/blob/main/CONTRIBUTING.md";

/// The folder under %LOCALAPPDATA% (projects, pictures) and %APPDATA% (settings).
pub const FOLDER: &str = "Palmetto";
/// The launcher's earlier names: settings are carried over from these and
/// already installed projects are found there (see `migrate_old_folders`).
pub const LEGACY_FOLDERS: &[&str] = &[
    "LauncherVI",
    "Palmetto Launcher",
    "VILauncher",
    "Mandyhub",
    "VI Launcher",
];

/// %LOCALAPPDATA% (projects, pictures): on other systems, while developing,
/// the platform's own data folder.
pub fn local_base() -> std::path::PathBuf {
    #[cfg(windows)]
    {
        std::env::var_os("LOCALAPPDATA")
            .map(Into::into)
            .unwrap_or_else(data_base)
    }
    #[cfg(not(windows))]
    {
        data_base()
    }
}

/// %APPDATA% (settings): on other systems, the platform's own data folder.
pub fn roaming_base() -> std::path::PathBuf {
    #[cfg(windows)]
    {
        std::env::var_os("APPDATA")
            .map(Into::into)
            .unwrap_or_else(data_base)
    }
    #[cfg(not(windows))]
    {
        data_base()
    }
}

fn data_base() -> std::path::PathBuf {
    let home = std::env::var_os("HOME").map(std::path::PathBuf::from);
    if cfg!(target_os = "macos") {
        return home
            .map(|h| h.join("Library").join("Application Support"))
            .unwrap_or_else(|| ".".into());
    }
    std::env::var_os("XDG_DATA_HOME")
        .map(Into::into)
        .or_else(|| home.map(|h| h.join(".local").join("share")))
        .unwrap_or_else(|| ".".into())
}

/// What the launcher calls itself to web servers.
pub const USER_AGENT: &str = concat!("Palmetto/", env!("CARGO_PKG_VERSION"));
