#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod download;
mod ffmpeg;
mod notify;
mod platform;
mod recording;
mod store;
mod watch;

use std::{collections::BTreeMap, fs, path::PathBuf, sync::Mutex};
use tauri::{AppHandle, Emitter, Manager, Url, WebviewUrl, WebviewWindowBuilder, Wry};

const HOME: &str = "https://www.instagram.com/";
const DM_URL: &str = "https://www.instagram.com/direct/inbox/";

#[derive(Default)]
pub struct AccountNames(Mutex<BTreeMap<u8, String>>);

fn accounts_file(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|d| d.join("accounts.txt"))
}

fn username_file(app: &AppHandle, n: u8) -> Option<PathBuf> {
    app.path()
        .app_data_dir()
        .ok()
        .map(|d| d.join(format!("account-{n}.txt")))
}

fn detect_os_lang() -> String {
    std::env::var("LC_ALL")
        .or_else(|_| std::env::var("LANG"))
        .unwrap_or_else(|_| "en".to_string())
}

fn account_init_script(n: u8, kind: &str) -> String {
    format!(
        "window.__ROCKET_ACCOUNT_ID = {n}; window.__ROCKET_WINDOW_KIND = \"{kind}\";\n{}",
        include_str!(concat!(env!("OUT_DIR"), "/inject.js"))
    )
}

pub fn save_username(app: &AppHandle, n: u8, name: &str) -> std::io::Result<()> {
    if let Some(path) = username_file(app, n) {
        if let Some(dir) = path.parent() {
            fs::create_dir_all(dir)?;
        }
        fs::write(path, name)?;
    }
    Ok(())
}

pub fn update_account_name_state(
    app: &AppHandle,
    n: u8,
    name: &str,
) -> Result<(bool, Option<String>), String> {
    let Some(state) = app.try_state::<AccountNames>() else {
        return Ok((true, None));
    };
    let mut map = state
        .0
        .lock()
        .map_err(|_| "account names mutex poisoned".to_string())?;
    if map.get(&n).map(String::as_str) == Some(name) {
        Ok((false, None))
    } else {
        let prev = map.insert(n, name.to_string());
        Ok((true, prev))
    }
}

pub fn restore_account_name_state(app: &AppHandle, n: u8, prev: Option<String>) {
    if let Some(state) = app.try_state::<AccountNames>() {
        if let Ok(mut map) = state.0.lock() {
            match prev {
                Some(old) => {
                    map.insert(n, old);
                }
                None => {
                    map.remove(&n);
                }
            }
        }
    }
}

pub fn account_username(app: &AppHandle, n: u8) -> Option<String> {
    if let Some(name) = app
        .try_state::<AccountNames>()
        .and_then(|s| s.0.lock().ok().and_then(|m| m.get(&n).cloned()))
    {
        return Some(name);
    }
    username_file(app, n)
        .and_then(|p| fs::read_to_string(p).ok())
        .and_then(|s| store::valid_username(&s))
}

fn current_language(app: &AppHandle) -> String {
    app.try_state::<store::AppStore>()
        .and_then(|s| s.settings.lock().ok().map(|st| st.language.clone()))
        .unwrap_or_else(|| "en".to_string())
}

pub fn account_label(app: &AppHandle, n: u8) -> String {
    let en = current_language(app) == "en";
    match (account_username(app, n), en) {
        (Some(name), true) => format!("Account {n} (@{name})"),
        (None, true) => format!("Account {n}"),
        (Some(name), false) => format!("Tài khoản {n} (@{name})"),
        (None, false) => format!("Tài khoản {n}"),
    }
}

pub fn account_title(app: &AppHandle, n: u8) -> String {
    format!("Rocket - {}", account_label(app, n))
}

pub fn dm_title(app: &AppHandle, n: u8) -> String {
    let en = current_language(app) == "en";
    let prefix = if en { "Messages" } else { "Tin nhắn" };
    format!("{prefix} - {}", account_label(app, n))
}

pub fn accounts_json(app: &AppHandle, current: u8) -> serde_json::Value {
    let count = account_count(app);
    let items: Vec<serde_json::Value> = (1..=count)
        .map(|id| {
            serde_json::json!({
                "id": id,
                "username": account_username(app, id),
                "label": account_label(app, id),
            })
        })
        .collect();
    serde_json::json!({
        "current": current,
        "max": store::MAX_ACCOUNTS,
        "items": items,
    })
}

pub fn account_count(app: &AppHandle) -> u8 {
    accounts_file(app)
        .and_then(|p| fs::read_to_string(p).ok())
        .and_then(|s| s.trim().parse().ok())
        .unwrap_or(1)
        .clamp(1, store::MAX_ACCOUNTS)
}

fn save_count(app: &AppHandle, n: u8) -> std::io::Result<()> {
    if let Some(path) = accounts_file(app) {
        if let Some(dir) = path.parent() {
            fs::create_dir_all(dir)?;
        }
        fs::write(path, n.to_string())?;
    }
    Ok(())
}

