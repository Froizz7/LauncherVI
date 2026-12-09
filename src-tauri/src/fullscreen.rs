//! Borderless fullscreen for a game's window: the projects open a normal
//! window with a title bar; once it shows, its frame goes and it covers its
//! whole monitor. Done again for a minute in case the game remakes it.

#[cfg(windows)]
pub fn keep_borderless(pid: u32, target: Option<(i32, i32)>) {
    std::thread::spawn(move || {
        let started = std::time::Instant::now();
        let mut done_once = false;
        let mut placed: HWND = std::ptr::null_mut();
        while started.elapsed() < std::time::Duration::from_secs(if done_once { 60 } else { 600 }) {
            if let Some(hwnd) = find_window(pid) {
                if let Some((x, y)) = target {
                    if placed != hwnd {
                        place_window(hwnd, x, y);
                        placed = hwnd;
                    }
                }
                if !is_borderless(hwnd) {
                    make_borderless(hwnd);
                    done_once = true;
                }
            } else if done_once {
                // The window went: the game ended.
                return;
            }
            std::thread::sleep(std::time::Duration::from_millis(if done_once {
                2000
            } else {
                400
            }));
        }
    });
}

#[cfg(not(windows))]
pub fn keep_borderless(_pid: u32, _target: Option<(i32, i32)>) {}

/// Moves process `pid`'s window onto the display at (`x`, `y`) once it shows, then stops
/// watching: used when the game keeps its own frame (no borderless pass).
#[cfg(windows)]
pub fn move_when_ready(pid: u32, x: i32, y: i32) {
    std::thread::spawn(move || {
        let started = std::time::Instant::now();
        while started.elapsed() < std::time::Duration::from_secs(60) {
            if let Some(hwnd) = find_window(pid) {
                place_window(hwnd, x, y);
                return;
            }
            std::thread::sleep(std::time::Duration::from_millis(400));
        }
    });
}

#[cfg(not(windows))]
pub fn move_when_ready(_pid: u32, _x: i32, _y: i32) {}

/// Whether process `pid` shows its window yet: `None` before it does, else whether
/// that window is borderless (it covers its monitor). Always `None` where it cannot be told.
#[cfg(windows)]
pub fn game_window(pid: u32) -> Option<bool> {
    find_window(pid).map(is_borderless)
}

#[cfg(not(windows))]
pub fn game_window(_pid: u32) -> Option<bool> {
    None
}

/// Where process `pid`'s window is on the screen, in pixels: left, top, width, height.
/// `None` before it shows, and always where it cannot be told.
#[cfg(windows)]
pub fn game_rect(pid: u32) -> Option<(i32, i32, i32, i32)> {
    let hwnd = find_window(pid)?;
    let mut r = RECT {
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
    };
    // SAFETY: a live window handle and an out pointer.
    (unsafe { GetWindowRect(hwnd, &mut r) } != 0).then_some((
        r.left,
        r.top,
        r.right - r.left,
        r.bottom - r.top,
    ))
}

/// Gives the keyboard back to process `pid`'s window (the in-game bar must never keep it).
#[cfg(windows)]
pub fn focus_game(pid: u32) {
    if let Some(hwnd) = find_window(pid) {
        // SAFETY: a live window handle; the call only asks for it to come to the front.
        unsafe { SetForegroundWindow(hwnd) };
    }
}

#[cfg(not(windows))]
pub fn focus_game(_pid: u32) {}

#[cfg(not(windows))]
pub fn game_rect(_pid: u32) -> Option<(i32, i32, i32, i32)> {
    None
}

#[cfg(windows)]
use ::windows::Win32::Graphics::Dxgi::Common::DXGI_COLOR_SPACE_RGB_FULL_G2084_NONE_P2020;
#[cfg(windows)]
use windows_sys::Win32::Devices::Display::*;
#[cfg(windows)]
use windows_sys::Win32::{Foundation::*, Graphics::Gdi::*, UI::WindowsAndMessaging::*};

