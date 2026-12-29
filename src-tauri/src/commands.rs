//! Tauri v2 IPC commands replacing legacy custom URI navigation schemes.

use crate::{
    download::{self, CacheStats, DownloadFilter, DownloadManager, DownloadRequest},
    ffmpeg::{self, FfmpegStatus},
    platform::{self, PlatformInfo},
    recording::{self, RecordingManager},
    store::{
        self, AppStore, CallRecordingRecord, DownloadRecord, DownloadStatus, EffectiveSettings,
        RetainedDmRecord, SettingsStore, WatchEntry,
    },
    watch,
};
use serde::{Deserialize, Serialize};
use std::{
    collections::{BTreeSet, VecDeque},
    fs,
    io::Read,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicU64, Ordering},
        mpsc, Arc, Condvar, Mutex,
    },
    thread,
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Emitter, Manager, State, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use tauri_plugin_dialog::DialogExt;

const MAX_IMPORT_BYTES: u64 = 5 * 1024 * 1024;
const MAX_RETAINED_MEDIA_URLS: usize = 20;
const MAX_RETAINED_TEXT_CHARS: usize = 16_384;
const MAX_RETAINED_FIELD_CHARS: usize = 128;
const RETAINED_MEDIA_WORKERS: usize = 2;
const MAX_RETAINED_QUEUE_JOBS: usize = 200;

struct RetainedMediaJob {
    app: AppHandle,
    account_id: u8,
    record_id: String,
    retained_dir: PathBuf,
    urls: Vec<Url>,
}

struct RetainedMediaQueueState {
    jobs: VecDeque<RetainedMediaJob>,
    shutdown: bool,
}

/// Bounded worker pool downloading retained DM media without spawning unbounded OS threads.
pub struct RetainedMediaPool {
    queue: Arc<(Mutex<RetainedMediaQueueState>, Condvar)>,
}

impl Default for RetainedMediaPool {
    fn default() -> Self {
        Self::new()
    }
}

impl Drop for RetainedMediaPool {
    fn drop(&mut self) {
        let (lock, cvar) = &*self.queue;
        if let Ok(mut state) = lock.lock() {
            state.shutdown = true;
            cvar.notify_all();
        }
    }
}

impl RetainedMediaPool {
    pub fn new() -> Self {
        let queue = Arc::new((
            Mutex::new(RetainedMediaQueueState {
                jobs: VecDeque::new(),
                shutdown: false,
            }),
            Condvar::new(),
        ));
        for idx in 0..RETAINED_MEDIA_WORKERS {
            let shared = Arc::clone(&queue);
            if let Err(e) = thread::Builder::new()
                .name(format!("rocket-retained-{idx}"))
                .spawn(move || retained_media_worker(shared))
            {
                eprintln!("failed to spawn retained media worker {idx}: {e}");
            }
        }
        Self { queue }
    }

    fn enqueue(&self, job: RetainedMediaJob) -> Result<(), String> {
        let (lock, cvar) = &*self.queue;
        let mut state = lock
            .lock()
            .map_err(|_| "retained media queue mutex poisoned".to_string())?;
        if state.jobs.len() >= MAX_RETAINED_QUEUE_JOBS {
            return Err("retained media queue is full".to_string());
        }
        state.jobs.push_back(job);
        cvar.notify_one();
        Ok(())
    }
}

fn retained_media_worker(shared: Arc<(Mutex<RetainedMediaQueueState>, Condvar)>) {
    loop {
        let job = {
            let (lock, cvar) = &*shared;
            let Ok(mut state) = lock.lock() else {
                return;
            };
            while state.jobs.is_empty() && !state.shutdown {
                state = match cvar.wait(state) {
                    Ok(guard) => guard,
                    Err(_) => return,
                };
            }
            if state.shutdown && state.jobs.is_empty() {
                return;
            }
            state.jobs.pop_front()
        };

        if let Some(job) = job {
            let mut local_paths = Vec::new();
            for url in job.urls {
                match download::download_retained_media(
                    &url,
                    &job.retained_dir,
                    store::RETAINED_MEDIA_MAX_BYTES,
                ) {
                    Ok(path) => local_paths.push(path.to_string_lossy().into_owned()),
                    Err(e) => eprintln!("failed to download retained DM media: {e}"),
                }
            }
            if local_paths.is_empty() {
                continue;
            }
            let mut updated = None;
            let mut still_exists = false;
            if let Some(store) = job.app.try_state::<AppStore>() {
                if let Ok(mut list) = store.retained_dms.lock() {
                    if let Some(item) = list
                        .iter_mut()
                        .find(|r| r.account_id == job.account_id && r.id == job.record_id)
                    {
                        still_exists = true;
                        for p in &local_paths {
                            if !item.local_media_paths.contains(p) {
                                item.local_media_paths.push(p.clone());
                            }
                        }
                        updated = Some(item.clone());
                    }
                }
                if still_exists {
                    if let Err(e) = store.save_retained_dms() {
                        eprintln!("failed to save retained DMs store: {e}");
                    }
                }
            }
            if !still_exists {
                remove_retained_files(&job.retained_dir, &local_paths);
            } else if let Some(item) = updated {
                let _ = job.app.emit("rocket://retained-dm-updated", &item);
            }
        }
    }
}

#[derive(Debug, Clone, Deserialize, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct QuickStatePatch {
    pub discreet_mode: Option<bool>,
    pub auto_scroll: Option<bool>,
    pub layout: Option<String>,
    pub tile_size: Option<u32>,
}

#[derive(Debug, Clone, Deserialize, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct StatSpoofPatch {
    pub username: String,
    pub posts: Option<String>,
    pub followers: Option<String>,
    pub following: Option<String>,
}

#[derive(Debug, Clone, Deserialize, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ProfileQuickPatch {
    pub theme: Option<String>,
    pub toggle_story_exclude: Option<String>,
    pub toggle_dm_exclude: Option<String>,
    pub set_stat_spoof: Option<StatSpoofPatch>,
}

const MAX_EXCLUDE_ENTRIES: usize = 500;
const MAX_SPOOF_CHARS: usize = 32;

fn is_forbidden_profile_key(s: &str) -> bool {
    matches!(
        s.to_ascii_lowercase().as_str(),
        "__proto__" | "constructor" | "prototype"
    )
}

fn clean_exclude_username(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim().trim_start_matches('@');
    if is_forbidden_profile_key(trimmed) {
        return Err("invalid username".to_string());
    }
    store::valid_username(trimmed)
        .map(|u| u.to_ascii_lowercase())
        .ok_or_else(|| "invalid Instagram username".to_string())
}

fn clean_spoof_value(raw: Option<String>) -> Result<Option<String>, String> {
    match raw {
        None => Ok(None),
        Some(v) => {
            let trimmed = v.trim();
            if trimmed.is_empty() {
                return Ok(None);
            }
            if trimmed.chars().count() > MAX_SPOOF_CHARS {
                return Err(format!("stat spoof exceeds {MAX_SPOOF_CHARS} characters"));
            }
            Ok(Some(trimmed.to_string()))
        }
    }
}

fn toggle_exclude_list(list: &mut Vec<String>, username_lower: &str) -> Result<(), String> {
    if let Some(pos) = list
        .iter()
        .position(|u| u.eq_ignore_ascii_case(username_lower))
    {
        list.remove(pos);
        return Ok(());
    }
    if list.len() >= MAX_EXCLUDE_ENTRIES {
        return Err(format!(
            "exclude list cannot exceed {MAX_EXCLUDE_ENTRIES} entries"
        ));
    }
    list.push(username_lower.to_string());
    Ok(())
}

pub fn apply_profile_quick_patch(
    profile: &mut store::ProfileSettings,
    patch: ProfileQuickPatch,
) -> Result<(), String> {
    if let Some(theme) = patch.theme {
        let t = theme.trim();
        if !matches!(t, "system" | "light" | "dark" | "oled") {
            return Err(format!("invalid theme: {t}"));
        }
        profile.appearance.theme = t.to_string();
    }

    if let Some(raw_user) = patch.toggle_story_exclude {
        let key = clean_exclude_username(&raw_user)?;
        toggle_exclude_list(&mut profile.stealth.stories_exclude, &key)?;
    }

    if let Some(raw_user) = patch.toggle_dm_exclude {
        let key = clean_exclude_username(&raw_user)?;
        toggle_exclude_list(&mut profile.stealth.dm_exclude, &key)?;
    }

    if let Some(spoof) = patch.set_stat_spoof {
        let key = clean_exclude_username(&spoof.username)?;
        let posts = clean_spoof_value(spoof.posts)?;
        let followers = clean_spoof_value(spoof.followers)?;
        let following = clean_spoof_value(spoof.following)?;
        if posts.is_none() && followers.is_none() && following.is_none() {
            profile.profile_tools.stat_spoofs.remove(&key);
        } else {
            profile.profile_tools.stat_spoofs.insert(
                key,
                store::StatSpoof {
                    posts,
                    followers,
                    following,
                },
            );
        }
    }

    Ok(())
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RetainedDmInput {
    pub id: String,
    pub thread_id: String,
    pub sender: String,
    pub text: String,
    #[serde(default)]
    pub media_urls: Vec<String>,
    pub original_ts: u64,
    pub unsent_at: Option<u64>,
}

fn now_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

pub fn validate_account_id(id: u8) -> Result<u8, String> {
    if (1..=store::MAX_ACCOUNTS).contains(&id) {
        Ok(id)
    } else {
        Err(format!(
            "account id {id} is out of range (1..={})",
            store::MAX_ACCOUNTS
        ))
    }
}

pub fn validate_retain_enabled(enabled: bool) -> Result<(), String> {
    if enabled {
        Ok(())
    } else {
        Err("retain_disabled".to_string())
    }
}

pub fn validate_download_dir(raw: &str) -> Result<(), String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(());
    }
    let path = Path::new(trimmed);
    let is_windows_drive_root = {
        let bytes = trimmed.as_bytes();
        bytes.len() == 3
            && bytes[0].is_ascii_alphabetic()
            && bytes[1] == b':'
            && (bytes[2] == b'\\' || bytes[2] == b'/')
    } || (trimmed.len() == 2
        && trimmed.as_bytes()[0].is_ascii_alphabetic()
        && trimmed.as_bytes()[1] == b':');
    if trimmed == "/"
        || trimmed == "\\"
        || is_windows_drive_root
        || path.parent().is_none()
        || path.parent().is_some_and(|p| p.as_os_str().is_empty())
    {
        return Err("download directory cannot be a filesystem root".to_string());
    }
    Ok(())
}

