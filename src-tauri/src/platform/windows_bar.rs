//! Windows: what the in-game bar (ingame_bar.rs) needs of the system: whether the game has
//! the keyboard, a bar window that never takes it, and Ctrl+Shift+H for the whole system.
//! Adapted from XSEmu (zortos293/XSEmu v0.5.3, GPL-3.0-or-later), launcher/src/core/NativeWindow.cpp
//! and launcher/src/shell/FloatingBar.cpp.

use std::time::Duration;

use windows_sys::Win32::Foundation::{BOOL, HWND, LPARAM, RECT};
use windows_sys::Win32::Graphics::Gdi::{
    GetMonitorInfoW, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTONEAREST,
};
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
    keybd_event, RegisterHotKey, UnregisterHotKey, KEYEVENTF_KEYUP, MOD_ALT, MOD_CONTROL,
    MOD_NOREPEAT, MOD_SHIFT, VK_F1, VK_F12, VK_HOME, VK_INSERT, VK_MEDIA_NEXT_TRACK,
    VK_MEDIA_PLAY_PAUSE, VK_MEDIA_PREV_TRACK,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    EnumWindows, GetClassNameW, GetForegroundWindow, GetWindowLongPtrW, GetWindowRect,
    GetWindowTextW, GetWindowThreadProcessId, IsWindowVisible, MsgWaitForMultipleObjects,
    PeekMessageW, SetWindowLongPtrW, SetWindowPos, ShowWindowAsync, GWL_EXSTYLE, GWL_STYLE,
    HWND_TOP, HWND_TOPMOST, MSG, PM_NOREMOVE, PM_REMOVE, QS_HOTKEY, SWP_ASYNCWINDOWPOS,
    SWP_FRAMECHANGED, SWP_NOACTIVATE, SWP_NOSIZE, SWP_NOZORDER, SWP_SHOWWINDOW, SW_HIDE, WM_HOTKEY,
    WS_CAPTION, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_POPUP, WS_THICKFRAME, WS_VISIBLE,
};

/// The id the bar's hot key is registered under on its thread.
const HOTKEY_ID: i32 = 0x5649; // "VI"

/// Whether the window in front belongs to process `pid`, or is `ours` (the bar itself).
pub(crate) fn in_front(pid: u32, ours: isize) -> bool {
    // SAFETY: plain queries; a null window is answered with process 0.
    unsafe {
        let front = GetForegroundWindow();
        if front.is_null() {
            return false;
        }
        if ours != 0 && front as isize == ours {
            return true;
        }
        let mut owner = 0u32;
        GetWindowThreadProcessId(front, &mut owner);
        owner == pid
    }
}

/// Whether the window in front is `hwnd`.
pub(crate) fn is_front(hwnd: isize) -> bool {
    // SAFETY: a plain query.
    hwnd != 0 && unsafe { GetForegroundWindow() } as isize == hwnd
}

/// Makes the window `hwnd` one that a click never activates and Alt+Tab never lists, so
/// the game keeps the keyboard while the player uses the bar.
pub(crate) fn keep_unfocused(hwnd: isize) {
    if hwnd == 0 {
        return;
    }
    let hwnd = hwnd as HWND;
    // SAFETY: a live window of this process; only its extended style changes.
    unsafe {
        let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE) as u32;
        SetWindowLongPtrW(
            hwnd,
            GWL_EXSTYLE,
            (ex | WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW) as isize,
        );
    }
}

/// Shows the bar at `place` (left, top, width, height in pixels) over everything, without
/// taking the keyboard from the game. Asynchronous: the window's own thread does it.
pub(crate) fn show_bar(hwnd: isize, place: (i32, i32, i32, i32)) {
    if hwnd == 0 {
        return;
    }
    let (x, y, width, height) = place;
    // SAFETY: a live window of this process; only its place and visibility change.
    unsafe {
        SetWindowPos(
            hwnd as HWND,
            HWND_TOPMOST,
            x,
            y,
            width,
            height,
            SWP_NOACTIVATE | SWP_SHOWWINDOW | SWP_ASYNCWINDOWPOS,
        );
    }
}

