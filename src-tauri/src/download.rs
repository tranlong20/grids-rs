//! Saves photos and videos from Instagram's CDN with a bounded download queue,
//! quality selector, filename sanitizer, and app cache cleaner.

use crate::{
    ffmpeg,
    store::{self, AppStore, DownloadRecord, DownloadStatus},
};
use serde::{Deserialize, Serialize};
use std::{
    collections::{BTreeSet, VecDeque},
    fs,
    io::{self, BufWriter, Read, Write},
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicU64, Ordering},
        Arc, Condvar, Mutex, OnceLock,
    },
    thread,
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Emitter, Manager, Url};

const MAX_BYTES: u64 = 500 * 1024 * 1024;
const COPY_BUF_BYTES: usize = 64 * 1024;
const PROGRESS_STEP_BYTES: u64 = 256 * 1024;
const PROGRESS_EVENT: &str = "rocket://download-progress";
const MAX_SEGMENT_BYTES: usize = 64;

#[allow(dead_code)] // Wired into commands in Task 6
pub const MAX_CONCURRENT_DOWNLOADS: usize = 3;

static TEMP_FILE_SEQ: AtomicU64 = AtomicU64::new(0);
static JOB_SEQ: AtomicU64 = AtomicU64::new(0);

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaCandidate {
    pub url: String,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub bitrate: Option<u64>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadRequest {
    pub url: String,
    #[serde(default)]
    pub audio_url: Option<String>,
    #[serde(default)]
    pub candidates: Vec<MediaCandidate>,
    pub author: Option<String>,
    pub media_id: Option<String>,
    pub index: Option<u32>,
    pub media_type: String,
    pub quality_override: Option<String>,
}

#[derive(Debug, Clone, Deserialize, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DownloadFilter {
    pub account_id: Option<u8>,
    pub media_type: Option<String>,
    pub status: Option<String>,
    pub query: Option<String>,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
#[allow(dead_code)] // Wired into commands in Task 6
pub struct CacheStats {
    pub partial_bytes: u64,
    pub thumbnail_bytes: u64,
    pub retained_media_bytes: u64,
    pub total_bytes: u64,
}

/// Shared TLS/HTTP agent so repeated downloads reuse connection pools instead of reallocating.
fn http_agent() -> &'static ureq::Agent {
    static AGENT: OnceLock<ureq::Agent> = OnceLock::new();
    AGENT.get_or_init(|| {
        ureq::AgentBuilder::new()
            .redirects(0)
            .timeout_connect(Duration::from_secs(15))
            .timeout_read(Duration::from_secs(30))
            .build()
    })
}

/// Only Instagram/Facebook CDN files may be fetched: the request comes from a web page.
pub fn allowed(url: &Url) -> bool {
    url.scheme() == "https"
        && url.host_str().is_some_and(|h| {
            h.ends_with(".cdninstagram.com") || h.ends_with(".fbcdn.net")
        })
}

pub fn validate_audio_url(raw: &str) -> Result<Url, String> {
    let trimmed = raw.trim();
    Url::parse(trimmed)
        .ok()
        .filter(allowed)
        .ok_or_else(|| "invalid or disallowed audio URL".to_string())
}

#[cfg(test)]
fn media_url(request: &Url) -> Option<Url> {
    let (_, value) = request.query_pairs().find(|(k, _)| k == "url")?;
    Url::parse(&value).ok().filter(allowed)
}

fn now_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

fn extension(content_type: &str) -> Option<&'static str> {
    match content_type.trim().to_ascii_lowercase().as_str() {
        "image/jpeg" | "image/jpg" => Some("jpg"),
        "image/png" => Some("png"),
        "image/webp" => Some("webp"),
        "video/mp4" => Some("mp4"),
        "video/webm" => Some("webm"),
        _ => None,
    }
}

fn is_mux_video_mime(content_type: &str) -> bool {
    matches!(
        content_type.trim().to_ascii_lowercase().as_str(),
        "video/mp4" | "video/webm" | "application/octet-stream"
    )
}

fn is_mux_audio_mime(content_type: &str) -> bool {
    matches!(
        content_type.trim().to_ascii_lowercase().as_str(),
        "audio/mp4"
            | "audio/m4a"
            | "audio/x-m4a"
            | "audio/webm"
            | "audio/mpeg"
            | "video/mp4"
            | "video/webm"
            | "application/octet-stream"
    )
}

struct TempFileGuard(Option<PathBuf>);

impl TempFileGuard {
    fn new(path: PathBuf) -> Self {
        Self(Some(path))
    }

    fn disarm(&mut self) {
        self.0 = None;
    }
}

impl Drop for TempFileGuard {
    fn drop(&mut self) {
        if let Some(ref path) = self.0 {
            let _ = fs::remove_file(path);
        }
    }
}

/// Selects the best CDN-allowed candidate URL for the requested quality preset.
pub fn select_candidate_url(req: &DownloadRequest, quality: &str) -> Option<Url> {
    let valid: Vec<(&MediaCandidate, Url)> = req
        .candidates
        .iter()
        .filter_map(|c| {
            let parsed = Url::parse(&c.url).ok().filter(allowed)?;
            Some((c, parsed))
        })
        .collect();

    if !valid.is_empty() {
        let picked = if quality.eq_ignore_ascii_case("balanced") {
            let within_1080 = valid
                .iter()
                .filter(|(c, _)| c.width.is_some_and(|w| w <= 1080))
                .max_by_key(|(c, _)| {
                    (
                        c.width.unwrap_or(0),
                        c.height.unwrap_or(0),
                        c.bitrate.unwrap_or(0),
                    )
                });
            if let Some((_, url)) = within_1080 {
                return Some(url.clone());
            }
            let above_1080 = valid
                .iter()
                .filter(|(c, _)| c.width.is_some_and(|w| w > 1080))
                .min_by_key(|(c, _)| {
                    (
                        c.width.unwrap_or(u32::MAX),
                        c.height.unwrap_or(u32::MAX),
                        c.bitrate.unwrap_or(u64::MAX),
                    )
                });
            above_1080.or_else(|| {
                valid
                    .iter()
                    .max_by_key(|(c, _)| (c.height.unwrap_or(0), c.bitrate.unwrap_or(0)))
            })
        } else {
            valid.iter().max_by_key(|(c, _)| {
                (
                    c.width.unwrap_or(0),
                    c.height.unwrap_or(0),
                    c.bitrate.unwrap_or(0),
                )
            })
        };
        if let Some((_, url)) = picked {
            return Some(url.clone());
        }
    }

    Url::parse(&req.url).ok().filter(allowed)
}

fn is_windows_reserved_name(segment: &str) -> bool {
    let base = segment.split('.').next().unwrap_or(segment).trim();
    let upper = base.to_ascii_uppercase();
    matches!(upper.as_str(), "CON" | "PRN" | "AUX" | "NUL")
        || matches!(
            upper.as_str(),
            "COM1"
                | "COM2"
                | "COM3"
                | "COM4"
                | "COM5"
                | "COM6"
                | "COM7"
                | "COM8"
                | "COM9"
                | "LPT1"
                | "LPT2"
                | "LPT3"
                | "LPT4"
                | "LPT5"
                | "LPT6"
                | "LPT7"
                | "LPT8"
                | "LPT9"
        )
}

