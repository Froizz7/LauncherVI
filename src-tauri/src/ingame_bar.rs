//! The in-game bar: a thin strip at the top of the game's screen while it plays, with the
//! build's name, how long it has run, Show launcher and Stop. It shows only while the game
//! has the keyboard (so it goes with the game behind another window), never takes the
//! keyboard itself, and Ctrl+Shift+H hides it or brings it back. The player turns it on in
//! Settings › Shaders and launch; it is off by default, as an always-on-top window over a fullscreen game
//! is something to ask for.
//!
//! The page is the launcher's own (`src/features/overlay`), told apart by this window's
//! label; it asks `info` once a second and sends the two buttons back (main.rs).
//!
//! Windows only: elsewhere the game's window cannot be followed, and nothing opens.
//! Adapted from XSEmu (zortos293/XSEmu v0.5.3, GPL-3.0-or-later), launcher/src/shell/FloatingBar.cpp.

use std::sync::{Mutex, OnceLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

pub const LABEL: &str = "ingame-bar";

/// The bar's size and its gap from the top of the screen, in logical pixels. Kept in step
/// with the page's layout.
const WIDTH: f64 = 540.0;
const HEIGHT: f64 = 260.0;
const TOP_GAP: f64 = 12.0;
/// How often the game's window and the hot key are looked at.
const POLL: Duration = Duration::from_millis(250);

static APP: OnceLock<AppHandle> = OnceLock::new();
static SHOWN: Mutex<Showing> = Mutex::new(Showing::new());
static HOTKEY_SPEC: Mutex<Option<String>> = Mutex::new(None);

/// What the bar's page shows.
#[derive(Clone, Serialize, Debug, PartialEq)]
pub struct Info {
    /// The build's name, as the library shows it.
    name: String,
    /// Project repo identifier, used by Restart.
    repo: String,
    /// The build's version: a short commit or a release's tag; none for a build found on the PC.
    build: Option<String>,
    /// When Play started the game, in milliseconds since 1970: the page counts the time from it.
    started_at: u64,
    /// The player pressed Stop: the game is closing.
    stopping: bool,
    /// Hotkey works (another program may hold those keys).
    hotkey: bool,
    /// Configured hotkey label (e.g. "F8").
    hotkey_label: String,
    /// Game audio is currently muted.
    muted: bool,
    /// Discord Rich Presence enabled.
    rpc_enabled: bool,
    /// Discord Rich Presence shows build name.
    rpc_show_build: bool,
    /// `spotify_radio.dll` is active in one of the runtime mod folders.
    spotify_installed: bool,
    /// Currently playing Spotify track ("Artist - Track"), if detected.
    spotify_track: Option<String>,
    /// The game's volume on its audio session (0..=1).
    volume: f32,
    /// The audio outputs to choose from.
    devices: Vec<Device>,
    /// The game's use of the PC, for the Stats tab.
    stats: Stats,
    /// The bar's size step (0: 100 %, 1: 125 %, 2: 150 %).
    scale: usize,
    /// Where the player dragged it from its first place.
    offset: (i32, i32),
}

/// One audio output.
#[derive(Clone, Serialize, Debug, PartialEq)]
pub struct Device {
    pub id: String,
    pub name: String,
    pub default: bool,
}

/// What the game uses right now.
#[derive(Clone, Serialize, Debug, Default, PartialEq)]
pub struct Stats {
    /// Percent of one core, so it can pass 100 on a multi-core PC.
    pub cpu: f32,
    /// Working set, in MB.
    pub memory_mb: u64,
    /// The game window's size.
    pub width: u32,
    pub height: u32,
}

/// The bar's size steps.
pub const SCALES: [f64; 3] = [1.0, 1.25, 1.5];

#[derive(Clone, Copy)]
struct Layout {
    scale: usize,
    offset: (i32, i32),
}

static LAYOUT: Mutex<Layout> = Mutex::new(Layout {
    scale: 0,
    offset: (0, 0),
});

/// Sets the bar's place and size from the saved settings when a Play follows a game.
pub fn set_layout(scale: usize, offset: Option<(i32, i32)>) {
    let mut layout = LAYOUT.lock().unwrap();
    layout.scale = scale.min(SCALES.len() - 1);
    layout.offset = offset.unwrap_or((0, 0));
}

pub fn set_scale(step: usize) {
    LAYOUT.lock().unwrap().scale = step.min(SCALES.len() - 1);
}

pub fn set_offset(offset: (i32, i32)) {
    LAYOUT.lock().unwrap().offset = offset;
}

fn layout() -> (usize, (i32, i32)) {
    let layout = *LAYOUT.lock().unwrap();
    (layout.scale.min(SCALES.len() - 1), layout.offset)
}

struct Showing {
    /// Which showing is current: an F1 restart's new start takes over from the old one.
    generation: u64,
    pid: Option<u32>,
    info: Option<Info>,
    /// Hidden until toggled by the hotkey (e.g. F8).
    hidden: bool,
}

impl Showing {
    const fn new() -> Self {
        Self {
            generation: 0,
            pid: None,
            info: None,
            hidden: false,
        }
    }

    fn begin(&mut self, pid: u32, info: Info, start_hidden: bool) -> u64 {
        if self.info.is_none() {
            self.hidden = start_hidden;
        }
        self.generation += 1;
        self.pid = Some(pid);
        self.info = Some(info);
        self.generation
    }

    fn current(&self, showing: u64) -> bool {
        self.generation == showing && self.info.is_some()
    }

    /// Ends `showing` if it is still current; false when a newer one took over.
    fn end(&mut self, showing: u64) -> bool {
        if !self.current(showing) {
            return false;
        }
        self.pid = None;
        self.info = None;
        self.hidden = false;
        true
    }
}

pub fn set_hotkey(spec: &str) {
    let clean = spec.trim();
    let val = if clean.is_empty() { "F8" } else { clean }.to_owned();
    *HOTKEY_SPEC.lock().unwrap() = Some(val.clone());
    if let Some(info) = SHOWN.lock().unwrap().info.as_mut() {
        info.hotkey_label = val;
    }
}

fn current_hotkey_spec() -> String {
    HOTKEY_SPEC
        .lock()
        .unwrap()
        .clone()
        .unwrap_or_else(|| "F8".to_owned())
}

pub fn current_repo() -> Option<String> {
    SHOWN.lock().unwrap().info.as_ref().map(|i| i.repo.clone())
}

pub fn set_hidden(hidden: bool) {
    SHOWN.lock().unwrap().hidden = hidden;
}

pub fn set_display(mode: &str) {
    if let Some(pid) = SHOWN.lock().unwrap().pid {
        crate::platform::set_game_display(pid, mode);
    }
}

pub fn toggle_mute() -> bool {
    let (pid, next_mute) = {
        let mut s = SHOWN.lock().unwrap();
        let next = s.info.as_ref().is_some_and(|i| !i.muted);
        if let Some(info) = s.info.as_mut() {
            info.muted = next;
        }
        (s.pid, next)
    };
    if let Some(pid) = pid {
        crate::platform::set_game_mute(pid, next_mute);
    }
    next_mute
}

pub fn sync_rpc_flags(enabled: bool, show_build: bool) {
    if let Some(info) = SHOWN.lock().unwrap().info.as_mut() {
        info.rpc_enabled = enabled;
        info.rpc_show_build = show_build;
    }
}

/// Called once the launcher's window exists, so Play can open the bar.
pub fn init(app: AppHandle) {
    let _ = APP.set(app);
}

/// Now, in milliseconds since 1970: when a Play started.
pub fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| u64::try_from(d.as_millis()).unwrap_or(u64::MAX))
}