/// Hides the bar.
pub(crate) fn hide_bar(hwnd: isize) {
    if hwnd != 0 {
        // SAFETY: a live window of this process.
        unsafe { ShowWindowAsync(hwnd as HWND, SW_HIDE) };
    }
}

/// Ctrl+Shift+`key` for the whole system, held by the thread that registered it until
/// dropped there (it is not `Send`). Another program holding the same keys makes
/// `ctrl_shift` give None.
pub(crate) struct Hotkey(std::marker::PhantomData<*const ()>);

impl Hotkey {
    pub(crate) fn parse(spec: &str) -> (u32, u32) {
        let mut mods = MOD_NOREPEAT;
        let mut vk = 0x77u32; // VK_F8
        for part in spec.split('+').map(|s| s.trim()).filter(|s| !s.is_empty()) {
            let up = part.to_ascii_uppercase();
            match up.as_str() {
                "CTRL" | "CONTROL" => mods |= MOD_CONTROL,
                "SHIFT" => mods |= MOD_SHIFT,
                "ALT" => mods |= MOD_ALT,
                "INSERT" | "INS" => vk = VK_INSERT as u32,
                "HOME" => vk = VK_HOME as u32,
                _ if up.starts_with('F') => {
                    if let Ok(n) = up[1..].parse::<u32>() {
                        if (1..=12).contains(&n) {
                            vk = (VK_F1 as u32) + (n - 1);
                        } else if (13..=24).contains(&n) {
                            vk = (VK_F12 as u32) + (n - 12);
                        }
                    }
                }
                _ if up.len() == 1 => {
                    let ch = up.as_bytes()[0];
                    if ch.is_ascii_alphanumeric() {
                        vk = ch as u32;
                    }
                }
                _ => {}
            }
        }
        (mods, vk)
    }

    pub(crate) fn from_spec(spec: &str) -> Option<Self> {
        let (mods, vk) = Self::parse(spec);
        let mut msg: MSG = unsafe { std::mem::zeroed() };
        let ok = unsafe {
            PeekMessageW(&mut msg, std::ptr::null_mut(), 0, 0, PM_NOREMOVE);
            RegisterHotKey(std::ptr::null_mut(), HOTKEY_ID, mods, vk)
        };
        (ok != 0).then_some(Self(std::marker::PhantomData))
    }

    /// Waits up to `wait` for the keys; true when they were pressed.
    pub(crate) fn pressed(&self, wait: Duration) -> bool {
        let millis = u32::try_from(wait.as_millis()).unwrap_or(u32::MAX);
        let mut pressed = false;
        // SAFETY: waits on this thread's own queue, then takes only its hot key messages.
        unsafe {
            MsgWaitForMultipleObjects(0, std::ptr::null(), 0, millis, QS_HOTKEY);
            let mut msg: MSG = std::mem::zeroed();
            while PeekMessageW(
                &mut msg,
                std::ptr::null_mut(),
                WM_HOTKEY,
                WM_HOTKEY,
                PM_REMOVE,
            ) != 0
            {
                pressed |= msg.wParam == HOTKEY_ID as usize;
            }
        }
        pressed
    }
}

impl Drop for Hotkey {
    fn drop(&mut self) {
        // SAFETY: the registration this thread made.
        unsafe { UnregisterHotKey(std::ptr::null_mut(), HOTKEY_ID) };
    }
}

fn find_game_window(pid: u32) -> HWND {
    struct Search {
        pid: u32,
        found: HWND,
    }
    unsafe extern "system" fn cb(hwnd: HWND, lparam: LPARAM) -> BOOL {
        let state = &mut *(lparam as *mut Search);
        if IsWindowVisible(hwnd) == 0 {
            return 1;
        }
        let mut owner = 0u32;
        GetWindowThreadProcessId(hwnd, &mut owner);
        if owner == state.pid {
            let mut r: RECT = std::mem::zeroed();
            if GetWindowRect(hwnd, &mut r) != 0
                && (r.right - r.left) > 100
                && (r.bottom - r.top) > 100
            {
                state.found = hwnd;
                return 0;
            }
        }
        1
    }
    let mut search = Search {
        pid,
        found: std::ptr::null_mut(),
    };
    unsafe {
        EnumWindows(Some(cb), &mut search as *mut Search as LPARAM);
    }
    search.found
}