fn validate_settings_download_dirs(settings: &SettingsStore) -> Result<(), String> {
    for profile in settings.profiles.values() {
        if let Some(dir) = profile.downloads.dir.as_deref() {
            validate_download_dir(dir)?;
        }
    }
    Ok(())
}

pub fn validate_retained_dm_input(msg: &RetainedDmInput) -> Result<String, String> {
    let msg_id = msg.id.trim().to_string();
    if msg_id.is_empty() {
        return Err("retained message id cannot be empty".to_string());
    }
    if msg_id.chars().count() > MAX_RETAINED_FIELD_CHARS {
        return Err(format!(
            "retained message id exceeds {MAX_RETAINED_FIELD_CHARS} chars"
        ));
    }
    if msg.thread_id.chars().count() > MAX_RETAINED_FIELD_CHARS {
        return Err(format!(
            "retained thread id exceeds {MAX_RETAINED_FIELD_CHARS} chars"
        ));
    }
    if msg.sender.chars().count() > MAX_RETAINED_FIELD_CHARS {
        return Err(format!(
            "retained sender exceeds {MAX_RETAINED_FIELD_CHARS} chars"
        ));
    }
    if msg.text.chars().count() > MAX_RETAINED_TEXT_CHARS {
        return Err(format!(
            "retained message text exceeds {MAX_RETAINED_TEXT_CHARS} chars"
        ));
    }
    if msg.media_urls.len() > MAX_RETAINED_MEDIA_URLS {
        return Err(format!(
            "retained media url count exceeds {MAX_RETAINED_MEDIA_URLS}"
        ));
    }
    Ok(msg_id)
}

/// Validates that `candidate` resolves inside one of `allowed_roots` and is not an allowed root itself.
pub fn validate_reveal_target(candidate: &Path, allowed_roots: &[PathBuf]) -> Result<PathBuf, String> {
    let canonical = platform::validate_reveal_path(candidate, allowed_roots)?;
    let is_root = allowed_roots.iter().any(|root| {
        fs::canonicalize(root)
            .ok()
            .is_some_and(|canonical_root| canonical == canonical_root)
    });
    if is_root {
        return Err("reveal path cannot be a root directory itself".to_string());
    }
    Ok(canonical)
}

fn sanitize_section_param(raw: &str) -> String {
    raw.chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect()
}

fn collect_download_dirs(default_dir: Option<PathBuf>, settings: &SettingsStore) -> Vec<PathBuf> {
    let mut seen = BTreeSet::new();
    let mut out = Vec::new();
    let mut push_if_valid = |candidate: PathBuf| {
        let raw = candidate.to_string_lossy();
        let trimmed = raw.trim();
        if trimmed.is_empty() || validate_download_dir(trimmed).is_err() {
            return;
        }
        let dedup_key = fs::canonicalize(&candidate).unwrap_or_else(|_| candidate.clone());
        if seen.insert(dedup_key) {
            out.push(candidate);
        }
    };

    if let Some(dir) = default_dir {
        push_if_valid(dir);
    }
    for profile in settings.profiles.values() {
        if let Some(dir) = profile
            .downloads
            .dir
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            push_if_valid(PathBuf::from(dir));
        }
    }
    out
}

fn all_download_dirs(app: &AppHandle, store: &AppStore) -> Vec<PathBuf> {
    let default_dir = app.path().download_dir().ok();
    match store.settings.lock() {
        Ok(settings) => collect_download_dirs(default_dir, &settings),
        Err(_) => default_dir.into_iter().collect(),
    }
}

pub fn allow_asset_dir(app: &AppHandle, dir: &Path) {
    let raw = dir.to_string_lossy();
    let trimmed = raw.trim();
    if trimmed.is_empty() || validate_download_dir(trimmed).is_err() {
        return;
    }
    if let Err(e) = app.asset_protocol_scope().allow_directory(dir, true) {
        eprintln!(
            "failed to allow asset protocol directory '{}': {e}",
            dir.display()
        );
    }
}

pub fn allow_settings_asset_dirs(app: &AppHandle, settings: &SettingsStore) {
    for profile in settings.profiles.values() {
        if let Some(dir) = profile
            .downloads
            .dir
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            allow_asset_dir(app, Path::new(dir));
        }
    }
}

fn allowed_media_roots(app: &AppHandle, store: &AppStore) -> Vec<PathBuf> {
    let mut roots = all_download_dirs(app, store);
    let retained = store.retained_media_dir();
    if !roots.contains(&retained) {
        roots.push(retained);
    }
    let recordings = store.call_recordings_dir();
    if !roots.contains(&recordings) {
        roots.push(recordings);
    }
    roots
}

fn remove_retained_files(retained_dir: &Path, paths: &[String]) {
    let roots = [retained_dir.to_path_buf()];
    for raw in paths {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            continue;
        }
        let path = Path::new(trimmed);
        let Ok(meta) = fs::symlink_metadata(path) else {
            continue;
        };
        if meta.file_type().is_symlink() || !meta.file_type().is_file() {
            continue;
        }
        if let Ok(canonical) = validate_reveal_target(path, &roots) {
            let _ = fs::remove_file(canonical);
        }
    }
}

fn utility_title(app: &AppHandle, kind: &str) -> String {
    let en = app
        .try_state::<AppStore>()
        .and_then(|s| s.settings.lock().ok().map(|st| st.language == "en"))
        .unwrap_or(true);
    match kind {
        "settings" => {
            if en {
                "Rocket Settings"
            } else {
                "Cài đặt Rocket"
            }
        }
        _ => {
            if en {
                "Rocket Downloads"
            } else {
                "Tải xuống Rocket"
            }
        }
    }
    .to_string()
}

fn resolve_utility_section(kind: &str, section: Option<&str>, default_section: &str) -> String {
    match kind {
        "retained-dms" => "retained-dms".to_string(),
        "watch-profiles" => "watch-profiles".to_string(),
        "call-recordings" => "call-recordings".to_string(),
        "downloads" => match section.map(sanitize_section_param).as_deref() {
            Some("downloads") => "downloads".to_string(),
            Some("retained-dms") => "retained-dms".to_string(),
            Some("watch-profiles") => "watch-profiles".to_string(),
            Some("call-recordings") => "call-recordings".to_string(),
            _ => default_section.to_string(),
        },
        _ => section
            .map(sanitize_section_param)
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| default_section.to_string()),
    }
}

pub fn open_utility_window_async(
    app: &AppHandle,
    kind: String,
    section: Option<String>,
    account_id: u8,
) -> Result<(), String> {
    let account_id = validate_account_id(account_id)?;
    let (label, page, default_section, width, height, min_w, min_h) = match kind.as_str() {
        "settings" => ("settings", "settings.html", "appearance", 920.0, 680.0, 720.0, 520.0),
        "downloads" => ("downloads", "downloads.html", "downloads", 960.0, 680.0, 720.0, 480.0),
        "retained-dms" => (
            "downloads",
            "downloads.html",
            "retained-dms",
            960.0,
            680.0,
            720.0,
            480.0,
        ),
        "watch-profiles" => (
            "downloads",
            "downloads.html",
            "watch-profiles",
            960.0,
            680.0,
            720.0,
            480.0,
        ),
        "call-recordings" => (
            "downloads",
            "downloads.html",
            "call-recordings",
            960.0,
            680.0,
            720.0,
            480.0,
        ),
        other => return Err(format!("unknown utility window kind: {other}")),
    };

    let resolved_section =
        resolve_utility_section(kind.as_str(), section.as_deref(), default_section);

    let handle = app.clone();
    let kind_owned = kind.clone();
    app.run_on_main_thread(move || {
        if let Some(existing) = handle.get_webview_window(label) {
            let _ = handle.emit_to(
                label,
                "rocket://navigate-utility",
                serde_json::json!({
                    "kind": kind_owned,
                    "section": resolved_section,
                    "accountId": account_id,
                }),
            );
            let _ = existing.show();
            let _ = existing.set_focus();
            return;
        }

        let target = format!("{page}?account={account_id}&section={resolved_section}");
        let init_js = format!(
            "window.__ROCKET_ACCOUNT_ID = {account_id}; window.__ROCKET_WINDOW_KIND = \"{label}\"; window.__ROCKET_UTILITY_SECTION = \"{resolved_section}\";"
        );
        // Disable Tauri's native OS file-drop handler so HTML5 dragover/drop
        // (Tab Bar editor row reordering) still reaches the page on Windows WebView2.
        let res = WebviewWindowBuilder::new(&handle, label, WebviewUrl::App(PathBuf::from(target)))
            .title(utility_title(&handle, &kind_owned))
            .inner_size(width, height)
            .min_inner_size(min_w, min_h)
            .initialization_script(init_js)
            .disable_drag_drop_handler()
            .build();
        if let Err(e) = res {
            eprintln!("failed to open utility window '{label}': {e}");
        }
    })
    .map_err(|e| e.to_string())
}

