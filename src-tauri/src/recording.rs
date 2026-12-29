//! Chunked WebRTC call recording manager, strict base64 decoder, and symlink-safe eviction.

use crate::store::{self, CallRecordingRecord};
use std::{
    collections::HashMap,
    fs::{self, File, OpenOptions},
    io::Write,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicU64, Ordering},
        Mutex,
    },
    time::{SystemTime, UNIX_EPOCH},
};

pub const MAX_CHUNK_BYTES: usize = 2 * 1024 * 1024;
pub const MAX_SINGLE_RECORDING_BYTES: u64 = 250 * 1024 * 1024;
pub const MAX_ACTIVE_SESSIONS: usize = 4;
pub const MAX_PEER_CHARS: usize = 64;
pub const CALL_RECORDING_ADDED_EVENT: &str = "rocket://call-recording-added";
pub const CALL_RECORDING_UPDATED_EVENT: &str = "rocket://call-recording-updated";

static RECORDING_SEQ: AtomicU64 = AtomicU64::new(0);

#[derive(Debug)]
struct ActiveRecording {
    session_id: String,
    account_id: u8,
    peer: String,
    kind: String,
    mime_type: String,
    file_path: PathBuf,
    dir: PathBuf,
    file: Option<File>,
    bytes_written: u64,
    started_at: u64,
}

pub struct RecordingManager {
    sessions: Mutex<HashMap<String, ActiveRecording>>,
}

impl Default for RecordingManager {
    fn default() -> Self {
        Self::new()
    }
}

impl Drop for RecordingManager {
    fn drop(&mut self) {
        if let Ok(mut map) = self.sessions.lock() {
            map.clear();
        }
    }
}

fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}

fn sanitize_peer(raw: &str) -> String {
    let stripped = raw.trim().trim_start_matches('@');
    let filtered: String = stripped
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '.' | '-' | ' '))
        .collect();
    let without_dotdot = filtered.replace("..", "");
    let capped: String = without_dotdot
        .trim()
        .chars()
        .take(MAX_PEER_CHARS)
        .collect();
    if capped.is_empty() {
        "unknown".to_string()
    } else {
        capped
    }
}

fn normalize_mime_and_ext(kind: &str, mime_type: &str) -> Result<(&'static str, &'static str), String> {
    if !matches!(kind, "audio" | "video") {
        return Err(format!("invalid recording kind: {kind}"));
    }
    let base = mime_type
        .split(';')
        .next()
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase();
    match base.as_str() {
        "audio/webm" => Ok(("audio/webm", "webm")),
        "video/webm" => Ok(("video/webm", "webm")),
        "audio/mp4" => Ok(("audio/mp4", "mp4")),
        "video/mp4" => Ok(("video/mp4", "mp4")),
        _ => Err(format!("unsupported recording mime type: {mime_type}")),
    }
}

fn b64_val(b: u8) -> Result<u8, String> {
    match b {
        b'A'..=b'Z' => Ok(b - b'A'),
        b'a'..=b'z' => Ok(b - b'a' + 26),
        b'0'..=b'9' => Ok(b - b'0' + 52),
        b'+' => Ok(62),
        b'/' => Ok(63),
        _ => Err("invalid base64 character".to_string()),
    }
}

