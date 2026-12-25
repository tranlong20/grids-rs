//! Saves a photo or video from Instagram's CDN into ~/Downloads.

use std::{
    fs,
    io::{self, BufWriter, Read},
    path::Path,
    sync::OnceLock,
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Manager, Url};

const MAX_BYTES: u64 = 500 * 1024 * 1024;
const COPY_BUF_BYTES: usize = 64 * 1024;

/// Shared TLS/HTTP agent so repeated downloads reuse connection pools instead of reallocating.
fn http_agent() -> &'static ureq::Agent {
    static AGENT: OnceLock<ureq::Agent> = OnceLock::new();
    AGENT.get_or_init(|| ureq::AgentBuilder::new().redirects(0).build())
}

/// Only Instagram/Facebook CDN files may be fetched: the request comes from a web page.
fn allowed(url: &Url) -> bool {
    url.scheme() == "https"
        && url.host_str().is_some_and(|h| {
            h.ends_with(".cdninstagram.com") || h.ends_with(".fbcdn.net")
        })
}

fn media_url(request: &Url) -> Option<Url> {
    let (_, value) = request.query_pairs().find(|(k, _)| k == "url")?;
    Url::parse(&value).ok().filter(allowed)
}

fn extension(content_type: &str) -> Option<&'static str> {
    match content_type {
        "image/jpeg" => Some("jpg"),
        "image/png" => Some("png"),
        "image/webp" => Some("webp"),
        "video/mp4" => Some("mp4"),
        _ => None,
    }
}

fn fetch(url: &Url, dir: &Path) -> Result<String, String> {
    let response = http_agent().get(url.as_str()).call().map_err(|e| e.to_string())?;
    let ext = extension(response.content_type()).ok_or("unsupported file type")?;
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|e| e.to_string())?
        .as_millis();
    let name = format!("gridview-{stamp}.{ext}");
    let file = fs::File::create_new(dir.join(&name)).map_err(|e| e.to_string())?;
    let mut writer = BufWriter::with_capacity(COPY_BUF_BYTES, file);
    let mut body = Read::take(response.into_reader(), MAX_BYTES);
    io::copy(&mut body, &mut writer).map_err(|e| e.to_string())?;
    Ok(name)
}

pub fn start(app: AppHandle, request: Url) {
    std::thread::spawn(move || {
        let result = match (media_url(&request), app.path().download_dir()) {
            (Some(url), Ok(dir)) => fetch(&url, &dir),
            _ => Err("invalid download request".into()),
        };
        let message = match result {
            Ok(name) => format!("Đã lưu {name} vào Downloads"),
            Err(e) => {
                eprintln!("download failed: {e}");
                "Không tải được file này".to_string()
            }
        };
        let Ok(text) = serde_json::to_string(&message) else { return };
        let script = format!("window.__gridview?.toast({text})");
        for window in app.webview_windows().into_values() {
            if window.is_focused().unwrap_or(false) {
                let _ = window.eval(&script);
            }
        }
    });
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
}