// 1. get_settings
#[tauri::command]
pub fn get_settings(
    _app: AppHandle,
    store: State<'_, AppStore>,
    account_id: u8,
) -> Result<EffectiveSettings, String> {
    let account_id = validate_account_id(account_id)?;
    let settings = store
        .settings
        .lock()
        .map_err(|_| "settings mutex poisoned".to_string())?;
    Ok(store::effective_settings(&settings, account_id))
}

// 1b. get_settings_store (local-ui only)
#[tauri::command]
pub fn get_settings_store(store: State<'_, AppStore>) -> Result<SettingsStore, String> {
    let settings = store
        .settings
        .lock()
        .map_err(|_| "settings mutex poisoned".to_string())?;
    Ok(settings.clone())
}

// 2. save_settings_state
#[tauri::command]
pub fn save_settings_state(
    app: AppHandle,
    store: State<'_, AppStore>,
    state: SettingsStore,
) -> Result<(), String> {
    let sanitized = store::sanitize_settings(state);
    validate_settings_download_dirs(&sanitized)?;
    let language = sanitized.language.clone();
    let previous = {
        let mut guard = store
            .settings
            .lock()
            .map_err(|_| "settings mutex poisoned".to_string())?;
        std::mem::replace(&mut *guard, sanitized)
    };
    if let Err(e) = store.save_settings() {
        if let Ok(mut guard) = store.settings.lock() {
            *guard = previous;
        }
        return Err(e.to_string());
    }
    if let Ok(settings) = store.settings.lock() {
        allow_settings_asset_dirs(&app, &settings);
    }
    let _ = app.emit(
        "rocket://settings-updated",
        serde_json::json!({
            "accountId": serde_json::Value::Null,
            "language": language,
        }),
    );
    crate::refresh_menu(&app);
    Ok(())
}

// 3. set_account_quick_state
#[tauri::command]
pub fn set_account_quick_state(
    app: AppHandle,
    store: State<'_, AppStore>,
    account_id: u8,
    patch: QuickStatePatch,
) -> Result<EffectiveSettings, String> {
    let account_id = validate_account_id(account_id)?;
    let key = account_id.to_string();
    let (prev_entry, effective) = {
        let mut settings = store
            .settings
            .lock()
            .map_err(|_| "settings mutex poisoned".to_string())?;
        let prev = settings.account_state.get(&key).cloned();
        let entry = settings.account_state.entry(key.clone()).or_default();
        if let Some(discreet) = patch.discreet_mode {
            entry.discreet_mode = discreet;
        }
        if let Some(auto_scroll) = patch.auto_scroll {
            entry.auto_scroll = auto_scroll;
        }
        if let Some(layout) = patch.layout {
            if matches!(
                layout.as_str(),
                "square" | "brief" | "vertical" | "horizontal"
            ) {
                entry.layout = layout;
            }
        }
        if let Some(tile_size) = patch.tile_size {
            entry.tile_size = tile_size.clamp(140, 520);
        }
        let eff = store::effective_settings(&settings, account_id);
        (prev, eff)
    };

    if let Err(e) = store.save_settings() {
        if let Ok(mut settings) = store.settings.lock() {
            match prev_entry {
                Some(prev) => {
                    settings.account_state.insert(key, prev);
                }
                None => {
                    settings.account_state.remove(&key);
                }
            }
        }
        return Err(e.to_string());
    }

    let _ = app.emit(
        "rocket://settings-updated",
        serde_json::json!({ "accountId": account_id }),
    );
    Ok(effective)
}

// 3b. update_profile_quick (narrow scoped command safe for remote IG windows)
#[tauri::command]
pub fn update_profile_quick(
    app: AppHandle,
    store: State<'_, AppStore>,
    account_id: u8,
    patch: ProfileQuickPatch,
) -> Result<EffectiveSettings, String> {
    let account_id = validate_account_id(account_id)?;
    let (profile_key, prev_profile, effective) = {
        let mut settings = store
            .settings
            .lock()
            .map_err(|_| "settings mutex poisoned".to_string())?;
        let acct_key = account_id.to_string();
        let pid = settings
            .account_profiles
            .get(&acct_key)
            .cloned()
            .filter(|id| settings.profiles.contains_key(id))
            .unwrap_or_else(|| "default".to_string());
        let prev = settings.profiles.get(&pid).cloned();
        let profile = settings
            .profiles
            .entry(pid.clone())
            .or_insert_with(store::ProfileSettings::default);
        apply_profile_quick_patch(profile, patch)?;
        let eff = store::effective_settings(&settings, account_id);
        (pid, prev, eff)
    };

    if let Err(e) = store.save_settings() {
        if let Ok(mut settings) = store.settings.lock() {
            match prev_profile {
                Some(prev) => {
                    settings.profiles.insert(profile_key, prev);
                }
                None => {
                    settings.profiles.remove(&profile_key);
                }
            }
        }
        return Err(e.to_string());
    }

    let _ = app.emit(
        "rocket://settings-updated",
        serde_json::json!({ "accountId": account_id }),
    );
    crate::refresh_menu(&app);
    Ok(effective)
}

// 4. open_utility_window
#[tauri::command]
pub fn open_utility_window(
    app: AppHandle,
    kind: String,
    section: Option<String>,
    account_id: u8,
) -> Result<(), String> {
    open_utility_window_async(&app, kind, section, account_id)
}

// 5. open_dm_drawer
#[tauri::command]
pub fn open_dm_drawer(
    app: AppHandle,
    _store: State<'_, AppStore>,
    account_id: u8,
) -> Result<(), String> {
    let account_id = validate_account_id(account_id)?;
    crate::open_dm_drawer_async(&app, account_id)
}

// 6. account_action
#[tauri::command]
pub fn account_action(
    app: AppHandle,
    action: String,
    id: Option<u8>,
    source: u8,
) -> Result<serde_json::Value, String> {
    let source = validate_account_id(source)?;
    match action.as_str() {
        "list" => Ok(crate::accounts_json(&app, source)),
        "add" => {
            crate::add_account_async(&app)?;
            Ok(crate::accounts_json(&app, source))
        }
        "switch" => {
            let target = id.ok_or_else(|| "missing account id for switch".to_string())?;
            let target = validate_account_id(target)?;
            if target > crate::account_count(&app) {
                return Err(format!("account {target} has not been added"));
            }
            crate::open_account_async(&app, target)?;
            Ok(crate::accounts_json(&app, target))
        }
        other => Err(format!("unknown account action: {other}")),
    }
}

// 7. set_account_username
#[tauri::command]
pub fn set_account_username(
    app: AppHandle,
    _store: State<'_, AppStore>,
    account_id: u8,
    username: String,
) -> Result<(), String> {
    let account_id = validate_account_id(account_id)?;
    let name =
        store::valid_username(&username).ok_or_else(|| "invalid Instagram username".to_string())?;
    let (changed, prev_name) = crate::update_account_name_state(&app, account_id, &name)?;
    if !changed {
        return Ok(());
    }
    if let Err(e) = crate::save_username(&app, account_id, &name) {
        crate::restore_account_name_state(&app, account_id, prev_name);
        return Err(format!("failed to save username for account {account_id}: {e}"));
    }
    if let Some(window) = app.get_webview_window(&format!("account-{account_id}")) {
        let _ = window.set_title(&crate::account_title(&app, account_id));
    }
    if let Some(dm) = app.get_webview_window(&format!("dm-{account_id}")) {
        let _ = dm.set_title(&crate::dm_title(&app, account_id));
    }
    crate::refresh_menu(&app);
    let _ = app.emit(
        "rocket://accounts-updated",
        crate::accounts_json(&app, account_id),
    );
    Ok(())
}

// 8. enqueue_downloads
#[tauri::command]
pub fn enqueue_downloads(
    app: AppHandle,
    store: State<'_, AppStore>,
    dm: State<'_, DownloadManager>,
    account_id: u8,
    items: Vec<DownloadRequest>,
) -> Result<Vec<String>, String> {
    let account_id = validate_account_id(account_id)?;
    dm.enqueue(&app, &store, account_id, items)
}

// 9. list_downloads
#[tauri::command]
pub fn list_downloads(
    store: State<'_, AppStore>,
    filter: DownloadFilter,
) -> Result<Vec<DownloadRecord>, String> {
    Ok(DownloadManager::list(&store, &filter))
}

// 10. retry_download
#[tauri::command]
pub fn retry_download(
    app: AppHandle,
    store: State<'_, AppStore>,
    dm: State<'_, DownloadManager>,
    job_id: String,
) -> Result<(), String> {
    dm.retry(&app, &store, &job_id)
}

// 11. delete_download
#[tauri::command]
pub fn delete_download(
    app: AppHandle,
    store: State<'_, AppStore>,
    job_id: String,
    delete_file: bool,
) -> Result<(), String> {
    let roots = all_download_dirs(&app, &store);
    DownloadManager::delete(&store, &job_id, delete_file, &roots)
}

