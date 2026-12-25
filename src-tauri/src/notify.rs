//! macOS notification and Dock badge count when the unread number in the page title, e.g. "(2) Instagram", changes.

use std::sync::atomic::{AtomicU32, Ordering};
use tauri::{Manager, WebviewWindow, Wry};
use tauri_plugin_notification::NotificationExt;

fn unread(title: &str) -> Option<u32> {
    title
        .strip_prefix('(')?
        .split_once(')')?
        .0
        .trim_end_matches('+')
        .parse()
        .ok()
}

pub fn watcher(account: u8) -> impl Fn(WebviewWindow<Wry>, String) + Send + 'static {
    let last = AtomicU32::new(0);
    move |window, title| {
        // Instagram alternates the title with other text, so only a leading number updates count.
        let Some(count) = unread(&title) else { return };
        let prev = last.swap(count, Ordering::Relaxed);
        if count == prev {
            return;
        }
        let _ = window.set_badge_count(if count > 0 { Some(count as i64) } else { None });
        if count > prev {
            let result = window
                .app_handle()
                .notification()
                .builder()
                .title(crate::account_title(window.app_handle(), account))
                .body(format!("Bạn có {count} mục chưa đọc"))
                .show();
            if let Err(e) = result {
                eprintln!("notification failed: {e}");
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::unread;

    #[test]
    fn reads_unread_count() {
        assert_eq!(unread("(2) Instagram"), Some(2));
        assert_eq!(unread("(9+) Instagram"), Some(9));
        assert_eq!(unread("(0) Instagram"), Some(0));
        assert_eq!(unread("Instagram"), None);
        assert_eq!(unread("(abc) Instagram"), None);
    }
}