fn truncate_utf8_bytes(s: &str, max_bytes: usize) -> &str {
    if s.len() <= max_bytes {
        return s;
    }
    let mut end = max_bytes;
    while end > 0 && !s.is_char_boundary(end) {
        end -= 1;
    }
    &s[..end]
}

/// Sanitizes a single filename component against traversal, forbidden chars, and Windows reserved names.
pub fn sanitize_filename_segment(raw: &str) -> String {
    let mut s: String = raw
        .chars()
        .filter(|&c| {
            !c.is_control()
                && !matches!(c, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*')
        })
        .collect();

    while s.contains("..") {
        s = s.replace("..", "");
    }

    let trimmed = s.trim_matches(|c: char| c == '.' || c.is_whitespace());
    if trimmed.is_empty() {
        return "unknown".to_string();
    }

    let mut out = truncate_utf8_bytes(trimmed, MAX_SEGMENT_BYTES)
        .trim_matches(|c: char| c == '.' || c.is_whitespace())
        .to_string();

    if out.is_empty() {
        return "unknown".to_string();
    }

    if is_windows_reserved_name(&out) {
        let capped = truncate_utf8_bytes(&out, MAX_SEGMENT_BYTES - 1).to_string();
        out = format!("_{capped}");
    }

    out
}

/// Formats a download filename from a template, sanitizing both stem and extension.
pub fn format_filename(template: &str, author: &str, media_id: &str, index: u32, ext: &str) -> String {
    let safe_author = sanitize_filename_segment(author);
    let safe_id = sanitize_filename_segment(media_id);
    let idx = index.to_string();

    let filled = template
        .replace("{author}", &safe_author)
        .replace("{id}", &safe_id)
        .replace("{index}", &idx);

    let stem = sanitize_filename_segment(&filled);
    let clean_ext: String = ext
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .collect::<String>()
        .to_ascii_lowercase();
    let final_ext = if clean_ext.is_empty() {
        "bin".to_string()
    } else {
        clean_ext
    };

    format!("{stem}.{final_ext}")
}

#[allow(dead_code)] // Wired into commands in Task 6
fn collect_files_no_follow(dir: &Path, only_part: bool, out: &mut BTreeSet<PathBuf>) {
    let Ok(meta) = fs::symlink_metadata(dir) else {
        return;
    };
    if meta.file_type().is_symlink() || !meta.is_dir() {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let Ok(entry_meta) = fs::symlink_metadata(&path) else {
            continue;
        };
        let ft = entry_meta.file_type();
        if ft.is_symlink() {
            continue;
        }
        if ft.is_dir() {
            collect_files_no_follow(&path, only_part, out);
        } else if ft.is_file() {
            let include = !only_part
                || path
                    .extension()
                    .is_some_and(|e| e.eq_ignore_ascii_case("part"));
            if include {
                out.insert(path);
            }
        }
    }
}

#[allow(dead_code)] // Wired into commands in Task 6
fn sum_file_bytes(paths: &BTreeSet<PathBuf>) -> u64 {
    paths.iter().fold(0u64, |acc, path| {
        let len = fs::symlink_metadata(path)
            .ok()
            .filter(|m| m.file_type().is_file())
            .map(|m| m.len())
            .unwrap_or(0);
        acc.saturating_add(len)
    })
}

#[allow(dead_code)] // Wired into commands in Task 6
fn delete_regular_files(paths: &BTreeSet<PathBuf>) -> io::Result<u64> {
    let mut freed = 0u64;
    for path in paths {
        let meta = match fs::symlink_metadata(path) {
            Ok(m) => m,
            Err(e) if e.kind() == io::ErrorKind::NotFound => continue,
            Err(e) => return Err(e),
        };
        if meta.file_type().is_symlink() || !meta.file_type().is_file() {
            continue;
        }
        let len = meta.len();
        fs::remove_file(path)?;
        freed = freed.saturating_add(len);
    }
    Ok(freed)
}

fn gather_cache_files_multi(
    app_data_dir: &Path,
    download_dirs: &[PathBuf],
) -> (BTreeSet<PathBuf>, BTreeSet<PathBuf>, BTreeSet<PathBuf>) {
    let mut partials = BTreeSet::new();
    let mut thumbnails = BTreeSet::new();
    let mut retained = BTreeSet::new();

    for download_dir in download_dirs {
        collect_files_no_follow(download_dir, true, &mut partials);
    }
    collect_files_no_follow(&app_data_dir.join("tmp"), true, &mut partials);
    collect_files_no_follow(&app_data_dir.join("thumbnails"), false, &mut thumbnails);
    collect_files_no_follow(&app_data_dir.join("retained_media"), false, &mut retained);

    // Avoid double-counting or deleting retained/thumbnail files if any download_dir overlaps app_data_dir.
    for path in thumbnails.iter().chain(retained.iter()) {
        partials.remove(path);
    }

    (partials, thumbnails, retained)
}

/// Computes sizes of partial downloads across all configured download dirs plus shared thumbnails/retained DM media.
pub fn cache_stats_multi(app_data_dir: &Path, download_dirs: &[PathBuf]) -> CacheStats {
    let (partials, thumbnails, retained) = gather_cache_files_multi(app_data_dir, download_dirs);
    let partial_bytes = sum_file_bytes(&partials);
    let thumbnail_bytes = sum_file_bytes(&thumbnails);
    let retained_media_bytes = sum_file_bytes(&retained);
    let total_bytes = partial_bytes
        .saturating_add(thumbnail_bytes)
        .saturating_add(retained_media_bytes);

    CacheStats {
        partial_bytes,
        thumbnail_bytes,
        retained_media_bytes,
        total_bytes,
    }
}

/// Computes sizes of partial downloads, cached thumbnails, and retained DM media without following symlinks.
#[allow(dead_code)] // Used by unit tests and single-dir callers
pub fn cache_stats(app_data_dir: &Path, download_dir: &Path) -> CacheStats {
    cache_stats_multi(app_data_dir, &[download_dir.to_path_buf()])
}

/// Deletes partial files across all configured download dirs, shared thumbnails, and optionally retained DM media.
/// Never touches settings, downloads index, retained DM index, legacy account files, or WebView cookies.
pub fn clean_app_cache_multi(
    app_data_dir: &Path,
    download_dirs: &[PathBuf],
    include_retained_media: bool,
) -> io::Result<u64> {
    let (partials, thumbnails, retained) = gather_cache_files_multi(app_data_dir, download_dirs);
    let mut freed = 0u64;
    freed = freed.saturating_add(delete_regular_files(&partials)?);
    freed = freed.saturating_add(delete_regular_files(&thumbnails)?);
    if include_retained_media {
        freed = freed.saturating_add(delete_regular_files(&retained)?);
    }
    Ok(freed)
}

/// Deletes partial files, thumbnails, and optionally retained DM media.
/// Never touches settings, downloads index, retained DM index, legacy account files, or WebView cookies.
#[allow(dead_code)] // Used by unit tests and single-dir callers
pub fn clean_app_cache(
    app_data_dir: &Path,
    download_dir: &Path,
    include_retained_media: bool,
) -> io::Result<u64> {
    clean_app_cache_multi(
        app_data_dir,
        &[download_dir.to_path_buf()],
        include_retained_media,
    )
}

fn create_unique_temp_file(
    dir: &Path,
    label: &str,
    suffix: &str,
) -> Result<(PathBuf, fs::File), String> {
    let pid = std::process::id();
    for _ in 0..100u32 {
        let seq = TEMP_FILE_SEQ.fetch_add(1, Ordering::Relaxed);
        let path = dir.join(format!("{label}-{pid}-{seq}{suffix}"));
        match fs::File::create_new(&path) {
            Ok(file) => return Ok((path, file)),
            Err(e) if e.kind() == io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e.to_string()),
        }
    }
    Err("could not allocate unique temp file".into())
}