fn build_menu(app: &AppHandle) -> tauri::Result<tauri::menu::Menu<Wry>> {
    let lang = current_language(app);
    let accounts: Vec<(u8, String)> = (1..=account_count(app))
        .map(|id| (id, account_label(app, id)))
        .collect();
    platform::build_macos_menu(app, &lang, &accounts)
}

pub fn refresh_menu(app: &AppHandle) {
    if !platform::should_set_global_menu() {
        return;
    }
    if let Ok(menu) = build_menu(app) {
        let _ = app.set_menu(menu);
    }
}

/// Opens or toggles a compact right-side Direct Messages drawer window sharing the same login store.
fn open_dm_drawer_now(app: &AppHandle, n: u8) -> tauri::Result<()> {
    let label = format!("dm-{n}");
    if let Some(window) = app.get_webview_window(&label) {
        if window.is_visible().unwrap_or(false) && window.is_focused().unwrap_or(false) {
            return window.hide();
        }
        window.show()?;
        return window.set_focus();
    }
    let url: Url = DM_URL.parse().expect("valid dm url");
    let mut builder = WebviewWindowBuilder::new(app, &label, WebviewUrl::External(url))
        .title(dm_title(app, n))
        .inner_size(420.0, 780.0)
        .min_inner_size(360.0, 520.0)
        .profile_identifier(store::store_id(n))
        .initialization_script(account_init_script(n, "dm"))
        .on_document_title_changed(notify::watcher(n));
    if let Some(ua) = platform::mobile_user_agent() {
        builder = builder.user_agent(ua);
    }
    let window = builder.build()?;

    // Dock cleanly beside the right edge of the main account window when available.
    if let Some(main) = app.get_webview_window(&format!("account-{n}")) {
        if let (Ok(pos), Ok(size), Ok(scale)) = (
            main.outer_position(),
            main.outer_size(),
            main.scale_factor(),
        ) {
            let x = pos.x + size.width as i32 - (420.0 * scale) as i32 - (16.0 * scale) as i32;
            let y = pos.y + (60.0 * scale) as i32;
            let _ = window.set_position(tauri::PhysicalPosition::new(x.max(pos.x), y.max(pos.y)));
        }
    }
    Ok(())
}

pub fn open_dm_drawer_async(app: &AppHandle, n: u8) -> Result<(), String> {
    let handle = app.clone();
    app.run_on_main_thread(move || {
        if let Err(e) = open_dm_drawer_now(&handle, n) {
            eprintln!("failed to open DM drawer for account {n}: {e}");
        }
    })
    .map_err(|e| e.to_string())
}

pub fn open_account(app: &AppHandle, n: u8) -> tauri::Result<()> {
    let label = format!("account-{n}");
    if let Some(window) = app.get_webview_window(&label) {
        window.show()?;
        return window.set_focus();
    }
    let url: Url = HOME.parse().expect("valid home url");
    let mut builder = WebviewWindowBuilder::new(app, &label, WebviewUrl::External(url))
        .title(account_title(app, n))
        .inner_size(1280.0, 850.0)
        .profile_identifier(store::store_id(n))
        .initialization_script(account_init_script(n, "main"))
        .on_document_title_changed(notify::watcher(n));
    if let Some(ua) = platform::desktop_user_agent() {
        builder = builder.user_agent(ua);
    }
    builder.build()?;
    Ok(())
}

pub fn open_account_async(app: &AppHandle, n: u8) -> Result<(), String> {
    let handle = app.clone();
    app.run_on_main_thread(move || {
        if let Err(e) = open_account(&handle, n) {
            eprintln!("failed to open account {n}: {e}");
        }
    })
    .map_err(|e| e.to_string())
}

pub fn add_account(app: &AppHandle) -> tauri::Result<()> {
    let n = account_count(app);
    if n >= store::MAX_ACCOUNTS {
        return Ok(());
    }
    save_count(app, n + 1)?;
    refresh_menu(app);
    open_account(app, n + 1)?;
    let _ = app.emit("rocket://accounts-updated", accounts_json(app, n + 1));
    Ok(())
}

pub fn add_account_async(app: &AppHandle) -> Result<(), String> {
    let n = account_count(app);
    if n >= store::MAX_ACCOUNTS {
        return Ok(());
    }
    let next = n + 1;
    save_count(app, next).map_err(|e| e.to_string())?;
    let handle = app.clone();
    app.run_on_main_thread(move || {
        refresh_menu(&handle);
        if let Err(e) = open_account(&handle, next) {
            eprintln!("failed to open new account {next}: {e}");
        }
        let _ = handle.emit("rocket://accounts-updated", accounts_json(&handle, next));
    })
    .map_err(|e| e.to_string())
}

fn focused_account_id(app: &AppHandle) -> u8 {
    app.webview_windows()
        .into_iter()
        .find(|(_, w)| w.is_focused().unwrap_or(false))
        .and_then(|(label, _)| {
            label
                .strip_prefix("account-")
                .or_else(|| label.strip_prefix("dm-"))
                .and_then(|s| s.parse::<u8>().ok())
        })
        .unwrap_or(1)
}

