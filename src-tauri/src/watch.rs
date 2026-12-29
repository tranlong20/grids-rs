//! In-app Watch Profile scheduler.
//!
//! Periodically scans `AppStore.watch_profiles` and emits `rocket://watch-check`
//! ONLY to already-open `account-{id}` windows (zero headless cookie extraction).

use crate::store::{AppStore, WatchEntry};
use std::{
    sync::{Arc, Condvar, Mutex},
    thread::{self, JoinHandle},
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Emitter, Manager};

pub const WATCH_TICK_SECS: u64 = 60;
pub const WATCH_CHECK_EVENT: &str = "rocket://watch-check";
pub const WATCH_UPDATED_EVENT: &str = "rocket://watch-updated";

pub fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}

pub fn is_entry_due(entry: &WatchEntry, now_secs: u64) -> bool {
    entry.enabled
        && match entry.last_checked_at {
            None => true,
            Some(last) => {
                if now_secs < last {
                    return false;
                }
                now_secs.saturating_sub(last) >= u64::from(entry.interval_mins) * 60
            }
        }
}

pub fn due_entries(entries: &[WatchEntry], now_secs: u64) -> Vec<WatchEntry> {
    entries
        .iter()
        .filter(|entry| is_entry_due(entry, now_secs))
        .cloned()
        .collect()
}

pub fn watch_check_payload(entry: &WatchEntry) -> serde_json::Value {
    serde_json::json!({
        "watchId": entry.id,
        "accountId": entry.account_id,
        "username": entry.username,
        "includePosts": entry.include_posts,
        "includeReels": entry.include_reels,
        "includeStories": entry.include_stories,
    })
}

pub fn emit_watch_check(app: &AppHandle, entry: &WatchEntry) -> Result<(), String> {
    let label = format!("account-{}", entry.account_id);
    if app.get_webview_window(&label).is_none() {
        return Err(format!("account window {label} is not open"));
    }
    app.emit_to(&label, WATCH_CHECK_EVENT, watch_check_payload(entry))
        .map_err(|e| e.to_string())
}

pub struct WatchScheduler {
    signal: Arc<(Mutex<bool>, Condvar)>,
    worker: Option<JoinHandle<()>>,
}

impl WatchScheduler {
    pub fn start(app: AppHandle) -> Self {
        let signal = Arc::new((Mutex::new(false), Condvar::new()));
        let shared = Arc::clone(&signal);
        let worker = thread::Builder::new()
            .name("rocket-watch-scheduler".to_string())
            .spawn(move || scheduler_loop(app, shared))
            .ok();
        Self { signal, worker }
    }
}

impl Drop for WatchScheduler {
    fn drop(&mut self) {
        let (lock, cvar) = &*self.signal;
        if let Ok(mut stop) = lock.lock() {
            *stop = true;
            cvar.notify_all();
        }
        if let Some(handle) = self.worker.take() {
            let _ = handle.join();
        }
    }
}

fn scheduler_loop(app: AppHandle, signal: Arc<(Mutex<bool>, Condvar)>) {
    let (lock, cvar) = &*signal;
    loop {
        let stop = match lock.lock() {
            Ok(guard) => guard,
            Err(_) => return,
        };
        if *stop {
            return;
        }
        let (guard, _) = match cvar.wait_timeout(stop, Duration::from_secs(WATCH_TICK_SECS)) {
            Ok(res) => res,
            Err(_) => return,
        };
        if *guard {
            return;
        }
        drop(guard);

        let Some(store) = app.try_state::<AppStore>() else {
            continue;
        };
        let snapshot = match store.watch_profiles.lock() {
            Ok(list) => list.clone(),
            Err(_) => continue,
        };
        for entry in due_entries(&snapshot, now_secs()) {
            let _ = emit_watch_check(&app, &entry);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_entry(enabled: bool, interval_mins: u32, last_checked_at: Option<u64>) -> WatchEntry {
        WatchEntry {
            id: "w-1".to_string(),
            account_id: 1,
            username: "nasa".to_string(),
            enabled,
            include_posts: true,
            include_reels: true,
            include_stories: false,
            interval_mins,
            last_checked_at,
            last_error: None,
            seen_ids: Vec::new(),
        }
    }

    #[test]
    fn is_entry_due_respects_enabled_and_interval() {
        let now = 10_000u64;

        // Disabled entries are never due, even when never checked.
        assert!(!is_entry_due(&sample_entry(false, 10, None), now));

        // Enabled and never checked is immediately due.
        assert!(is_entry_due(&sample_entry(true, 10, None), now));

        // 10 min interval = 600s.
        assert!(!is_entry_due(&sample_entry(true, 10, Some(now - 599)), now));
        assert!(is_entry_due(&sample_entry(true, 10, Some(now - 600)), now));
        assert!(is_entry_due(&sample_entry(true, 10, Some(now - 1200)), now));

        // Clock skew (last_checked_at > now) does not underflow or fire early.
        assert!(!is_entry_due(&sample_entry(true, 10, Some(now + 500)), now));

        let entries = vec![
            sample_entry(false, 10, None),
            sample_entry(true, 10, Some(now - 100)),
            sample_entry(true, 15, Some(now - 900)),
        ];
        let due = due_entries(&entries, now);
        assert_eq!(due.len(), 1);
        assert_eq!(due[0].interval_mins, 15);
    }
}