fn create_unique_part_file(dir: &Path, label: &str) -> Result<(PathBuf, fs::File), String> {
    create_unique_temp_file(dir, label, ".part")
}

fn is_cross_device_error(e: &io::Error) -> bool {
    e.kind() == io::ErrorKind::Unsupported || matches!(e.raw_os_error(), Some(17) | Some(18))
}

fn rename_part_to_unique(part_path: &Path, dir: &Path, stem_and_ext: &str) -> Result<PathBuf, String> {
    static ALLOC_LOCK: OnceLock<Mutex<()>> = OnceLock::new();
    let _guard = ALLOC_LOCK
        .get_or_init(|| Mutex::new(()))
        .lock()
        .map_err(|_| "filename allocator mutex poisoned".to_string())?;

    let (stem, ext) = match stem_and_ext.rsplit_once('.') {
        Some((s, e)) => (s, e),
        None => (stem_and_ext, "bin"),
    };

    let mut staged: Option<(PathBuf, TempFileGuard)> = None;
    for suffix in 0..1000u32 {
        let name = if suffix == 0 {
            format!("{stem}.{ext}")
        } else {
            format!("{stem}-{suffix}.{ext}")
        };
        let path = dir.join(name);
        if !matches!(fs::symlink_metadata(&path), Err(e) if e.kind() == io::ErrorKind::NotFound) {
            continue;
        }
        let source_path = staged
            .as_ref()
            .map(|(p, _)| p.as_path())
            .unwrap_or(part_path);
        match fs::hard_link(source_path, &path) {
            Ok(()) => {
                if let Some((staged_path, mut guard)) = staged.take() {
                    guard.disarm();
                    let _ = fs::remove_file(&staged_path);
                }
                let _ = fs::remove_file(part_path);
                return Ok(path);
            }
            Err(e) if e.kind() == io::ErrorKind::AlreadyExists => continue,
            Err(e) if is_cross_device_error(&e) => match fs::rename(source_path, &path) {
                Ok(()) => {
                    if let Some((_, mut guard)) = staged.take() {
                        guard.disarm();
                    }
                    let _ = fs::remove_file(part_path);
                    return Ok(path);
                }
                Err(rename_err) if staged.is_none() && is_cross_device_error(&rename_err) => {
                    let (staged_path, mut staged_file) =
                        create_unique_part_file(dir, "rocket-move")?;
                    let mut guard = TempFileGuard::new(staged_path.clone());
                    let copy_res = (|| -> io::Result<()> {
                        let mut src = fs::File::open(part_path)?;
                        io::copy(&mut src, &mut staged_file)?;
                        staged_file.flush()?;
                        Ok(())
                    })();
                    drop(staged_file);
                    if let Err(err) = copy_res {
                        return Err(err.to_string());
                    }
                    match fs::hard_link(&staged_path, &path) {
                        Ok(()) => {
                            guard.disarm();
                            let _ = fs::remove_file(&staged_path);
                            let _ = fs::remove_file(part_path);
                            return Ok(path);
                        }
                        Err(link_err) if link_err.kind() == io::ErrorKind::AlreadyExists => {
                            staged = Some((staged_path, guard));
                            continue;
                        }
                        Err(_) => {
                            fs::rename(&staged_path, &path).map_err(|err| err.to_string())?;
                            guard.disarm();
                            let _ = fs::remove_file(part_path);
                            return Ok(path);
                        }
                    }
                }
                Err(rename_err) => return Err(rename_err.to_string()),
            },
            Err(e) => return Err(e.to_string()),
        }
    }
    Err("could not allocate unique filename".into())
}

/// Downloads a retained DM media file via a unique `*.part` temp file and enforces the directory cap.
#[allow(dead_code)] // Wired into commands in Task 6
pub fn download_retained_media(url: &Url, retained_dir: &Path, max_bytes: u64) -> Result<PathBuf, String> {
    if !allowed(url) {
        return Err("URL is not on an allowed CDN host".into());
    }
    fs::create_dir_all(retained_dir).map_err(|e| e.to_string())?;

    let response = http_agent()
        .get(url.as_str())
        .call()
        .map_err(|e| e.to_string())?;
    let ext = extension(response.content_type()).ok_or("unsupported file type")?;

    let (part_path, part_file) = create_unique_part_file(retained_dir, "retained")?;
    let write_result = (|| -> io::Result<()> {
        let mut writer = BufWriter::with_capacity(COPY_BUF_BYTES, part_file);
        let mut body = Read::take(response.into_reader(), MAX_BYTES);
        io::copy(&mut body, &mut writer)?;
        writer.flush()?;
        Ok(())
    })();

    if let Err(e) = write_result {
        let _ = fs::remove_file(&part_path);
        return Err(e.to_string());
    }

    let stamp = now_millis();
    let base_name = format!("retained-{stamp}.{ext}");
    let final_path = match rename_part_to_unique(&part_path, retained_dir, &base_name) {
        Ok(p) => p,
        Err(e) => {
            let _ = fs::remove_file(&part_path);
            return Err(e);
        }
    };

    store::enforce_retained_media_cap(retained_dir, max_bytes).map_err(|e| e.to_string())?;
    Ok(final_path)
}

struct QueuedJob {
    app: AppHandle,
    job_id: String,
    url: Url,
    audio_url: Option<String>,
    dest_dir: PathBuf,
    template: String,
    author: String,
    media_id: String,
    index: u32,
}

struct QueueState {
    jobs: VecDeque<QueuedJob>,
    shutdown: bool,
}

/// Bounded worker pool executing up to `MAX_CONCURRENT_DOWNLOADS` transfers concurrently.
pub struct DownloadManager {
    queue: Arc<(Mutex<QueueState>, Condvar)>,
}

impl Default for DownloadManager {
    fn default() -> Self {
        Self::new()
    }
}

