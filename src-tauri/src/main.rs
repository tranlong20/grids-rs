#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod download;
mod notify;

use std::{collections::BTreeMap, fs, path::PathBuf, sync::Mutex};
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem, Submenu},
    AppHandle, Manager, Url, WebviewUrl, WebviewWindowBuilder, Wry,
};

const HOME: &str = "https://www.instagram.com/";
const DM_URL: &str = "https://www.instagram.com/direct/inbox/";
const USER_AGENT: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const MOBILE_USER_AGENT: &str = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const MAX_ACCOUNTS: u8 = 9;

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

fn valid_username(raw: &str) -> Option<String> {
    let name = raw.trim().trim_start_matches('@');
    if name.is_empty() || name.len() > 30 {
        return None;
    }
    if name
        .bytes()
        .all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'.')
    {
        Some(name.to_string())
    } else {
        None
    }
}

fn parse_username_url(request: &Url) -> Option<String> {
    let (_, value) = request.query_pairs().find(|(k, _)| k == "u")?;
    valid_username(&value)
}

fn load_saved_username(app: &AppHandle, n: u8) -> Option<String> {
    username_file(app, n)
        .and_then(|p| fs::read_to_string(p).ok())
        .and_then(|s| valid_username(&s))
}

fn save_username(app: &AppHandle, n: u8, name: &str) -> std::io::Result<()> {
    if let Some(path) = username_file(app, n) {
        if let Some(dir) = path.parent() {
            fs::create_dir_all(dir)?;
        }
        fs::write(path, name)?;
    }
    Ok(())
}

pub fn account_username(app: &AppHandle, n: u8) -> Option<String> {
    if let Some(name) = app
        .try_state::<AccountNames>()
        .and_then(|s| s.0.lock().ok().and_then(|m| m.get(&n).cloned()))
    {
        return Some(name);
    }
    load_saved_username(app, n)
}

pub fn account_label(app: &AppHandle, n: u8) -> String {
    match account_username(app, n) {
        Some(name) => format!("Tài khoản {n} (@{name})"),
        None => format!("Tài khoản {n}"),
    }
}

pub fn account_title(app: &AppHandle, n: u8) -> String {
    format!("GridView - {}", account_label(app, n))
}

#[derive(Debug, PartialEq, Eq)]
enum AccountAction {
    List,
    Add,
    Switch(u8),
}

fn parse_account_action(request: &Url) -> Option<AccountAction> {
    match request.host_str()? {
        "list" => Some(AccountAction::List),
        "add" => Some(AccountAction::Add),
        "switch" => {
            let (_, val) = request.query_pairs().find(|(k, _)| k == "id")?;
            let id: u8 = val.parse().ok()?;
            if (1..=MAX_ACCOUNTS).contains(&id) {
                Some(AccountAction::Switch(id))
            } else {
                None
            }
        }
        _ => None,
    }
}

fn accounts_payload(app: &AppHandle, current: u8) -> String {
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
        "max": MAX_ACCOUNTS,
        "items": items,
    })
    .to_string()
}

fn push_accounts_to_window(app: &AppHandle, n: u8) {
    if let Some(window) = app.get_webview_window(&format!("account-{n}")) {
        let payload = accounts_payload(app, n);
        let script = format!("window.__gridview?.setAccounts?.({payload})");
        let _ = window.eval(&script);
    }
}

fn push_accounts_state(app: &AppHandle) {
    for n in 1..=account_count(app) {
        push_accounts_to_window(app, n);
    }
}

fn handle_account_action(app: &AppHandle, source: u8, request: &Url) {
    match parse_account_action(request) {
        Some(AccountAction::List) => push_accounts_to_window(app, source),
        Some(AccountAction::Add) => {
            let _ = add_account(app);
        }
        Some(AccountAction::Switch(id)) => {
            if id <= account_count(app) {
                let _ = open_account(app, id);
            }
        }
        None => {}
    }
}

fn set_account_username(app: &AppHandle, n: u8, request: &Url) {
    let Some(name) = parse_username_url(request) else {
        return;
    };
    let changed = if let Some(state) = app.try_state::<AccountNames>() {
        if let Ok(mut map) = state.0.lock() {
            if map.get(&n).map(String::as_str) == Some(name.as_str()) {
                false
            } else {
                map.insert(n, name.clone());
                true
            }
        } else {
            return;
        }
    } else {
        true
    };
    if !changed {
        return;
    }
    if let Err(e) = save_username(app, n, &name) {
        eprintln!("failed to save username for account {n}: {e}");
    }
    if let Some(window) = app.get_webview_window(&format!("account-{n}")) {
        let _ = window.set_title(&account_title(app, n));
    }
    if let Ok(menu) = build_menu(app) {
        let _ = app.set_menu(menu);
    }
    push_accounts_state(app);
}