/// The biggest visible top-level window of process `pid`.
#[cfg(windows)]
fn find_window(pid: u32) -> Option<HWND> {
    struct Search {
        pid: u32,
        best: HWND,
        area: i64,
    }
    unsafe extern "system" fn each(hwnd: HWND, data: LPARAM) -> BOOL {
        // SAFETY: `data` is the `Search` below, alive during the enumeration.
        let s = unsafe { &mut *(data as *mut Search) };
        let mut owner = 0u32;
        // SAFETY: a window handle from the enumeration.
        unsafe { GetWindowThreadProcessId(hwnd, &mut owner) };
        if owner == s.pid && unsafe { IsWindowVisible(hwnd) } != 0 {
            let mut r = RECT {
                left: 0,
                top: 0,
                right: 0,
                bottom: 0,
            };
            // SAFETY: as above, and an out pointer.
            unsafe { GetWindowRect(hwnd, &mut r) };
            let area = i64::from(r.right - r.left) * i64::from(r.bottom - r.top);
            if area > s.area {
                s.area = area;
                s.best = hwnd;
            }
        }
        1
    }
    let mut s = Search {
        pid,
        best: std::ptr::null_mut(),
        area: 0,
    };
    // SAFETY: the callback reads `s` only during this call.
    unsafe { EnumWindows(Some(each), &mut s as *mut Search as LPARAM) };
    (!s.best.is_null() && s.area > 200 * 200).then_some(s.best)
}

#[cfg(windows)]
fn is_borderless(hwnd: HWND) -> bool {
    // SAFETY: a live window handle.
    let style = unsafe { GetWindowLongPtrW(hwnd, GWL_STYLE) } as u32;
    style & WS_CAPTION == 0
}

#[cfg(windows)]
fn make_borderless(hwnd: HWND) {
    // SAFETY: a live window of the game's; only its frame and place change.
    unsafe {
        let style = GetWindowLongPtrW(hwnd, GWL_STYLE) as u32;
        let frame = WS_CAPTION | WS_THICKFRAME | WS_MINIMIZEBOX | WS_MAXIMIZEBOX | WS_SYSMENU;
        SetWindowLongPtrW(
            hwnd,
            GWL_STYLE,
            ((style & !frame) | WS_POPUP | WS_VISIBLE) as isize,
        );
        let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE) as u32;
        let edges = WS_EX_DLGMODALFRAME | WS_EX_CLIENTEDGE | WS_EX_STATICEDGE | WS_EX_WINDOWEDGE;
        SetWindowLongPtrW(hwnd, GWL_EXSTYLE, (ex & !edges) as isize);
        let monitor = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
        let mut info: MONITORINFO = std::mem::zeroed();
        info.cbSize = std::mem::size_of::<MONITORINFO>() as u32;
        if GetMonitorInfoW(monitor, &mut info) != 0 {
            let r = info.rcMonitor;
            SetWindowPos(
                hwnd,
                HWND_TOP,
                r.left,
                r.top,
                r.right - r.left,
                r.bottom - r.top,
                SWP_FRAMECHANGED | SWP_SHOWWINDOW,
            );
        }
        SetForegroundWindow(hwnd);
    }
}

/// One display the game can move to: its device name, top-left corner, size, and whether it
/// is the primary one.
pub type Monitor = (String, i32, i32, i32, i32, bool);