/// Applies `"fullscreen"`, `"borderless"`, or `"recenter"` to the game's main window.
pub(crate) fn set_game_display(pid: u32, mode: &str) {
    let hwnd = find_game_window(pid);
    if hwnd.is_null() {
        return;
    }
    unsafe {
        let mon = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
        let mut info: MONITORINFO = std::mem::zeroed();
        info.cbSize = std::mem::size_of::<MONITORINFO>() as u32;
        if GetMonitorInfoW(mon, &mut info) == 0 {
            return;
        }
        let mr = info.rcMonitor;
        let mw = mr.right - mr.left;
        let mh = mr.bottom - mr.top;
        match mode {
            "fullscreen" | "borderless" => {
                let style = GetWindowLongPtrW(hwnd, GWL_STYLE) as u32;
                let clean = (style & !(WS_CAPTION | WS_THICKFRAME)) | WS_POPUP | WS_VISIBLE;
                SetWindowLongPtrW(hwnd, GWL_STYLE, clean as isize);
                SetWindowPos(
                    hwnd,
                    HWND_TOP,
                    mr.left,
                    mr.top,
                    mw,
                    mh,
                    SWP_FRAMECHANGED | SWP_SHOWWINDOW | SWP_ASYNCWINDOWPOS,
                );
            }
            "recenter" => {
                let mut wr: RECT = std::mem::zeroed();
                if GetWindowRect(hwnd, &mut wr) != 0 {
                    let w = wr.right - wr.left;
                    let h = wr.bottom - wr.top;
                    let x = mr.left + (mw - w) / 2;
                    let y = mr.top + (mh - h) / 2;
                    SetWindowPos(
                        hwnd,
                        std::ptr::null_mut(),
                        x,
                        y,
                        0,
                        0,
                        SWP_NOSIZE | SWP_NOZORDER | SWP_ASYNCWINDOWPOS,
                    );
                }
            }
            _ => {}
        }
    }
}

/// Mutes or unmutes audio sessions belonging to `pid`. Returns `true` if applied.
pub(crate) fn set_game_mute(pid: u32, mute: bool) -> bool {
    use windows::core::Interface;
    use windows::Win32::Media::Audio::{
        eMultimedia, eRender, IAudioSessionControl2, IAudioSessionManager2, IMMDeviceEnumerator,
        ISimpleAudioVolume, MMDeviceEnumerator,
    };
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL, COINIT_MULTITHREADED,
    };

    unsafe {
        let init = CoInitializeEx(None, COINIT_MULTITHREADED);
        let res = (|| -> windows::core::Result<bool> {
            let enumerator: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let device = enumerator.GetDefaultAudioEndpoint(eRender, eMultimedia)?;
            let mgr: IAudioSessionManager2 = device.Activate(CLSCTX_ALL, None)?;
            let sessions = mgr.GetSessionEnumerator()?;
            let count = sessions.GetCount()?;
            let mut applied = false;
            for i in 0..count {
                if let Ok(ctrl) = sessions.GetSession(i) {
                    if let Ok(ctrl2) = ctrl.cast::<IAudioSessionControl2>() {
                        if ctrl2.GetProcessId().unwrap_or(0) == pid {
                            if let Ok(vol) = ctrl.cast::<ISimpleAudioVolume>() {
                                let _ = vol.SetMute(mute, std::ptr::null());
                                applied = true;
                            }
                        }
                    }
                }
            }
            Ok(applied)
        })();
        if init.is_ok() {
            CoUninitialize();
        }
        res.unwrap_or(false)
    }
}

/// Sends a system media key (`"spotify_play_pause"`, `"spotify_next"`, `"spotify_prev"`).
pub(crate) fn send_media_key(what: &str) {
    let vk = match what {
        "spotify_play_pause" => VK_MEDIA_PLAY_PAUSE as u8,
        "spotify_next" => VK_MEDIA_NEXT_TRACK as u8,
        "spotify_prev" => VK_MEDIA_PREV_TRACK as u8,
        _ => return,
    };
    unsafe {
        keybd_event(vk, 0, 0, 0);
        keybd_event(vk, 0, KEYEVENTF_KEYUP, 0);
    }
}