/// The version shown beside the name: a commit's first seven characters, a release's tag as
/// it is, nothing for a build found on the PC (`local`) or none recorded.
pub fn build_label(built: Option<&str>) -> Option<String> {
    let built = built?.trim();
    if built.is_empty() || built == "local" {
        return None;
    }
    let commit = built.len() >= 12 && built.chars().all(|c| c.is_ascii_hexdigit());
    Some(if commit {
        built[..7].to_string()
    } else {
        built.chars().take(32).collect()
    })
}

/// What the page shows; none when no game is followed.
pub fn info() -> Option<Info> {
    let (pid, mut info) = {
        let shown = SHOWN.lock().unwrap();
        (shown.pid, shown.info.clone()?)
    };
    if info.spotify_installed {
        info.spotify_track = crate::platform::spotify_now_playing();
    }
    if let Some(pid) = pid {
        if let Some(volume) = crate::platform::game_volume(pid) {
            info.volume = volume;
        }
        info.devices = crate::platform::audio_devices()
            .into_iter()
            .map(|(id, name, default)| Device { id, name, default })
            .collect();
        if let Some((cpu, memory_mb)) = crate::platform::process_stats(pid) {
            info.stats.cpu = cpu;
            info.stats.memory_mb = memory_mb;
        }
        if let Some(rect) = crate::fullscreen::game_rect(pid) {
            info.stats.width = rect.2.max(0) as u32;
            info.stats.height = rect.3.max(0) as u32;
        }
    }
    let (scale, offset) = layout();
    info.scale = scale;
    info.offset = offset;
    Some(info)
}