impl Drop for DownloadManager {
    fn drop(&mut self) {
        let (lock, cvar) = &*self.queue;
        if let Ok(mut state) = lock.lock() {
            state.shutdown = true;
            cvar.notify_all();
        }
    }
}

fn resolve_dest_dir(app: &AppHandle, configured: Option<&str>) -> Result<PathBuf, String> {
    configured
        .filter(|s| !s.trim().is_empty())
        .map(PathBuf::from)
        .or_else(|| app.path().download_dir().ok())
        .ok_or_else(|| "could not resolve download directory".to_string())
}

#[allow(dead_code)] // Wired into commands in Task 6
impl DownloadManager {
    pub fn new() -> Self {
        let queue = Arc::new((
            Mutex::new(QueueState {
                jobs: VecDeque::new(),
                shutdown: false,
            }),
            Condvar::new(),
        ));

        for idx in 0..MAX_CONCURRENT_DOWNLOADS {
            let shared = Arc::clone(&queue);
            if let Err(e) = thread::Builder::new()
                .name(format!("rocket-dl-{idx}"))
                .spawn(move || worker_loop(shared))
            {
                eprintln!("failed to spawn download worker {idx}: {e}");
            }
        }

        Self { queue }
    }

    pub fn enqueue(
        &self,
        app: &AppHandle,
        store: &AppStore,
        account_id: u8,
        items: Vec<DownloadRequest>,
    ) -> Result<Vec<String>, String> {
        if items.is_empty() {
            return Ok(Vec::new());
        }

        let effective = {
            let settings = store
                .settings
                .lock()
                .map_err(|_| "settings mutex poisoned".to_string())?;
            store::effective_settings(&settings, account_id)
        };

        let dest_dir = resolve_dest_dir(app, effective.profile.downloads.dir.as_deref())?;
        let template = effective.profile.downloads.filename_template;
        let default_quality = effective.profile.downloads.quality;

        let mut prepared = Vec::with_capacity(items.len());
        for (pos, item) in items.into_iter().enumerate() {
            let quality = item
                .quality_override
                .as_deref()
                .unwrap_or(default_quality.as_str());
            let selected = select_candidate_url(&item, quality)
                .ok_or_else(|| "invalid or disallowed download URL".to_string())?;
            let audio_url = match item.audio_url.as_deref() {
                Some(raw) => Some(validate_audio_url(raw)?.to_string()),
                None => None,
            };
            let now = now_millis();
            let seq = JOB_SEQ.fetch_add(1, Ordering::Relaxed);
            let job_id = format!("dl-{now}-{seq}");
            let author = item.author.unwrap_or_else(|| "unknown".to_string());
            let media_id = item.media_id.unwrap_or_else(|| seq.to_string());
            let index = item.index.unwrap_or(pos as u32);
            let record = DownloadRecord {
                id: job_id.clone(),
                account_id,
                url: selected.to_string(),
                author: author.clone(),
                media_type: item.media_type,
                status: DownloadStatus::Queued,
                file_path: None,
                bytes_total: 0,
                bytes_done: 0,
                error: None,
                created_at: now,
                finished_at: None,
            };
            let job = QueuedJob {
                app: app.clone(),
                job_id,
                url: selected,
                audio_url,
                dest_dir: dest_dir.clone(),
                template: template.clone(),
                author,
                media_id,
                index,
            };
            prepared.push((record, job));
        }

        let mut ids = Vec::with_capacity(prepared.len());
        let mut records_to_emit = Vec::with_capacity(prepared.len());
        let mut jobs_to_push = Vec::with_capacity(prepared.len());
        {
            let mut downloads = store
                .downloads
                .lock()
                .map_err(|_| "downloads mutex poisoned".to_string())?;
            for (record, job) in prepared {
                ids.push(record.id.clone());
                records_to_emit.push(record.clone());
                downloads.push(record);
                jobs_to_push.push(job);
            }
        }

        if let Err(e) = store.save_downloads() {
            if let Ok(mut downloads) = store.downloads.lock() {
                downloads.retain(|r| !ids.contains(&r.id));
            }
            return Err(e.to_string());
        }

        for record in &records_to_emit {
            let _ = app.emit(PROGRESS_EVENT, record);
        }

        if let Err(e) = self.push_jobs(jobs_to_push) {
            if let Ok(mut downloads) = store.downloads.lock() {
                downloads.retain(|r| !ids.contains(&r.id));
            }
            let _ = store.save_downloads();
            return Err(e);
        }
        Ok(ids)
    }

    pub fn retry(&self, app: &AppHandle, store: &AppStore, job_id: &str) -> Result<(), String> {
        let (account_id, url, author, media_id) = {
            let downloads = store
                .downloads
                .lock()
                .map_err(|_| "downloads mutex poisoned".to_string())?;
            let record = downloads
                .iter()
                .find(|r| r.id == job_id)
                .ok_or_else(|| format!("download job not found: {job_id}"))?;
            if matches!(record.status, DownloadStatus::Queued | DownloadStatus::Active) {
                return Err("download job is already in progress".into());
            }
            let url = Url::parse(&record.url)
                .ok()
                .filter(allowed)
                .ok_or_else(|| "invalid or disallowed download URL".to_string())?;
            (
                record.account_id,
                url,
                record.author.clone(),
                record.id.clone(),
            )
        };

        let effective = {
            let settings = store
                .settings
                .lock()
                .map_err(|_| "settings mutex poisoned".to_string())?;
            store::effective_settings(&settings, account_id)
        };
        let dest_dir = resolve_dest_dir(app, effective.profile.downloads.dir.as_deref())?;

        let (prev_record, updated_record) = {
            let mut downloads = store
                .downloads
                .lock()
                .map_err(|_| "downloads mutex poisoned".to_string())?;
            let record = downloads
                .iter_mut()
                .find(|r| r.id == job_id)
                .ok_or_else(|| format!("download job not found: {job_id}"))?;
            if matches!(record.status, DownloadStatus::Queued | DownloadStatus::Active) {
                return Err("download job is already in progress".into());
            }
            let prev = record.clone();
            record.status = DownloadStatus::Queued;
            record.error = None;
            record.file_path = None;
            record.bytes_done = 0;
            record.bytes_total = 0;
            record.finished_at = None;
            (prev, record.clone())
        };

        if let Err(e) = store.save_downloads() {
            if let Ok(mut downloads) = store.downloads.lock() {
                if let Some(record) = downloads.iter_mut().find(|r| r.id == job_id) {
                    *record = prev_record;
                }
            }
            return Err(e.to_string());
        }

        let _ = app.emit(PROGRESS_EVENT, &updated_record);

        if let Err(e) = self.push_jobs(vec![QueuedJob {
            app: app.clone(),
            job_id: job_id.to_string(),
            url,
            audio_url: None,
            dest_dir,
            template: effective.profile.downloads.filename_template,
            author,
            media_id,
            index: 0,
        }]) {
            if let Ok(mut downloads) = store.downloads.lock() {
                if let Some(record) = downloads.iter_mut().find(|r| r.id == job_id) {
                    *record = prev_record;
                }
            }
            let _ = store.save_downloads();
            return Err(e);
        }
        Ok(())
    }

