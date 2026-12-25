#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod download;
mod notify;

use std::{fs, path::PathBuf};
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem, Submenu},
    AppHandle, Manager, Url, WebviewUrl, WebviewWindowBuilder, Wry,
};

const HOME: &str = "https://www.instagram.com/";
const USER_AGENT: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const MAX_ACCOUNTS: u8 = 9;

fn accounts_file(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|d| d.join("accounts.txt"))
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

fn open_account(app: &AppHandle, n: u8) -> tauri::Result<()> {
    let label = format!("account-{n}");
    if let Some(window) = app.get_webview_window(&label) {
        window.show()?;
        return window.set_focus();
    }
    let handle = app.clone();
    let url: Url = HOME.parse().expect("valid home url");
    WebviewWindowBuilder::new(app, &label, WebviewUrl::External(url))
        .title(format!("GridView - Tài khoản {n}"))
        .inner_size(1280.0, 850.0)
        .user_agent(USER_AGENT)
        .profile_identifier(store_id(n))
        .initialization_script(include_str!("inject.js"))
        .on_document_title_changed(notify::watcher(n))
        .on_navigation(move |url| {
            if url.scheme() != "gridview-dl" {
                return true;
            }
            download::start(handle.clone(), url.clone());
            false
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
            &format!("Tài khoản {n}"),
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
    open_account(app, n + 1)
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
        "home" => "location.assign('https://www.instagram.com/')",
        "reload" => "location.reload()",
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
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            let handle = app.handle();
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