// 12. clear_downloads
#[tauri::command]
pub fn clear_downloads(store: State<'_, AppStore>, mode: String) -> Result<(), String> {
    DownloadManager::clear(&store, &mode)
}

// 13. reveal_in_folder
#[tauri::command]
pub fn reveal_in_folder(
    app: AppHandle,
    store: State<'_, AppStore>,
    path: String,
) -> Result<(), String> {
    let roots = allowed_media_roots(&app, &store);
    let canonical = validate_reveal_target(Path::new(&path), &roots)?;
    platform::reveal_in_folder(&canonical)
}

// 14. pick_download_dir
#[tauri::command]
pub async fn pick_download_dir(app: AppHandle) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let (tx, rx) = mpsc::channel();
        app.dialog().file().pick_folder(move |folder| {
            let _ = tx.send(folder);
        });
        match rx.recv() {
            Ok(Some(file_path)) => {
                let path = file_path.into_path().map_err(|e| e.to_string())?;
                allow_asset_dir(&app, &path);
                Ok(Some(path.to_string_lossy().into_owned()))
            }
            Ok(None) => Ok(None),
            Err(_) => Err("folder picker dialog channel closed".to_string()),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

// 15. get_cache_stats
#[tauri::command]
pub fn get_cache_stats(app: AppHandle, store: State<'_, AppStore>) -> Result<CacheStats, String> {
    let dl_dirs = all_download_dirs(&app, &store);
    Ok(download::cache_stats_multi(&store.data_dir, &dl_dirs))
}

// 16. clean_cache
#[tauri::command]
pub fn clean_cache(
    app: AppHandle,
    store: State<'_, AppStore>,
    include_retained_media: bool,
) -> Result<u64, String> {
    let dl_dirs = all_download_dirs(&app, &store);
    download::clean_app_cache_multi(&store.data_dir, &dl_dirs, include_retained_media)
        .map_err(|e| e.to_string())
}

// 17. wipe_webview_data
#[tauri::command]
pub fn wipe_webview_data(app: AppHandle, account_id: Option<u8>) -> Result<(), String> {
    let targets = if let Some(id) = account_id {
        let id = validate_account_id(id)?;
        [format!("account-{id}"), format!("dm-{id}")]
            .into_iter()
            .filter_map(|label| app.get_webview_window(&label))
            .collect::<Vec<_>>()
    } else {
        app.webview_windows()
            .into_iter()
            .filter(|(label, _)| label.starts_with("account-") || label.starts_with("dm-"))
            .map(|(_, win)| win)
            .collect::<Vec<_>>()
    };

    for window in targets {
        window
            .clear_all_browsing_data()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

// 18. retain_dm_message
#[tauri::command]
pub fn retain_dm_message(
    app: AppHandle,
    store: State<'_, AppStore>,
    pool: State<'_, RetainedMediaPool>,
    account_id: u8,
    msg: RetainedDmInput,
) -> Result<(), String> {
    let account_id = validate_account_id(account_id)?;
    let retain_enabled = {
        let settings = store
            .settings
            .lock()
            .map_err(|_| "settings mutex poisoned".to_string())?;
        store::effective_settings(&settings, account_id)
            .profile
            .stealth
            .dm_retain_deleted
    };
    validate_retain_enabled(retain_enabled)?;

    let msg_id = validate_retained_dm_input(&msg)?;

    let allowed_urls: Vec<Url> = msg
        .media_urls
        .iter()
        .filter_map(|u| Url::parse(u).ok().filter(download::allowed))
        .collect();

    let record = RetainedDmRecord {
        id: msg_id.clone(),
        account_id,
        thread_id: msg.thread_id,
        sender: msg.sender,
        text: msg.text,
        media_urls: allowed_urls.iter().map(Url::to_string).collect(),
        local_media_paths: Vec::new(),
        original_ts: msg.original_ts,
        unsent_at: msg.unsent_at.unwrap_or_else(now_millis),
    };

    let prev_list = {
        let mut list = store
            .retained_dms
            .lock()
            .map_err(|_| "retained DMs mutex poisoned".to_string())?;
        if list
            .iter()
            .any(|r| r.account_id == account_id && r.id == msg_id)
        {
            None
        } else {
            let prev = list.clone();
            store::push_retained_dm(&mut list, record.clone(), store::RETAINED_MSGS_PER_ACCOUNT);
            Some(prev)
        }
    };

    let Some(prev_list) = prev_list else {
        return Ok(());
    };

    if let Err(e) = store.save_retained_dms() {
        if let Ok(mut list) = store.retained_dms.lock() {
            *list = prev_list;
        }
        return Err(e.to_string());
    }
    let _ = app.emit("rocket://retained-dm-added", &record);

    if !allowed_urls.is_empty() {
        if let Err(e) = pool.enqueue(RetainedMediaJob {
            app: app.clone(),
            account_id,
            record_id: record.id.clone(),
            retained_dir: store.retained_media_dir(),
            urls: allowed_urls,
        }) {
            eprintln!("failed to enqueue retained DM media download: {e}");
        }
    }

    Ok(())
}

// 19. list_retained_dms
#[tauri::command]
pub fn list_retained_dms(
    store: State<'_, AppStore>,
    account_id: Option<u8>,
    query: Option<String>,
) -> Result<Vec<RetainedDmRecord>, String> {
    if let Some(id) = account_id {
        validate_account_id(id)?;
    }
    let query_filter = query
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_ascii_lowercase);
    let list = store
        .retained_dms
        .lock()
        .map_err(|_| "retained DMs mutex poisoned".to_string())?;
    let filtered = list
        .iter()
        .filter(|r| {
            if let Some(id) = account_id {
                if r.account_id != id {
                    return false;
                }
            }
            if let Some(ref q) = query_filter {
                let matched = r.sender.to_ascii_lowercase().contains(q)
                    || r.text.to_ascii_lowercase().contains(q)
                    || r.thread_id.to_ascii_lowercase().contains(q)
                    || r.id.to_ascii_lowercase().contains(q);
                if !matched {
                    return false;
                }
            }
            true
        })
        .cloned()
        .collect();
    Ok(filtered)
}

fn delete_retained_dm_in_store(store: &AppStore, account_id: u8, id: &str) -> Result<(), String> {
    let account_id = validate_account_id(account_id)?;
    let (removed_pos, removed_record) = {
        let mut list = store
            .retained_dms
            .lock()
            .map_err(|_| "retained DMs mutex poisoned".to_string())?;
        let pos = list
            .iter()
            .position(|r| r.account_id == account_id && r.id == id)
            .ok_or_else(|| format!("retained DM not found for account {account_id}: {id}"))?;
        (pos, list.remove(pos))
    };

    if let Err(e) = store.save_retained_dms() {
        if let Ok(mut list) = store.retained_dms.lock() {
            let idx = removed_pos.min(list.len());
            list.insert(idx, removed_record);
        }
        return Err(e.to_string());
    }

    remove_retained_files(&store.retained_media_dir(), &removed_record.local_media_paths);
    Ok(())
}

// 20. delete_retained_dm
#[tauri::command]
pub fn delete_retained_dm(
    store: State<'_, AppStore>,
    account_id: u8,
    id: String,
) -> Result<(), String> {
    delete_retained_dm_in_store(&store, account_id, &id)
}

// 21. clear_retained_dms
#[tauri::command]
pub fn clear_retained_dms(store: State<'_, AppStore>, account_id: u8) -> Result<(), String> {
    let account_id = validate_account_id(account_id)?;
    let (prev, paths_to_delete) = {
        let mut list = store
            .retained_dms
            .lock()
            .map_err(|_| "retained DMs mutex poisoned".to_string())?;
        let prev = list.clone();
        let mut paths = Vec::new();
        list.retain(|r| {
            if r.account_id == account_id {
                paths.extend(r.local_media_paths.iter().cloned());
                false
            } else {
                true
            }
        });
        (prev, paths)
    };

    if let Err(e) = store.save_retained_dms() {
        if let Ok(mut list) = store.retained_dms.lock() {
            *list = prev;
        }
        return Err(e.to_string());
    }

    remove_retained_files(&store.retained_media_dir(), &paths_to_delete);
    Ok(())
}

// 22. export_settings
#[tauri::command]
pub async fn export_settings(
    app: AppHandle,
    store: State<'_, AppStore>,
) -> Result<Option<String>, String> {
    let snapshot = store
        .settings
        .lock()
        .map_err(|_| "settings mutex poisoned".to_string())?
        .clone();

    tauri::async_runtime::spawn_blocking(move || {
        let (tx, rx) = mpsc::channel();
        app.dialog()
            .file()
            .set_file_name("rocket-settings.json")
            .add_filter("JSON", &["json"])
            .save_file(move |file| {
                let _ = tx.send(file);
            });
        match rx.recv() {
            Ok(Some(file_path)) => {
                let path = file_path.into_path().map_err(|e| e.to_string())?;
                store::write_json_atomic(&path, &snapshot).map_err(|e| e.to_string())?;
                Ok(Some(path.to_string_lossy().into_owned()))
            }
            Ok(None) => Ok(None),
            Err(_) => Err("save dialog channel closed".to_string()),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

// 23. import_settings
#[tauri::command]
pub async fn import_settings(
    app: AppHandle,
    store: State<'_, AppStore>,
) -> Result<Option<SettingsStore>, String> {
    let dialog_app = app.clone();
    let selected = tauri::async_runtime::spawn_blocking(move || {
        let (tx, rx) = mpsc::channel();
        dialog_app
            .dialog()
            .file()
            .add_filter("JSON", &["json"])
            .pick_file(move |file| {
                let _ = tx.send(file);
            });
        match rx.recv() {
            Ok(Some(file_path)) => Ok(Some(file_path.into_path().map_err(|e| e.to_string())?)),
            Ok(None) => Ok(None),
            Err(_) => Err("open dialog channel closed".to_string()),
        }
    })
    .await
    .map_err(|e| e.to_string())??;

    let Some(path) = selected else {
        return Ok(None);
    };

    let file = fs::File::open(&path).map_err(|e| format!("failed to read settings file: {e}"))?;
    let mut raw = String::new();
    file.take(MAX_IMPORT_BYTES + 1)
        .read_to_string(&mut raw)
        .map_err(|e| format!("failed to read settings file: {e}"))?;
    if raw.len() as u64 > MAX_IMPORT_BYTES {
        return Err("settings file exceeds 5 MB limit".to_string());
    }
    let parsed: SettingsStore =
        serde_json::from_str(&raw).map_err(|e| format!("invalid settings JSON: {e}"))?;
    let sanitized = store::sanitize_settings(parsed);
    validate_settings_download_dirs(&sanitized)?;
    let language = sanitized.language.clone();

    let previous = {
        let mut guard = store
            .settings
            .lock()
            .map_err(|_| "settings mutex poisoned".to_string())?;
        std::mem::replace(&mut *guard, sanitized.clone())
    };
    if let Err(e) = store.save_settings() {
        if let Ok(mut guard) = store.settings.lock() {
            *guard = previous;
        }
        return Err(e.to_string());
    }

    allow_settings_asset_dirs(&app, &sanitized);

    let _ = app.emit(
        "rocket://settings-updated",
        serde_json::json!({
            "accountId": serde_json::Value::Null,
            "language": language,
        }),
    );
    crate::refresh_menu(&app);
    Ok(Some(sanitized))
}

// 24. export_diagnostics
#[tauri::command]
pub async fn export_diagnostics(
    app: AppHandle,
    store: State<'_, AppStore>,
    payload: serde_json::Value,
) -> Result<Option<String>, String> {
    let dl_stats = {
        let list = store
            .downloads
            .lock()
            .map_err(|_| "downloads mutex poisoned".to_string())?;
        let mut queued = 0usize;
        let mut active = 0usize;
        let mut done = 0usize;
        let mut failed = 0usize;
        for r in list.iter() {
            match r.status {
                DownloadStatus::Queued => queued += 1,
                DownloadStatus::Active => active += 1,
                DownloadStatus::Done => done += 1,
                DownloadStatus::Failed => failed += 1,
            }
        }
        serde_json::json!({
            "total": list.len(),
            "queued": queued,
            "active": active,
            "done": done,
            "failed": failed,
        })
    };

    let retained_dm_count = store
        .retained_dms
        .lock()
        .map_err(|_| "retained DMs mutex poisoned".to_string())?
        .len();

    let settings_summary = {
        let s = store
            .settings
            .lock()
            .map_err(|_| "settings mutex poisoned".to_string())?;
        serde_json::json!({
            "version": s.version,
            "language": s.language,
            "defaultProfileId": s.default_profile_id,
            "profileCount": s.profiles.len(),
            "accountStateCount": s.account_state.len(),
        })
    };

    let dl_dirs = all_download_dirs(&app, &store);
    let cache = Some(download::cache_stats_multi(&store.data_dir, &dl_dirs));

    let info = platform::platform_info();
    let report = serde_json::json!({
        "generatedAtMs": now_millis(),
        "appVersion": info.app_version,
        "platform": info,
        "accountCount": crate::account_count(&app),
        "store": {
            "settings": settings_summary,
            "downloads": dl_stats,
            "retainedDmCount": retained_dm_count,
            "cache": cache,
        },
        "client": payload,
    });

    tauri::async_runtime::spawn_blocking(move || {
        let (tx, rx) = mpsc::channel();
        app.dialog()
            .file()
            .set_file_name("rocket-diagnostics.json")
            .add_filter("JSON", &["json"])
            .save_file(move |file| {
                let _ = tx.send(file);
            });
        match rx.recv() {
            Ok(Some(file_path)) => {
                let path = file_path.into_path().map_err(|e| e.to_string())?;
                store::write_json_atomic(&path, &report).map_err(|e| e.to_string())?;
                Ok(Some(path.to_string_lossy().into_owned()))
            }
            Ok(None) => Ok(None),
            Err(_) => Err("save dialog channel closed".to_string()),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

// 25. get_platform_info
#[tauri::command]
pub fn get_platform_info() -> PlatformInfo {
    platform::platform_info()
}

// 26. check_ffmpeg
#[tauri::command]
pub fn check_ffmpeg() -> FfmpegStatus {
    ffmpeg::detect_ffmpeg()
}

const MAX_WATCH_REPORT_ITEMS: usize = 100;
const MAX_WATCH_ERROR_CHARS: usize = 512;

fn emit_watch_updated(app: &AppHandle, profiles: &[WatchEntry]) {
    for label in ["settings", "downloads"] {
        if app.get_webview_window(label).is_some() {
            let _ = app.emit_to(label, watch::WATCH_UPDATED_EVENT, profiles);
        }
    }
}

pub fn apply_watch_report(
    entries: &mut [WatchEntry],
    account_id: u8,
    watch_id: &str,
    items: Vec<DownloadRequest>,
    error: Option<String>,
    now_secs: u64,
) -> Result<(Vec<DownloadRequest>, Vec<String>, WatchEntry), String> {
    let account_id = validate_account_id(account_id)?;
    if items.len() > MAX_WATCH_REPORT_ITEMS {
        return Err(format!(
            "watch report exceeds {MAX_WATCH_REPORT_ITEMS} items"
        ));
    }

    let entry = entries
        .iter_mut()
        .find(|e| e.id == watch_id)
        .ok_or_else(|| format!("watch profile not found: {watch_id}"))?;

    if entry.account_id != account_id {
        return Err("watch profile does not belong to this account".to_string());
    }

    let mut seen_keys: BTreeSet<String> = entry.seen_ids.iter().cloned().collect();
    let mut unseen_items = Vec::new();
    let mut new_ids = Vec::new();

    for item in items {
        let media_id_key = item
            .media_id
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty());
        let url_key = item.url.trim();

        if let Some(mid) = media_id_key {
            if seen_keys.contains(mid) {
                continue;
            }
        }
        if !url_key.is_empty() && seen_keys.contains(url_key) {
            continue;
        }

        let record_key = media_id_key.unwrap_or(url_key).to_string();
        if record_key.is_empty() {
            continue;
        }
        if !seen_keys.insert(record_key.clone()) {
            continue;
        }
        if !url_key.is_empty() && url_key != record_key {
            seen_keys.insert(url_key.to_string());
        }
        new_ids.push(record_key);
        unseen_items.push(item);
    }

    store::merge_watch_seen_ids(&mut entry.seen_ids, &new_ids, store::WATCH_SEEN_IDS_MAX);
    entry.last_checked_at = Some(now_secs);
    entry.last_error = error.and_then(|e| {
        let trimmed = e.trim();
        if trimmed.is_empty() {
            None
        } else {
            Some(trimmed.chars().take(MAX_WATCH_ERROR_CHARS).collect::<String>())
        }
    });

    Ok((unseen_items, new_ids, entry.clone()))
}

// 27. list_watch_profiles (local-ui only)
#[tauri::command]
pub fn list_watch_profiles(store: State<'_, AppStore>) -> Result<Vec<WatchEntry>, String> {
    let list = store
        .watch_profiles
        .lock()
        .map_err(|_| "watch profiles mutex poisoned".to_string())?;
    Ok(list.clone())
}

// 28. upsert_watch_profile (local-ui only)
#[tauri::command]
pub fn upsert_watch_profile(
    app: AppHandle,
    store: State<'_, AppStore>,
    entry: WatchEntry,
) -> Result<WatchEntry, String> {
    let mut sanitized = store::sanitize_watch_entry(entry)?;
    let (prev, snapshot) = {
        let mut list = store
            .watch_profiles
            .lock()
            .map_err(|_| "watch profiles mutex poisoned".to_string())?;
        let prev = list.clone();
        if let Some(existing) = list.iter_mut().find(|e| e.id == sanitized.id) {
            let same_target = existing.account_id == sanitized.account_id
                && existing.username.eq_ignore_ascii_case(&sanitized.username);
            if same_target {
                if sanitized.seen_ids.is_empty() {
                    sanitized.seen_ids = existing.seen_ids.clone();
                }
                if sanitized.last_checked_at.is_none() {
                    sanitized.last_checked_at = existing.last_checked_at;
                }
                if sanitized.last_error.is_none() {
                    sanitized.last_error = existing.last_error.clone();
                }
            }
            *existing = sanitized.clone();
        } else {
            list.push(sanitized.clone());
        }
        (prev, list.clone())
    };

    if let Err(e) = store.save_watch_profiles() {
        if let Ok(mut list) = store.watch_profiles.lock() {
            *list = prev;
        }
        return Err(e.to_string());
    }

    emit_watch_updated(&app, &snapshot);
    Ok(sanitized)
}

// 29. delete_watch_profile (local-ui only)
#[tauri::command]
pub fn delete_watch_profile(
    app: AppHandle,
    store: State<'_, AppStore>,
    id: String,
) -> Result<(), String> {
    let (removed_pos, removed, snapshot) = {
        let mut list = store
            .watch_profiles
            .lock()
            .map_err(|_| "watch profiles mutex poisoned".to_string())?;
        let pos = list
            .iter()
            .position(|e| e.id == id)
            .ok_or_else(|| format!("watch profile not found: {id}"))?;
        let removed = list.remove(pos);
        (pos, removed, list.clone())
    };

    if let Err(e) = store.save_watch_profiles() {
        if let Ok(mut list) = store.watch_profiles.lock() {
            let idx = removed_pos.min(list.len());
            list.insert(idx, removed);
        }
        return Err(e.to_string());
    }

    emit_watch_updated(&app, &snapshot);
    Ok(())
}

// 30. trigger_watch_check (local-ui only)
#[tauri::command]
pub fn trigger_watch_check(
    app: AppHandle,
    store: State<'_, AppStore>,
    id: String,
) -> Result<(), String> {
    let entry = {
        let list = store
            .watch_profiles
            .lock()
            .map_err(|_| "watch profiles mutex poisoned".to_string())?;
        list.iter()
            .find(|e| e.id == id)
            .cloned()
            .ok_or_else(|| format!("watch profile not found: {id}"))?
    };
    watch::emit_watch_check(&app, &entry)
}

// 31. watch_report_items (remote-allowed; strictly validates entry.account_id == account_id and caller window label)
#[tauri::command]
pub fn watch_report_items(
    window: WebviewWindow,
    app: AppHandle,
    store: State<'_, AppStore>,
    dm: State<'_, DownloadManager>,
    account_id: u8,
    watch_id: String,
    items: Vec<DownloadRequest>,
    error: Option<String>,
) -> Result<u32, String> {
    recording::validate_watch_caller_label(window.label(), account_id)?;
    let now = watch::now_secs();
    let (unseen, new_ids, updated_entry) = {
        let list = store
            .watch_profiles
            .lock()
            .map_err(|_| "watch profiles mutex poisoned".to_string())?;
        let mut temp = list.clone();
        apply_watch_report(&mut temp, account_id, &watch_id, items, error, now)?
    };

    let enqueued_count = if unseen.is_empty() {
        0u32
    } else {
        dm.enqueue(&app, &store, account_id, unseen)?.len() as u32
    };

    let (prev_entry, snapshot) = {
        let mut list = store
            .watch_profiles
            .lock()
            .map_err(|_| "watch profiles mutex poisoned".to_string())?;
        let entry = list
            .iter_mut()
            .find(|e| e.id == watch_id)
            .ok_or_else(|| format!("watch profile not found: {watch_id}"))?;
        if entry.account_id != account_id {
            return Err("watch profile does not belong to this account".to_string());
        }
        let prev = entry.clone();
        store::merge_watch_seen_ids(&mut entry.seen_ids, &new_ids, store::WATCH_SEEN_IDS_MAX);
        entry.last_checked_at = Some(now);
        entry.last_error = updated_entry.last_error;
        (prev, list.clone())
    };

    if let Err(e) = store.save_watch_profiles() {
        if let Ok(mut list) = store.watch_profiles.lock() {
            if let Some(entry) = list.iter_mut().find(|e| e.id == watch_id) {
                *entry = prev_entry;
            }
        }
        return Err(e.to_string());
    }

    emit_watch_updated(&app, &snapshot);
    Ok(enqueued_count)
}

static REMUX_SEQ: AtomicU64 = AtomicU64::new(0);
const REMUX_TIMEOUT: Duration = Duration::from_secs(120);

fn emit_call_recording_to_local_ui<S: Serialize + Clone>(app: &AppHandle, event: &str, payload: &S) {
    for label in ["settings", "downloads"] {
        if app.get_webview_window(label).is_some() {
            let _ = app.emit_to(label, event, payload);
        }
    }
}

fn sorted_call_recordings(list: &[CallRecordingRecord]) -> Vec<CallRecordingRecord> {
    let mut out = list.to_vec();
    out.sort_by(|a, b| {
        b.ended_at
            .cmp(&a.ended_at)
            .then_with(|| b.started_at.cmp(&a.started_at))
            .then_with(|| b.id.cmp(&a.id))
    });
    out
}

fn allocate_unique_sibling(dir: &Path, stem: &str, ext: &str) -> PathBuf {
    let safe_stem: String = stem
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_'))
        .take(64)
        .collect();
    let base_stem = if safe_stem.is_empty() {
        "call".to_string()
    } else {
        safe_stem
    };
    loop {
        let seq = REMUX_SEQ.fetch_add(1, Ordering::Relaxed);
        let candidate = dir.join(format!("{base_stem}-{seq}.{ext}"));
        if !candidate.exists() {
            return candidate;
        }
    }
}

// 32. start_call_recording (remote-allowed; caller window label must match account-{id} or dm-{id})
#[tauri::command]
pub fn start_call_recording(
    window: WebviewWindow,
    store: State<'_, AppStore>,
    rec_mgr: State<'_, RecordingManager>,
    account_id: u8,
    peer: String,
    kind: String,
    mime_type: String,
) -> Result<String, String> {
    let account_id = validate_account_id(account_id)?;
    recording::validate_remote_window_label(window.label(), account_id)?;
    rec_mgr.start(account_id, &peer, &kind, &mime_type, &store.call_recordings_dir())
}

// 33. append_call_recording_chunk (remote-allowed; caller window label must match account-{id} or dm-{id})
#[tauri::command]
pub fn append_call_recording_chunk(
    window: WebviewWindow,
    rec_mgr: State<'_, RecordingManager>,
    account_id: u8,
    session_id: String,
    data_base64: String,
) -> Result<u64, String> {
    let account_id = validate_account_id(account_id)?;
    recording::validate_remote_window_label(window.label(), account_id)?;
    rec_mgr.append_chunk(account_id, &session_id, &data_base64)
}

// 34. finish_call_recording (remote-allowed; caller window label must match account-{id} or dm-{id})
#[tauri::command]
pub fn finish_call_recording(
    window: WebviewWindow,
    app: AppHandle,
    store: State<'_, AppStore>,
    rec_mgr: State<'_, RecordingManager>,
    account_id: u8,
    session_id: String,
    duration_secs: u64,
    cancel: bool,
) -> Result<Option<CallRecordingRecord>, String> {
    let account_id = validate_account_id(account_id)?;
    recording::validate_remote_window_label(window.label(), account_id)?;
    let Some(record) = rec_mgr.finish(account_id, &session_id, duration_secs, cancel)? else {
        return Ok(None);
    };

    let rec_dir = store.call_recordings_dir();
    let (prev, evicted) = {
        let mut list = store
            .call_recordings
            .lock()
            .map_err(|_| "call recordings mutex poisoned".to_string())?;
        let prev = list.clone();
        list.push(record.clone());
        let evicted = recording::take_evicted_records(
            &mut list,
            store::CALL_RECORDINGS_MAX_COUNT,
            store::CALL_RECORDINGS_MAX_BYTES,
        );
        (prev, evicted)
    };

    if let Err(e) = store.save_call_recordings() {
        if let Ok(mut list) = store.call_recordings.lock() {
            *list = prev;
        }
        recording::remove_recording_file_if_safe(Path::new(&record.file_path), &rec_dir);
        return Err(e.to_string());
    }

    for old in &evicted {
        if old.file_path != record.file_path {
            recording::remove_recording_file_if_safe(Path::new(&old.file_path), &rec_dir);
        }
    }

    emit_call_recording_to_local_ui(&app, recording::CALL_RECORDING_ADDED_EVENT, &record);
    Ok(Some(record))
}

// 35. list_call_recordings (local-ui only)
#[tauri::command]
pub fn list_call_recordings(
    store: State<'_, AppStore>,
    account_id: Option<u8>,
    query: Option<String>,
) -> Result<Vec<CallRecordingRecord>, String> {
    if let Some(id) = account_id {
        validate_account_id(id)?;
    }
    let query_filter = query
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_ascii_lowercase);
    let list = store
        .call_recordings
        .lock()
        .map_err(|_| "call recordings mutex poisoned".to_string())?;
    let filtered: Vec<CallRecordingRecord> = list
        .iter()
        .filter(|r| {
            if let Some(id) = account_id {
                if r.account_id != id {
                    return false;
                }
            }
            if let Some(ref q) = query_filter {
                let matched = r.peer.to_ascii_lowercase().contains(q)
                    || r.kind.to_ascii_lowercase().contains(q)
                    || r.mime_type.to_ascii_lowercase().contains(q)
                    || r.id.to_ascii_lowercase().contains(q);
                if !matched {
                    return false;
                }
            }
            true
        })
        .cloned()
        .collect();
    Ok(sorted_call_recordings(&filtered))
}

// 36. delete_call_recording (local-ui only)
#[tauri::command]
pub fn delete_call_recording(
    app: AppHandle,
    store: State<'_, AppStore>,
    id: String,
) -> Result<(), String> {
    let rec_dir = store.call_recordings_dir();
    let (removed_pos, removed_record, snapshot) = {
        let mut list = store
            .call_recordings
            .lock()
            .map_err(|_| "call recordings mutex poisoned".to_string())?;
        let pos = list
            .iter()
            .position(|r| r.id == id)
            .ok_or_else(|| format!("call recording not found: {id}"))?;
        let removed = list.remove(pos);
        (pos, removed, sorted_call_recordings(&list))
    };

    if let Err(e) = store.save_call_recordings() {
        if let Ok(mut list) = store.call_recordings.lock() {
            let idx = removed_pos.min(list.len());
            list.insert(idx, removed_record);
        }
        return Err(e.to_string());
    }

    recording::remove_recording_file_if_safe(Path::new(&removed_record.file_path), &rec_dir);
    emit_call_recording_to_local_ui(&app, recording::CALL_RECORDING_UPDATED_EVENT, &snapshot);
    Ok(())
}

// 37. remux_call_recording_mp4 (local-ui only)
#[tauri::command]
pub async fn remux_call_recording_mp4(
    app: AppHandle,
    store: State<'_, AppStore>,
    id: String,
) -> Result<CallRecordingRecord, String> {
    let rec_dir = store.call_recordings_dir();
    let record = {
        let list = store
            .call_recordings
            .lock()
            .map_err(|_| "call recordings mutex poisoned".to_string())?;
        list.iter()
            .find(|r| r.id == id)
            .cloned()
            .ok_or_else(|| format!("call recording not found: {id}"))?
    };

    let rec_dir_for_job = rec_dir.clone();
    let src_path = PathBuf::from(&record.file_path);
    let remux_outcome = tauri::async_runtime::spawn_blocking(move || {
        if ffmpeg::find_ffmpeg().is_none() {
            return Err("ffmpeg_missing".to_string());
        }

        let src_canonical = recording::is_safe_regular_file_in_dir(&src_path, &rec_dir_for_job)
            .ok_or_else(|| "recording file is missing or outside call_recordings".to_string())?;

        let is_already_mp4 = src_canonical
            .extension()
            .and_then(|e| e.to_str())
            .is_some_and(|e| e.eq_ignore_ascii_case("mp4"));
        if is_already_mp4 {
            return Ok(None);
        }

        let stem = src_canonical
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("call");
        let tmp_part_path = allocate_unique_sibling(&rec_dir_for_job, stem, "part.mp4");
        let final_mp4_path = allocate_unique_sibling(&rec_dir_for_job, stem, "mp4");

        if let Err(e) = ffmpeg::remux_to_mp4(&src_canonical, &tmp_part_path, REMUX_TIMEOUT) {
            let _ = fs::remove_file(&tmp_part_path);
            return Err(e);
        }

        if let Err(e) = fs::rename(&tmp_part_path, &final_mp4_path) {
            let _ = fs::remove_file(&tmp_part_path);
            return Err(format!("failed to finalize remuxed MP4: {e}"));
        }

        let new_bytes = match fs::metadata(&final_mp4_path) {
            Ok(m) if m.is_file() && m.len() > 0 => m.len(),
            _ => {
                recording::remove_recording_file_if_safe(&final_mp4_path, &rec_dir_for_job);
                return Err("remuxed MP4 output is missing or empty".to_string());
            }
        };

        Ok(Some((src_canonical, final_mp4_path, new_bytes)))
    })
    .await
    .map_err(|e| format!("remux task failed: {e}"))??;

    let Some((src_canonical, final_mp4_path, new_bytes)) = remux_outcome else {
        return Ok(record);
    };

    let new_mime = if record.kind == "audio" {
        "audio/mp4"
    } else {
        "video/mp4"
    }
    .to_string();

    let (prev_record, updated_record, snapshot) = {
        let mut list = store
            .call_recordings
            .lock()
            .map_err(|_| "call recordings mutex poisoned".to_string())?;
        let Some(entry) = list.iter_mut().find(|r| r.id == id) else {
            drop(list);
            recording::remove_recording_file_if_safe(&final_mp4_path, &rec_dir);
            return Err(format!("call recording no longer exists: {id}"));
        };
        if entry.file_path != record.file_path {
            drop(list);
            recording::remove_recording_file_if_safe(&final_mp4_path, &rec_dir);
            return Err("recording changed while remuxing".to_string());
        }
        let prev = entry.clone();
        entry.file_path = final_mp4_path.to_string_lossy().into_owned();
        entry.mime_type = new_mime;
        entry.bytes = new_bytes;
        let updated = entry.clone();
        (prev, updated, sorted_call_recordings(&list))
    };

    if let Err(e) = store.save_call_recordings() {
        if let Ok(mut list) = store.call_recordings.lock() {
            if let Some(entry) = list.iter_mut().find(|r| r.id == id) {
                *entry = prev_record;
            }
        }
        recording::remove_recording_file_if_safe(&final_mp4_path, &rec_dir);
        return Err(e.to_string());
    }

    recording::remove_recording_file_if_safe(&src_canonical, &rec_dir);
    emit_call_recording_to_local_ui(&app, recording::CALL_RECORDING_UPDATED_EVENT, &snapshot);
    Ok(updated_record)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::store;
    use std::fs;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn unique_temp_dir(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!(
            "rocket-commands-test-{label}-{}-{nanos}",
            std::process::id()
        ));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn validates_account_id_bounds() {
        assert!(validate_account_id(0).is_err());
        assert!(validate_account_id(10).is_err());
        assert_eq!(validate_account_id(1), Ok(1));
        assert_eq!(validate_account_id(9), Ok(9));
    }

    #[test]
    fn validates_usernames_via_store() {
        assert_eq!(
            store::valid_username("@rocket_user.1"),
            Some("rocket_user.1".to_string())
        );
        assert_eq!(store::valid_username("../evil"), None);
    }

    #[test]
    fn validates_retain_dm_enabled_flag() {
        assert!(validate_retain_enabled(false).is_err());
        assert_eq!(validate_retain_enabled(true), Ok(()));
    }

    #[test]
    fn reveal_rejects_root_directory_itself() {
        let base = unique_temp_dir("reveal-root");
        let root = base.join("downloads");
        fs::create_dir_all(&root).unwrap();
        let child = root.join("photo.jpg");
        fs::write(&child, b"data").unwrap();

        let roots = vec![root.clone()];

        assert!(
            validate_reveal_target(&root, &roots).is_err(),
            "canonical root directory itself must be rejected"
        );
        let ok = validate_reveal_target(&child, &roots).expect("child file should be accepted");
        assert_eq!(ok, fs::canonicalize(&child).unwrap());

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn validate_download_dir_rejects_filesystem_roots() {
        assert!(validate_download_dir("/").is_err());
        assert!(validate_download_dir("\\").is_err());
        assert!(validate_download_dir("C:\\").is_err());
        assert!(validate_download_dir("C:/").is_err());
        assert!(validate_download_dir("C:").is_err());
        assert!(validate_download_dir("").is_ok());
        assert!(validate_download_dir("C:\\Users\\alice\\Downloads").is_ok());
        assert!(validate_download_dir("/tmp/rocket-downloads").is_ok());
    }

    #[test]
    fn validate_retained_dm_input_caps_fields() {
        let base = RetainedDmInput {
            id: "msg-1".to_string(),
            thread_id: "thread-1".to_string(),
            sender: "alice".to_string(),
            text: "hello".to_string(),
            media_urls: vec!["https://scontent.cdninstagram.com/a.jpg".to_string()],
            original_ts: 1,
            unsent_at: None,
        };
        assert_eq!(validate_retained_dm_input(&base), Ok("msg-1".to_string()));

        let mut empty_id = base.clone();
        empty_id.id = "   ".to_string();
        assert!(validate_retained_dm_input(&empty_id).is_err());

        let mut big_id = base.clone();
        big_id.id = "a".repeat(MAX_RETAINED_FIELD_CHARS + 1);
        assert!(validate_retained_dm_input(&big_id).is_err());

        let mut big_text = base.clone();
        big_text.text = "x".repeat(MAX_RETAINED_TEXT_CHARS + 1);
        assert!(validate_retained_dm_input(&big_text).is_err());

        let mut too_many_urls = base;
        too_many_urls.media_urls = (0..=MAX_RETAINED_MEDIA_URLS)
            .map(|i| format!("https://scontent.cdninstagram.com/{i}.jpg"))
            .collect();
        assert!(validate_retained_dm_input(&too_many_urls).is_err());
    }

    #[test]
    fn validates_profile_quick_patch() {
        let mut prof = store::ProfileSettings::default();

        // Bad theme rejected
        assert!(apply_profile_quick_patch(
            &mut prof,
            ProfileQuickPatch {
                theme: Some("neon".to_string()),
                ..Default::default()
            }
        )
        .is_err());

        // Forbidden prototype keys rejected for exclude & stat spoof
        assert!(apply_profile_quick_patch(
            &mut prof,
            ProfileQuickPatch {
                toggle_story_exclude: Some("__proto__".to_string()),
                ..Default::default()
            }
        )
        .is_err());
        assert!(apply_profile_quick_patch(
            &mut prof,
            ProfileQuickPatch {
                set_stat_spoof: Some(StatSpoofPatch {
                    username: "constructor".to_string(),
                    posts: Some("10".to_string()),
                    ..Default::default()
                }),
                ..Default::default()
            }
        )
        .is_err());

        // Valid theme + story exclude toggle on/off + stat spoof cap
        assert!(apply_profile_quick_patch(
            &mut prof,
            ProfileQuickPatch {
                theme: Some("dark".to_string()),
                toggle_story_exclude: Some("@Alice.One".to_string()),
                ..Default::default()
            }
        )
        .is_ok());
        assert_eq!(prof.appearance.theme, "dark");
        assert_eq!(prof.stealth.stories_exclude, vec!["alice.one".to_string()]);

        // Toggle off removes entry
        assert!(apply_profile_quick_patch(
            &mut prof,
            ProfileQuickPatch {
                toggle_story_exclude: Some("alice.one".to_string()),
                ..Default::default()
            }
        )
        .is_ok());
        assert!(prof.stealth.stories_exclude.is_empty());

        // Oversized spoof string rejected
        assert!(apply_profile_quick_patch(
            &mut prof,
            ProfileQuickPatch {
                set_stat_spoof: Some(StatSpoofPatch {
                    username: "alice".to_string(),
                    followers: Some("9".repeat(MAX_SPOOF_CHARS + 1)),
                    ..Default::default()
                }),
                ..Default::default()
            }
        )
        .is_err());
    }

    #[test]
    fn multi_profile_cache_covers_custom_dir_without_double_counting_shared_dirs() {
        let base = unique_temp_dir("multi-profile-cache");
        let app_data = base.join("app_data");
        let default_dl = base.join("default_downloads");
        let custom_dl = base.join("custom_downloads");
        let thumbs = app_data.join("thumbnails");
        let retained = app_data.join("retained_media");
        fs::create_dir_all(&default_dl).unwrap();
        fs::create_dir_all(&custom_dl).unwrap();
        fs::create_dir_all(&thumbs).unwrap();
        fs::create_dir_all(&retained).unwrap();

        fs::write(default_dl.join("a.part"), b"1234").unwrap(); // 4 bytes
        fs::write(custom_dl.join("b.part"), b"123456").unwrap(); // 6 bytes
        fs::write(thumbs.join("t.jpg"), b"123").unwrap(); // 3 bytes
        fs::write(retained.join("r.jpg"), b"12345").unwrap(); // 5 bytes

        let mut settings = store::default_settings("en");
        let mut alt_profile = store::ProfileSettings::default();
        alt_profile.downloads.dir = Some(custom_dl.to_string_lossy().into_owned());
        settings.profiles.insert("work".to_string(), alt_profile);

        // Duplicate entry to confirm deduplication.
        let mut dup_profile = store::ProfileSettings::default();
        dup_profile.downloads.dir = Some(custom_dl.to_string_lossy().into_owned());
        settings.profiles.insert("dup".to_string(), dup_profile);

        // Root path must be excluded.
        let mut root_profile = store::ProfileSettings::default();
        root_profile.downloads.dir = Some("/".to_string());
        settings.profiles.insert("bad".to_string(), root_profile);

        let dirs = collect_download_dirs(Some(default_dl.clone()), &settings);
        assert_eq!(dirs.len(), 2, "expected deduplicated default + custom dirs only");

        let stats = download::cache_stats_multi(&app_data, &dirs);
        assert_eq!(stats.partial_bytes, 10);
        assert_eq!(stats.thumbnail_bytes, 3);
        assert_eq!(stats.retained_media_bytes, 5);
        assert_eq!(stats.total_bytes, 18);

        let freed = download::clean_app_cache_multi(&app_data, &dirs, false).unwrap();
        assert_eq!(freed, 13);
        assert!(!default_dl.join("a.part").exists());
        assert!(!custom_dl.join("b.part").exists());
        assert!(!thumbs.join("t.jpg").exists());
        assert!(retained.join("r.jpg").exists());

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn delete_retained_dm_scopes_by_account_id_and_id() {
        let base = unique_temp_dir("delete-retained-scoped");
        let app_store = store::AppStore::open(base.clone(), "en");
        {
            let mut list = app_store.retained_dms.lock().unwrap();
            list.push(store::RetainedDmRecord {
                id: "msg-1".to_string(),
                account_id: 1,
                thread_id: "t-1".to_string(),
                sender: "alice".to_string(),
                text: "acct 1 message".to_string(),
                media_urls: Vec::new(),
                local_media_paths: Vec::new(),
                original_ts: 1,
                unsent_at: 2,
            });
            list.push(store::RetainedDmRecord {
                id: "msg-1".to_string(),
                account_id: 2,
                thread_id: "t-2".to_string(),
                sender: "bob".to_string(),
                text: "acct 2 message".to_string(),
                media_urls: Vec::new(),
                local_media_paths: Vec::new(),
                original_ts: 3,
                unsent_at: 4,
            });
        }

        // Invalid account_id rejected
        assert!(delete_retained_dm_in_store(&app_store, 0, "msg-1").is_err());
        assert!(delete_retained_dm_in_store(&app_store, 10, "msg-1").is_err());

        // Non-matching account_id rejected without touching existing records
        assert!(delete_retained_dm_in_store(&app_store, 3, "msg-1").is_err());
        assert_eq!(app_store.retained_dms.lock().unwrap().len(), 2);

        // Deleting (1, "msg-1") leaves (2, "msg-1") intact
        delete_retained_dm_in_store(&app_store, 1, "msg-1").unwrap();
        let remaining = app_store.retained_dms.lock().unwrap();
        assert_eq!(remaining.len(), 1);
        assert_eq!(remaining[0].account_id, 2);
        assert_eq!(remaining[0].id, "msg-1");
        assert_eq!(remaining[0].text, "acct 2 message");
        drop(remaining);

        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn watch_report_items_rejects_wrong_account_id_and_dedups_seen() {
        let mut entries = vec![WatchEntry {
            id: "w-acct1".to_string(),
            account_id: 1,
            username: "nasa".to_string(),
            enabled: true,
            include_posts: true,
            include_reels: true,
            include_stories: false,
            interval_mins: 15,
            last_checked_at: None,
            last_error: Some("old err".to_string()),
            seen_ids: vec![
                "m1".to_string(),
                "https://scontent.cdninstagram.com/u2.jpg".to_string(),
            ],
        }];

        let mk_item = |media_id: Option<&str>, url: &str| DownloadRequest {
            url: url.to_string(),
            audio_url: None,
            candidates: Vec::new(),
            author: Some("nasa".to_string()),
            media_id: media_id.map(String::from),
            index: None,
            media_type: "image".to_string(),
            quality_override: None,
        };

        // Wrong account_id must be rejected without mutating entry.
        assert!(apply_watch_report(
            &mut entries,
            2,
            "w-acct1",
            vec![mk_item(Some("m9"), "https://scontent.cdninstagram.com/u9.jpg")],
            None,
            1_000,
        )
        .is_err());
        assert_eq!(entries[0].last_checked_at, None);
        assert_eq!(entries[0].seen_ids.len(), 2);

        // Exceeding MAX_WATCH_REPORT_ITEMS (100) must be rejected.
        let too_many: Vec<DownloadRequest> = (0..=MAX_WATCH_REPORT_ITEMS)
            .map(|i| mk_item(Some(&format!("x{i}")), "https://scontent.cdninstagram.com/x.jpg"))
            .collect();
        assert!(apply_watch_report(&mut entries, 1, "w-acct1", too_many, None, 1_000).is_err());

        // Matching account_id dedups by media_id OR url, and duplicates within same batch.
        let items = vec![
            mk_item(Some("m1"), "https://scontent.cdninstagram.com/new1.jpg"),
            mk_item(Some("m2"), "https://scontent.cdninstagram.com/u2.jpg"),
            mk_item(Some("m3"), "https://scontent.cdninstagram.com/u3.jpg"),
            mk_item(Some("m3"), "https://scontent.cdninstagram.com/u3-dup.jpg"),
            mk_item(None, "https://scontent.cdninstagram.com/u4.jpg"),
        ];
        let (unseen, new_ids, updated) =
            apply_watch_report(&mut entries, 1, "w-acct1", items, None, 1_234).unwrap();
        assert_eq!(unseen.len(), 2);
        assert_eq!(unseen[0].media_id.as_deref(), Some("m3"));
        assert_eq!(unseen[1].url, "https://scontent.cdninstagram.com/u4.jpg");
        assert_eq!(
            new_ids,
            vec![
                "m3".to_string(),
                "https://scontent.cdninstagram.com/u4.jpg".to_string()
            ]
        );
        assert_eq!(updated.last_checked_at, Some(1_234));
        assert_eq!(updated.last_error, None);
        assert!(updated.seen_ids.contains(&"m3".to_string()));
        assert!(updated
            .seen_ids
            .contains(&"https://scontent.cdninstagram.com/u4.jpg".to_string()));
    }

    #[test]
    fn resolve_utility_section_routes_watch_profiles_and_sanitizes() {
        assert_eq!(
            resolve_utility_section("downloads", Some("watch-profiles"), "downloads"),
            "watch-profiles"
        );
        assert_eq!(
            resolve_utility_section("downloads", Some("retained-dms"), "downloads"),
            "retained-dms"
        );
        assert_eq!(
            resolve_utility_section("downloads", Some("call-recordings"), "downloads"),
            "call-recordings"
        );
        assert_eq!(
            resolve_utility_section("downloads", Some("invalid<script>"), "downloads"),
            "downloads"
        );
        assert_eq!(
            resolve_utility_section("watch-profiles", None, "watch-profiles"),
            "watch-profiles"
        );
        assert_eq!(
            resolve_utility_section("call-recordings", None, "call-recordings"),
            "call-recordings"
        );
        assert_eq!(
            resolve_utility_section("call-recordings", Some("downloads"), "call-recordings"),
            "call-recordings"
        );
        assert_eq!(
            resolve_utility_section("retained-dms", Some("watch-profiles"), "retained-dms"),
            "retained-dms"
        );
    }
}