/// Pure strict RFC 4648 base64 decoder (supports padded and unpadded inputs).
/// Rejects oversized encoded lengths before allocating any output buffer.
pub fn decode_base64_bounded(input: &str, max_decoded_bytes: usize) -> Result<Vec<u8>, String> {
    if input.is_empty() {
        return Ok(Vec::new());
    }

    let max_encoded = max_decoded_bytes.div_ceil(3).saturating_mul(4);
    if input.len() > max_encoded {
        return Err("base64 chunk exceeds maximum allowed size".to_string());
    }

    let bytes = input.as_bytes();
    let len = bytes.len();
    if len % 4 == 1 {
        return Err("invalid base64 length".to_string());
    }

    let pad_count = if bytes[len - 1] == b'=' {
        if len % 4 != 0 {
            return Err("invalid base64 padding length".to_string());
        }
        if bytes[len - 2] == b'=' {
            2usize
        } else {
            1usize
        }
    } else {
        0usize
    };

    let body = &bytes[..len - pad_count];
    if body.contains(&b'=') {
        return Err("unexpected base64 padding character".to_string());
    }

    let decoded_len = if pad_count > 0 {
        (len / 4) * 3 - pad_count
    } else {
        match len % 4 {
            0 => (len / 4) * 3,
            2 => (len / 4) * 3 + 1,
            3 => (len / 4) * 3 + 2,
            _ => return Err("invalid base64 length".to_string()),
        }
    };

    if decoded_len > max_decoded_bytes {
        return Err("decoded chunk exceeds maximum allowed size".to_string());
    }

    let mut out = Vec::with_capacity(decoded_len);
    let mut i = 0usize;
    while i + 4 <= body.len() {
        let a = b64_val(body[i])?;
        let b = b64_val(body[i + 1])?;
        let c = b64_val(body[i + 2])?;
        let d = b64_val(body[i + 3])?;
        out.push((a << 2) | (b >> 4));
        out.push((b << 4) | (c >> 2));
        out.push((c << 6) | d);
        i += 4;
    }

    match body.len() - i {
        0 => {}
        2 => {
            let a = b64_val(body[i])?;
            let b = b64_val(body[i + 1])?;
            out.push((a << 2) | (b >> 4));
        }
        3 => {
            let a = b64_val(body[i])?;
            let b = b64_val(body[i + 1])?;
            let c = b64_val(body[i + 2])?;
            out.push((a << 2) | (b >> 4));
            out.push((b << 4) | (c >> 2));
        }
        _ => return Err("invalid base64 tail length".to_string()),
    }

    Ok(out)
}

pub fn validate_remote_window_label(label: &str, account_id: u8) -> Result<(), String> {
    if label == format!("account-{account_id}") || label == format!("dm-{account_id}") {
        Ok(())
    } else {
        Err(format!(
            "window '{label}' is not authorized for account {account_id}"
        ))
    }
}

pub fn validate_watch_caller_label(label: &str, account_id: u8) -> Result<(), String> {
    if label == format!("account-{account_id}") || label == format!("dm-{account_id}") {
        Ok(())
    } else {
        Err(format!(
            "window '{label}' is not authorized to report watch items for account {account_id}"
        ))
    }
}

/// Ensures `path` is a non-symlink regular file strictly inside `dir`.
pub fn is_safe_regular_file_in_dir(path: &Path, dir: &Path) -> Option<PathBuf> {
    let canonical_dir = fs::canonicalize(dir).ok()?;
    let meta = fs::symlink_metadata(path).ok()?;
    if meta.file_type().is_symlink() || !meta.file_type().is_file() {
        return None;
    }
    let canonical_path = fs::canonicalize(path).ok()?;
    if canonical_path == canonical_dir || !canonical_path.starts_with(&canonical_dir) {
        return None;
    }
    Some(canonical_path)
}

pub fn remove_recording_file_if_safe(path: &Path, dir: &Path) -> bool {
    let Some(canonical) = is_safe_regular_file_in_dir(path, dir) else {
        return false;
    };
    fs::remove_file(canonical).is_ok()
}

/// Pops oldest records exceeding `max_count` or `max_bytes` without deleting files yet,
/// allowing callers to persist the updated index before unlinking files.
pub fn take_evicted_records(
    records: &mut Vec<CallRecordingRecord>,
    max_count: usize,
    max_bytes: u64,
) -> Vec<CallRecordingRecord> {
    let mut total_bytes: u64 = records
        .iter()
        .fold(0u64, |acc, r| acc.saturating_add(r.bytes));
    let mut evicted = Vec::new();

    while records.len() > max_count || total_bytes > max_bytes {
        let Some((oldest_idx, _)) = records
            .iter()
            .enumerate()
            .min_by_key(|(idx, r)| (r.ended_at, r.started_at, *idx))
        else {
            break;
        };
        let removed = records.remove(oldest_idx);
        total_bytes = total_bytes.saturating_sub(removed.bytes);
        evicted.push(removed);
    }

    evicted
}