/// The displays this PC has, as Windows names them.
#[cfg(windows)]
pub fn monitors() -> Vec<Monitor> {
    struct List(Vec<Monitor>);
    unsafe extern "system" fn each(
        monitor: HMONITOR,
        _dc: HDC,
        _rect: *mut RECT,
        data: LPARAM,
    ) -> BOOL {
        // SAFETY: `data` is the `List` below, alive during the enumeration.
        let list = unsafe { &mut *(data as *mut List) };
        let mut info: MONITORINFOEXW = unsafe { std::mem::zeroed() };
        info.monitorInfo.cbSize = std::mem::size_of::<MONITORINFOEXW>() as u32;
        // SAFETY: a monitor handle from the enumeration, and an out pointer to its info.
        if unsafe { GetMonitorInfoW(monitor, &mut info as *mut _ as *mut MONITORINFO) } != 0 {
            let name = String::from_utf16_lossy(&info.szDevice)
                .trim_end_matches('\0')
                .to_string();
            let r = info.monitorInfo.rcMonitor;
            list.0.push((
                name,
                r.left,
                r.top,
                r.right - r.left,
                r.bottom - r.top,
                info.monitorInfo.dwFlags & MONITORINFOF_PRIMARY != 0,
            ));
        }
        1
    }
    let mut list = List(Vec::new());
    // SAFETY: the callback reads `list` only during this call.
    unsafe {
        EnumDisplayMonitors(
            std::ptr::null_mut(),
            std::ptr::null(),
            Some(each),
            &mut list as *mut List as LPARAM,
        )
    };
    list.0
}

#[cfg(not(windows))]
pub fn monitors() -> Vec<Monitor> {
    Vec::new()
}

/// Moves process `pid`'s window onto the display at (`x`, `y`), kept inside its work area,
/// and centres it there. False when the game has no window yet.
#[cfg(windows)]
pub fn move_game_to_monitor(pid: u32, x: i32, y: i32) -> bool {
    let Some(hwnd) = find_window(pid) else {
        return false;
    };
    place_window(hwnd, x, y);
    true
}

/// Moves `hwnd` onto the display at (`x`, `y`), kept inside its work area, and centres it.
#[cfg(windows)]
fn place_window(hwnd: HWND, x: i32, y: i32) {
    // SAFETY: a live window of the game's; only its place changes.
    unsafe {
        let monitor = MonitorFromPoint(POINT { x, y }, MONITOR_DEFAULTTONEAREST);
        let mut info: MONITORINFO = std::mem::zeroed();
        info.cbSize = std::mem::size_of::<MONITORINFO>() as u32;
        if GetMonitorInfoW(monitor, &mut info) == 0 {
            return;
        }
        let work = info.rcWork;
        let mut r = RECT {
            left: 0,
            top: 0,
            right: 0,
            bottom: 0,
        };
        GetWindowRect(hwnd, &mut r);
        let width = (r.right - r.left).min(work.right - work.left);
        let height = (r.bottom - r.top).min(work.bottom - work.top);
        let left = work.left + ((work.right - work.left - width) / 2).max(0);
        let top = work.top + ((work.bottom - work.top - height) / 2).max(0);
        SetWindowPos(hwnd, HWND_TOP, left, top, width, height, SWP_SHOWWINDOW);
        SetForegroundWindow(hwnd);
    }
}

#[cfg(not(windows))]
pub fn move_game_to_monitor(_pid: u32, _x: i32, _y: i32) -> bool {
    false
}

/// HDR state of the display at (`x`, `y`): whether HDR is on, its peak luminance, and the
/// SDR white level Windows uses, both in nits.
#[cfg(windows)]
pub fn hdr_nits(x: i32, y: i32) -> (bool, Option<u32>, Option<u32>) {
    // SAFETY: a point and an out pointer to its monitor's info.
    let device = unsafe {
        let monitor = MonitorFromPoint(POINT { x, y }, MONITOR_DEFAULTTONEAREST);
        let mut info: MONITORINFOEXW = std::mem::zeroed();
        info.monitorInfo.cbSize = std::mem::size_of::<MONITORINFOEXW>() as u32;
        if GetMonitorInfoW(monitor, &mut info as *mut _ as *mut MONITORINFO) == 0 {
            return (false, None, None);
        }
        String::from_utf16_lossy(&info.szDevice)
            .trim_end_matches('\0')
            .to_string()
    };
    let (active, peak) = dxgi_hdr(&device).unwrap_or((false, None));
    (active, peak, white_nits(&device))
}

#[cfg(not(windows))]
pub fn hdr_nits(_x: i32, _y: i32) -> (bool, Option<u32>, Option<u32>) {
    (false, None, None)
}