    pub fn delete(
        store: &AppStore,
        job_id: &str,
        delete_file: bool,
        allowed_roots: &[PathBuf],
    ) -> Result<(), String> {
        let file_to_remove = {
            let downloads = store
                .downloads
                .lock()
                .map_err(|_| "downloads mutex poisoned".to_string())?;
            let record = downloads
                .iter()
                .find(|r| r.id == job_id)
                .ok_or_else(|| format!("download job not found: {job_id}"))?;
            if matches!(record.status, DownloadStatus::Queued | DownloadStatus::Active) {
                return Err("cannot delete a download that is queued or active".into());
            }
            if delete_file {
                record.file_path.clone()
            } else {
                None
            }
        };

        if let Some(fp) = file_to_remove {
            remove_file_within_roots(Path::new(&fp), allowed_roots)?;
        }

        let (removed_pos, removed_record) = {
            let mut downloads = store
                .downloads
                .lock()
                .map_err(|_| "downloads mutex poisoned".to_string())?;
            let pos = downloads
                .iter()
                .position(|r| r.id == job_id)
                .ok_or_else(|| format!("download job not found: {job_id}"))?;
            if matches!(
                downloads[pos].status,
                DownloadStatus::Queued | DownloadStatus::Active
            ) {
                return Err("cannot delete a download that is queued or active".into());
            }
            (pos, downloads.remove(pos))
        };

        if let Err(e) = store.save_downloads() {
            if let Ok(mut downloads) = store.downloads.lock() {
                let insert_at = removed_pos.min(downloads.len());
                downloads.insert(insert_at, removed_record);
            }
            return Err(e.to_string());
        }
        Ok(())
    }

    pub fn clear(store: &AppStore, mode: &str) -> Result<(), String> {
        {
            let mut downloads = store
                .downloads
                .lock()
                .map_err(|_| "downloads mutex poisoned".to_string())?;
            match mode {
                "done" => downloads.retain(|r| r.status != DownloadStatus::Done),
                "failed" => downloads.retain(|r| r.status != DownloadStatus::Failed),
                "all" => downloads
                    .retain(|r| matches!(r.status, DownloadStatus::Queued | DownloadStatus::Active)),
                other => return Err(format!("unknown clear mode: {other}")),
            }
        }
        store.save_downloads().map_err(|e| e.to_string())
    }

    pub fn list(store: &AppStore, filter: &DownloadFilter) -> Vec<DownloadRecord> {
        let Ok(downloads) = store.downloads.lock() else {
            return Vec::new();
        };

        let media_type_filter = filter
            .media_type
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_ascii_lowercase);
        let status_filter = filter
            .status
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_ascii_lowercase);
        let query_filter = filter
            .query
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_ascii_lowercase);

        downloads
            .iter()
            .filter(|record| {
                if let Some(acct) = filter.account_id {
                    if record.account_id != acct {
                        return false;
                    }
                }
                if let Some(ref mt) = media_type_filter {
                    if record.media_type.to_ascii_lowercase() != *mt {
                        return false;
                    }
                }
                if let Some(ref st) = status_filter {
                    let record_status = match record.status {
                        DownloadStatus::Queued => "queued",
                        DownloadStatus::Active => "active",
                        DownloadStatus::Done => "done",
                        DownloadStatus::Failed => "failed",
                    };
                    if record_status != st.as_str() {
                        return false;
                    }
                }
                if let Some(ref q) = query_filter {
                    let matched = record.id.to_ascii_lowercase().contains(q)
                        || record.author.to_ascii_lowercase().contains(q)
                        || record.url.to_ascii_lowercase().contains(q)
                        || record
                            .file_path
                            .as_deref()
                            .is_some_and(|p| p.to_ascii_lowercase().contains(q));
                    if !matched {
                        return false;
                    }
                }
                true
            })
            .cloned()
            .collect()
    }

    fn push_jobs(&self, jobs: Vec<QueuedJob>) -> Result<(), String> {
        let (lock, cvar) = &*self.queue;
        let mut state = lock
            .lock()
            .map_err(|_| "download queue mutex poisoned".to_string())?;
        for job in jobs {
            state.jobs.push_back(job);
        }
        cvar.notify_all();
        Ok(())
    }
}

fn remove_file_within_roots(path: &Path, allowed_roots: &[PathBuf]) -> Result<(), String> {
    let meta = match fs::symlink_metadata(path) {
        Ok(m) => m,
        Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(()),
        Err(e) => return Err(e.to_string()),
    };
    if meta.file_type().is_symlink() || !meta.file_type().is_file() {
        return Err("refusing to delete non-regular file".into());
    }
    let canonical_file = fs::canonicalize(path).map_err(|e| e.to_string())?;
    let inside = allowed_roots.iter().any(|root| {
        fs::canonicalize(root)
            .map(|croot| canonical_file.starts_with(&croot))
            .unwrap_or(false)
    });
    if !inside {
        return Err("refusing to delete file outside allowed download directories".into());
    }
    fs::remove_file(&canonical_file).map_err(|e| e.to_string())
}

fn worker_loop(shared: Arc<(Mutex<QueueState>, Condvar)>) {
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
            execute_job(job);
        }
    }
}

fn update_job_record<F>(app: &AppHandle, job_id: &str, persist: bool, update: F)
where
    F: FnOnce(&mut DownloadRecord),
{
    let mut emitted = None;
    if let Some(store) = app.try_state::<AppStore>() {
        if let Ok(mut downloads) = store.downloads.lock() {
            if let Some(record) = downloads.iter_mut().find(|r| r.id == job_id) {
                update(record);
                emitted = Some(record.clone());
            }
        }
        if persist {
            if let Err(e) = store.save_downloads() {
                eprintln!("failed to save downloads store: {e}");
            }
        }
    }
    if let Some(record) = emitted {
        let _ = app.emit(PROGRESS_EVENT, &record);
    }
}

fn execute_job(job: QueuedJob) {
    if let Some(store) = job.app.try_state::<AppStore>() {
        let exists = store
            .downloads
            .lock()
            .map(|list| list.iter().any(|r| r.id == job.job_id))
            .unwrap_or(false);
        if !exists {
            return;
        }
    }

    update_job_record(&job.app, &job.job_id, true, |r| {
        r.status = DownloadStatus::Active;
        r.error = None;
        r.bytes_done = 0;
    });

    let result = match job.audio_url.as_deref() {
        Some(audio_str) => stream_muxed_job_to_disk(&job, audio_str),
        None => stream_job_to_disk(&job),
    };
    match result {
        Ok((final_path, bytes_done, bytes_total)) => {
            let path_str = final_path.to_string_lossy().to_string();
            let finished = now_millis();
            update_job_record(&job.app, &job.job_id, true, |r| {
                r.status = DownloadStatus::Done;
                r.file_path = Some(path_str);
                r.bytes_done = bytes_done;
                r.bytes_total = bytes_total.max(bytes_done);
                r.error = None;
                r.finished_at = Some(finished);
            });
        }
        Err(err) => {
            let finished = now_millis();
            update_job_record(&job.app, &job.job_id, true, |r| {
                r.status = DownloadStatus::Failed;
                r.error = Some(err);
                r.finished_at = Some(finished);
            });
        }
    }
}