/// Reads Spotify's desktop window title (`"Artist - Track"`) if running.
pub(crate) fn spotify_now_playing() -> Option<String> {
    struct Search {
        found: Option<String>,
    }
    unsafe extern "system" fn cb(hwnd: HWND, lparam: LPARAM) -> BOOL {
        let state = &mut *(lparam as *mut Search);
        let mut cls = [0u16; 64];
        let clen = GetClassNameW(hwnd, cls.as_mut_ptr(), cls.len() as i32);
        if clen > 0 {
            let class = String::from_utf16_lossy(&cls[..clen as usize]);
            if class.starts_with("Chrome_WidgetWin_") {
                let mut buf = [0u16; 256];
                let len = GetWindowTextW(hwnd, buf.as_mut_ptr(), buf.len() as i32);
                if len > 0 {
                    let title = String::from_utf16_lossy(&buf[..len as usize]);
                    if title.contains(" - ")
                        && !title.contains("Visual Studio")
                        && !title.contains("Chrome")
                        && !title.contains("Edge")
                    {
                        state.found = Some(title);
                        return 0;
                    }
                }
            }
        }
        1
    }
    let mut search = Search { found: None };
    unsafe {
        EnumWindows(Some(cb), &mut search as *mut Search as LPARAM);
    }
    search.found
}

/// Sets the volume (0..=1) of audio sessions belonging to `pid`. Returns `true` if applied.
pub(crate) fn set_game_volume(pid: u32, level: f32) -> bool {
    use windows::core::Interface;
    use windows::Win32::Media::Audio::{
        eMultimedia, eRender, IAudioSessionControl2, IAudioSessionManager2, IMMDeviceEnumerator,
        ISimpleAudioVolume, MMDeviceEnumerator,
    };
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL, COINIT_MULTITHREADED,
    };

    let level = level.clamp(0.0, 1.0);
    unsafe {
        let init = CoInitializeEx(None, COINIT_MULTITHREADED);
        let res = (|| -> windows::core::Result<bool> {
            let enumerator: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let device = enumerator.GetDefaultAudioEndpoint(eRender, eMultimedia)?;
            let mgr: IAudioSessionManager2 = device.Activate(CLSCTX_ALL, None)?;
            let sessions = mgr.GetSessionEnumerator()?;
            let count = sessions.GetCount()?;
            let mut applied = false;
            for i in 0..count {
                if let Ok(ctrl) = sessions.GetSession(i) {
                    if let Ok(ctrl2) = ctrl.cast::<IAudioSessionControl2>() {
                        if ctrl2.GetProcessId().unwrap_or(0) == pid {
                            if let Ok(vol) = ctrl.cast::<ISimpleAudioVolume>() {
                                let _ = vol.SetMasterVolume(level, std::ptr::null());
                                applied = true;
                            }
                        }
                    }
                }
            }
            Ok(applied)
        })();
        if init.is_ok() {
            CoUninitialize();
        }
        res.unwrap_or(false)
    }
}

/// The volume (0..=1) of the audio sessions belonging to `pid`, if any.
pub(crate) fn game_volume(pid: u32) -> Option<f32> {
    use windows::core::Interface;
    use windows::Win32::Media::Audio::{
        eMultimedia, eRender, IAudioSessionControl2, IAudioSessionManager2, IMMDeviceEnumerator,
        ISimpleAudioVolume, MMDeviceEnumerator,
    };
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL, COINIT_MULTITHREADED,
    };

    unsafe {
        let init = CoInitializeEx(None, COINIT_MULTITHREADED);
        let res = (|| -> windows::core::Result<Option<f32>> {
            let enumerator: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let device = enumerator.GetDefaultAudioEndpoint(eRender, eMultimedia)?;
            let mgr: IAudioSessionManager2 = device.Activate(CLSCTX_ALL, None)?;
            let sessions = mgr.GetSessionEnumerator()?;
            let count = sessions.GetCount()?;
            let mut found = None;
            for i in 0..count {
                if let Ok(ctrl) = sessions.GetSession(i) {
                    if let Ok(ctrl2) = ctrl.cast::<IAudioSessionControl2>() {
                        if ctrl2.GetProcessId().unwrap_or(0) == pid {
                            if let Ok(vol) = ctrl.cast::<ISimpleAudioVolume>() {
                                found = vol.GetMasterVolume().ok();
                            }
                        }
                    }
                }
            }
            Ok(found)
        })();
        if init.is_ok() {
            CoUninitialize();
        }
        res.ok().flatten()
    }
}

