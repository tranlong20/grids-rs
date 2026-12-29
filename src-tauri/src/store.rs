use serde::{de::DeserializeOwned, Deserialize, Serialize};
use std::{
    collections::{BTreeMap, BTreeSet},
    fs::{self, File},
    io::{self, Write},
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicU64, Ordering},
        Mutex,
    },
    time::{SystemTime, UNIX_EPOCH},
};

static TEMP_FILE_SEQ: AtomicU64 = AtomicU64::new(0);

#[allow(dead_code)] // Wired into commands/main in Task 6
pub const MAX_ACCOUNTS: u8 = 9;
#[allow(dead_code)] // Wired into commands/main in Task 6
pub const RETAINED_MEDIA_MAX_BYTES: u64 = 500 * 1024 * 1024;
pub const RETAINED_MSGS_PER_ACCOUNT: usize = 1000;
pub const WATCH_SEEN_IDS_MAX: usize = 500;
pub const WATCH_MIN_INTERVAL_MINS: u32 = 10;
pub const WATCH_MAX_INTERVAL_MINS: u32 = 1440;
pub const CALL_RECORDINGS_MAX_BYTES: u64 = 1024 * 1024 * 1024;
pub const CALL_RECORDINGS_MAX_COUNT: usize = 200;

const EDITABLE_TABS: &[&str] = &[
    "home",
    "explore",
    "reels",
    "messages",
    "notifications",
    "saved",
    "profile",
    "places",
];