/// Enforces `max_count` and `max_bytes`, deleting evicted backing files only when they
/// are non-symlink regular files strictly inside `dir`.
#[cfg_attr(not(test), allow(dead_code))]
pub fn evict_call_recordings(
    records: &mut Vec<CallRecordingRecord>,
    dir: &Path,
    max_count: usize,
    max_bytes: u64,
) -> Vec<CallRecordingRecord> {
    let evicted = take_evicted_records(records, max_count, max_bytes);
    for rec in &evicted {
        remove_recording_file_if_safe(Path::new(&rec.file_path), dir);
    }
    evicted
}

impl RecordingManager {
    pub fn new() -> Self {
        Self {
            sessions: Mutex::new(HashMap::new()),
        }
    }

    pub fn start(
        &self,
        account_id: u8,
        peer: &str,
        kind: &str,
        mime_type: &str,
        dir: &Path,
    ) -> Result<String, String> {
        if !(1..=store::MAX_ACCOUNTS).contains(&account_id) {
            return Err(format!(
                "account id {account_id} is out of range (1..={})",
                store::MAX_ACCOUNTS
            ));
        }
        let (clean_mime, ext) = normalize_mime_and_ext(kind, mime_type)?;
        let clean_peer = sanitize_peer(peer);

        {
            let map = self
                .sessions
                .lock()
                .map_err(|_| "recording manager mutex poisoned".to_string())?;
            if map.len() >= MAX_ACTIVE_SESSIONS {
                return Err(format!(
                    "cannot exceed {MAX_ACTIVE_SESSIONS} active recordings"
                ));
            }
        }

        fs::create_dir_all(dir)
            .map_err(|e| format!("failed to create call recordings directory: {e}"))?;

        let stamp = now_secs();
        let (session_id, file_path, file) = {
            let mut attempt = 0u32;
            loop {
                let seq = RECORDING_SEQ.fetch_add(1, Ordering::Relaxed);
                let sid = format!("call-{account_id}-{stamp}-{seq}");
                let candidate = dir.join(format!("{sid}.{ext}"));
                match OpenOptions::new()
                    .write(true)
                    .create_new(true)
                    .open(&candidate)
                {
                    Ok(file) => break (sid, candidate, file),
                    Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists && attempt < 16 => {
                        attempt += 1;
                    }
                    Err(e) => {
                        return Err(format!("failed to create recording file: {e}"));
                    }
                }
            }
        };

        let active = ActiveRecording {
            session_id: session_id.clone(),
            account_id,
            peer: clean_peer,
            kind: kind.to_string(),
            mime_type: clean_mime.to_string(),
            file_path: file_path.clone(),
            dir: dir.to_path_buf(),
            file: Some(file),
            bytes_written: 0,
            started_at: stamp,
        };

        let insert_res = {
            let mut map = self
                .sessions
                .lock()
                .map_err(|_| "recording manager mutex poisoned".to_string())?;
            if map.len() >= MAX_ACTIVE_SESSIONS {
                Err(format!(
                    "cannot exceed {MAX_ACTIVE_SESSIONS} active recordings"
                ))
            } else {
                map.insert(session_id.clone(), active);
                Ok(())
            }
        };

        if let Err(err) = insert_res {
            remove_recording_file_if_safe(&file_path, dir);
            return Err(err);
        }

        Ok(session_id)
    }