fn stream_job_to_disk(job: &QueuedJob) -> Result<(PathBuf, u64, u64), String> {
    fs::create_dir_all(&job.dest_dir).map_err(|e| e.to_string())?;
    let response = http_agent()
        .get(job.url.as_str())
        .call()
        .map_err(|e| e.to_string())?;
    let ext = extension(response.content_type()).ok_or("unsupported file type")?;
    let content_len = response
        .header("content-length")
        .and_then(|v| v.parse::<u64>().ok())
        .unwrap_or(0);

    update_job_record(&job.app, &job.job_id, false, |r| {
        r.bytes_total = content_len;
    });

    let (part_path, part_file) = create_unique_part_file(&job.dest_dir, "rocket-dl")?;
    let copy_result = (|| -> io::Result<u64> {
        let mut writer = BufWriter::with_capacity(COPY_BUF_BYTES, part_file);
        let mut reader = Read::take(response.into_reader(), MAX_BYTES);
        let mut buf = vec![0u8; COPY_BUF_BYTES];
        let mut done = 0u64;
        let mut last_emit = 0u64;

        loop {
            let read = reader.read(&mut buf)?;
            if read == 0 {
                break;
            }
            writer.write_all(&buf[..read])?;
            done = done.saturating_add(read as u64);
            if done.saturating_sub(last_emit) >= PROGRESS_STEP_BYTES {
                last_emit = done;
                update_job_record(&job.app, &job.job_id, false, |r| {
                    r.bytes_done = done;
                    if content_len > 0 {
                        r.bytes_total = content_len;
                    }
                });
            }
        }
        writer.flush()?;
        Ok(done)
    })();

    let bytes_done = match copy_result {
        Ok(n) => n,
        Err(e) => {
            let _ = fs::remove_file(&part_path);
            return Err(e.to_string());
        }
    };

    let base_name = format_filename(&job.template, &job.author, &job.media_id, job.index, ext);
    let final_path = match rename_part_to_unique(&part_path, &job.dest_dir, &base_name) {
        Ok(p) => p,
        Err(e) => {
            let _ = fs::remove_file(&part_path);
            return Err(e);
        }
    };

    Ok((final_path, bytes_done, content_len.max(bytes_done)))
}

fn stream_response_to_file(
    app: &AppHandle,
    job_id: &str,
    response: ureq::Response,
    file: fs::File,
    bytes_offset: u64,
    total_expected: u64,
) -> Result<u64, String> {
    let mut writer = BufWriter::with_capacity(COPY_BUF_BYTES, file);
    let mut reader = Read::take(response.into_reader(), MAX_BYTES);
    let mut buf = vec![0u8; COPY_BUF_BYTES];
    let mut done = 0u64;
    let mut last_emit = 0u64;

    loop {
        let read = reader.read(&mut buf).map_err(|e| e.to_string())?;
        if read == 0 {
            break;
        }
        writer.write_all(&buf[..read]).map_err(|e| e.to_string())?;
        done = done.saturating_add(read as u64);
        if done.saturating_sub(last_emit) >= PROGRESS_STEP_BYTES {
            last_emit = done;
            let combined = bytes_offset.saturating_add(done);
            update_job_record(app, job_id, false, |r| {
                r.bytes_done = combined;
                if total_expected > 0 {
                    r.bytes_total = total_expected.max(combined);
                }
            });
        }
    }
    writer.flush().map_err(|e| e.to_string())?;
    Ok(done)
}

fn stream_muxed_job_to_disk(job: &QueuedJob, audio_str: &str) -> Result<(PathBuf, u64, u64), String> {
    let audio_url = validate_audio_url(audio_str)?;
    if ffmpeg::find_ffmpeg().is_none() {
        return Err("ffmpeg_missing".to_string());
    }

    let app_data_dir = job
        .app
        .try_state::<AppStore>()
        .map(|s| s.data_dir.clone())
        .or_else(|| job.app.path().app_data_dir().ok())
        .ok_or_else(|| "could not resolve app data directory".to_string())?;
    let tmp_dir = app_data_dir.join("tmp");
    fs::create_dir_all(&tmp_dir).map_err(|e| e.to_string())?;
    fs::create_dir_all(&job.dest_dir).map_err(|e| e.to_string())?;

    let video_resp = http_agent()
        .get(job.url.as_str())
        .call()
        .map_err(|e| e.to_string())?;
    if !is_mux_video_mime(video_resp.content_type()) {
        return Err("unsupported file type".to_string());
    }
    let video_len = video_resp
        .header("content-length")
        .and_then(|v| v.parse::<u64>().ok())
        .unwrap_or(0);

    let (v_part, v_file) = create_unique_temp_file(&tmp_dir, "rocket-mux-v", ".part")?;
    let _v_guard = TempFileGuard::new(v_part.clone());
    update_job_record(&job.app, &job.job_id, false, |r| {
        r.bytes_total = video_len;
    });
    let video_done = stream_response_to_file(&job.app, &job.job_id, video_resp, v_file, 0, video_len)?;

    let audio_resp = http_agent()
        .get(audio_url.as_str())
        .call()
        .map_err(|e| e.to_string())?;
    if !is_mux_audio_mime(audio_resp.content_type()) {
        return Err("unsupported audio file type".to_string());
    }
    let audio_len = audio_resp
        .header("content-length")
        .and_then(|v| v.parse::<u64>().ok())
        .unwrap_or(0);
    let total_expected = video_len.max(video_done).saturating_add(audio_len);

    let (a_part, a_file) = create_unique_temp_file(&tmp_dir, "rocket-mux-a", ".audio.part")?;
    let _a_guard = TempFileGuard::new(a_part.clone());
    update_job_record(&job.app, &job.job_id, false, |r| {
        r.bytes_done = video_done;
        r.bytes_total = total_expected;
    });
    let audio_done = stream_response_to_file(
        &job.app,
        &job.job_id,
        audio_resp,
        a_file,
        video_done,
        total_expected,
    )?;

    let (out_part, out_file) = create_unique_temp_file(&tmp_dir, "rocket-mux-out", ".part.mp4")?;
    drop(out_file);
    let mut out_guard = TempFileGuard::new(out_part.clone());

    ffmpeg::mux_video_audio(&v_part, &a_part, &out_part, Duration::from_secs(120))?;

    let base_name = format_filename(&job.template, &job.author, &job.media_id, job.index, "mp4");
    let final_path = rename_part_to_unique(&out_part, &job.dest_dir, &base_name)?;
    out_guard.disarm();

    let bytes_done = video_done.saturating_add(audio_done);
    Ok((final_path, bytes_done, total_expected.max(bytes_done)))
}