/// Sets the game's volume (0..=1) and remembers it.
pub fn set_volume(level: f32) -> f32 {
    let level = level.clamp(0.0, 1.0);
    let pid = {
        let mut shown = SHOWN.lock().unwrap();
        if let Some(info) = shown.info.as_mut() {
            info.volume = level;
        }
        shown.pid
    };
    if let Some(pid) = pid {
        crate::platform::set_game_volume(pid, level);
    }
    level
}

/// Makes an audio output the default one. Whether the system took it.
pub fn set_device(id: &str) -> bool {
    crate::platform::set_default_audio_device(id)
}

/// Saves the current save folder as a checkpoint. Its path, or why not.
pub fn checkpoint() -> Result<String, String> {
    let repo = current_repo().ok_or_else(|| "No game is running.".to_owned())?;
    let project = crate::launcher::project_data(&repo);
    let source =
        crate::saves::save_folder(&project).ok_or_else(|| "No save to copy yet.".to_owned())?;
    let root = crate::launcher::workspace().join("checkpoints");
    let stamp = crate::job_log::history_stamp(SystemTime::now());
    crate::saves::checkpoint(&root, &format!("In-game {stamp}"), &source)
        .map(|path| path.display().to_string())
        .map_err(|error| error.to_string())
}

/// Takes a picture of the game window and saves it as a PNG. Its path, or why not.
pub fn capture() -> Result<String, String> {
    let pid = SHOWN.lock().unwrap().pid.ok_or("No game is running.")?;
    // The bar is over the game: it goes for the picture, and comes back after.
    set_hidden(true);
    std::thread::sleep(Duration::from_millis(450));
    let shot = crate::platform::capture_game(pid);
    set_hidden(false);
    let (width, height, mut pixels) =
        shot.ok_or_else(|| "The game's window could not be captured.".to_owned())?;
    for pixel in pixels.chunks_exact_mut(4) {
        pixel.swap(0, 2); // BGRA -> RGBA
    }
    let png = crate::png::encode_rgba(width, height, &pixels);
    let folder = crate::launcher::workspace().join("screenshots");
    std::fs::create_dir_all(&folder)
        .map_err(|error| format!("Could not make the screenshots folder: {error}"))?;
    let path = folder.join(format!("LauncherVI-{}.png", now_ms()));
    std::fs::write(&path, png)
        .map_err(|error| format!("Could not save the screenshot: {error}"))?;
    Ok(path.display().to_string())
}

/// The player pressed Stop on the bar: it says so until the game has closed.
pub fn mark_stopping() {
    if let Some(info) = SHOWN.lock().unwrap().info.as_mut() {
        info.stopping = true;
    }
}

/// Brings the launcher's window to the front (the game goes behind it, and the bar with it).
pub fn show_launcher(app: &AppHandle) {
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.show();
        let _ = main.unminimize();
        let _ = main.set_focus();
    }
}

/// Follows the game process `pid` that Play just started: the bar shows over its window
/// while it has the keyboard, until `running` says the game has ended. Returns at once.
pub fn follow(
    pid: u32,
    repo: String,
    name: String,
    build: Option<String>,
    started_at: u64,
    start_visible: bool,
    running: impl Fn() -> bool + Send + 'static,
) {
    if !cfg!(windows) {
        return;
    }
    let Some(app) = APP.get().cloned() else {
        return;
    };
    let (rpc_enabled, rpc_show_build) = crate::discord_rpc::status();
    let spotify_installed = crate::mods::runtime_mods_list().into_iter().any(|rt| {
        rt.items
            .iter()
            .any(|m| m.on && m.file.eq_ignore_ascii_case("spotify_radio.dll"))
    });
    let showing = SHOWN.lock().unwrap().begin(
        pid,
        Info {
            name,
            repo,
            build,
            started_at,
            stopping: false,
            hotkey: false,
            hotkey_label: current_hotkey_spec(),
            muted: false,
            rpc_enabled,
            rpc_show_build,
            spotify_installed,
            spotify_track: None,
            volume: 1.0,
            devices: Vec::new(),
            stats: Stats::default(),
            scale: layout().0,
            offset: (0, 0),
        },
        !start_visible,
    );
    std::thread::spawn(move || watch(&app, pid, showing, &running));
}