fn account_count(app: &AppHandle) -> u8 {
    accounts_file(app)
        .and_then(|p| fs::read_to_string(p).ok())
        .and_then(|s| s.trim().parse().ok())
        .unwrap_or(1)
        .clamp(1, MAX_ACCOUNTS)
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

/// Each account gets its own cookie store so logins do not mix.
fn store_id(n: u8) -> [u8; 16] {
    let mut id = *b"gridview-acct-00";
    id[15] = n;
    id
}

/// Opens or toggles a compact right-side Direct Messages drawer window sharing the same login store.
fn open_dm_drawer(app: &AppHandle, n: u8) -> tauri::Result<()> {
    let label = format!("dm-{n}");
    if let Some(window) = app.get_webview_window(&label) {
        if window.is_visible().unwrap_or(false) && window.is_focused().unwrap_or(false) {
            return window.hide();
        }
        window.show()?;
        return window.set_focus();
    }
    let url: Url = DM_URL.parse().expect("valid dm url");
    let window = WebviewWindowBuilder::new(app, &label, WebviewUrl::External(url))
        .title(format!("Tin nhắn - {}", account_label(app, n)))
        .inner_size(420.0, 780.0)
        .min_inner_size(360.0, 520.0)
        .user_agent(MOBILE_USER_AGENT)
        .profile_identifier(store_id(n))
        .on_document_title_changed(notify::watcher(n))
        .build()?;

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

fn open_account(app: &AppHandle, n: u8) -> tauri::Result<()> {
    let label = format!("account-{n}");
    if let Some(window) = app.get_webview_window(&label) {
        window.show()?;
        return window.set_focus();
    }
    let handle = app.clone();
    let url: Url = HOME.parse().expect("valid home url");
    WebviewWindowBuilder::new(app, &label, WebviewUrl::External(url))
        .title(account_title(app, n))
        .inner_size(1280.0, 850.0)
        .user_agent(USER_AGENT)
        .profile_identifier(store_id(n))
        .initialization_script(include_str!("inject.js"))
        .on_document_title_changed(notify::watcher(n))
        .on_navigation(move |url| match url.scheme() {
            "gridview-dl" => {
                download::start(handle.clone(), url.clone());
                false
            }
            "gridview-user" => {
                set_account_username(&handle, n, url);
                false
            }
            "gridview-dm" => {
                let _ = open_dm_drawer(&handle, n);
                false
            }
            "gridview-acct" => {
                handle_account_action(&handle, n, url);
                false
            }
            _ => true,
        })
        .build()?;
    Ok(())
}

fn build_menu(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let item = |id: &str, text: &str, key: Option<&str>| MenuItem::with_id(app, id, text, true, key);

    let app_menu = Submenu::with_items(
        app,
        "GridView",
        true,
        &[
            &PredefinedMenuItem::hide(app, None)?,
            &PredefinedMenuItem::quit(app, None)?,
        ],
    )?;
    let edit = Submenu::with_items(
        app,
        "Sửa",
        true,
        &[
            &PredefinedMenuItem::undo(app, None)?,
            &PredefinedMenuItem::redo(app, None)?,
            &PredefinedMenuItem::cut(app, None)?,
            &PredefinedMenuItem::copy(app, None)?,
            &PredefinedMenuItem::paste(app, None)?,
            &PredefinedMenuItem::select_all(app, None)?,
        ],
    )?;
    let view = Submenu::with_items(
        app,
        "Hiển thị",
        true,
        &[
            &item("grid", "Bật/tắt lưới", Some("CmdOrCtrl+G"))?,
            &item("bigger", "Ô lớn hơn", Some("CmdOrCtrl+="))?,
            &item("smaller", "Ô nhỏ hơn", Some("CmdOrCtrl+-"))?,
            &item("save", "Tải ảnh/video đang xem", Some("CmdOrCtrl+S"))?,
            &item("home", "Trang chủ", Some("CmdOrCtrl+Shift+H"))?,
            &item("reload", "Tải lại", Some("CmdOrCtrl+R"))?,
        ],
    )?;
    let layouts = Submenu::with_items(
        app,
        "Bố cục",
        true,
        &[
            &item("layout-square", "Vuông", Some("CmdOrCtrl+Alt+1"))?,
            &item("layout-brief", "Gọn", Some("CmdOrCtrl+Alt+2"))?,
            &item("layout-vertical", "Dọc", Some("CmdOrCtrl+Alt+3"))?,
            &item("layout-horizontal", "Ngang", Some("CmdOrCtrl+Alt+4"))?,
        ],
    )?;
    let accounts = Submenu::new(app, "Tài khoản", true)?;
    for n in 1..=account_count(app) {
        accounts.append(&item(
            &format!("account-{n}"),
            &account_label(app, n),
            Some(&format!("CmdOrCtrl+{n}")),
        )?)?;
    }
    accounts.append(&PredefinedMenuItem::separator(app)?)?;
    accounts.append(&item("add", "Thêm tài khoản", None)?)?;

    let help = Submenu::with_items(
        app,
        "Trợ giúp",
        true,
        &[&item("diagnose", "Báo cáo chẩn đoán", None)?],
    )?;

    Menu::with_items(app, &[&app_menu, &edit, &view, &layouts, &accounts, &help])
}

fn add_account(app: &AppHandle) -> tauri::Result<()> {
    let n = account_count(app);
    if n >= MAX_ACCOUNTS {
        return Ok(());
    }
    save_count(app, n + 1)?;
    app.set_menu(build_menu(app)?)?;
    open_account(app, n + 1)?;
    push_accounts_state(app);
    Ok(())
}

fn on_menu(app: &AppHandle, id: &str) -> tauri::Result<()> {
    if id == "add" {
        return add_account(app);
    }
    if let Some(n) = id.strip_prefix("account-").and_then(|s| s.parse().ok()) {
        return open_account(app, n);
    }
    let script = match id {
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
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            let handle = app.handle();
            let count = account_count(handle);
            if let Some(state) = handle.try_state::<AccountNames>() {
                if let Ok(mut map) = state.0.lock() {
                    for n in 1..=count {
                        if let Some(name) = load_saved_username(handle, n) {
                            map.insert(n, name);
                        }
                    }
                }
            }
            handle.set_menu(build_menu(handle)?)?;
            open_account(handle, 1)?;
            Ok(())
        })
        .on_menu_event(|app, event| {
            if let Err(e) = on_menu(app, event.id().as_ref()) {
                eprintln!("menu action failed: {e}");
            }
        })
        .run(tauri::generate_context!())
        .expect("failed to run GridView");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_instagram_usernames() {
        assert_eq!(valid_username("tran_long.20"), Some("tran_long.20".into()));
        assert_eq!(valid_username("@hello"), Some("hello".into()));
        assert_eq!(valid_username(""), None);
        assert_eq!(valid_username("bad name"), None);
        assert_eq!(valid_username("../evil"), None);
        assert_eq!(valid_username(&"a".repeat(31)), None);
    }

    #[test]
    fn parses_username_url() {
        let mut url = Url::parse("gridview-user://set").unwrap();
        url.query_pairs_mut().append_pair("u", "grid.user_1");
        assert_eq!(parse_username_url(&url), Some("grid.user_1".into()));

        let mut bad = Url::parse("gridview-user://set").unwrap();
        bad.query_pairs_mut().append_pair("u", "bad<script>");
        assert_eq!(parse_username_url(&bad), None);
    }

    #[test]
    fn parses_account_actions() {
        assert_eq!(
            parse_account_action(&Url::parse("gridview-acct://list").unwrap()),
            Some(AccountAction::List)
        );
        assert_eq!(
            parse_account_action(&Url::parse("gridview-acct://add").unwrap()),
            Some(AccountAction::Add)
        );
        assert_eq!(
            parse_account_action(&Url::parse("gridview-acct://switch?id=2").unwrap()),
            Some(AccountAction::Switch(2))
        );
        assert_eq!(
            parse_account_action(&Url::parse("gridview-acct://switch?id=0").unwrap()),
            None
        );
        assert_eq!(
            parse_account_action(&Url::parse("gridview-acct://switch?id=99").unwrap()),
            None
        );
        assert_eq!(
            parse_account_action(&Url::parse("gridview-acct://unknown").unwrap()),
            None
        );
    }
}