/// The audio outputs this PC can play to: (id, name, is the default one).
pub(crate) fn audio_devices() -> Vec<(String, String, bool)> {
    use windows::Win32::Devices::FunctionDiscovery::PKEY_Device_FriendlyName;
    use windows::Win32::Media::Audio::{
        eMultimedia, eRender, IMMDeviceEnumerator, MMDeviceEnumerator, DEVICE_STATE_ACTIVE,
    };
    use windows::Win32::System::Com::StructuredStorage::{
        PropVariantClear, PropVariantToStringAlloc,
    };
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, CLSCTX_ALL,
        COINIT_MULTITHREADED, STGM_READ,
    };

    unsafe {
        let init = CoInitializeEx(None, COINIT_MULTITHREADED);
        let res = (|| -> windows::core::Result<Vec<(String, String, bool)>> {
            let enumerator: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let default_id = enumerator
                .GetDefaultAudioEndpoint(eRender, eMultimedia)
                .and_then(|d| d.GetId())
                .map(|id| id.to_string().unwrap_or_default())
                .unwrap_or_default();
            let collection = enumerator.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE)?;
            let count = collection.GetCount()?;
            let mut out = Vec::new();
            for i in 0..count {
                let Ok(device) = collection.Item(i) else {
                    continue;
                };
                let Ok(id) = device.GetId() else {
                    continue;
                };
                let id = id.to_string().unwrap_or_default();
                let mut name = String::new();
                if let Ok(store) = device.OpenPropertyStore(STGM_READ) {
                    if let Ok(mut value) = store.GetValue(&PKEY_Device_FriendlyName) {
                        if let Ok(text) = PropVariantToStringAlloc(&value) {
                            name = text.to_string().unwrap_or_default();
                            CoTaskMemFree(Some(text.0.cast()));
                        }
                        let _ = PropVariantClear(&mut value);
                    }
                }
                if name.is_empty() {
                    name = id.clone();
                }
                out.push((id.clone(), name, id == default_id));
            }
            Ok(out)
        })();
        if init.is_ok() {
            CoUninitialize();
        }
        res.unwrap_or_default()
    }
}

/// Makes `id` (an audio output's id) the default output for sound and multimedia.
pub(crate) fn set_default_audio_device(id: &str) -> bool {
    policy_config::set_default_endpoint(id)
}

const CLSID_POLICY_CONFIG: windows::core::GUID =
    windows::core::GUID::from_u128(0x870af99c_171d_4f9e_af0d_e63df40c2bc9);

