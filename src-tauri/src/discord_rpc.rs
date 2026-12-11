//! Lightweight Discord Rich Presence over Discord's local IPC pipe (`discord-ipc-0..9`).
//! No external crate needed; fails silently if Discord is not running.

use std::io::Write;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

const CLIENT_ID: &str = "1348731982341234740";

#[cfg(windows)]
type Pipe = std::fs::File;
#[cfg(unix)]
type Pipe = std::os::unix::net::UnixStream;

struct RpcState {
    enabled: bool,
    show_build: bool,
    build_name: Option<String>,
    started_sec: Option<u64>,
    pipe: Option<Pipe>,
}

static STATE: Mutex<RpcState> = Mutex::new(RpcState {
    enabled: true,
    show_build: true,
    build_name: None,
    started_sec: None,
    pipe: None,
});

fn encode_frame(opcode: u32, payload: &str) -> Vec<u8> {
    let bytes = payload.as_bytes();
    let mut buf = Vec::with_capacity(8 + bytes.len());
    buf.extend_from_slice(&opcode.to_le_bytes());
    buf.extend_from_slice(&(bytes.len() as u32).to_le_bytes());
    buf.extend_from_slice(bytes);
    buf
}

fn open_pipe() -> Option<Pipe> {
    for i in 0..10 {
        #[cfg(windows)]
        {
            let path = format!(r"\\.\pipe\discord-ipc-{i}");
            if let Ok(file) = std::fs::OpenOptions::new()
                .read(true)
                .write(true)
                .open(&path)
            {
                return Some(file);
            }
        }
        #[cfg(unix)]
        {
            let base = std::env::var("XDG_RUNTIME_DIR")
                .or_else(|_| std::env::var("TMPDIR"))
                .unwrap_or_else(|_| "/tmp".to_owned());
            let path = format!("{}/discord-ipc-{i}", base.trim_end_matches('/'));
            if let Ok(stream) = std::os::unix::net::UnixStream::connect(&path) {
                return Some(stream);
            }
        }
    }
    None
}

fn send_packet(pipe: &mut Pipe, opcode: u32, payload: &str) -> std::io::Result<()> {
    let frame = encode_frame(opcode, payload);
    pipe.write_all(&frame)?;
    pipe.flush()
}

fn activity_json(build_name: Option<&str>, show_build: bool, started_sec: u64) -> String {
    let details = match (build_name, show_build) {
        (Some(name), true) if !name.is_empty() => format!("Playing {name}"),
        _ => "Playing GTA VI".to_owned(),
    };
    let nonce = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(1, |d| d.as_millis());
    let mut activity = serde_json::json!({
        "details": details,
        "state": "Via Palmetto Launcher",
        "timestamps": { "start": started_sec },
    });
    if !show_build {
        activity["state"] = serde_json::Value::String("In-game".to_owned());
    }
    serde_json::json!({
        "cmd": "SET_ACTIVITY",
        "args": {
            "pid": std::process::id(),
            "activity": activity,
        },
        "nonce": nonce.to_string(),
    })
    .to_string()
}

fn clear_json() -> String {
    serde_json::json!({
        "cmd": "SET_ACTIVITY",
        "args": { "pid": std::process::id() },
        "nonce": "clear",
    })
    .to_string()
}

fn sync_locked(s: &mut RpcState) {
    if cfg!(test) {
        return;
    }
    if !s.enabled || s.build_name.is_none() {
        if let Some(pipe) = s.pipe.as_mut() {
            let _ = send_packet(pipe, 1, &clear_json());
        }
        s.pipe = None;
        return;
    }
    if s.pipe.is_none() {
        let Some(mut pipe) = open_pipe() else {
            return;
        };
        let hs = serde_json::json!({ "v": 1, "client_id": CLIENT_ID }).to_string();
        if send_packet(&mut pipe, 0, &hs).is_err() {
            return;
        }
        s.pipe = Some(pipe);
    }
    let started = s.started_sec.unwrap_or_else(|| {
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(0, |d| d.as_secs())
    });
    let payload = activity_json(s.build_name.as_deref(), s.show_build, started);
    if let Some(pipe) = s.pipe.as_mut() {
        if send_packet(pipe, 1, &payload).is_err() {
            s.pipe = None;
        }
    }
}

pub(crate) fn configure(enabled: bool, show_build: bool) {
    let mut s = STATE.lock().unwrap();
    s.enabled = enabled;
    s.show_build = show_build;
    sync_locked(&mut s);
}

pub(crate) fn status() -> (bool, bool) {
    let s = STATE.lock().unwrap();
    (s.enabled, s.show_build)
}

pub(crate) fn set_playing(build_name: Option<&str>) {
    let mut s = STATE.lock().unwrap();
    s.build_name = build_name.map(ToOwned::to_owned);
    s.started_sec = build_name.map(|_| {
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(0, |d| d.as_secs())
    });
    sync_locked(&mut s);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodes_ipc_frame_header_and_respects_show_build() {
        let frame = encode_frame(1, "{}");
        assert_eq!(&frame[..4], &1u32.to_le_bytes());
        assert_eq!(&frame[4..8], &2u32.to_le_bytes());
        assert_eq!(&frame[8..], b"{}");

        let shown = activity_json(Some("VIctory-NVIDIA"), true, 123);
        assert!(shown.contains("Playing VIctory-NVIDIA"));
        let hidden = activity_json(Some("VIctory-NVIDIA"), false, 123);
        assert!(!hidden.contains("VIctory-NVIDIA"));
        assert!(hidden.contains("Playing GTA VI"));
    }
}
