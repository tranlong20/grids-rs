//! Cross-platform notification and badge count (macOS Dock / Windows taskbar overlay)
//! when the unread number in the page title, e.g. "(2) Instagram", changes.

use std::{collections::BTreeMap, sync::Mutex};
use tauri::{Manager, WebviewWindow, Wry};
use tauri_plugin_notification::NotificationExt;

/// Shared unread count per account so main and DM windows do not fire duplicate notifications.
#[derive(Default)]
pub struct UnreadCounts(Mutex<BTreeMap<u8, u32>>);

fn unread(title: &str) -> Option<u32> {
    title
        .strip_prefix('(')?
        .split_once(')')?
        .0
        .trim_end_matches('+')
        .parse()
        .ok()
}

fn transition(prev: u32, count: u32) -> (bool, bool) {
    (count != prev, count > prev)
}

fn notification_body(lang: &str, count: u32) -> String {
    if lang.eq_ignore_ascii_case("en") {
        format!("{count} unread item(s)")
    } else {
        format!("Bạn có {count} mục chưa đọc")
    }
}

pub fn watcher(account: u8) -> impl Fn(WebviewWindow<Wry>, String) + Send + 'static {
    move |window, title| {
        // Instagram alternates the title with other text, so only a leading number updates count.
        let Some(count) = unread(&title) else { return };
        let app = window.app_handle();
        let (changed, should_notify) = if let Some(state) = app.try_state::<UnreadCounts>() {
            let Ok(mut map) = state.0.lock() else { return };
            let prev = map.insert(account, count).unwrap_or(0);
            transition(prev, count)
        } else {
            return;
        };
        if !changed {
            return;
        }
        let badge_target = app
            .get_webview_window(&format!("account-{account}"))
            .unwrap_or_else(|| window.clone());
        crate::platform::apply_window_badge(&badge_target, count);
        if should_notify {
            let lang = app
                .try_state::<crate::store::AppStore>()
                .and_then(|s| s.settings.lock().ok().map(|st| st.language.clone()))
                .unwrap_or_else(|| "vi".to_string());
            let result = app
                .notification()
                .builder()
                .title(crate::account_title(app, account))
                .body(notification_body(&lang, count))
                .show();
            if let Err(e) = result {
                eprintln!("notification failed: {e}");
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{notification_body, transition, unread};

    #[test]
    fn reads_unread_count() {
        assert_eq!(unread("(2) Instagram"), Some(2));
        assert_eq!(unread("(9+) Instagram"), Some(9));
        assert_eq!(unread("(0) Instagram"), Some(0));
        assert_eq!(unread("Instagram"), None);
        assert_eq!(unread("(abc) Instagram"), None);
    }

    #[test]
    fn tracks_unread_transitions() {
        assert_eq!(transition(0, 0), (false, false));
        assert_eq!(transition(0, 2), (true, true));
        assert_eq!(transition(2, 2), (false, false));
        assert_eq!(transition(2, 1), (true, false));
        assert_eq!(transition(1, 0), (true, false));
    }

    #[test]
    fn localizes_notification_body() {
        assert_eq!(notification_body("en", 3), "3 unread item(s)");
        assert_eq!(notification_body("vi", 3), "Bạn có 3 mục chưa đọc");
    }
}