// The undocumented Windows interface that changes the default audio device (used by
// Windows' own sound settings). Every method before SetDefaultEndpoint is declared to keep
// the vtable order exact; they are never called here.
#[allow(non_snake_case)]
mod policy_config {
    #[windows::core::interface("f8679f50-850a-41cf-9c72-430f290290c8")]
    pub(crate) unsafe trait IPolicyConfig: windows::core::IUnknown {
        unsafe fn GetMixFormat(
            &self,
            device: windows::core::PCWSTR,
            format: *mut *mut core::ffi::c_void,
        ) -> windows::core::HRESULT;
        unsafe fn GetDeviceFormat(
            &self,
            device: windows::core::PCWSTR,
            default: i32,
            format: *mut *mut core::ffi::c_void,
        ) -> windows::core::HRESULT;
        unsafe fn ResetDeviceFormat(&self, device: windows::core::PCWSTR)
            -> windows::core::HRESULT;
        unsafe fn SetDeviceFormat(
            &self,
            device: windows::core::PCWSTR,
            endpoint: *mut core::ffi::c_void,
            mix: *mut core::ffi::c_void,
        ) -> windows::core::HRESULT;
        unsafe fn GetProcessingPeriod(
            &self,
            device: windows::core::PCWSTR,
            default: i32,
            period: *mut i64,
            minimum: *mut i64,
        ) -> windows::core::HRESULT;
        unsafe fn SetProcessingPeriod(
            &self,
            device: windows::core::PCWSTR,
            period: *mut i64,
        ) -> windows::core::HRESULT;
        unsafe fn GetShareMode(
            &self,
            device: windows::core::PCWSTR,
            mode: *mut core::ffi::c_void,
        ) -> windows::core::HRESULT;
        unsafe fn SetShareMode(
            &self,
            device: windows::core::PCWSTR,
            mode: *mut core::ffi::c_void,
        ) -> windows::core::HRESULT;
        unsafe fn GetPropertyValue(
            &self,
            device: windows::core::PCWSTR,
            key: *const windows::Win32::Foundation::PROPERTYKEY,
            value: *mut core::ffi::c_void,
        ) -> windows::core::HRESULT;
        unsafe fn SetPropertyValue(
            &self,
            device: windows::core::PCWSTR,
            key: *const windows::Win32::Foundation::PROPERTYKEY,
            value: *mut core::ffi::c_void,
        ) -> windows::core::HRESULT;
        unsafe fn SetDefaultEndpoint(
            &self,
            device: windows::core::PCWSTR,
            role: i32,
        ) -> windows::core::HRESULT;
        unsafe fn SetEndpointVisibility(
            &self,
            device: windows::core::PCWSTR,
            visible: i32,
        ) -> windows::core::HRESULT;
    }

    /// Sets the default output for the three roles: console, multimedia, communications.
    pub(crate) fn set_default_endpoint(id: &str) -> bool {
        use windows::core::PCWSTR;
        use windows::Win32::System::Com::{
            CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL, COINIT_MULTITHREADED,
        };

        let wide: Vec<u16> = id.encode_utf16().chain([0]).collect();
        unsafe {
            let init = CoInitializeEx(None, COINIT_MULTITHREADED);
            let res = (|| -> windows::core::Result<bool> {
                let policy: IPolicyConfig =
                    CoCreateInstance(&super::CLSID_POLICY_CONFIG, None, CLSCTX_ALL)?;
                let name = PCWSTR(wide.as_ptr());
                // Windows' own picker sets all three roles.
                let mut ok = true;
                for role in [0, 1, 2] {
                    ok &= policy.SetDefaultEndpoint(name, role).is_ok();
                }
                Ok(ok)
            })();
            if init.is_ok() {
                CoUninitialize();
            }
            res.unwrap_or(false)
        }
    }
}

/// The game's CPU use (percent of one core, so 0–100 × cores) and working set (MB).
pub(crate) fn process_stats(pid: u32) -> Option<(f32, u64)> {
    use windows_sys::Win32::Foundation::{CloseHandle, FILETIME};
    use windows_sys::Win32::System::ProcessStatus::{
        GetProcessMemoryInfo, PROCESS_MEMORY_COUNTERS,
    };
    use windows_sys::Win32::System::Threading::{
        GetProcessTimes, OpenProcess, PROCESS_QUERY_LIMITED_INFORMATION,
    };

    static LAST: std::sync::Mutex<Option<(u32, u64, std::time::Instant)>> =
        std::sync::Mutex::new(None);
    let ticks = |f: &FILETIME| (u64::from(f.dwHighDateTime) << 32) | u64::from(f.dwLowDateTime);

    // SAFETY: a handle opened here is closed before returning; every out-pointer is to a
    // zeroed local of the right type.
    unsafe {
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if handle.is_null() {
            return None;
        }
        let (mut created, mut exited, mut kernel, mut user): (
            FILETIME,
            FILETIME,
            FILETIME,
            FILETIME,
        ) = (
            std::mem::zeroed(),
            std::mem::zeroed(),
            std::mem::zeroed(),
            std::mem::zeroed(),
        );
        let times = GetProcessTimes(handle, &mut created, &mut exited, &mut kernel, &mut user);
        let mut counters: PROCESS_MEMORY_COUNTERS = std::mem::zeroed();
        counters.cb = std::mem::size_of::<PROCESS_MEMORY_COUNTERS>() as u32;
        let memory = GetProcessMemoryInfo(
            handle,
            &mut counters,
            std::mem::size_of::<PROCESS_MEMORY_COUNTERS>() as u32,
        );
        CloseHandle(handle);
        if times == 0 {
            return None;
        }
        let cpu_100ns = ticks(&kernel) + ticks(&user);
        let memory_mb = if memory == 0 {
            counters.WorkingSetSize as u64 / (1024 * 1024)
        } else {
            0
        };
        let now = std::time::Instant::now();
        let mut last = LAST.lock().unwrap();
        let percent = match *last {
            Some((last_pid, last_cpu, at)) if last_pid == pid && now > at => {
                let seconds = now.duration_since(at).as_secs_f64();
                let used = cpu_100ns.saturating_sub(last_cpu) as f64 / 10_000_000.0;
                ((used / seconds) * 100.0) as f32
            }
            _ => 0.0,
        };
        *last = Some((pid, cpu_100ns, now));
        Some((percent, memory_mb))
    }
}