fn watch(app: &AppHandle, pid: u32, showing: u64, running: &impl Fn() -> bool) {
    let mut hotkey: Option<crate::platform::Hotkey> = None;
    let mut active_spec = String::new();
    let mut window: Option<isize> = None;
    let mut placed: Option<Rect> = None;
    let mut visible = false;
    while SHOWN.lock().unwrap().current(showing) && running() {
        let wanted_spec = current_hotkey_spec();
        if hotkey.is_none() || active_spec != wanted_spec {
            drop(hotkey.take());
            hotkey = crate::platform::Hotkey::from_spec(&wanted_spec);
            active_spec = wanted_spec;
            if let Some(info) = SHOWN.lock().unwrap().info.as_mut() {
                info.hotkey = hotkey.is_some();
            }
        }
        let pressed = match &hotkey {
            Some(keys) => keys.pressed(POLL),
            None => {
                std::thread::sleep(POLL);
                false
            }
        };
        let hidden = {
            let mut shown = SHOWN.lock().unwrap();
            if !shown.current(showing) {
                break;
            }
            if pressed {
                shown.hidden = !shown.hidden;
            }
            shown.hidden
        };
        let ours = window.unwrap_or(0);
        let game = crate::fullscreen::game_rect(pid);
        // The game's own splash covers the start: the bar waits for it to go.
        let splash = app.get_webview_window(crate::splash::LABEL).is_some();
        let wanted = !hidden && !splash && crate::platform::in_front(pid, ours);
        // A click on the bar leaves the keyboard with the game; should the system hand it
        // to the bar anyway, it goes back to the game.
        if ours != 0 && crate::platform::is_front(ours) {
            crate::fullscreen::focus_game(pid);
        }
        let (Some(game), true) = (game, wanted) else {
            if visible {
                if let Some(hwnd) = window {
                    crate::platform::hide_bar(hwnd);
                }
                visible = false;
            }
            continue;
        };
        if window.is_none() {
            window = open(app);
        }
        let Some(hwnd) = window else {
            continue;
        };
        let monitors = monitors(app);
        let (step, offset) = layout();
        let Some(target) = place(game, &monitors, SCALES[step], offset) else {
            continue;
        };
        if !visible || placed != Some(target) {
            crate::platform::show_bar(hwnd, target);
            placed = Some(target);
            visible = true;
        }
    }
    let ended = SHOWN.lock().unwrap().end(showing);
    if ended {
        if let Some(window) = app.get_webview_window(LABEL) {
            let _ = window.close();
        }
    }
}

/// The bar's window, made hidden and unfocused; an earlier start's (an F1 restart's) is
/// reused. Its native handle, which the system calls below take.
fn open(app: &AppHandle) -> Option<isize> {
    if let Some(window) = app.get_webview_window(LABEL) {
        return Some(native(&window)).filter(|hwnd| *hwnd != 0);
    }
    let window = WebviewWindowBuilder::new(app, LABEL, WebviewUrl::App("index.html".into()))
        .title(crate::brand::NAME)
        .inner_size(WIDTH, HEIGHT)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .resizable(false)
        .maximizable(false)
        .minimizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .focusable(false)
        .visible(false)
        .build()
        .ok()?;
    let hwnd = native(&window);
    crate::platform::keep_unfocused(hwnd);
    Some(hwnd).filter(|hwnd| *hwnd != 0)
}

#[cfg(windows)]
fn native(window: &tauri::WebviewWindow) -> isize {
    window.hwnd().map_or(0, |hwnd| hwnd.0 as isize)
}

#[cfg(not(windows))]
fn native(_window: &tauri::WebviewWindow) -> isize {
    0
}

/// A screen rectangle in pixels: left, top, width, height.
pub type Rect = (i32, i32, i32, i32);

/// The screens: their rectangles in pixels and their scale.
fn monitors(app: &AppHandle) -> Vec<(Rect, f64)> {
    app.available_monitors()
        .unwrap_or_default()
        .iter()
        .map(|m| {
            let (position, size) = (m.position(), m.size());
            let rect = (
                position.x,
                position.y,
                i32::try_from(size.width).unwrap_or(i32::MAX),
                i32::try_from(size.height).unwrap_or(i32::MAX),
            );
            (rect, m.scale_factor())
        })
        .collect()
}