    pub fn append_chunk(
        &self,
        account_id: u8,
        session_id: &str,
        data_base64: &str,
    ) -> Result<u64, String> {
        if !(1..=store::MAX_ACCOUNTS).contains(&account_id) {
            return Err(format!(
                "account id {account_id} is out of range (1..={})",
                store::MAX_ACCOUNTS
            ));
        }

        let chunk = decode_base64_bounded(data_base64, MAX_CHUNK_BYTES)?;
        let chunk_len = chunk.len() as u64;

        let mut map = self
            .sessions
            .lock()
            .map_err(|_| "recording manager mutex poisoned".to_string())?;
        let session = map
            .get_mut(session_id)
            .ok_or_else(|| format!("active recording session not found: {session_id}"))?;
        if session.account_id != account_id {
            return Err("recording session does not belong to this account".to_string());
        }

        let next_bytes = session
            .bytes_written
            .checked_add(chunk_len)
            .ok_or_else(|| "recording size overflow".to_string())?;
        if next_bytes > MAX_SINGLE_RECORDING_BYTES {
            return Err("recording exceeds maximum single-call size limit".to_string());
        }

        if chunk_len > 0 {
            let file = session
                .file
                .as_mut()
                .ok_or_else(|| "recording file handle is closed".to_string())?;
            file.write_all(&chunk)
                .map_err(|e| format!("failed to write recording chunk: {e}"))?;
            session.bytes_written = next_bytes;
        }

        Ok(session.bytes_written)
    }