#[cfg(test)]
fn create_unique_file(dir: &Path, stamp: u128, ext: &str) -> Result<(String, PathBuf, fs::File), String> {
    for suffix in 0..100u32 {
        let name = if suffix == 0 {
            format!("gridview-{stamp}.{ext}")
        } else {
            format!("gridview-{stamp}-{suffix}.{ext}")
        };
        let path = dir.join(&name);
        match fs::File::create_new(&path) {
            Ok(file) => return Ok((name, path, file)),
            Err(e) if e.kind() == io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e.to_string()),
        }
    }
    Err("could not allocate unique filename".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn request(target: &str) -> Url {
        let mut url = Url::parse("gridview-dl://save").unwrap();
        url.query_pairs_mut().append_pair("url", target);
        url
    }

    #[test]
    fn accepts_instagram_cdn() {
        assert!(media_url(&request("https://scontent.cdninstagram.com/a.jpg?x=1")).is_some());
        assert!(media_url(&request("https://video.xx.fbcdn.net/a.mp4")).is_some());
    }

    #[test]
    fn rejects_other_targets() {
        for target in [
            "http://scontent.cdninstagram.com/a.jpg",
            "https://evil.com/a.jpg",
            "https://cdninstagram.com.evil.com/a.jpg",
            "file:///etc/passwd",
        ] {
            assert!(media_url(&request(target)).is_none(), "{target}");
        }
    }

    #[test]
    fn maps_supported_mime_types() {
        assert_eq!(extension("image/jpeg"), Some("jpg"));
        assert_eq!(extension("IMAGE/JPG"), Some("jpg"));
        assert_eq!(extension("image/webp "), Some("webp"));
        assert_eq!(extension("video/webm"), Some("webm"));
        assert_eq!(extension("text/html"), None);
    }

    #[test]
    fn creates_unique_files_on_collision() {
        let dir = std::env::temp_dir().join(format!(
            "gridview-dl-test-{}",
            SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()
        ));
        fs::create_dir_all(&dir).unwrap();
        let (n1, p1, f1) = create_unique_file(&dir, 12345, "jpg").unwrap();
        drop(f1);
        let (n2, p2, f2) = create_unique_file(&dir, 12345, "jpg").unwrap();
        drop(f2);
        assert_eq!(n1, "gridview-12345.jpg");
        assert_eq!(n2, "gridview-12345-1.jpg");
        assert_ne!(p1, p2);
        let _ = fs::remove_dir_all(&dir);
    }

    fn unique_test_dir(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!(
            "rocket-dl-test-{label}-{}-{nanos}",
            std::process::id()
        ));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn select_candidate_url_respects_highest_and_balanced() {
        let req = DownloadRequest {
            url: "https://scontent.cdninstagram.com/fallback.jpg".into(),
            audio_url: None,
            candidates: vec![
                MediaCandidate {
                    url: "https://scontent.cdninstagram.com/480.jpg".into(),
                    width: Some(480),
                    height: Some(480),
                    bitrate: Some(500_000),
                },
                MediaCandidate {
                    url: "https://scontent.cdninstagram.com/1080.jpg".into(),
                    width: Some(1080),
                    height: Some(1080),
                    bitrate: Some(1_500_000),
                },
                MediaCandidate {
                    url: "https://video.xx.fbcdn.net/2160.jpg".into(),
                    width: Some(2160),
                    height: Some(2160),
                    bitrate: Some(5_000_000),
                },
                MediaCandidate {
                    url: "https://evil.example.com/4096.jpg".into(),
                    width: Some(4096),
                    height: Some(4096),
                    bitrate: Some(9_000_000),
                },
            ],
            author: Some("alice".into()),
            media_id: Some("123".into()),
            index: Some(0),
            media_type: "photo".into(),
            quality_override: None,
        };

        assert_eq!(
            select_candidate_url(&req, "highest").map(|u| u.to_string()),
            Some("https://video.xx.fbcdn.net/2160.jpg".into())
        );
        assert_eq!(
            select_candidate_url(&req, "balanced").map(|u| u.to_string()),
            Some("https://scontent.cdninstagram.com/1080.jpg".into())
        );

        let all_invalid = DownloadRequest {
            url: "https://scontent.cdninstagram.com/fallback.jpg".into(),
            audio_url: None,
            candidates: vec![
                MediaCandidate {
                    url: "http://scontent.cdninstagram.com/insecure.jpg".into(),
                    width: Some(1080),
                    height: Some(1080),
                    bitrate: None,
                },
                MediaCandidate {
                    url: "https://evil.example.com/nope.jpg".into(),
                    width: Some(2160),
                    height: Some(2160),
                    bitrate: None,
                },
            ],
            author: None,
            media_id: None,
            index: None,
            media_type: "photo".into(),
            quality_override: None,
        };
        assert_eq!(
            select_candidate_url(&all_invalid, "highest").map(|u| u.to_string()),
            Some("https://scontent.cdninstagram.com/fallback.jpg".into())
        );

        let no_valid = DownloadRequest {
            url: "https://evil.example.com/bad-fallback.jpg".into(),
            audio_url: None,
            candidates: vec![],
            author: None,
            media_id: None,
            index: None,
            media_type: "photo".into(),
            quality_override: None,
        };
        assert!(select_candidate_url(&no_valid, "balanced").is_none());
    }

    #[test]
    fn format_filename_sanitizes_traversal_and_reserved_names() {
        let name = format_filename(
            "rocket-{author}-{id}-{index}",
            "../CON:bad?",
            "12/34\\NUL",
            2,
            "jpg",
        );
        assert!(!name.contains('/'));
        assert!(!name.contains('\\'));
        assert!(!name.contains(".."));
        assert!(!name.contains(':'));
        assert!(!name.contains('?'));
        assert!(name.ends_with(".jpg"));
        let stem = name.trim_end_matches(".jpg");
        assert!(!matches!(stem.to_ascii_uppercase().as_str(), "CON" | "NUL"));

        let reserved_author = sanitize_filename_segment("con.txt");
        assert_eq!(reserved_author, "_con.txt");
        let reserved_name = format_filename("{author}", "con.txt", "1", 0, "jpg");
        assert!(reserved_name.starts_with("_con.txt"));
        assert!(reserved_name.ends_with(".jpg"));
        assert!(!reserved_name.contains('/'));
        assert!(!reserved_name.contains(".."));
    }

    #[test]
    fn clean_app_cache_preserves_cookies_and_optionally_clears_retained() {
        let app_data = unique_test_dir("cache-app");
        let downloads = unique_test_dir("cache-dl");
        let thumbs = app_data.join("thumbnails");
        let retained = app_data.join("retained_media");
        fs::create_dir_all(&thumbs).unwrap();
        fs::create_dir_all(&retained).unwrap();

        let settings = app_data.join("settings.json");
        let part = downloads.join("foo.part");
        let thumb = thumbs.join("t.jpg");
        let retained_file = retained.join("m.jpg");

        fs::write(&settings, b"{\"ok\":true}").unwrap();
        fs::write(&part, b"12345").unwrap();
        fs::write(&thumb, b"6789").unwrap();
        fs::write(&retained_file, b"abcdefgh").unwrap();

        let before = cache_stats(&app_data, &downloads);
        assert_eq!(before.partial_bytes, 5);
        assert_eq!(before.thumbnail_bytes, 4);
        assert_eq!(before.retained_media_bytes, 8);
        assert_eq!(before.total_bytes, 17);

        let freed_no_retained = clean_app_cache(&app_data, &downloads, false).unwrap();
        assert_eq!(freed_no_retained, 9);
        assert!(!part.exists());
        assert!(!thumb.exists());
        assert!(settings.exists());
        assert!(retained_file.exists());

        let freed_with_retained = clean_app_cache(&app_data, &downloads, true).unwrap();
        assert_eq!(freed_with_retained, 8);
        assert!(!retained_file.exists());
        assert!(settings.exists());

        let after = cache_stats(&app_data, &downloads);
        assert_eq!(after.total_bytes, 0);

        let _ = fs::remove_dir_all(&app_data);
        let _ = fs::remove_dir_all(&downloads);
    }

    #[test]
    fn list_filters_downloads_by_account_type_status_and_query() {
        let dir = unique_test_dir("list-filter");
        let store = crate::store::AppStore::open(dir.clone(), "en");
        {
            let mut list = store.downloads.lock().unwrap();
            list.push(crate::store::DownloadRecord {
                id: "dl-1".into(),
                account_id: 1,
                url: "https://scontent.cdninstagram.com/a.jpg".into(),
                author: "alice".into(),
                media_type: "photo".into(),
                status: crate::store::DownloadStatus::Done,
                file_path: Some("C:/Downloads/alice.jpg".into()),
                bytes_total: 100,
                bytes_done: 100,
                error: None,
                created_at: 1,
                finished_at: Some(2),
            });
            list.push(crate::store::DownloadRecord {
                id: "dl-2".into(),
                account_id: 1,
                url: "https://video.xx.fbcdn.net/b.mp4".into(),
                author: "alice".into(),
                media_type: "video".into(),
                status: crate::store::DownloadStatus::Failed,
                file_path: None,
                bytes_total: 200,
                bytes_done: 50,
                error: Some("timeout".into()),
                created_at: 3,
                finished_at: None,
            });
            list.push(crate::store::DownloadRecord {
                id: "dl-3".into(),
                account_id: 2,
                url: "https://scontent.cdninstagram.com/c.jpg".into(),
                author: "bob".into(),
                media_type: "photo".into(),
                status: crate::store::DownloadStatus::Done,
                file_path: Some("C:/Downloads/bob.jpg".into()),
                bytes_total: 150,
                bytes_done: 150,
                error: None,
                created_at: 4,
                finished_at: Some(5),
            });
        }

        let by_account = DownloadManager::list(
            &store,
            &DownloadFilter {
                account_id: Some(1),
                ..Default::default()
            },
        );
        assert_eq!(by_account.len(), 2);

        let by_type = DownloadManager::list(
            &store,
            &DownloadFilter {
                media_type: Some("video".into()),
                ..Default::default()
            },
        );
        assert_eq!(by_type.len(), 1);
        assert_eq!(by_type[0].id, "dl-2");

        let by_status = DownloadManager::list(
            &store,
            &DownloadFilter {
                status: Some("done".into()),
                ..Default::default()
            },
        );
        assert_eq!(by_status.len(), 2);

        let by_query = DownloadManager::list(
            &store,
            &DownloadFilter {
                query: Some("BOB".into()),
                ..Default::default()
            },
        );
        assert_eq!(by_query.len(), 1);
        assert_eq!(by_query[0].id, "dl-3");

        let combined = DownloadManager::list(
            &store,
            &DownloadFilter {
                account_id: Some(1),
                media_type: Some("photo".into()),
                status: Some("done".into()),
                query: Some("ali".into()),
            },
        );
        assert_eq!(combined.len(), 1);
        assert_eq!(combined[0].id, "dl-1");

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn delete_rejects_queued_or_active_job() {
        let dir = unique_test_dir("delete-guard");
        let store = crate::store::AppStore::open(dir.clone(), "en");
        {
            let mut list = store.downloads.lock().unwrap();
            list.push(crate::store::DownloadRecord {
                id: "dl-queued".into(),
                status: crate::store::DownloadStatus::Queued,
                ..Default::default()
            });
            list.push(crate::store::DownloadRecord {
                id: "dl-active".into(),
                status: crate::store::DownloadStatus::Active,
                ..Default::default()
            });
            list.push(crate::store::DownloadRecord {
                id: "dl-done".into(),
                status: crate::store::DownloadStatus::Done,
                ..Default::default()
            });
        }

        assert!(DownloadManager::delete(&store, "dl-queued", false, &[]).is_err());
        assert!(DownloadManager::delete(&store, "dl-active", false, &[]).is_err());
        assert_eq!(store.downloads.lock().unwrap().len(), 3);

        DownloadManager::delete(&store, "dl-done", false, &[]).unwrap();
        let remaining: Vec<String> = store
            .downloads
            .lock()
            .unwrap()
            .iter()
            .map(|r| r.id.clone())
            .collect();
        assert_eq!(remaining, vec!["dl-queued", "dl-active"]);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn rename_part_to_unique_skips_existing_target() {
        let dir = unique_test_dir("atomic-rename");
        let existing = dir.join("sample.jpg");
        let part = dir.join("sample.part");
        fs::write(&existing, b"original").unwrap();
        fs::write(&part, b"replacement").unwrap();

        let placed = rename_part_to_unique(&part, &dir, "sample.jpg").unwrap();
        assert_eq!(placed, dir.join("sample-1.jpg"));
        assert_eq!(fs::read(&existing).unwrap(), b"original");
        assert_eq!(fs::read(&placed).unwrap(), b"replacement");
        assert!(!part.exists());

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn download_request_audio_url_defaults_none_and_rejects_non_cdn() {
        let json = r#"{
            "url": "https://scontent.cdninstagram.com/video.mp4",
            "mediaType": "video"
        }"#;
        let req: DownloadRequest = serde_json::from_str(json).unwrap();
        assert_eq!(req.audio_url, None);

        let with_valid_audio = r#"{
            "url": "https://scontent.cdninstagram.com/video.mp4",
            "audioUrl": "https://video.xx.fbcdn.net/audio.mp4",
            "mediaType": "video"
        }"#;
        let req_valid: DownloadRequest = serde_json::from_str(with_valid_audio).unwrap();
        assert_eq!(
            req_valid.audio_url.as_deref(),
            Some("https://video.xx.fbcdn.net/audio.mp4")
        );
        assert!(validate_audio_url(req_valid.audio_url.as_deref().unwrap()).is_ok());

        for bad in [
            "http://scontent.cdninstagram.com/audio.mp4",
            "https://evil.com/audio.mp4",
            "https://fbcdn.net.evil.com/audio.mp4",
            "file:///etc/passwd",
            "",
        ] {
            assert!(validate_audio_url(bad).is_err(), "expected rejection for {bad}");
        }
    }
}
