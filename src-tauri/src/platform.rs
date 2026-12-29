//! Cross-platform helpers: OS info, user agents, global menu, reveal-path guard, and badges.

use serde::Serialize;
use std::path::{Path, PathBuf};
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem, Submenu},
    AppHandle, WebviewWindow, Wry,
};

#[allow(dead_code)] // Wired into commands/main in Task 6
pub const APP_VERSION: &str = "0.3.0";

#[cfg(target_os = "macos")]
const SAFARI_18_MAC: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
#[cfg(target_os = "macos")]
const IPHONE_SAFARI_18: &str = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
#[cfg(not(target_os = "macos"))]
const ANDROID_CHROME_MOBILE: &str = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

const BADGE_SIZE: usize = 16;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlatformInfo {
    pub os: &'static str,
    pub arch: &'static str,
    pub mod_key: &'static str,
    pub alt_key: &'static str,
    pub app_version: &'static str,
}

#[allow(dead_code)] // Wired into commands/main in Task 6
pub fn platform_info() -> PlatformInfo {
    let (mod_key, alt_key) = if cfg!(target_os = "macos") {
        ("⌘", "⌥")
    } else {
        ("Ctrl+", "Alt+")
    };
    PlatformInfo {
        os: std::env::consts::OS,
        arch: std::env::consts::ARCH,
        mod_key,
        alt_key,
        app_version: APP_VERSION,
    }
}

#[allow(dead_code)] // Wired into commands/main in Task 6
pub fn desktop_user_agent() -> Option<&'static str> {
    #[cfg(target_os = "macos")]
    {
        Some(SAFARI_18_MAC)
    }
    #[cfg(not(target_os = "macos"))]
    {
        None
    }
}

#[allow(dead_code)] // Wired into commands/main in Task 6
pub fn mobile_user_agent() -> Option<&'static str> {
    #[cfg(target_os = "macos")]
    {
        Some(IPHONE_SAFARI_18)
    }
    #[cfg(not(target_os = "macos"))]
    {
        Some(ANDROID_CHROME_MOBILE)
    }
}

#[allow(dead_code)] // Wired into commands/main in Task 6
pub fn should_set_global_menu() -> bool {
    cfg!(target_os = "macos")
}

#[allow(dead_code)] // Wired into commands/main in Task 6
pub fn validate_reveal_path(candidate: &Path, allowed_roots: &[PathBuf]) -> Result<PathBuf, String> {
    let canonical_candidate =
        std::fs::canonicalize(candidate).map_err(|e| format!("invalid reveal path: {e}"))?;

    for root in allowed_roots {
        if let Ok(canonical_root) = std::fs::canonicalize(root) {
            if canonical_candidate.starts_with(&canonical_root) {
                return Ok(canonical_candidate);
            }
        }
    }

    Err("reveal path is outside allowed directories".to_string())
}

#[cfg(target_os = "windows")]
fn strip_verbatim_prefix(path: &Path) -> String {
    let raw = path.to_string_lossy();
    if let Some(stripped) = raw.strip_prefix(r"\\?\UNC\") {
        format!(r"\\{stripped}")
    } else if let Some(stripped) = raw.strip_prefix(r"\\?\") {
        stripped.to_string()
    } else {
        raw.into_owned()
    }
}

#[allow(dead_code)] // Wired into commands/main in Task 6
pub fn reveal_in_folder(path: &Path) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg("-R")
            .arg(path)
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("failed to reveal path: {e}"))
    }
    #[cfg(target_os = "windows")]
    {
        let display = strip_verbatim_prefix(path);
        std::process::Command::new("explorer")
            .arg(format!("/select,{display}"))
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("failed to reveal path: {e}"))
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let target = path.parent().unwrap_or(path);
        std::process::Command::new("xdg-open")
            .arg(target)
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("failed to reveal path: {e}"))
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows", unix)))]
    {
        let _ = path;
        Err("reveal in folder is not supported on this platform".to_string())
    }
}

fn glyph_5x7(digit: u32) -> [&'static str; 7] {
    match digit {
        1 => [
            "..#..",
            ".##..",
            "..#..",
            "..#..",
            "..#..",
            "..#..",
            ".###.",
        ],
        2 => [
            ".###.",
            "#...#",
            "....#",
            "..##.",
            ".#...",
            "#....",
            "#####",
        ],
        3 => [
            ".###.",
            "#...#",
            "....#",
            "..##.",
            "....#",
            "#...#",
            ".###.",
        ],
        4 => [
            "#..#.",
            "#..#.",
            "#..#.",
            "#####",
            "...#.",
            "...#.",
            "...#.",
        ],
        5 => [
            "#####",
            "#....",
            "####.",
            "....#",
            "....#",
            "#...#",
            ".###.",
        ],
        6 => [
            ".###.",
            "#....",
            "####.",
            "#...#",
            "#...#",
            "#...#",
            ".###.",
        ],
        7 => [
            "#####",
            "....#",
            "...#.",
            "..#..",
            ".#...",
            ".#...",
            ".#...",
        ],
        8 => [
            ".###.",
            "#...#",
            "#...#",
            ".###.",
            "#...#",
            "#...#",
            ".###.",
        ],
        _ => [
            ".###.",
            "#...#",
            "#...#",
            ".####",
            "....#",
            "...#.",
            ".##..",
        ],
    }
}