/// DXGI's word on one display: HDR is on, and its peak luminance in nits.
#[cfg(windows)]
fn dxgi_hdr(device: &str) -> Option<(bool, Option<u32>)> {
    use ::windows::core::Interface;
    use ::windows::Win32::Graphics::Dxgi::{CreateDXGIFactory1, IDXGIFactory1, IDXGIOutput6};
    // SAFETY: plain DXGI reads; the crate reference-counts every interface.
    unsafe {
        let factory: IDXGIFactory1 = CreateDXGIFactory1().ok()?;
        let mut a = 0;
        while let Ok(adapter) = factory.EnumAdapters1(a) {
            a += 1;
            let mut o = 0;
            while let Ok(output) = adapter.EnumOutputs(o) {
                o += 1;
                let Ok(output) = output.cast::<IDXGIOutput6>() else {
                    continue;
                };
                let Ok(desc) = output.GetDesc1() else {
                    continue;
                };
                let name = String::from_utf16_lossy(&desc.DeviceName);
                if !name.trim_end_matches('\0').eq_ignore_ascii_case(device) {
                    continue;
                }
                let active = desc.ColorSpace == DXGI_COLOR_SPACE_RGB_FULL_G2084_NONE_P2020;
                let peak = (active
                    && desc.MaxLuminance.is_finite()
                    && desc.MaxLuminance > 0.0
                    && desc.MaxLuminance <= 10_000.0)
                    .then(|| desc.MaxLuminance.round() as u32);
                return Some((active, peak));
            }
        }
    }
    None
}

/// The SDR white level Windows reports for one display, in nits (thousandths of 80 nits).
#[cfg(windows)]
fn white_nits(device: &str) -> Option<u32> {
    let flags = QDC_ONLY_ACTIVE_PATHS;
    let (mut paths, mut modes) = (0u32, 0u32);
    // SAFETY: sizes asked first, then buffers of exactly those sizes; every device-info
    // packet is zeroed and given its type and size before the call reads it.
    unsafe {
        if GetDisplayConfigBufferSizes(flags, &mut paths, &mut modes) != 0 {
            return None;
        }
        let mut path_buf: Vec<DISPLAYCONFIG_PATH_INFO> = vec![std::mem::zeroed(); paths as usize];
        let mut mode_buf: Vec<DISPLAYCONFIG_MODE_INFO> = vec![std::mem::zeroed(); modes as usize];
        if QueryDisplayConfig(
            flags,
            &mut paths,
            path_buf.as_mut_ptr(),
            &mut modes,
            mode_buf.as_mut_ptr(),
            std::ptr::null_mut(),
        ) != 0
        {
            return None;
        }
        for path in &path_buf[..paths as usize] {
            let mut source: DISPLAYCONFIG_SOURCE_DEVICE_NAME = std::mem::zeroed();
            source.header.r#type = DISPLAYCONFIG_DEVICE_INFO_GET_SOURCE_NAME;
            source.header.size = std::mem::size_of::<DISPLAYCONFIG_SOURCE_DEVICE_NAME>() as u32;
            source.header.adapterId = path.sourceInfo.adapterId;
            source.header.id = path.sourceInfo.id;
            if DisplayConfigGetDeviceInfo(&mut source.header) != 0 {
                continue;
            }
            let name = String::from_utf16_lossy(&source.viewGdiDeviceName);
            if !name.trim_end_matches('\0').eq_ignore_ascii_case(device) {
                continue;
            }
            let mut white: DISPLAYCONFIG_SDR_WHITE_LEVEL = std::mem::zeroed();
            white.header.r#type = DISPLAYCONFIG_DEVICE_INFO_GET_SDR_WHITE_LEVEL;
            white.header.size = std::mem::size_of::<DISPLAYCONFIG_SDR_WHITE_LEVEL>() as u32;
            white.header.adapterId = path.targetInfo.adapterId;
            white.header.id = path.targetInfo.id;
            if DisplayConfigGetDeviceInfo(&mut white.header) != 0 || white.SDRWhiteLevel == 0 {
                return None;
            }
            return Some((f64::from(white.SDRWhiteLevel) * 0.08).round() as u32);
        }
    }
    None
}