/// The game window's pixels, top-down BGRA: (width, height, pixels).
pub(crate) fn capture_game(pid: u32) -> Option<(u32, u32, Vec<u8>)> {
    use windows_sys::Win32::Graphics::Gdi::{
        BitBlt, CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject, GetDC,
        GetDIBits, ReleaseDC, SelectObject, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, CAPTUREBLT,
        DIB_RGB_COLORS, SRCCOPY,
    };

    let hwnd = find_game_window(pid);
    if hwnd.is_null() {
        return None;
    }
    let mut rect: RECT = unsafe { std::mem::zeroed() };
    if unsafe { GetWindowRect(hwnd, &mut rect) } == 0 {
        return None;
    }
    let (x, y) = (rect.left, rect.top);
    let (width, height) = (rect.right - rect.left, rect.bottom - rect.top);
    if width < 2 || height < 2 {
        return None;
    }
    // SAFETY: every GDI object made here is released before returning; the buffer is
    // exactly the size the header describes.
    unsafe {
        let screen = GetDC(std::ptr::null_mut());
        if screen.is_null() {
            return None;
        }
        let memory = CreateCompatibleDC(screen);
        let bitmap = CreateCompatibleBitmap(screen, width, height);
        let old = SelectObject(memory, bitmap);
        let copied = BitBlt(
            memory,
            0,
            0,
            width,
            height,
            screen,
            x,
            y,
            SRCCOPY | CAPTUREBLT,
        );
        let mut info: BITMAPINFO = std::mem::zeroed();
        info.bmiHeader.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
        info.bmiHeader.biWidth = width;
        info.bmiHeader.biHeight = -height; // top-down rows
        info.bmiHeader.biPlanes = 1;
        info.bmiHeader.biBitCount = 32;
        info.bmiHeader.biCompression = BI_RGB;
        let mut pixels = vec![0u8; width as usize * height as usize * 4];
        let lines = if copied != 0 {
            GetDIBits(
                memory,
                bitmap,
                0,
                height as u32,
                pixels.as_mut_ptr().cast(),
                &mut info,
                DIB_RGB_COLORS,
            )
        } else {
            0
        };
        SelectObject(memory, old);
        DeleteObject(bitmap);
        DeleteDC(memory);
        ReleaseDC(std::ptr::null_mut(), screen);
        if lines == 0 {
            return None;
        }
        Some((width as u32, height as u32, pixels))
    }
}

#[cfg(test)]
mod tests {
    use super::Hotkey;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        MOD_CONTROL, MOD_NOREPEAT, MOD_SHIFT, VK_F8,
    };

    #[test]
    fn parses_overlay_hotkeys() {
        assert_eq!(Hotkey::parse("F8"), (MOD_NOREPEAT, VK_F8 as u32));
        assert_eq!(
            Hotkey::parse("Ctrl+Shift+H"),
            (MOD_NOREPEAT | MOD_CONTROL | MOD_SHIFT, b'H' as u32)
        );
    }
}
