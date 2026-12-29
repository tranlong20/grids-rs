# Rocket for Desktop — Phase 2a Implementation Plan

**Scope (User-decided `1a 2a 3a`)**:
1. **`ffmpeg` via system `PATH`** for split-track / DASH MSE video+audio muxing (zero bundle bloat).
2. **`Watch Profile` in-app watcher** (runs while app is open using existing logged-in WebView sessions; zero headless cookie extraction).
3. **Full Profile API pagination** for `Save all posts` (conservative pacing, batch cap, Pause/Resume/Cancel, 429/checkpoint auto-pause).
*(Call Recording native `ScreenCaptureKit` / WASAPI is reserved for Phase 2b.)*

## Tasks
1. **Task P2-1**: `src-tauri/src/ffmpeg.rs` (PATH detection, version parsing, safe `Command::arg` muxing, timeout, temp cleanup), `DownloadRequest.audio_url`, `check_ffmpeg` command (30s timeout, zero shell strings), unit tests.
2. **Task P2-2**: `src-tauri/src/watch.rs` + `store.rs` (`watch_profiles.json` atomic persistence, `seen_ids` cap 500, interval `10..=1440` mins, in-app 60s ticker emitting `rocket://watch-check`), commands `list_watch_profiles`, `upsert_watch_profile`, `delete_watch_profile`, `trigger_watch_check` (`local-ui`) & `watch_report_items` (`instagram-remote`, strict account ownership check), unit tests.
3. **Task P2-3**: `05-stealth-net.js` DASH manifest/audio parser + `16-phase2-features.js` (Full Profile API pagination engine with Pause/Resume/Cancel + `rocket://watch-check` runner) + `08-menus.js`/`10-viewer.js`/`11-profile-tools.js` integration + `tests/phase2.test.mjs`.
4. **Task P2-4**: `ui/settings.html` (`ffmpeg` status + `Recheck` + install hint), `ui/downloads.html` (`Watch Profiles` tab CRUD + `Check now` + live `rocket://watch-updated`), full verification (`node --test`, `cargo test -D warnings`, `cargo build -D warnings`, command parity, security scan).