fn on_menu(app: &AppHandle, id: &str) -> tauri::Result<()> {
    if id == "add" {
        return add_account(app);
    }
    if let Some(n) = id.strip_prefix("account-").and_then(|s| s.parse().ok()) {
        return open_account(app, n);
    }
    if id == "settings" {
        let _ = commands::open_utility_window_async(app, "settings".to_string(), None, focused_account_id(app));
        return Ok(());
    }
    if id == "downloads" {
        let _ = commands::open_utility_window_async(app, "downloads".to_string(), None, focused_account_id(app));
        return Ok(());
    }
    let script = match id {
        "discreet" => "window.__rocket?.toggleDiscreet?.() ?? window.__gridview?.toggleDiscreet?.()",
        "grid" => "window.__gridview?.toggle()",
        "layout-square" => "window.__gridview?.layout('square')",
        "layout-brief" => "window.__gridview?.layout('brief')",
        "layout-vertical" => "window.__gridview?.layout('vertical')",
        "layout-horizontal" => "window.__gridview?.layout('horizontal')",
        "diagnose" => "window.__gridview?.diagnose()",
        "bigger" => "window.__gridview?.resize(40)",
        "smaller" => "window.__gridview?.resize(-40)",
        "save" => "window.__gridview?.save()",
        "home" => "window.__gridview?.goHome ? window.__gridview.goHome() : location.assign('https://www.instagram.com/')",
        "reload" => "window.__gridview?.reload ? window.__gridview.reload() : location.reload()",
        _ => return Ok(()),
    };
    let focused = app
        .webview_windows()
        .into_values()
        .find(|w| w.is_focused().unwrap_or(false));
    match focused {
        Some(window) => window.eval(script),
        None => Ok(()),
    }
}

fn main() {
    tauri::Builder::default()
        .manage(AccountNames::default())
        .manage(notify::UnreadCounts::default())
        .manage(download::DownloadManager::new())
        .manage(commands::RetainedMediaPool::new())
        .manage(recording::RecordingManager::new())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![
            commands::get_settings,
            commands::get_settings_store,
            commands::save_settings_state,
            commands::set_account_quick_state,
            commands::update_profile_quick,
            commands::open_utility_window,
            commands::open_dm_drawer,
            commands::account_action,
            commands::set_account_username,
            commands::enqueue_downloads,
            commands::list_downloads,
            commands::retry_download,
            commands::delete_download,
            commands::clear_downloads,
            commands::reveal_in_folder,
            commands::pick_download_dir,
            commands::get_cache_stats,
            commands::clean_cache,
            commands::wipe_webview_data,
            commands::retain_dm_message,
            commands::list_retained_dms,
            commands::delete_retained_dm,
            commands::clear_retained_dms,
            commands::export_settings,
            commands::import_settings,
            commands::export_diagnostics,
            commands::get_platform_info,
            commands::check_ffmpeg,
            commands::list_watch_profiles,
            commands::upsert_watch_profile,
            commands::delete_watch_profile,
            commands::trigger_watch_check,
            commands::watch_report_items,
            commands::start_call_recording,
            commands::append_call_recording_chunk,
            commands::finish_call_recording,
            commands::list_call_recordings,
            commands::delete_call_recording,
            commands::remux_call_recording_mp4,
        ])
        .setup(|app| {
            let handle = app.handle();
            let data_dir = handle.path().app_data_dir()?;
            let app_store = store::AppStore::open(data_dir.clone(), &detect_os_lang());
            if let Ok(settings) = app_store.settings.lock() {
                commands::allow_settings_asset_dirs(handle, &settings);
            }
            handle.manage(app_store);
            handle.manage(watch::WatchScheduler::start(handle.clone()));

            let (_count, names) = store::migrate_legacy_accounts(&data_dir);
            if let Some(state) = handle.try_state::<AccountNames>() {
                if let Ok(mut map) = state.0.lock() {
                    for (n, name) in names {
                        map.insert(n, name);
                    }
                }
            }
            if platform::should_set_global_menu() {
                handle.set_menu(build_menu(handle)?)?;
            }
            open_account(handle, 1)?;
            Ok(())
        })
        .on_menu_event(|app, event| {
            if let Err(e) = on_menu(app, event.id().as_ref()) {
                eprintln!("menu action failed: {e}");
            }
        })
        .run(tauri::generate_context!())
        .expect("failed to run Rocket");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn account_init_script_sets_globals_before_bundle() {
        let main_js = account_init_script(3, "main");
        assert!(main_js.starts_with("window.__ROCKET_ACCOUNT_ID = 3; window.__ROCKET_WINDOW_KIND = \"main\";\n"));
        assert!(main_js.contains("__ROCKET_TOKENS_CSS"));

        let dm_js = account_init_script(2, "dm");
        assert!(dm_js.starts_with("window.__ROCKET_ACCOUNT_ID = 2; window.__ROCKET_WINDOW_KIND = \"dm\";\n"));
        assert!(dm_js.contains("RocketI18n"));
        assert!(dm_js.contains("RocketTabBar"));
    }

    #[test]
    fn uses_legacy_store_id_layout() {
        assert_eq!(store::store_id(1), *b"gridview-acct-0\x01");
        assert_eq!(store::store_id(9), *b"gridview-acct-0\x09");
    }
}