/// Each account gets its own cookie store so logins do not mix.
/// MUST preserve the exact legacy byte layout `*b"gridview-acct-00"` with raw byte `id[15] = n`.
pub fn store_id(n: u8) -> [u8; 16] {
    let mut id = *b"gridview-acct-00";
    id[15] = n;
    id
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct AccountQuickState {
    pub discreet_mode: bool,
    pub auto_scroll: bool,
    pub layout: String,
    pub tile_size: u32,
}

impl Default for AccountQuickState {
    fn default() -> Self {
        Self {
            discreet_mode: false,
            auto_scroll: false,
            layout: "square".to_string(),
            tile_size: 260,
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct AppearanceSettings {
    pub theme: String,
    pub accent: String,
    pub font_family: String,
    pub font_scale: u32,
}

impl Default for AppearanceSettings {
    fn default() -> Self {
        Self {
            theme: "oled".to_string(),
            accent: "#F99131".to_string(),
            font_family: "system".to_string(),
            font_scale: 100,
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct TabBarSettings {
    pub visible: Vec<String>,
    pub hidden: Vec<String>,
}

impl Default for TabBarSettings {
    fn default() -> Self {
        Self {
            visible: vec![
                "home".to_string(),
                "explore".to_string(),
                "reels".to_string(),
                "messages".to_string(),
                "notifications".to_string(),
                "saved".to_string(),
                "profile".to_string(),
            ],
            hidden: vec!["places".to_string()],
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct FeedSettings {
    pub default_feed: String,
    pub hide_ads: bool,
    pub hide_suggestions: bool,
    pub hidden_actions: Vec<String>,
    pub disable_autoplay: bool,
    pub like_confirm: bool,
    pub prevent_group_share: bool,
    pub date_format: String,
}

impl Default for FeedSettings {
    fn default() -> Self {
        Self {
            default_feed: "following".to_string(),
            hide_ads: true,
            hide_suggestions: true,
            hidden_actions: Vec::new(),
            disable_autoplay: false,
            like_confirm: false,
            prevent_group_share: true,
            date_format: "relative".to_string(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct ReelsSettings {
    pub disable_doomscroll: bool,
    pub doomscroll_limit: u32,
    pub hide_suggestions: bool,
}

impl Default for ReelsSettings {
    fn default() -> Self {
        Self {
            disable_doomscroll: false,
            doomscroll_limit: 10,
            hide_suggestions: true,
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct StoriesSettings {
    pub prevent_auto_advance: bool,
    pub hide_suggestions: bool,
    pub search_viewers: bool,
    pub date_format: String,
}

impl Default for StoriesSettings {
    fn default() -> Self {
        Self {
            prevent_auto_advance: false,
            hide_suggestions: true,
            search_viewers: true,
            date_format: "relative".to_string(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct StealthSettings {
    pub stories_hide_seen: bool,
    pub stories_local_auto_seen: bool,
    pub stories_exclude: Vec<String>,
    pub dm_hide_seen: bool,
    pub dm_hide_typing: bool,
    pub dm_retain_deleted: bool,
    pub dm_exclude: Vec<String>,
    pub strip_link_tracking: bool,
}

impl Default for StealthSettings {
    fn default() -> Self {
        Self {
            stories_hide_seen: false,
            stories_local_auto_seen: false,
            stories_exclude: Vec::new(),
            dm_hide_seen: false,
            dm_hide_typing: false,
            dm_retain_deleted: false,
            dm_exclude: Vec::new(),
            strip_link_tracking: true,
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct StatSpoof {
    pub posts: Option<String>,
    pub followers: Option<String>,
    pub following: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct ProfileToolsSettings {
    pub view_image: bool,
    pub copy_menu: bool,
    pub show_stats: bool,
    pub follow_back_badge: bool,
    pub stat_spoofs: BTreeMap<String, StatSpoof>,
}

impl Default for ProfileToolsSettings {
    fn default() -> Self {
        Self {
            view_image: true,
            copy_menu: true,
            show_stats: true,
            follow_back_badge: true,
            stat_spoofs: BTreeMap::new(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct DownloadSettings {
    pub dir: Option<String>,
    pub quality: String,
    pub filename_template: String,
}

impl Default for DownloadSettings {
    fn default() -> Self {
        Self {
            dir: None,
            quality: "ask".to_string(),
            filename_template: "rocket-{author}-{id}-{index}".to_string(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct ProfileSettings {
    pub id: String,
    pub name: String,
    pub appearance: AppearanceSettings,
    pub tab_bar: TabBarSettings,
    pub feed: FeedSettings,
    pub reels: ReelsSettings,
    pub stories: StoriesSettings,
    pub stealth: StealthSettings,
    pub profile_tools: ProfileToolsSettings,
    pub downloads: DownloadSettings,
}

impl Default for ProfileSettings {
    fn default() -> Self {
        Self {
            id: "default".to_string(),
            name: "Default".to_string(),
            appearance: AppearanceSettings::default(),
            tab_bar: TabBarSettings::default(),
            feed: FeedSettings::default(),
            reels: ReelsSettings::default(),
            stories: StoriesSettings::default(),
            stealth: StealthSettings::default(),
            profile_tools: ProfileToolsSettings::default(),
            downloads: DownloadSettings::default(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct SettingsStore {
    pub version: u32,
    pub language: String,
    pub default_profile_id: String,
    pub account_profiles: BTreeMap<String, String>,
    pub account_state: BTreeMap<String, AccountQuickState>,
    pub profiles: BTreeMap<String, ProfileSettings>,
}

impl Default for SettingsStore {
    fn default() -> Self {
        default_settings("en")
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default, rename_all = "camelCase")]
pub struct EffectiveSettings {
    pub account_id: u8,
    pub language: String,
    pub profile_id: String,
    pub profile: ProfileSettings,
    pub quick_state: AccountQuickState,
}

impl Default for EffectiveSettings {
    fn default() -> Self {
        Self {
            account_id: 1,
            language: "en".to_string(),
            profile_id: "default".to_string(),
            profile: ProfileSettings::default(),
            quick_state: AccountQuickState::default(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub enum DownloadStatus {
    #[default]
    Queued,
    Active,
    Done,
    Failed,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct DownloadRecord {
    pub id: String,
    pub account_id: u8,
    pub url: String,
    pub author: String,
    pub media_type: String,
    pub status: DownloadStatus,
    pub file_path: Option<String>,
    pub bytes_total: u64,
    pub bytes_done: u64,
    pub error: Option<String>,
    pub created_at: u64,
    pub finished_at: Option<u64>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct RetainedDmRecord {
    pub id: String,
    pub account_id: u8,
    pub thread_id: String,
    pub sender: String,
    pub text: String,
    pub media_urls: Vec<String>,
    pub local_media_paths: Vec<String>,
    pub original_ts: u64,
    pub unsent_at: u64,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct CallRecordingRecord {
    pub id: String,
    pub account_id: u8,
    pub peer: String,
    pub kind: String,
    pub mime_type: String,
    pub file_path: String,
    pub bytes: u64,
    pub duration_secs: u64,
    pub started_at: u64,
    pub ended_at: u64,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(default, rename_all = "camelCase")]
pub struct WatchEntry {
    pub id: String,
    pub account_id: u8,
    pub username: String,
    pub enabled: bool,
    pub include_posts: bool,
    pub include_reels: bool,
    pub include_stories: bool,
    pub interval_mins: u32,
    pub last_checked_at: Option<u64>,
    pub last_error: Option<String>,
    pub seen_ids: Vec<String>,
}

impl Default for WatchEntry {
    fn default() -> Self {
        Self {
            id: String::new(),
            account_id: 1,
            username: String::new(),
            enabled: true,
            include_posts: true,
            include_reels: true,
            include_stories: false,
            interval_mins: 60,
            last_checked_at: None,
            last_error: None,
            seen_ids: Vec::new(),
        }
    }
}

pub fn merge_watch_seen_ids(existing: &mut Vec<String>, incoming: &[String], max_len: usize) {
    let mut seen = BTreeSet::new();
    let mut merged = Vec::with_capacity(existing.len().saturating_add(incoming.len()));
    for raw in existing.iter().chain(incoming.iter()) {
        let trimmed = raw.trim();
        if !trimmed.is_empty() && seen.insert(trimmed.to_string()) {
            merged.push(trimmed.to_string());
        }
    }
    if merged.len() > max_len {
        let drain_count = merged.len() - max_len;
        merged.drain(0..drain_count);
    }
    *existing = merged;
}

pub fn sanitize_watch_entry(mut e: WatchEntry) -> Result<WatchEntry, String> {
    if !(1..=MAX_ACCOUNTS).contains(&e.account_id) {
        return Err(format!(
            "account id {} is out of range (1..={MAX_ACCOUNTS})",
            e.account_id
        ));
    }
    e.username =
        valid_username(&e.username).ok_or_else(|| "invalid Instagram username".to_string())?;
    e.interval_mins = e
        .interval_mins
        .clamp(WATCH_MIN_INTERVAL_MINS, WATCH_MAX_INTERVAL_MINS);

    let trimmed_id = e.id.trim().to_string();
    if trimmed_id.is_empty() {
        let ms = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis();
        let seq = TEMP_FILE_SEQ.fetch_add(1, Ordering::Relaxed);
        e.id = format!("watch-{ms}-{seq}");
    } else if trimmed_id.chars().count() > 64 {
        return Err("watch profile id exceeds 64 characters".to_string());
    } else {
        e.id = trimmed_id;
    }

    let mut clean_seen = Vec::new();
    merge_watch_seen_ids(&mut clean_seen, &e.seen_ids, WATCH_SEEN_IDS_MAX);
    e.seen_ids = clean_seen;
    Ok(e)
}

fn is_valid_hex_color(value: &str) -> bool {
    let bytes = value.as_bytes();
    bytes.len() == 7 && bytes[0] == b'#' && bytes[1..].iter().all(|b| b.is_ascii_hexdigit())
}

fn sanitize_tab_bar(tab_bar: &mut TabBarSettings) {
    let mut seen = BTreeSet::new();
    let mut visible = Vec::new();
    let mut hidden = Vec::new();

    for tab in &tab_bar.visible {
        if EDITABLE_TABS.contains(&tab.as_str()) && seen.insert(tab.clone()) {
            visible.push(tab.clone());
        }
    }
    for tab in &tab_bar.hidden {
        if EDITABLE_TABS.contains(&tab.as_str()) && seen.insert(tab.clone()) {
            hidden.push(tab.clone());
        }
    }
    for &tab in EDITABLE_TABS {
        if !seen.contains(tab) {
            hidden.push(tab.to_string());
        }
    }

    tab_bar.visible = visible;
    tab_bar.hidden = hidden;
}

pub fn valid_username(raw: &str) -> Option<String> {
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

pub fn default_settings(os_lang: &str) -> SettingsStore {
    let language = if os_lang.to_ascii_lowercase().starts_with("vi") {
        "vi".to_string()
    } else {
        "en".to_string()
    };

    let mut account_profiles = BTreeMap::new();
    account_profiles.insert("1".to_string(), "default".to_string());

    let mut account_state = BTreeMap::new();
    account_state.insert("1".to_string(), AccountQuickState::default());

    let mut profiles = BTreeMap::new();
    profiles.insert("default".to_string(), ProfileSettings::default());

    SettingsStore {
        version: 1,
        language,
        default_profile_id: "default".to_string(),
        account_profiles,
        account_state,
        profiles,
    }
}

pub fn effective_settings(store: &SettingsStore, account_id: u8) -> EffectiveSettings {
    let key = account_id.to_string();
    let requested_profile_id = store
        .account_profiles
        .get(&key)
        .map(String::as_str)
        .unwrap_or(store.default_profile_id.as_str());

    let (profile_id, profile) = if let Some(p) = store.profiles.get(requested_profile_id) {
        (requested_profile_id.to_string(), p.clone())
    } else if let Some(p) = store.profiles.get(&store.default_profile_id) {
        (store.default_profile_id.clone(), p.clone())
    } else if let Some(p) = store.profiles.get("default") {
        ("default".to_string(), p.clone())
    } else {
        ("default".to_string(), ProfileSettings::default())
    };

    let quick_state = store.account_state.get(&key).cloned().unwrap_or_default();

    EffectiveSettings {
        account_id,
        language: store.language.clone(),
        profile_id,
        profile,
        quick_state,
    }
}

pub fn sanitize_settings(mut s: SettingsStore) -> SettingsStore {
    if s.version == 0 {
        s.version = 1;
    }
    if s.language != "en" && s.language != "vi" {
        s.language = "en".to_string();
    }

    s.profiles
        .entry("default".to_string())
        .or_insert_with(ProfileSettings::default);

    if !s.profiles.contains_key(&s.default_profile_id) {
        s.default_profile_id = "default".to_string();
    }

    for (key, profile) in &mut s.profiles {
        if profile.id.trim().is_empty() {
            profile.id = key.clone();
        }
        if profile.name.trim().is_empty() {
            profile.name = if profile.id == "default" {
                "Default".to_string()
            } else {
                profile.id.clone()
            };
        }
        if !matches!(
            profile.appearance.theme.as_str(),
            "system" | "light" | "dark" | "oled"
        ) {
            profile.appearance.theme = "oled".to_string();
        }
        if !is_valid_hex_color(&profile.appearance.accent) {
            profile.appearance.accent = "#F99131".to_string();
        }
        if profile.appearance.font_family.trim().is_empty() {
            profile.appearance.font_family = "system".to_string();
        }
        profile.appearance.font_scale = profile.appearance.font_scale.clamp(90, 125);

        sanitize_tab_bar(&mut profile.tab_bar);

        profile.reels.doomscroll_limit = profile.reels.doomscroll_limit.max(1);

        if !matches!(
            profile.downloads.quality.as_str(),
            "ask" | "highest" | "balanced"
        ) {
            profile.downloads.quality = "ask".to_string();
        }
        if profile.downloads.filename_template.trim().is_empty() {
            profile.downloads.filename_template = "rocket-{author}-{id}-{index}".to_string();
        }
    }

    let fallback_profile_id = s.default_profile_id.clone();
    for profile_id in s.account_profiles.values_mut() {
        if !s.profiles.contains_key(profile_id.as_str()) {
            *profile_id = fallback_profile_id.clone();
        }
    }

    for quick in s.account_state.values_mut() {
        if !matches!(
            quick.layout.as_str(),
            "square" | "brief" | "vertical" | "horizontal"
        ) {
            quick.layout = "square".to_string();
        }
        quick.tile_size = quick.tile_size.clamp(140, 520);
    }

    s
}

pub fn load_json_or_default<T: DeserializeOwned + Default>(path: &Path) -> (T, bool) {
    if !path.exists() {
        return (T::default(), false);
    }

    match fs::read_to_string(path)
        .ok()
        .and_then(|text| serde_json::from_str::<T>(&text).ok())
    {
        Some(value) => (value, false),
        None => {
            if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                let ts_ms = SystemTime::now()
                    .duration_since(UNIX_EPOCH)
                    .unwrap_or_default()
                    .as_millis();
                let mut backup = path.with_file_name(format!("{name}.corrupt.{ts_ms}"));
                let mut counter = 1u32;
                while backup.exists() {
                    backup = path.with_file_name(format!("{name}.corrupt.{ts_ms}-{counter}"));
                    counter += 1;
                }
                let _ = fs::rename(path, backup);
            }
            (T::default(), true)
        }
    }
}

pub fn write_json_atomic<T: Serialize>(path: &Path, value: &T) -> io::Result<()> {
    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "target path has no filename"))?;

    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)?;
        }
    }

    let bytes = serde_json::to_vec_pretty(value)
        .map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e))?;

    let seq = TEMP_FILE_SEQ.fetch_add(1, Ordering::Relaxed);
    let tmp_path = path.with_file_name(format!("{file_name}.{}.{seq}.tmp", std::process::id()));
    let write_res = (|| -> io::Result<()> {
        let mut file = File::create(&tmp_path)?;
        file.write_all(&bytes)?;
        file.sync_all()?;
        drop(file);
        fs::rename(&tmp_path, path)?;
        Ok(())
    })();

    if write_res.is_err() {
        let _ = fs::remove_file(&tmp_path);
    }

    write_res
}

pub fn enforce_retained_media_cap(dir: &Path, max_bytes: u64) -> io::Result<u64> {
    if !dir.exists() {
        return Ok(0);
    }

    let mut files: Vec<(PathBuf, u64, SystemTime)> = Vec::new();
    let mut total_bytes: u64 = 0;

    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let file_type = entry.file_type()?;
        if !file_type.is_file() {
            continue;
        }
        let path = entry.path();
        let meta = fs::symlink_metadata(&path)?;
        if !meta.file_type().is_file() {
            continue;
        }
        let len = meta.len();
        let modified = meta.modified().unwrap_or(UNIX_EPOCH);
        total_bytes = total_bytes.saturating_add(len);
        files.push((path, len, modified));
    }

    if total_bytes <= max_bytes {
        return Ok(0);
    }

    files.sort_by(|a, b| a.2.cmp(&b.2).then_with(|| a.0.cmp(&b.0)));

    let mut evicted: u64 = 0;
    for (path, len, _) in files {
        if total_bytes <= max_bytes {
            break;
        }
        fs::remove_file(&path)?;
        total_bytes = total_bytes.saturating_sub(len);
        evicted = evicted.saturating_add(len);
    }

    Ok(evicted)
}

pub fn push_retained_dm(
    records: &mut Vec<RetainedDmRecord>,
    record: RetainedDmRecord,
    max_per_account: usize,
) {
    let account_id = record.account_id;
    records.push(record);

    let mut count = records.iter().filter(|r| r.account_id == account_id).count();
    while count > max_per_account {
        if let Some(pos) = records.iter().position(|r| r.account_id == account_id) {
            records.remove(pos);
            count -= 1;
        } else {
            break;
        }
    }
}

#[allow(dead_code)] // Wired into commands/main in Task 6
pub fn migrate_legacy_accounts(data_dir: &Path) -> (u8, BTreeMap<u8, String>) {
    let count = fs::read_to_string(data_dir.join("accounts.txt"))
        .ok()
        .and_then(|s| s.trim().parse::<u8>().ok())
        .unwrap_or(1)
        .clamp(1, MAX_ACCOUNTS);

    let mut names = BTreeMap::new();
    for n in 1..=count {
        if let Some(name) = fs::read_to_string(data_dir.join(format!("account-{n}.txt")))
            .ok()
            .and_then(|s| valid_username(&s))
        {
            names.insert(n, name);
        }
    }

    (count, names)
}

#[allow(dead_code)] // Wired into commands/main in Task 6
pub struct AppStore {
    pub data_dir: PathBuf,
    pub settings: Mutex<SettingsStore>,
    pub downloads: Mutex<Vec<DownloadRecord>>,
    pub retained_dms: Mutex<Vec<RetainedDmRecord>>,
    pub watch_profiles: Mutex<Vec<WatchEntry>>,
    pub call_recordings: Mutex<Vec<CallRecordingRecord>>,
}

#[allow(dead_code)] // Wired into commands/main in Task 6
impl AppStore {
    pub fn open(data_dir: PathBuf, os_lang: &str) -> Self {
        let settings_path = data_dir.join("settings.json");
        let settings = if settings_path.exists() {
            let (loaded, recovered) = load_json_or_default::<SettingsStore>(&settings_path);
            if recovered {
                eprintln!(
                    "recovered corrupt settings store at {}; using defaults",
                    settings_path.display()
                );
                default_settings(os_lang)
            } else {
                sanitize_settings(loaded)
            }
        } else {
            default_settings(os_lang)
        };

        let downloads_path = data_dir.join("downloads.json");
        let (downloads, downloads_recovered) =
            load_json_or_default::<Vec<DownloadRecord>>(&downloads_path);
        if downloads_recovered {
            eprintln!(
                "recovered corrupt downloads store at {}; starting empty",
                downloads_path.display()
            );
        }

        let retained_dms_path = data_dir.join("retained_dms.json");
        let (retained_dms, dms_recovered) =
            load_json_or_default::<Vec<RetainedDmRecord>>(&retained_dms_path);
        if dms_recovered {
            eprintln!(
                "recovered corrupt retained DMs store at {}; starting empty",
                retained_dms_path.display()
            );
        }

        let watch_profiles_path = data_dir.join("watch_profiles.json");
        let (watch_profiles, watch_recovered) =
            load_json_or_default::<Vec<WatchEntry>>(&watch_profiles_path);
        if watch_recovered {
            eprintln!(
                "recovered corrupt watch profiles store at {}; starting empty",
                watch_profiles_path.display()
            );
        }

        let call_recordings_path = data_dir.join("call_recordings.json");
        let (call_recordings, rec_recovered) =
            load_json_or_default::<Vec<CallRecordingRecord>>(&call_recordings_path);
        if rec_recovered {
            eprintln!(
                "recovered corrupt call recordings store at {}; starting empty",
                call_recordings_path.display()
            );
        }

        Self {
            data_dir,
            settings: Mutex::new(settings),
            downloads: Mutex::new(downloads),
            retained_dms: Mutex::new(retained_dms),
            watch_profiles: Mutex::new(watch_profiles),
            call_recordings: Mutex::new(call_recordings),
        }
    }

    pub fn retained_media_dir(&self) -> PathBuf {
        self.data_dir.join("retained_media")
    }

    pub fn call_recordings_dir(&self) -> PathBuf {
        self.data_dir.join("call_recordings")
    }

    pub fn settings_path(&self) -> PathBuf {
        self.data_dir.join("settings.json")
    }

    pub fn downloads_path(&self) -> PathBuf {
        self.data_dir.join("downloads.json")
    }

    pub fn retained_dms_path(&self) -> PathBuf {
        self.data_dir.join("retained_dms.json")
    }

    pub fn watch_profiles_path(&self) -> PathBuf {
        self.data_dir.join("watch_profiles.json")
    }

    pub fn call_recordings_path(&self) -> PathBuf {
        self.data_dir.join("call_recordings.json")
    }

    fn save_locked<T: Serialize>(mutex: &Mutex<T>, path: &Path, label: &str) -> io::Result<()> {
        let guard = mutex
            .lock()
            .map_err(|_| io::Error::new(io::ErrorKind::Other, format!("{label} mutex poisoned")))?;
        write_json_atomic(path, &*guard)
    }

    pub fn save_settings(&self) -> io::Result<()> {
        Self::save_locked(&self.settings, &self.settings_path(), "settings")
    }

    pub fn save_downloads(&self) -> io::Result<()> {
        Self::save_locked(&self.downloads, &self.downloads_path(), "downloads")
    }

    pub fn save_retained_dms(&self) -> io::Result<()> {
        Self::save_locked(&self.retained_dms, &self.retained_dms_path(), "retained_dms")
    }

    pub fn save_watch_profiles(&self) -> io::Result<()> {
        Self::save_locked(
            &self.watch_profiles,
            &self.watch_profiles_path(),
            "watch_profiles",
        )
    }

    pub fn save_call_recordings(&self) -> io::Result<()> {
        Self::save_locked(
            &self.call_recordings,
            &self.call_recordings_path(),
            "call_recordings",
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Arc;
    use std::thread;
    use std::time::Duration;

    fn unique_temp_dir(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!(
            "rocket-store-test-{label}-{}-{nanos}",
            std::process::id()
        ));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn store_id_preserves_legacy_raw_byte_layout() {
        assert_eq!(store_id(1), *b"gridview-acct-0\x01");
        assert_eq!(store_id(9)[15], 9u8);
        assert_ne!(store_id(9)[15], b'9');
        assert_eq!(&store_id(9)[..15], b"gridview-acct-0");
    }

    #[test]
    fn defaults_match_spec() {
        let en = default_settings("en-US");
        assert_eq!(en.version, 1);
        assert_eq!(en.language, "en");
        assert_eq!(en.default_profile_id, "default");
        assert_eq!(en.account_profiles.get("1").map(String::as_str), Some("default"));

        let vi = default_settings("vi-VN");
        assert_eq!(vi.language, "vi");

        let profile = en.profiles.get("default").expect("default profile exists");
        assert_eq!(profile.stealth.dm_retain_deleted, false);
        assert_eq!(profile.stealth.stories_hide_seen, false);
        assert_eq!(profile.stealth.dm_hide_seen, false);
        assert_eq!(profile.stealth.dm_hide_typing, false);
        assert_eq!(profile.stealth.strip_link_tracking, true);
        assert_eq!(profile.appearance.theme, "oled");
        assert_eq!(profile.appearance.accent, "#F99131");
        assert_eq!(profile.appearance.font_family, "system");
        assert_eq!(profile.appearance.font_scale, 100);
        assert_eq!(profile.tab_bar.hidden, vec!["places".to_string()]);
        assert_eq!(
            profile.tab_bar.visible,
            vec![
                "home",
                "explore",
                "reels",
                "messages",
                "notifications",
                "saved",
                "profile",
            ]
            .into_iter()
            .map(String::from)
            .collect::<Vec<_>>()
        );
        assert_eq!(profile.feed.default_feed, "following");
        assert_eq!(profile.feed.hide_ads, true);
        assert_eq!(profile.feed.hide_suggestions, true);
        assert_eq!(profile.feed.prevent_group_share, true);
        assert_eq!(profile.reels.doomscroll_limit, 10);
        assert_eq!(profile.downloads.dir, None);
        assert_eq!(profile.downloads.quality, "ask");
        assert_eq!(
            profile.downloads.filename_template,
            "rocket-{author}-{id}-{index}"
        );

        let quick = en.account_state.get("1").expect("account 1 quick state");
        assert_eq!(quick.discreet_mode, false);
        assert_eq!(quick.auto_scroll, false);
        assert_eq!(quick.layout, "square");
        assert_eq!(quick.tile_size, 260);
    }

    #[test]
    fn effective_settings_merges_global_profile_and_account_state() {
        let mut store = default_settings("vi");
        store.account_profiles.insert("1".to_string(), "default".to_string());
        store.account_profiles.insert("2".to_string(), "default".to_string());
        store.account_state.insert(
            "2".to_string(),
            AccountQuickState {
                discreet_mode: true,
                auto_scroll: true,
                layout: "vertical".to_string(),
                tile_size: 320,
            },
        );

        let acct1 = effective_settings(&store, 1);
        let acct2 = effective_settings(&store, 2);

        assert_eq!(acct1.account_id, 1);
        assert_eq!(acct1.language, "vi");
        assert_eq!(acct1.profile_id, "default");
        assert_eq!(acct1.quick_state.discreet_mode, false);
        assert_eq!(acct1.quick_state.auto_scroll, false);
        assert_eq!(acct1.quick_state.layout, "square");
        assert_eq!(acct1.quick_state.tile_size, 260);

        assert_eq!(acct2.account_id, 2);
        assert_eq!(acct2.language, "vi");
        assert_eq!(acct2.profile_id, "default");
        assert_eq!(acct2.quick_state.discreet_mode, true);
        assert_eq!(acct2.quick_state.auto_scroll, true);
        assert_eq!(acct2.quick_state.layout, "vertical");
        assert_eq!(acct2.quick_state.tile_size, 320);
    }

    #[test]
    fn atomic_write_and_corrupt_json_recovery() {
        let dir = unique_temp_dir("atomic-corrupt");
        let path = dir.join("nested").join("settings.json");

        let mut expected = default_settings("vi");
        expected.account_state.insert(
            "1".to_string(),
            AccountQuickState {
                discreet_mode: true,
                auto_scroll: false,
                layout: "brief".to_string(),
                tile_size: 300,
            },
        );

        write_json_atomic(&path, &expected).expect("atomic write should succeed");
        assert!(path.exists());
        assert!(!path.with_file_name("settings.json.tmp").exists());

        let (loaded, recovered): (SettingsStore, bool) = load_json_or_default(&path);
        assert!(!recovered);
        assert_eq!(loaded, expected);

        // Overwrite with malformed JSON and verify recovery renames it to *.corrupt.*
        fs::write(&path, "{ invalid json !!!").unwrap();
        let (fallback, recovered_corrupt): (SettingsStore, bool) = load_json_or_default(&path);
        assert!(recovered_corrupt);
        assert_eq!(fallback, SettingsStore::default());
        assert!(!path.exists());

        let entries: Vec<String> = fs::read_dir(path.parent().unwrap())
            .unwrap()
            .filter_map(|e| e.ok())
            .map(|e| e.file_name().to_string_lossy().into_owned())
            .collect();
        assert!(
            entries.iter().any(|name| name.starts_with("settings.json.corrupt.")),
            "expected corrupt backup file, got: {entries:?}"
        );

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn retained_media_cap_evicts_oldest_only() {
        let dir = unique_temp_dir("media-cap");
        let media_dir = dir.join("retained_media");
        fs::create_dir_all(&media_dir).unwrap();

        let sibling = dir.join("keep-me.bin");
        fs::write(&sibling, vec![0u8; 200]).unwrap();

        let base = SystemTime::UNIX_EPOCH + Duration::from_secs(1_700_000_000);
        let write_with_mtime = |name: &str, size: usize, offset_secs: u64| {
            let p = media_dir.join(name);
            let mut f = File::create(&p).unwrap();
            f.write_all(&vec![1u8; size]).unwrap();
            f.set_modified(base + Duration::from_secs(offset_secs)).unwrap();
            p
        };

        let oldest = write_with_mtime("old.jpg", 100, 10);
        let middle = write_with_mtime("mid.jpg", 100, 20);
        let newest = write_with_mtime("new.jpg", 100, 30);

        let evicted = enforce_retained_media_cap(&media_dir, 200).unwrap();
        assert_eq!(evicted, 100);
        assert!(!oldest.exists(), "oldest file should be evicted");
        assert!(middle.exists(), "middle file should remain");
        assert!(newest.exists(), "newest file should remain");
        assert!(sibling.exists(), "sibling outside retained_media must stay intact");

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn push_retained_dm_caps_per_account() {
        let mut records = Vec::new();
        // Seed account 2 records first so eviction of acct 1 would stand out if it leaked
        for i in 0..3 {
            push_retained_dm(
                &mut records,
                RetainedDmRecord {
                    id: format!("a2-{i}"),
                    account_id: 2,
                    thread_id: "t2".to_string(),
                    sender: "bob".to_string(),
                    text: format!("bob {i}"),
                    original_ts: i,
                    unsent_at: i,
                    ..Default::default()
                },
                RETAINED_MSGS_PER_ACCOUNT,
            );
        }

        for i in 0..1005u64 {
            push_retained_dm(
                &mut records,
                RetainedDmRecord {
                    id: format!("a1-{i}"),
                    account_id: 1,
                    thread_id: "t1".to_string(),
                    sender: "alice".to_string(),
                    text: format!("alice {i}"),
                    original_ts: i,
                    unsent_at: i,
                    ..Default::default()
                },
                RETAINED_MSGS_PER_ACCOUNT,
            );
        }

        let acct1: Vec<&RetainedDmRecord> =
            records.iter().filter(|r| r.account_id == 1).collect();
        let acct2: Vec<&RetainedDmRecord> =
            records.iter().filter(|r| r.account_id == 2).collect();

        assert_eq!(acct1.len(), RETAINED_MSGS_PER_ACCOUNT);
        assert_eq!(acct1.first().unwrap().id, "a1-5");
        assert_eq!(acct1.last().unwrap().id, "a1-1004");

        assert_eq!(acct2.len(), 3);
        assert_eq!(acct2.first().unwrap().id, "a2-0");
        assert_eq!(acct2.last().unwrap().id, "a2-2");
    }

    #[test]
    fn sanitize_settings_fixes_invalid_values() {
        let mut s = default_settings("fr");
        s.version = 0;
        s.default_profile_id = "missing".to_string();
        s.account_profiles.insert("1".to_string(), "missing".to_string());
        s.account_state.insert(
            "1".to_string(),
            AccountQuickState {
                discreet_mode: false,
                auto_scroll: false,
                layout: "hexagon".to_string(),
                tile_size: 999,
            },
        );
        s.account_state.insert(
            "2".to_string(),
            AccountQuickState {
                tile_size: 10,
                ..Default::default()
            },
        );

        let mut bad_profile = ProfileSettings::default();
        bad_profile.appearance.theme = "neon".to_string();
        bad_profile.appearance.accent = "not-a-color".to_string();
        bad_profile.appearance.font_scale = 200;
        bad_profile.reels.doomscroll_limit = 0;
        bad_profile.downloads.quality = "ultra".to_string();
        bad_profile.tab_bar = TabBarSettings {
            visible: vec![
                "home".into(),
                "accounts".into(),
                "home".into(),
                "create".into(),
                "explore".into(),
                "bogus".into(),
            ],
            hidden: vec!["explore".into(), "reels".into(), "create".into()],
        };
        s.profiles.insert("default".to_string(), bad_profile);

        let clean = sanitize_settings(s);
        assert_eq!(clean.version, 1);
        assert_eq!(clean.language, "en");
        assert_eq!(clean.default_profile_id, "default");
        assert_eq!(clean.account_profiles.get("1").map(String::as_str), Some("default"));
        assert_eq!(clean.account_state["1"].layout, "square");
        assert_eq!(clean.account_state["1"].tile_size, 520);
        assert_eq!(clean.account_state["2"].tile_size, 140);

        let p = &clean.profiles["default"];
        assert_eq!(p.appearance.theme, "oled");
        assert_eq!(p.appearance.accent, "#F99131");
        assert_eq!(p.appearance.font_scale, 125);
        assert_eq!(p.reels.doomscroll_limit, 1);
        assert_eq!(p.downloads.quality, "ask");

        // No pinned/bogus/duplicate IDs; every editable tab appears exactly once across visible+hidden.
        let mut all_tabs = p.tab_bar.visible.clone();
        all_tabs.extend(p.tab_bar.hidden.clone());
        assert!(!all_tabs.contains(&"accounts".to_string()));
        assert!(!all_tabs.contains(&"create".to_string()));
        assert!(!all_tabs.contains(&"bogus".to_string()));
        assert_eq!(p.tab_bar.visible, vec!["home".to_string(), "explore".to_string()]);
        all_tabs.sort();
        let mut expected = vec![
            "explore",
            "home",
            "messages",
            "notifications",
            "places",
            "profile",
            "reels",
            "saved",
        ];
        expected.sort();
        assert_eq!(all_tabs, expected);
    }

    #[test]
    fn write_json_atomic_replaces_existing_and_serializes_concurrent_saves() {
        let dir = unique_temp_dir("atomic-replace-concurrent");
        let path = dir.join("settings.json");

        // Verify replacing an existing file works cleanly on Windows with no leftover .tmp files.
        let mut first = default_settings("en");
        first.language = "en".to_string();
        write_json_atomic(&path, &first).expect("initial write should succeed");

        let mut second = default_settings("vi");
        second.language = "vi".to_string();
        write_json_atomic(&path, &second).expect("overwrite should succeed");

        let (loaded, recovered): (SettingsStore, bool) = load_json_or_default(&path);
        assert!(!recovered);
        assert_eq!(loaded, second);

        // Verify concurrent AppStore saves serialize cleanly and never lose the latest state.
        let store = Arc::new(AppStore::open(dir.clone(), "en"));
        let mut handles = Vec::new();
        for t in 0..8u32 {
            let store = Arc::clone(&store);
            handles.push(thread::spawn(move || {
                for step in 0..10u32 {
                    {
                        let mut s = store.settings.lock().unwrap();
                        s.account_state
                            .entry("1".to_string())
                            .or_default()
                            .tile_size = 140 + (t * 10 + step);
                    }
                    store.save_settings().expect("concurrent save should succeed");
                }
            }));
        }
        for h in handles {
            h.join().expect("thread should not panic");
        }

        let in_memory = store.settings.lock().unwrap().clone();
        let (on_disk, recovered_after): (SettingsStore, bool) =
            load_json_or_default(&store.settings_path());
        assert!(!recovered_after);
        assert_eq!(on_disk, in_memory);

        let leftover_tmp: Vec<String> = fs::read_dir(&dir)
            .unwrap()
            .filter_map(|e| e.ok())
            .map(|e| e.file_name().to_string_lossy().into_owned())
            .filter(|name| name.ends_with(".tmp"))
            .collect();
        assert!(
            leftover_tmp.is_empty(),
            "expected no leftover temp files, found: {leftover_tmp:?}"
        );

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn sanitize_watch_entry_clamps_interval_and_validates_username() {
        let mut bad_user = WatchEntry::default();
        bad_user.username = "../evil".to_string();
        assert!(sanitize_watch_entry(bad_user).is_err());

        let mut bad_acct = WatchEntry::default();
        bad_acct.account_id = 0;
        bad_acct.username = "nasa".to_string();
        assert!(sanitize_watch_entry(bad_acct).is_err());

        let mut acct_too_high = WatchEntry::default();
        acct_too_high.account_id = 10;
        acct_too_high.username = "nasa".to_string();
        assert!(sanitize_watch_entry(acct_too_high).is_err());

        let mut low_interval = WatchEntry::default();
        low_interval.username = "@nasa.official".to_string();
        low_interval.interval_mins = 1;
        let cleaned_low = sanitize_watch_entry(low_interval).unwrap();
        assert_eq!(cleaned_low.interval_mins, WATCH_MIN_INTERVAL_MINS);
        assert_eq!(cleaned_low.username, "nasa.official");
        assert!(!cleaned_low.id.is_empty());
        assert!(cleaned_low.id.chars().count() <= 64);

        let mut high_interval = WatchEntry::default();
        high_interval.id = "watch-high".to_string();
        high_interval.username = "nasa".to_string();
        high_interval.interval_mins = 9999;
        let cleaned_high = sanitize_watch_entry(high_interval).unwrap();
        assert_eq!(cleaned_high.interval_mins, WATCH_MAX_INTERVAL_MINS);

        let mut oversized_id = WatchEntry::default();
        oversized_id.id = "w".repeat(65);
        oversized_id.username = "nasa".to_string();
        assert!(sanitize_watch_entry(oversized_id).is_err());
    }

    #[test]
    fn merge_watch_seen_ids_dedups_and_caps_at_500() {
        let mut seen = vec!["id-0".to_string(), "id-1".to_string(), "id-0".to_string()];
        let incoming: Vec<String> = (1..=510).map(|i| format!("id-{i}")).collect();
        merge_watch_seen_ids(&mut seen, &incoming, WATCH_SEEN_IDS_MAX);
        assert_eq!(seen.len(), WATCH_SEEN_IDS_MAX);
        assert_eq!(seen.first().map(String::as_str), Some("id-11"));
        assert_eq!(seen.last().map(String::as_str), Some("id-510"));
    }
}