/// Where the bar goes for a game window at `game`: centred at the top of the screen that
/// holds the middle of the game (else the one it overlaps most), in that screen's scale.
fn place(game: Rect, monitors: &[(Rect, f64)], bar_scale: f64, offset: (i32, i32)) -> Option<Rect> {
    let (cx, cy) = (game.0 + game.2 / 2, game.1 + game.3 / 2);
    let contains = |r: &Rect| cx >= r.0 && cx < r.0 + r.2 && cy >= r.1 && cy < r.1 + r.3;
    let overlap = |r: &Rect| {
        let w = (game.0 + game.2).min(r.0 + r.2) - game.0.max(r.0);
        let h = (game.1 + game.3).min(r.1 + r.3) - game.1.max(r.1);
        i64::from(w.max(0)) * i64::from(h.max(0))
    };
    let (screen, factor) = monitors
        .iter()
        .find(|(r, _)| contains(r))
        .or_else(|| monitors.iter().max_by_key(|(r, _)| overlap(r)))?;
    let px = |logical: f64| (logical * bar_scale * factor).round() as i32;
    let (width, height) = (px(WIDTH).min(screen.2), px(HEIGHT));
    // The player's drag moves it from the first place, kept inside the screen.
    let x = (screen.0
        + (screen.2 - width) / 2
        + (f64::from(offset.0) * bar_scale * factor).round() as i32)
        .clamp(screen.0, screen.0 + screen.2 - width);
    let y = (screen.1 + px(TOP_GAP) + (f64::from(offset.1) * bar_scale * factor).round() as i32)
        .clamp(screen.1, screen.1 + screen.3 - height);
    Some((x, y, width, height))
}

#[test]
fn the_bar_sits_at_the_top_middle_of_the_games_screen() {
    let left = ((0, 0, 1920, 1080), 1.0);
    let right = ((1920, -200, 2560, 1440), 1.5);
    // A fullscreen game on the second screen, scaled 150 %.
    assert_eq!(
        place((1920, -200, 2560, 1440), &[left, right], 1.0, (0, 0)),
        Some((1920 + (2560 - 810) / 2, -200 + 18, 810, 390))
    );
    // A window whose middle is on the first screen.
    assert_eq!(
        place((100, 100, 1280, 720), &[left, right], 1.0, (0, 0)),
        Some(((1920 - 540) / 2, 12, 540, 260))
    );
    // Its middle off every screen: the one it overlaps most.
    assert_eq!(
        place((1800, 1000, 400, 400), &[left, right], 1.0, (0, 0)).map(|r| r.0),
        Some(1920 + (2560 - 810) / 2)
    );
    assert_eq!(place((0, 0, 10, 10), &[], 1.0, (0, 0)), None);
}

#[test]
fn the_bar_keeps_the_size_and_place_the_player_chose() {
    let target = place(
        (0, 0, 1920, 1080),
        &[((0, 0, 1920, 1080), 1.0)],
        SCALES[1],
        (100, 40),
    )
    .unwrap();
    assert_eq!(target.2, (WIDTH * SCALES[1]) as i32);
    assert_eq!(target.0, (1920 - target.2) / 2 + (100.0 * SCALES[1]) as i32);
    assert_eq!(target.1, ((TOP_GAP + 40.0) * SCALES[1]) as i32);
    // A drag past the screen's edge stops at it.
    let target = place(
        (0, 0, 1920, 1080),
        &[((0, 0, 1920, 1080), 1.0)],
        SCALES[1],
        (-5000, -5000),
    )
    .unwrap();
    assert_eq!((target.0, target.1), (0, 0));
}

#[test]
fn the_version_is_short() {
    assert_eq!(
        build_label(Some("0123456789abcdef0123456789abcdef01234567\n")),
        Some("0123456".into())
    );
    assert_eq!(build_label(Some("v1.4.2")), Some("v1.4.2".into()));
    assert_eq!(build_label(Some("local")), None);
    assert_eq!(build_label(Some("  ")), None);
    assert_eq!(build_label(None), None);
}

#[test]
fn a_restart_keeps_the_bar_and_its_choice() {
    let info = |name: &str| Info {
        name: name.into(),
        repo: format!("owner/{name}"),
        build: None,
        started_at: 1,
        stopping: false,
        hotkey: false,
        hotkey_label: "F8".into(),
        muted: false,
        rpc_enabled: true,
        rpc_show_build: true,
        spotify_installed: false,
        spotify_track: None,
        volume: 1.0,
        devices: Vec::new(),
        stats: Stats::default(),
        scale: 0,
        offset: (0, 0),
    };
    let mut shown = Showing::new();
    let first = shown.begin(1, info("a"), false);
    shown.hidden = true;
    // The F1 menu's restart: a new start before the first watcher ends.
    let second = shown.begin(2, info("a"), false);
    assert!(shown.hidden, "hidden stays hidden across a restart");
    assert!(
        !shown.end(first),
        "the old watcher leaves the new one's bar"
    );
    assert!(shown.current(second));
    assert!(shown.end(second));
    assert!(shown.info.is_none() && !shown.hidden);
    // The next Play starts shown again.
    let mut shown = Showing::new();
    shown.hidden = true;
    let third = shown.begin(3, info("b"), false);
    assert!(!shown.hidden && shown.current(third));
}
