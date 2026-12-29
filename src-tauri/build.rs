use std::env;
use std::fs;
use std::path::{Path, PathBuf};

const COMMANDS: &[&str] = &[
    "get_settings",
    "get_settings_store",
    "save_settings_state",
    "set_account_quick_state",
    "update_profile_quick",
    "open_utility_window",
    "open_dm_drawer",
    "account_action",
    "set_account_username",
    "enqueue_downloads",
    "list_downloads",
    "retry_download",
    "delete_download",
    "clear_downloads",
    "reveal_in_folder",
    "pick_download_dir",
    "get_cache_stats",
    "clean_cache",
    "wipe_webview_data",
    "retain_dm_message",
    "list_retained_dms",
    "delete_retained_dm",
    "clear_retained_dms",
    "export_settings",
    "import_settings",
    "export_diagnostics",
    "get_platform_info",
    "check_ffmpeg",
    "list_watch_profiles",
    "upsert_watch_profile",
    "delete_watch_profile",
    "trigger_watch_check",
    "watch_report_items",
    "start_call_recording",
    "append_call_recording_chunk",
    "finish_call_recording",
    "list_call_recordings",
    "delete_call_recording",
    "remux_call_recording_mp4",
];

fn js_escape_string(input: &str) -> String {
    let mut out = String::with_capacity(input.len() + 2);
    out.push('"');
    for ch in input.chars() {
        match ch {
            '\\' => out.push_str("\\\\"),
            '"' => out.push_str("\\\""),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            '\u{2028}' => out.push_str("\\u2028"),
            '\u{2029}' => out.push_str("\\u2029"),
            c if (c as u32) < 0x20 => {
                out.push_str(&format!("\\u{:04x}", c as u32));
            }
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

fn read_optional_asset(path: &str) -> String {
    println!("cargo:rerun-if-changed={}", path);
    fs::read_to_string(path).unwrap_or_default()
}

fn bundle_overlay(out_dir: &Path) {
    let tokens_css = read_optional_asset("../ui/css/tokens.css");
    let i18n_src = read_optional_asset("../ui/js/i18n.js");
    let tabbar_src = read_optional_asset("../ui/js/tabbar-logic.js");

    let mut bundle = String::new();
    bundle.push_str("const __ROCKET_TOKENS_CSS = ");
    bundle.push_str(&js_escape_string(&tokens_css));
    bundle.push_str(";\n");
    if !i18n_src.trim().is_empty() {
        bundle.push_str("/* === ui/js/i18n.js === */\n");
        bundle.push_str(&i18n_src);
        bundle.push_str("\n;\n");
    }
    if !tabbar_src.trim().is_empty() {
        bundle.push_str("/* === ui/js/tabbar-logic.js === */\n");
        bundle.push_str(&tabbar_src);
        bundle.push_str("\n;\n");
    }

    let overlay_dir = Path::new("overlay");
    println!("cargo:rerun-if-changed={}", overlay_dir.display());

    let mut js_files: Vec<PathBuf> = Vec::new();
    if let Ok(entries) = fs::read_dir(overlay_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() && path.extension().and_then(|e| e.to_str()) == Some("js") {
                js_files.push(path);
            }
        }
    }
    js_files.sort_by(|a, b| a.file_name().cmp(&b.file_name()));

    if js_files.is_empty() {
        bundle.push_str("// overlay placeholder: no overlay/*.js files yet\n");
    } else {
        for path in js_files {
            println!("cargo:rerun-if-changed={}", path.display());
            let name = path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("unknown.js");
            let content = fs::read_to_string(&path).unwrap_or_else(|err| {
                panic!("failed to read overlay file {}: {}", path.display(), err)
            });
            bundle.push_str(&format!("\n/* === overlay/{} === */\n", name));
            bundle.push_str(&content);
            if !content.ends_with('\n') {
                bundle.push('\n');
            }
        }
    }

    fs::create_dir_all(out_dir).expect("failed to create OUT_DIR");
    let dest = out_dir.join("inject.js");
    fs::write(&dest, bundle).expect("failed to write OUT_DIR/inject.js");
}

fn main() {
    let out_dir = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR not set"));
    bundle_overlay(&out_dir);

    let attrs = tauri_build::Attributes::new()
        .app_manifest(tauri_build::AppManifest::new().commands(COMMANDS));
    tauri_build::try_build(attrs).expect("failed to run tauri-build");
}