    pub fn finish(
        &self,
        account_id: u8,
        session_id: &str,
        duration_secs: u64,
        cancel: bool,
    ) -> Result<Option<CallRecordingRecord>, String> {
        if !(1..=store::MAX_ACCOUNTS).contains(&account_id) {
            return Err(format!(
                "account id {account_id} is out of range (1..={})",
                store::MAX_ACCOUNTS
            ));
        }

        let mut session = {
            let mut map = self
                .sessions
                .lock()
                .map_err(|_| "recording manager mutex poisoned".to_string())?;
            match map.get(session_id) {
                Some(s) if s.account_id == account_id => map.remove(session_id).unwrap(),
                Some(_) => {
                    return Err("recording session does not belong to this account".to_string());
                }
                None => {
                    return Err(format!("active recording session not found: {session_id}"));
                }
            }
        };

        if let Some(mut file) = session.file.take() {
            let _ = file.flush();
            drop(file);
        }

        if cancel || session.bytes_written == 0 {
            remove_recording_file_if_safe(&session.file_path, &session.dir);
            return Ok(None);
        }

        let ended_at = now_secs().max(session.started_at);
        Ok(Some(CallRecordingRecord {
            id: session.session_id,
            account_id: session.account_id,
            peer: session.peer,
            kind: session.kind,
            mime_type: session.mime_type,
            file_path: session.file_path.to_string_lossy().into_owned(),
            bytes: session.bytes_written,
            duration_secs,
            started_at: session.started_at,
            ended_at,
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{
        fs,
        time::{SystemTime, UNIX_EPOCH},
    };

    fn unique_temp_dir(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!(
            "rocket-recording-test-{label}-{}-{nanos}",
            std::process::id()
        ));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn base64_decode_validates_and_rejects_bad_input() {
        assert_eq!(decode_base64_bounded("", MAX_CHUNK_BYTES).unwrap(), b"");
        assert_eq!(
            decode_base64_bounded("aGVsbG8=", MAX_CHUNK_BYTES).unwrap(),
            b"hello"
        );
        assert_eq!(
            decode_base64_bounded("aGVsbG8", MAX_CHUNK_BYTES).unwrap(),
            b"hello"
        );
        assert_eq!(
            decode_base64_bounded("Zg==", MAX_CHUNK_BYTES).unwrap(),
            b"f"
        );
        assert_eq!(
            decode_base64_bounded("Zg", MAX_CHUNK_BYTES).unwrap(),
            b"f"
        );
        assert_eq!(
            decode_base64_bounded("Zm8=", MAX_CHUNK_BYTES).unwrap(),
            b"fo"
        );
        assert_eq!(
            decode_base64_bounded("Zm8", MAX_CHUNK_BYTES).unwrap(),
            b"fo"
        );
        assert_eq!(
            decode_base64_bounded("Zm9v", MAX_CHUNK_BYTES).unwrap(),
            b"foo"
        );

        // Invalid characters, padding, and lengths must fail.
        assert!(decode_base64_bounded("aGVs!G8=", MAX_CHUNK_BYTES).is_err());
        assert!(decode_base64_bounded("aG=sbG8=", MAX_CHUNK_BYTES).is_err());
        assert!(decode_base64_bounded("abc", MAX_CHUNK_BYTES).is_ok());
        assert!(decode_base64_bounded("a", MAX_CHUNK_BYTES).is_err());
        assert!(decode_base64_bounded("ab=", MAX_CHUNK_BYTES).is_err());
        assert!(decode_base64_bounded("a===", MAX_CHUNK_BYTES).is_err());
        assert!(decode_base64_bounded("aGVs bG8=", MAX_CHUNK_BYTES).is_err());

        // Oversized payload rejected before allocating.
        let tiny_limit = 4;
        assert!(decode_base64_bounded("aGVsbG8=", tiny_limit).is_err());
        let huge = "A".repeat((tiny_limit + 4) * 4);
        assert!(decode_base64_bounded(&huge, tiny_limit).is_err());
        assert_eq!(decode_base64_bounded("Zm9vYg==", tiny_limit).unwrap(), b"foob");
    }

    #[test]
    fn recording_manager_enforces_account_ownership_and_caps() {
        let dir = unique_temp_dir("mgr");
        let mgr = RecordingManager::new();

        // Invalid account / kind / mime rejected.
        assert!(mgr.start(0, "alice", "audio", "audio/webm", &dir).is_err());
        assert!(mgr.start(10, "alice", "audio", "audio/webm", &dir).is_err());
        assert!(mgr.start(1, "alice", "screen", "video/webm", &dir).is_err());
        assert!(mgr.start(1, "alice", "audio", "audio/wav", &dir).is_err());
        assert!(mgr.start(1, "alice", "video", "text/html", &dir).is_err());

        // Start succeeds with codec parameter stripped & peer sanitized.
        let sid = mgr
            .start(
                1,
                "@alice/../evil!",
                "video",
                "video/webm;codecs=vp8,opus",
                &dir,
            )
            .expect("start should succeed");
        assert!(!sid.is_empty());

        // Append valid chunk.
        let total = mgr
            .append_chunk(1, &sid, "aGVsbG8=")
            .expect("append should succeed");
        assert_eq!(total, 5);

        // Wrong account rejected on append and finish (session stays intact).
        assert!(mgr.append_chunk(2, &sid, "d29ybGQ=").is_err());
        assert!(mgr.finish(2, &sid, 10, true).is_err());

        // Append second chunk and finish.
        let total2 = mgr
            .append_chunk(1, &sid, "d29ybGQ=")
            .expect("second append should succeed");
        assert_eq!(total2, 10);

        let rec = mgr
            .finish(1, &sid, 12, false)
            .expect("finish should succeed")
            .expect("non-empty recording should return record");
        assert_eq!(rec.account_id, 1);
        assert_eq!(rec.bytes, 10);
        assert_eq!(rec.duration_secs, 12);
        assert_eq!(rec.kind, "video");
        assert_eq!(rec.mime_type, "video/webm");
        assert!(!rec.peer.contains(".."));
        assert!(!rec.peer.contains('/'));
        let rec_path = PathBuf::from(&rec.file_path);
        assert!(rec_path.starts_with(&dir));
        assert_eq!(fs::read(&rec_path).unwrap(), b"helloworld");

        // Cancel deletes file and returns Ok(None).
        let sid_cancel = mgr
            .start(1, "bob", "audio", "audio/mp4", &dir)
            .expect("cancel start should succeed");
        mgr.append_chunk(1, &sid_cancel, "aGVsbG8=").unwrap();
        let before_files: Vec<PathBuf> = fs::read_dir(&dir)
            .unwrap()
            .filter_map(|e| e.ok().map(|x| x.path()))
            .collect();
        assert_eq!(before_files.len(), 2);
        assert_eq!(mgr.finish(1, &sid_cancel, 5, true).unwrap(), None);
        let after_files: Vec<PathBuf> = fs::read_dir(&dir)
            .unwrap()
            .filter_map(|e| e.ok().map(|x| x.path()))
            .collect();
        assert_eq!(after_files.len(), 1);

        // Enforce MAX_ACTIVE_SESSIONS.
        let mut active_ids = Vec::new();
        for i in 0..MAX_ACTIVE_SESSIONS {
            active_ids.push(
                mgr.start(1, &format!("peer{i}"), "audio", "audio/webm", &dir)
                    .expect("within session cap"),
            );
        }
        assert!(mgr.start(1, "overflow", "audio", "audio/webm", &dir).is_err());
        for id in active_ids {
            let _ = mgr.finish(1, &id, 0, true);
        }

        // Caller window label helpers.
        assert!(validate_remote_window_label("account-1", 1).is_ok());
        assert!(validate_remote_window_label("dm-1", 1).is_ok());
        assert!(validate_remote_window_label("account-2", 1).is_err());
        assert!(validate_remote_window_label("dm-2", 1).is_err());
        assert!(validate_remote_window_label("settings", 1).is_err());

        assert!(validate_watch_caller_label("account-1", 1).is_ok());
        assert!(validate_watch_caller_label("dm-1", 1).is_ok());
        assert!(validate_watch_caller_label("account-2", 1).is_err());
        assert!(validate_watch_caller_label("dm-2", 1).is_err());
        assert!(validate_watch_caller_label("settings", 1).is_err());

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn evict_call_recordings_caps_count_and_bytes_safely() {
        let base = unique_temp_dir("evict");
        let rec_dir = base.join("call_recordings");
        fs::create_dir_all(&rec_dir).unwrap();

        let outside = base.join("outside.webm");
        fs::write(&outside, vec![9u8; 500]).unwrap();

        let f1 = rec_dir.join("call-1-100-0.webm");
        let f2 = rec_dir.join("call-1-200-1.webm");
        let f3 = rec_dir.join("call-1-300-2.webm");
        fs::write(&f1, vec![1u8; 100]).unwrap();
        fs::write(&f2, vec![2u8; 100]).unwrap();
        fs::write(&f3, vec![3u8; 100]).unwrap();

        let mk_rec = |id: &str, path: &Path, bytes: u64, ended_at: u64| CallRecordingRecord {
            id: id.to_string(),
            account_id: 1,
            peer: "alice".to_string(),
            kind: "audio".to_string(),
            mime_type: "audio/webm".to_string(),
            file_path: path.to_string_lossy().into_owned(),
            bytes,
            duration_secs: 5,
            started_at: ended_at - 5,
            ended_at,
        };

        let mut records = vec![
            mk_rec("outside", &outside, 500, 50),
            mk_rec("r1", &f1, 100, 100),
            mk_rec("r2", &f2, 100, 200),
            mk_rec("r3", &f3, 100, 300),
        ];

        // Cap count to 2 and bytes to 250 -> evicts oldest ("outside" and "r1").
        let evicted = evict_call_recordings(&mut records, &rec_dir, 2, 250);
        assert_eq!(evicted.len(), 2);
        assert_eq!(records.len(), 2);
        assert_eq!(records[0].id, "r2");
        assert_eq!(records[1].id, "r3");

        // File inside call_recordings/ evicted; sibling outside MUST remain untouched.
        assert!(!f1.exists());
        assert!(f2.exists());
        assert!(f3.exists());
        assert!(outside.exists(), "sibling outside call_recordings/ must never be deleted");

        // Byte cap alone: 200 bytes > 150 -> evicts r2.
        let evicted2 = evict_call_recordings(&mut records, &rec_dir, 10, 150);
        assert_eq!(evicted2.len(), 1);
        assert_eq!(evicted2[0].id, "r2");
        assert!(!f2.exists());
        assert!(f3.exists());

        let _ = fs::remove_dir_all(&base);
    }
}