fn draw_white_pixel(buf: &mut [u8], x: usize, y: usize) {
    if x < BADGE_SIZE && y < BADGE_SIZE {
        let idx = (y * BADGE_SIZE + x) * 4;
        buf[idx] = 255;
        buf[idx + 1] = 255;
        buf[idx + 2] = 255;
        buf[idx + 3] = 255;
    }
}

/// Renders a 16×16 RGBA circle badge with a crisp white digit (`1`..`9`) or `9+` indicator.
pub fn render_badge_rgba(count: u32) -> Vec<u8> {
    let mut buf = vec![0u8; BADGE_SIZE * BADGE_SIZE * 4];
    if count == 0 {
        return buf;
    }

    let center = 7.5f32;
    let inner_r = 7.0f32;
    let outer_r = 7.75f32;
    let (cr, cg, cb) = (242u8, 78u8, 30u8);

    for y in 0..BADGE_SIZE {
        for x in 0..BADGE_SIZE {
            let dx = x as f32 - center;
            let dy = y as f32 - center;
            let dist = (dx * dx + dy * dy).sqrt();
            let alpha = if dist <= inner_r {
                255u8
            } else if dist < outer_r {
                (((outer_r - dist) / (outer_r - inner_r)) * 255.0).round() as u8
            } else {
                0u8
            };
            if alpha > 0 {
                let idx = (y * BADGE_SIZE + x) * 4;
                buf[idx] = cr;
                buf[idx + 1] = cg;
                buf[idx + 2] = cb;
                buf[idx + 3] = alpha;
            }
        }
    }

    if count <= 9 {
        let rows = glyph_5x7(count);
        for (ry, row) in rows.iter().enumerate() {
            for (rx, ch) in row.bytes().enumerate() {
                if ch == b'#' {
                    draw_white_pixel(&mut buf, 5 + rx, 4 + ry);
                }
            }
        }
    } else {
        const NINE_3X5: [&str; 5] = ["###", "#.#", "###", "..#", "###"];
        const PLUS_3X5: [&str; 5] = ["...", ".#.", "###", ".#.", "..."];
        for (ry, row) in NINE_3X5.iter().enumerate() {
            for (rx, ch) in row.bytes().enumerate() {
                if ch == b'#' {
                    draw_white_pixel(&mut buf, 4 + rx, 5 + ry);
                }
            }
        }
        for (ry, row) in PLUS_3X5.iter().enumerate() {
            for (rx, ch) in row.bytes().enumerate() {
                if ch == b'#' {
                    draw_white_pixel(&mut buf, 9 + rx, 5 + ry);
                }
            }
        }
    }

    buf
}

pub fn apply_window_badge(window: &WebviewWindow<Wry>, count: u32) {
    #[cfg(target_os = "macos")]
    {
        let _ = window.set_badge_count(if count > 0 { Some(count as i64) } else { None });
    }
    #[cfg(target_os = "windows")]
    {
        let icon = if count > 0 {
            Some(tauri::image::Image::new_owned(
                render_badge_rgba(count),
                BADGE_SIZE as u32,
                BADGE_SIZE as u32,
            ))
        } else {
            None
        };
        let _ = window.set_overlay_icon(icon);
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    {
        let _ = (window, count);
    }
}

#[allow(dead_code)] // Wired into commands/main in Task 6
pub fn build_macos_menu(
    app: &AppHandle,
    lang: &str,
    accounts: &[(u8, String)],
) -> tauri::Result<Menu<Wry>> {
    let en = lang.eq_ignore_ascii_case("en");
    let t = |en_str: &'static str, vi_str: &'static str| if en { en_str } else { vi_str };
    let item = |id: &str, text: &str, key: Option<&str>| MenuItem::with_id(app, id, text, true, key);

    let app_menu = Submenu::with_items(
        app,
        "Rocket",
        true,
        &[
            &PredefinedMenuItem::hide(app, None)?,
            &PredefinedMenuItem::quit(app, None)?,
        ],
    )?;

    let edit = Submenu::with_items(
        app,
        t("Edit", "Sửa"),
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
        t("View", "Hiển thị"),
        true,
        &[
            &item("settings", t("Settings…", "Cài đặt…"), Some("CmdOrCtrl+,"))?,
            &item(
                "downloads",
                t("Downloads Manager", "Quản lý tải xuống"),
                Some("CmdOrCtrl+J"),
            )?,
            &item(
                "discreet",
                t("Discreet Mode", "Chế độ riêng tư"),
                Some("CmdOrCtrl+Shift+D"),
            )?,
            &PredefinedMenuItem::separator(app)?,
            &item("grid", t("Toggle Grid", "Bật/tắt lưới"), Some("CmdOrCtrl+G"))?,
            &item("bigger", t("Larger Tiles", "Ô lớn hơn"), Some("CmdOrCtrl+="))?,
            &item(
                "smaller",
                t("Smaller Tiles", "Ô nhỏ hơn"),
                Some("CmdOrCtrl+-"),
            )?,
            &item(
                "save",
                t("Download Current Media", "Tải ảnh/video đang xem"),
                Some("CmdOrCtrl+S"),
            )?,
            &item("home", t("Home", "Trang chủ"), Some("CmdOrCtrl+Shift+H"))?,
            &item("reload", t("Reload", "Tải lại"), Some("CmdOrCtrl+R"))?,
        ],
    )?;

    let layouts = Submenu::with_items(
        app,
        t("Layout", "Bố cục"),
        true,
        &[
            &item("layout-square", t("Square", "Vuông"), Some("CmdOrCtrl+Alt+1"))?,
            &item("layout-brief", t("Brief", "Gọn"), Some("CmdOrCtrl+Alt+2"))?,
            &item(
                "layout-vertical",
                t("Vertical", "Dọc"),
                Some("CmdOrCtrl+Alt+3"),
            )?,
            &item(
                "layout-horizontal",
                t("Horizontal", "Ngang"),
                Some("CmdOrCtrl+Alt+4"),
            )?,
        ],
    )?;

    let accounts_menu = Submenu::new(app, t("Accounts", "Tài khoản"), true)?;
    for (id, label) in accounts {
        accounts_menu.append(&item(
            &format!("account-{id}"),
            label,
            Some(&format!("CmdOrCtrl+{id}")),
        )?)?;
    }
    accounts_menu.append(&PredefinedMenuItem::separator(app)?)?;
    accounts_menu.append(&item("add", t("Add Account", "Thêm tài khoản"), None)?)?;

    let help = Submenu::with_items(
        app,
        t("Help", "Trợ giúp"),
        true,
        &[&item(
            "diagnose",
            t("Diagnostics Report", "Báo cáo chẩn đoán"),
            None,
        )?],
    )?;

    Menu::with_items(
        app,
        &[&app_menu, &edit, &view, &layouts, &accounts_menu, &help],
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn unique_temp_dir(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!(
            "rocket-platform-test-{label}-{}-{nanos}",
            std::process::id()
        ));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn validate_reveal_path_accepts_child_and_rejects_traversal() {
        let base = unique_temp_dir("reveal");
        let root = base.join("allowed");
        let sub = root.join("nested");
        fs::create_dir_all(&sub).unwrap();

        let child = sub.join("media.jpg");
        fs::write(&child, b"img").unwrap();

        let sibling = base.join("secret.txt");
        fs::write(&sibling, b"no").unwrap();

        let roots = vec![root.clone()];

        let ok = validate_reveal_path(&child, &roots).expect("child inside root should be allowed");
        assert_eq!(ok, fs::canonicalize(&child).unwrap());

        let traversal = sub.join("..").join("..").join("secret.txt");
        assert!(
            validate_reveal_path(&traversal, &roots).is_err(),
            "parent traversal escaping root must be rejected"
        );

        assert!(
            validate_reveal_path(&sibling, &roots).is_err(),
            "sibling outside allowed roots must be rejected"
        );

        let missing = root.join("does-not-exist.jpg");
        assert!(
            validate_reveal_path(&missing, &roots).is_err(),
            "non-existent path must be rejected"
        );

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn platform_info_returns_os_tokens() {
        let info = platform_info();
        assert!(!info.os.is_empty());
        assert!(!info.arch.is_empty());
        assert!(!info.mod_key.is_empty());
        assert!(!info.alt_key.is_empty());
        assert_eq!(info.app_version, "0.3.0");
        assert_eq!(info.os, std::env::consts::OS);
        assert_eq!(info.arch, std::env::consts::ARCH);

        if cfg!(target_os = "macos") {
            assert_eq!(info.mod_key, "⌘");
            assert_eq!(info.alt_key, "⌥");
        } else {
            assert_eq!(info.mod_key, "Ctrl+");
            assert_eq!(info.alt_key, "Alt+");
        }
    }

    #[test]
    fn badge_rgba_renders_non_empty_circle() {
        let b1 = render_badge_rgba(1);
        let b3 = render_badge_rgba(3);
        let b12 = render_badge_rgba(12);

        for (label, buf) in [("1", &b1), ("3", &b3), ("12", &b12)] {
            assert_eq!(buf.len(), 16 * 16 * 4, "badge {label} must be 16x16 RGBA");

            let opaque_count = buf.chunks_exact(4).filter(|px| px[3] > 0).count();
            assert!(opaque_count > 0, "badge {label} must have opaque pixels");

            for (cx, cy) in [(0usize, 0usize), (15, 0), (0, 15), (15, 15)] {
                let alpha = buf[(cy * 16 + cx) * 4 + 3];
                assert_eq!(alpha, 0, "badge {label} corner ({cx},{cy}) must be transparent");
            }
        }

        assert_ne!(b3, b1, "badge 3 must differ from badge 1");
        assert_ne!(b12, b1, "badge 12 (9+) must differ from badge 1");
    }
}
