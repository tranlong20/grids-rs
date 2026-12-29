# Rocket for Desktop (`grids-rs-main`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade `grids-rs-main` (GridView v0.2.0) in-place into a Rocket for Instagram desktop client targeting macOS (`aarch64` + `x86_64`) and compiling/testing cleanly on Windows (WebView2), with frosted-glass Light/Dark/OLED UI, Rocket Orange accent, EN/VI i18n, bundled `Inter`/`JetBrains Mono` fallbacks, modular injected overlay (incl. DM stealth), dedicated local Settings/Tab Bar/Downloads/Retained-DMs windows, and `#[tauri::command]` IPC.

**Architecture:** Hybrid Modular Tauri v2 with zero npm/React/Vite. Rust (`src-tauri/src/`) handles atomic JSON persistence, bounded downloads, native OS dialogs, per-OS badge/menu/UA behavior, and strictly validated commands split across `local-ui.json` and `instagram-remote.json` capabilities. `src-tauri/build.rs` concatenates `src-tauri/overlay/*.js` + shared `ui/css/tokens.css` and `ui/js/i18n.js` into `OUT_DIR/inject.js`, injected into both `account-{1..9}` and `dm-{1..9}`, while `ui/settings.html` and `ui/downloads.html` run as local Tauri utility windows.

**Tech Stack:** Rust (`edition = "2021"`, `rustc 1.100.0`), Tauri v2 (`tauri 2.13.x`, `wry 0.58.x`, `tauri-plugin-notification`, `tauri-plugin-dialog`), `serde`/`serde_json`, `ureq 2`, `url 2`, vanilla HTML/CSS/JS, `node --test` (`node v24.18.0` for JS unit tests), GitHub Actions.

**Spec:** [2026-12-29-rocket-gui-design.md](../specs/2026-12-29-rocket-gui-design.md)

## Global Constraints

- **Zero npm/React/Vite/`node_modules`**: pure Rust + vanilla HTML/CSS/JS only.
- **Session continuity (in-place upgrade)**: keep `identifier = "com.tranlong20.gridview"` in `tauri.conf.json` and exact 16-byte `store_id` layout in `src-tauri/src/main.rs:213-217` (`*b"gridview-acct-00"` with raw non-ASCII byte `id[15] = n`, NOT ASCII `'1'..'9'`).
- **No custom URI schemes / no sync window creation in `on_navigation`**: all JS→Rust calls use `#[tauri::command]` + async dispatch.
- **Capability isolation**: `save_settings_state`, `export_settings`, `import_settings`, `pick_download_dir`, `clean_cache`, `wipe_webview_data`, `list_downloads`, `retry_download`, `delete_download`, `clear_downloads`, `list_retained_dms`, `delete_retained_dm`, `clear_retained_dms`, `reveal_in_folder`, `export_diagnostics` live **strictly** in `capabilities/local-ui.json`, never in `capabilities/instagram-remote.json`. No raw filesystem paths accepted from JS for dialogs.
- **Defaults**: `theme = "oled"`, `accent = "#F99131"`, `dmRetainDeleted = false` (opt-in, 500 MB cap on `retained_media/`), `tabBar.visible = ["home","explore","reels","messages","notifications","saved","profile"]`, `tabBar.hidden = ["places"]`, `accounts` and `create` pinned outside editor.
- **Scope scoping**: `language` is global; `appearance`, `tabBar`, `downloads.dir`, `stealth.*Exclude`, `profileTools.statSpoofs` are profile-scoped; `discreetMode`, `autoScroll`, `layout`, `tileSize` are per-account (`accountState[id]`); shared utility windows inherit theme/font/accent from the `account_id` that opened them.
- **Phase 1 boundaries**: `Save all posts` queues DOM-loaded posts only; `Clean cache` clears app-managed files only; no Call Recording, Watch Profile daemon, `ffmpeg`, or iOS-only features.
- **Graceful degradation**: `shellMode === 'none'` (login/2FA/challenge pages) stays untouched; missing IG DOM selectors never block scrolling or clicking; no external telemetry or uploads.
- **Shortcut tokens**: `{mod}` renders `⌘` on macOS and `Ctrl+` on Windows; `{alt}` renders `⌥` / `Alt+`.

## Review Focus

1. **`store_id` byte layout drift**: accidentally rewriting `id[15] = n` as `b'0' + n` logs every user out across upgrades — pinned by unit test in Task 3.
2. **Path traversal / unsafe filenames**: `../`, absolute paths, colons/slashes, or Windows reserved names (`CON`, `NUL`) in `reveal_in_folder` or `filenameTemplate` — pinned by unit tests in Tasks 4 & 5.
3. **Corrupt or outdated JSON persistence files**: truncated/malformed `settings.json`, `downloads.json`, or `retained_dms.json` must never panic on startup — pinned by fallback/migration tests in Task 3.
4. **`retained_media/` cap overflow**: burst DM media receipt exceeding 500 MB must evict oldest files inside `retained_media/` only and never touch files outside it — pinned by eviction test in Task 3.
5. **Malformed `tabBar` config**: duplicate IDs, unknown IDs, or `accounts`/`create` placed into `hidden` must sanitize back to valid unique sets with pinned controls intact — pinned by sanitizer test in Task 9 (and echoed in Task 7).

---

### File Structure

- **Config / CI / Assets**: `.github/workflows/build.yml`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `src-tauri/build.rs`, `src-tauri/capabilities/local-ui.json`, `src-tauri/capabilities/instagram-remote.json`, `src-tauri/icons/{32x32,128x128,128x128@2x,512x512@2x}.png`, `src-tauri/icons/icon.ico`, `src-tauri/icons/icon.icns`, `ui/fonts/{Inter-Variable.woff2,JetBrainsMono-Variable.woff2}`
- **Local UI (`ui/`)**: `index.html`, `settings.html`, `downloads.html`, `css/tokens.css`, `css/app.css`, `js/i18n.js`, `js/settings.js`, `js/downloads.js`
- **Rust (`src-tauri/src/`)**: `main.rs`, `store.rs`, `platform.rs`, `notify.rs`, `download.rs`, `commands.rs`
- **Injected Overlay (`src-tauri/overlay/`)**: `00-header.js`, `02-tokens.css.js`, `03-icons.js`, `04-ipc.js`, `05-stealth-net.js`, `06-settings-sync.js`, `07-utils.js`, `08-menus.js`, `09-feed-grid.js`, `10-viewer.js`, `11-profile-tools.js`, `12-reels-stories.js`, `13-dm-stealth.js`, `14-topbar-tabs.js`, `15-discreet.js`, `99-bootstrap.js`
- **JS Tests (`tests/`)**: `i18n.test.mjs`, `utils.test.mjs`, `tabbar.test.mjs`, `stealth.test.mjs`

---

### Task 1: Baseline Git Snapshot, Icons, Cargo/Tauri Config, Capabilities & Overlay Bundler

**Files:**
- Modify: `src-tauri/Cargo.toml`
- Modify: `src-tauri/tauri.conf.json`
- Modify: `src-tauri/build.rs`
- Create: `src-tauri/capabilities/local-ui.json`
- Create: `src-tauri/capabilities/instagram-remote.json`
- Create: `src-tauri/icons/icon.ico`, `src-tauri/icons/icon.icns` (and update Rocket-styled PNG icons)

**Interfaces:**
- Produces: `OUT_DIR/inject.js` bundled from `src-tauri/overlay/*.js` (sorted lexicographically) with embedded `ROCKET_TOKENS_CSS` (from `ui/css/tokens.css`) and `ROCKET_I18N_JS` (from `ui/js/i18n.js`); ACL `allow-*` permissions for all commands listed in Task 6.

- [ ] **Step 1: Initialize git baseline (safety snapshot)**

Run in `C:\Users\Admin\Downloads\grids-rs-main\grids-rs-main`:
```powershell
git init; git add -A; git commit -m "chore: baseline GridView v0.2.0 before Rocket upgrade"
```
Expected: clean git commit created on baseline repo.

- [ ] **Step 2: Generate Rocket-styled icons incl. `icon.ico` and `icon.icns`**

Generate Rocket orange (`#F99131` planet + white diagonal rocket silhouette) PNGs at 32/128/256/512/1024px plus multi-size Windows `src-tauri/icons/icon.ico` (16/32/48/256) and macOS `src-tauri/icons/icon.icns`. Keep filenames matching `tauri.conf.json`. Verify with `Get-Item src-tauri/icons/*`.

- [ ] **Step 3: Update `src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json`**

In `Cargo.toml`: keep `name = "gridview"`; enable `tauri = { version = "2", features = ["protocol-asset", "image-png", "image-ico"] }`, add `tauri-plugin-dialog = "2"`, keep `tauri-plugin-notification = "2"`, `serde`, `serde_json`, `ureq = "2"`, `url = "2"`. Keep `tauri-build = { version = "2" }`.
In `tauri.conf.json`:
- Keep `"identifier": "com.tranlong20.gridview"`.
- Update `"productName": "Rocket for Instagram"`, `"version": "0.3.0"`.
- Set `"app": { "withGlobalTauri": true, "windows": [], "security": { "csp": null, "assetProtocol": { "enable": true, "scope": ["$DOWNLOAD/**", "$APPDATA/retained_media/**"] } } }`.
- Set `"bundle": { "active": true, "targets": "all", "icon": ["icons/32x32.png", "icons/128x128.png", "icons/128x128@2x.png", "icons/icon.ico", "icons/icon.icns"], "macOS": { "minimumSystemVersion": "14.0", "signingIdentity": "-" } }` (CI overrides `--target` / `--bundles` per OS so macOS emits `dmg,app` and Windows emits `nsis,msi`).

- [ ] **Step 4: Write `src-tauri/build.rs` with overlay bundler + `AppManifest`**

Implement deterministic build script that:
1. Reads `../ui/css/tokens.css` and `../ui/js/i18n.js` (emits `cargo:rerun-if-changed`), escapes both as JSON strings via minimal Rust escaper (no build-dep serde needed), and prepends `const __ROCKET_TOKENS_CSS = ...;` and `const __ROCKET_I18N_SRC = ...;`.
2. Concatenates every `overlay/*.js` in sorted filename order into `env!("OUT_DIR")/inject.js` (emits `cargo:rerun-if-changed` per file + `overlay/` dir). If `overlay/` is empty during Task 1, emits a minimal comment placeholder so `include_str!` compiles.
3. Calls `tauri_build::try_build(tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(&[...])))` listing every command from Task 6 (exact names listed in Task 6 Interfaces).

- [ ] **Step 5: Create `capabilities/local-ui.json` and `capabilities/instagram-remote.json`**

- `local-ui.json`: `"windows": ["settings", "downloads"]`, `"permissions": ["core:default", "dialog:default", "allow-get-settings", "allow-save-settings-state", "allow-open-utility-window", "allow-list-downloads", "allow-retry-download", "allow-delete-download", "allow-clear-downloads", "allow-reveal-in-folder", "allow-pick-download-dir", "allow-get-cache-stats", "allow-clean-cache", "allow-wipe-webview-data", "allow-list-retained-dms", "allow-delete-retained-dm", "allow-clear-retained-dms", "allow-export-settings", "allow-import-settings", "allow-export-diagnostics", "allow-get-platform-info"]`.
- `instagram-remote.json`: `"windows": ["account-*", "dm-*"]`, `"remote": { "urls": ["https://www.instagram.com/*", "https://*.instagram.com/*"] }`, `"permissions": ["allow-get-settings", "allow-set-account-quick-state", "allow-enqueue-downloads", "allow-retain-dm-message", "allow-open-utility-window", "allow-open-dm-drawer", "allow-account-action", "allow-set-account-username", "allow-get-platform-info"]`. (Zero `fs`, `shell`, `dialog`, settings-write, or wipe commands exposed to IG.)

- [ ] **Step 6: Verify config parses and commit**

Run: `node -e "for (const f of ['src-tauri/tauri.conf.json','src-tauri/capabilities/local-ui.json','src-tauri/capabilities/instagram-remote.json']) JSON.parse(require('fs').readFileSync(f,'utf8')); console.log('JSON OK')"`
Expected: `JSON OK`.
Commit: `git add -A && git commit -m "chore: configure Tauri v2 capabilities, icons, and overlay bundler"`

---

### Task 2: Bundled Fonts, Shared Rocket CSS Tokens & EN/VI `i18n.js`

**Files:**
- Create: `ui/fonts/Inter-Variable.woff2`, `ui/fonts/JetBrainsMono-Variable.woff2` (official SIL OFL releases + `OFL.txt` attribution)
- Create: `ui/css/tokens.css`
- Create: `ui/js/i18n.js`
- Create: `tests/i18n.test.mjs`

**Interfaces:**
- Produces: CSS variables (`--rk-bg`, `--rk-surface`, `--rk-surface-raised`, `--rk-ink`, `--rk-ink-2`, `--rk-muted`, `--rk-line`, `--rk-glass`, `--rk-glass-strong`, `--rk-accent`, `--rk-accent-hover`, `--rk-accent-soft`, `--rk-danger`, `--rk-info`, `--rk-ig-grad`, `--rk-font-sans`, `--rk-font-mono`, `--rk-ease`, `--rk-scale`) for `[data-theme="light"]`, `[data-theme="dark"]`, `[data-theme="oled"]`, `@media (prefers-reduced-transparency: reduce)`, `@media (prefers-reduced-motion: reduce)`.
- Produces: `window.RocketI18n` (and ESM/CJS-friendly export for `node --test`) exposing `{ DICT, t(lang, key, vars), formatShortcut(pattern, platform) }`.

- [ ] **Step 1: Write failing test `tests/i18n.test.mjs`**

Assert:
1. Every key in `DICT.en` exists in `DICT.vi` and vice versa (non-empty strings).
2. `t('vi', 'menu.save')` returns Vietnamese string; `t('en', 'menu.save')` returns `'Save'`.
3. `t('en', 'missing.key')` falls back to `'missing.key'`.
4. `formatShortcut('{mod}Shift+D', { modKey: '⌘', altKey: '⌥' }) === '⌘Shift+D'` and for Windows `{ modKey: 'Ctrl+', altKey: 'Alt+' }` equals `'Ctrl+Shift+D'`.
5. `t('vi', 'toast.saved_count', { count: 5 })` interpolates `{count}` cleanly.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/i18n.test.mjs`
Expected: FAIL (`Cannot find module .../ui/js/i18n.js`).

- [ ] **Step 3: Bundle fonts and author `ui/css/tokens.css` & `ui/js/i18n.js`**

- Place official SIL OFL variable `.woff2` files into `ui/fonts/`.
- `ui/css/tokens.css`: exact color/radius/shadow/blur/typography tokens from spec Section 6.1–6.2 (`Light`, `Dark`, `OLED #000`, Rocket Orange `#F99131`/`#f47b20`, IG gradient, `Inter`/`JetBrains Mono` `@font-face` rules pointing to `../fonts/*.woff2`, `calc(13.5px * var(--rk-scale, 1))` base).
- `ui/js/i18n.js`: complete EN + VI dictionaries covering: menus (`Save`, `Save all`, `Copy media URL`, `Repost`, `Copy caption`, `Open in Viewer`, `Auto-scroll`, `Picture-in-Picture`, `Mark as seen`, `Exclude user from stealth`, `View Image`, `Save all posts`, `Copy to Clipboard`, `Settings`), top bar tabs, Settings sections 1–8, Tab Bar Editor (`Restore defaults`, `Hidden`, drag hint), Downloads Manager & Retained DMs tabs, toasts, confirmations (`Like confirm`, `Group share confirm`, `Wipe WebView data`), and error states. Works both in browser global (`window.RocketI18n`) and Node (`export`/`module.exports` or safe wrapper).

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/i18n.test.mjs`
Expected: PASS (all 5 assertions green).

- [ ] **Step 5: Commit**

```powershell
git add ui/fonts ui/css/tokens.css ui/js/i18n.js tests/i18n.test.mjs
git commit -m "feat: add Rocket design tokens, bundled fonts, and EN/VI i18n"
```

---

### Task 3: Atomic JSON Persistence & Legacy Migration (`src-tauri/src/store.rs`)

**Files:**
- Create: `src-tauri/src/store.rs`
- Test: inline `#[cfg(test)] mod tests` in `src-tauri/src/store.rs`

**Interfaces:**
- Produces:
  - `pub const MAX_ACCOUNTS: u8 = 9;`
  - `pub const RETAINED_MEDIA_MAX_BYTES: u64 = 500 * 1024 * 1024;`
  - `pub const RETAINED_MSGS_PER_ACCOUNT: usize = 1000;`
  - `pub fn store_id(n: u8) -> [u8; 16]` (`*b"gridview-acct-00"` with raw `id[15] = n` — moved/shared cleanly from `main.rs`)
  - Structs (`Serialize, Deserialize, Clone, Debug, PartialEq`): `SettingsStore`, `ProfileSettings`, `AppearanceSettings`, `TabBarSettings`, `FeedSettings`, `ReelsSettings`, `StoriesSettings`, `StealthSettings`, `ProfileToolsSettings`, `DownloadSettings`, `AccountQuickState`, `EffectiveSettings`, `DownloadRecord`, `DownloadStatus`, `RetainedDmRecord`
  - `pub fn default_settings(os_lang: &str) -> SettingsStore` (`dmRetainDeleted = false`, `theme = "oled"`, `accent = "#F99131"`, `tabBar.hidden = ["places"]`)
  - `pub fn effective_settings(store: &SettingsStore, account_id: u8) -> EffectiveSettings`
  - `pub fn load_json_or_default<T: DeserializeOwned + Default>(path: &Path) -> (T, bool)` (returns `(val, recovered_from_corrupt)` and renames corrupt file to `*.corrupt.<ms>` instead of panicking)
  - `pub fn write_json_atomic<T: Serialize>(path: &Path, value: &T) -> io::Result<()>` (`*.tmp` + `sync_all` + `rename`)
  - `pub fn enforce_retained_media_cap(dir: &Path, max_bytes: u64) -> io::Result<u64>` (deletes oldest files inside `dir` only; returns bytes evicted)
  - `pub fn push_retained_dm(records: &mut Vec<RetainedDmRecord>, record: RetainedDmRecord, max_per_account: usize)`
  - `pub fn sanitize_settings(mut s: SettingsStore) -> SettingsStore` (guarantees `"default"` profile exists, valid hex accent, font scale clamped `90..=125`, `doomscrollLimit` >= 1, unique tab IDs with `accounts`/`create` excluded from editable lists)
  - `pub struct AppStore` (holds `Mutex<SettingsStore>`, `Mutex<Vec<DownloadRecord>>`, `Mutex<Vec<RetainedDmRecord>>`, `data_dir: PathBuf`)

- [ ] **Step 1: Write failing unit tests in `src-tauri/src/store.rs`**

Tests:
1. `store_id_preserves_legacy_raw_byte_layout`: asserts `store_id(1)` equals `*b"gridview-acct-0\x01"` and `store_id(9)[15] == 9u8` (NOT `b'9'`).
2. `defaults_match_spec`: `dmRetainDeleted == false`, `theme == "oled"`, `accent == "#F99131"`, `tabBar.hidden == ["places"]`, `layout == "square"`, `tileSize == 260`.
3. `effective_settings_merges_global_profile_and_account_state`: changing `accountState[2].discreetMode` does not mutate `accountState[1]` even when both map to `"default"`.
4. `atomic_write_and_corrupt_json_recovery`: writing malformed JSON triggers backup rename `*.corrupt.*` and returns default without panic.
5. `retained_media_cap_evicts_oldest_only`: creates 3 temp files with distinct mtimes inside `retained_media/` and 1 sibling file outside `retained_media/`; capping to 2 files deletes the oldest inside `retained_media/` and leaves the sibling untouched.
6. `push_retained_dm_caps_per_account`: pushing 1,005 records for account 1 leaves 1,000 newest for account 1 without dropping account 2's records.

- [ ] **Step 2: Run tests to verify failure**

Run: `cargo test --manifest-path src-tauri/Cargo.toml store::tests`
Expected: FAIL (module not yet wired/implemented).

- [ ] **Step 3: Implement `src-tauri/src/store.rs` and declare `mod store;` in `main.rs`**

Implement all structs, serde `#[serde(default)]` attributes for forward/backward schema compatibility, atomic write helper, legacy migration stub reading `accounts.txt` & `account-{n}.txt` untouched, and `sanitize_settings`.

- [ ] **Step 4: Run tests to verify pass**

Run: `cargo test --manifest-path src-tauri/Cargo.toml store::tests`
Expected: PASS (6/6).

- [ ] **Step 5: Commit**

```powershell
git add src-tauri/src/store.rs src-tauri/src/main.rs
git commit -m "feat: add atomic JSON store, settings scoping, and legacy store_id guard"
```

---

### Task 4: Cross-Platform Helpers (`platform.rs`) & Notification Badge (`notify.rs`)

**Files:**
- Create: `src-tauri/src/platform.rs`
- Modify: `src-tauri/src/notify.rs`

**Interfaces:**
- Produces in `platform.rs`:
  - `pub struct PlatformInfo { pub os: &'static str, pub arch: &'static str, pub mod_key: &'static str, pub alt_key: &'static str, pub app_version: &'static str }`
  - `pub fn platform_info() -> PlatformInfo` (`macos`→`⌘`/`⌥`, `windows`→`Ctrl+`/`Alt+`)
  - `pub fn desktop_user_agent() -> Option<&'static str>` (`Some(SAFARI_18_MAC)` on macOS, `None` on Windows so Chromium WebView2 sends native Chrome UA)
  - `pub fn mobile_user_agent() -> Option<&'static str>` (`Some(IPHONE_SAFARI_18)` on macOS, `Some(ANDROID_CHROME_MOBILE)` or `None` on Windows)
  - `pub fn should_set_global_menu() -> bool` (`true` on macOS, `false` on Windows)
  - `pub fn validate_reveal_path(candidate: &Path, allowed_roots: &[PathBuf]) -> Result<PathBuf, String>` (canonicalizes both; rejects traversal or paths outside `allowed_roots`)
  - `pub fn reveal_in_folder(path: &Path) -> Result<(), String>` (macOS `open -R`, Windows `explorer /select,`)
  - `pub fn build_macos_menu(app: &AppHandle, lang: &str) -> tauri::Result<Menu<Wry>>` (EN/VI labels for Rocket, Edit, View, Layout, Accounts, Help + Settings/Downloads items)
  - `pub fn apply_window_badge(window: &WebviewWindow<Wry>, count: u32)` (`#[cfg(target_os = "macos")]` calls `set_badge_count`; `#[cfg(target_os = "windows")]` renders 16×16 RGBA circle badge with count via `set_overlay_icon` using `tauri::image::Image::new_owned`, or `None` when `count == 0`).

- [ ] **Step 1: Write failing unit tests in `platform.rs` and update `notify.rs` tests**

Tests in `platform.rs`:
1. `validate_reveal_path_accepts_child_and_rejects_traversal`: rejects `../../etc/passwd` and sibling dirs; accepts normalized child file inside temp allowed root.
2. `platform_info_returns_os_tokens`: checks non-empty `mod_key`/`alt_key` matching target OS.
3. `badge_rgba_renders_non_empty_circle` (Windows helper test compiled cross-platform so macOS CI also validates it).

- [ ] **Step 2: Run tests to verify failure**

Run: `cargo test --manifest-path src-tauri/Cargo.toml platform::tests`
Expected: FAIL.

- [ ] **Step 3: Implement `src-tauri/src/platform.rs` and update `src-tauri/src/notify.rs`**

In `notify.rs`: replace direct `set_badge_count` call (`notify.rs:43`) with `crate::platform::apply_window_badge(&badge_target, count)`; localize notification body via `SettingsStore.language` (`en` vs `vi`).

- [ ] **Step 4: Run tests to verify pass**

Run: `cargo test --manifest-path src-tauri/Cargo.toml platform::tests notify::tests`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src-tauri/src/platform.rs src-tauri/src/notify.rs src-tauri/src/main.rs
git commit -m "feat: add cross-platform UA, menu, reveal-path guard, and Windows overlay badge"
```

---

### Task 5: Concurrent Download Queue, Quality Picker & Cache Manager (`src-tauri/src/download.rs`)

**Files:**
- Modify: `src-tauri/src/download.rs`

**Interfaces:**
- Produces:
  - `pub struct MediaCandidate { pub url: String, pub width: Option<u32>, pub height: Option<u32>, pub bitrate: Option<u64> }`
  - `pub struct DownloadRequest { pub url: String, pub candidates: Vec<MediaCandidate>, pub author: Option<String>, pub media_id: Option<String>, pub index: Option<u32>, pub media_type: String, pub quality_override: Option<String> }`
  - `pub struct CacheStats { pub partial_bytes: u64, pub thumbnail_bytes: u64, pub retained_media_bytes: u64, pub total_bytes: u64 }`
  - `pub fn select_candidate_url(req: &DownloadRequest, quality: &str) -> Option<Url>` (`"highest"` = max width/bitrate allowed CDN; `"balanced"` = largest `<= 1080px` width or mid-tier; falls back to `req.url` filtered by `allowed`)
  - `pub fn format_filename(template: &str, author: &str, media_id: &str, index: u32, ext: &str) -> String` (sanitizes forbidden Windows/macOS chars `<>:"/\|?*`, strips control chars, avoids reserved names `CON`/`PRN`/`AUX`/`NUL`/`COM1..9`/`LPT1..9`, enforces unique suffix on collision)
  - `pub fn cache_stats(app_data_dir: &Path, download_dir: &Path) -> CacheStats`
  - `pub fn clean_app_cache(app_data_dir: &Path, download_dir: &Path, include_retained_media: bool) -> io::Result<u64>` (removes `*.part` temp downloads, `thumbnails/`, and optionally `retained_media/` — never touches cookies/settings)
  - `pub fn download_retained_media(url: &Url, retained_dir: &Path, max_bytes: u64) -> Result<PathBuf, String>` (reuses `http_agent()`, `allowed()`, writes atomically, runs `enforce_retained_media_cap`)
  - `pub struct DownloadManager` (bounded worker pool, `MAX_CONCURRENT = 3`, emits `rocket://download-progress`, supports `enqueue`, `retry`, `delete`, `clear`).

- [ ] **Step 1: Write failing unit tests in `src-tauri/src/download.rs`**

Add tests alongside existing 4:
1. `select_candidate_url_respects_highest_and_balanced`: 3 candidates (480w, 1080w, 2160w) → `highest` returns 2160w, `balanced` returns 1080w, invalid non-CDN candidate skipped.
2. `format_filename_sanitizes_traversal_and_reserved_names`: author `"../CON:bad?"`, id `"12/34"` yields safe non-reserved basename with `.jpg` and no path separators.
3. `clean_app_cache_preserves_cookies_and_optionally_clears_retained`: creates `settings.json`, `partial.part`, `thumbnails/t.jpg`, `retained_media/m.jpg`; cleaning with `include_retained_media = false` keeps `settings.json` & `retained_media/m.jpg`, deletes `.part` & thumbnail; with `true` deletes `retained_media/m.jpg` too.

- [ ] **Step 2: Run tests to verify failure**

Run: `cargo test --manifest-path src-tauri/Cargo.toml download::tests`
Expected: FAIL.

- [ ] **Step 3: Implement queue manager, quality selector, filename sanitizer, and cache manager in `src-tauri/src/download.rs`**

Keep `allowed()` strict (HTTPS + `.cdninstagram.com`/`.fbcdn.net`, `redirects(0)`), stream through `*.part` file renamed on success so interrupted downloads can be detected & cleaned by `clean_app_cache`. Persist job state updates into `AppStore` (`downloads.json`).

- [ ] **Step 4: Run tests to verify pass**

Run: `cargo test --manifest-path src-tauri/Cargo.toml download::tests`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src-tauri/src/download.rs
git commit -m "feat: add bounded download queue, quality picker, filename sanitizer, and cache cleaner"
```

---

### Task 6: Tauri Commands (`commands.rs`), Async Window Orchestration (`main.rs`) & CSP Verification Spike

**Files:**
- Create: `src-tauri/src/commands.rs`
- Modify: `src-tauri/src/main.rs`

**Interfaces:**
- Produces all `#[tauri::command]` handlers registered in `tauri::generate_handler![...]` (matching `build.rs` `AppManifest` and `capabilities/*.json` exactly):
  - `get_settings(account_id: u8) -> Result<EffectiveSettings, String>`
  - `save_settings_state(state: SettingsStore) -> Result<(), String>`
  - `set_account_quick_state(account_id: u8, patch: QuickStatePatch) -> Result<EffectiveSettings, String>`
  - `open_utility_window(kind: String, section: Option<String>, account_id: u8) -> Result<(), String>` (`"settings"` | `"downloads"` | `"retained-dms"`; stores `openerAccountId` in URL query `?account=<id>&section=<sec>` and emits focus/navigate event if already open)
  - `open_dm_drawer(account_id: u8) -> Result<(), String>` (**injects `OUT_DIR/inject.js` via `.initialization_script(...)`** — fixes DM stealth blind spot!)
  - `account_action(action: String, id: Option<u8>, source: u8) -> Result<serde_json::Value, String>` (`"list"` | `"add"` | `"switch"`)
  - `set_account_username(account_id: u8, username: String) -> Result<(), String>`
  - `enqueue_downloads(account_id: u8, items: Vec<DownloadRequest>) -> Result<Vec<String>, String>`
  - `list_downloads(filter: DownloadFilter) -> Result<Vec<DownloadRecord>, String>`
  - `retry_download(job_id: String) -> Result<(), String>`
  - `delete_download(job_id: String, delete_file: bool) -> Result<(), String>`
  - `clear_downloads(mode: String) -> Result<(), String>`
  - `reveal_in_folder(path: String) -> Result<(), String>`
  - `pick_download_dir() -> Result<Option<String>, String>` (native `tauri-plugin-dialog` picker)
  - `get_cache_stats() -> Result<CacheStats, String>`
  - `clean_cache(include_retained_media: bool) -> Result<u64, String>`
  - `wipe_webview_data(account_id: Option<u8>) -> Result<(), String>` (confirmed full `clear_all_browsing_data()`)
  - `retain_dm_message(account_id: u8, msg: RetainedDmInput) -> Result<(), String>` (rejects if `dmRetainDeleted == false` for that account's profile; eagerly calls `download_retained_media`)
  - `list_retained_dms(account_id: Option<u8>, query: Option<String>) -> Result<Vec<RetainedDmRecord>, String>`
  - `delete_retained_dm(id: String) -> Result<(), String>`
  - `clear_retained_dms(account_id: u8) -> Result<(), String>`
  - `export_settings() -> Result<Option<String>, String>` (native Save dialog in Rust)
  - `import_settings() -> Result<Option<SettingsStore>, String>` (native Open dialog in Rust, runs `sanitize_settings`)
  - `export_diagnostics(payload: serde_json::Value) -> Result<Option<String>, String>` (native Save dialog in Rust)
  - `get_platform_info() -> PlatformInfo`

- [ ] **Step 1: Write failing validation tests in `src-tauri/src/commands.rs`**

Test `validate_account_id(0)` Err, `validate_account_id(10)` Err, `validate_account_id(1)` Ok, `valid_username("@rocket_user.1")` Ok, `valid_username("../evil")` Err, and `retain_dm_message` guard when `dmRetainDeleted == false`.

- [ ] **Step 2: Run tests to verify failure**

Run: `cargo test --manifest-path src-tauri/Cargo.toml commands::tests`
Expected: FAIL.

- [ ] **Step 3: Implement `commands.rs` and refactor `main.rs`**

- Remove all `gridview-*://` `on_navigation` handlers and legacy URL parsers from `main.rs`.
- `open_account` & `open_dm_drawer` both inject `include_str!(concat!(env!("OUT_DIR"), "/inject.js"))`, use `platform::desktop_user_agent()` / `platform::mobile_user_agent()`, keep exact `store_id(n)` raw bytes, and dispatch window creation asynchronously on main thread from commands (`app.run_on_main_thread(...)`).
- Only call `handle.set_menu(platform::build_macos_menu(...)?)` when `platform::should_set_global_menu()` is `true`.
- Wire `tauri_plugin_dialog::init()`, `tauri_plugin_notification::init()`, `AppStore`, `DownloadManager`, `AccountNames`, `notify::UnreadCounts`.

- [ ] **Step 4: Run full Rust test suite & check compilation**

Run: `cargo test --manifest-path src-tauri/Cargo.toml`
Expected: PASS (all unit tests across `store`, `platform`, `notify`, `download`, `commands`, `main`).

- [ ] **Step 5: Phase 1a live Instagram CSP spike (Windows WebView2)**

Run `cargo run --manifest-path src-tauri/Cargo.toml` (with minimal stub `00-header.js` logging `window.__TAURI_INTERNALS__.invoke('get_platform_info')` and testing `@font-face` data-URI vs OS fallback). Record in commit message/notes whether:
1. IG `connect-src` allows Tauri v2 IPC cleanly on WebView2.
2. IG `font-src` allows data-URI `Inter` / `JetBrains Mono` in overlay (if blocked or slow, overlay keeps OS fallback while `ui/` windows always load `ui/fonts/*.woff2`).

- [ ] **Step 6: Commit**

```powershell
git add src-tauri/src/commands.rs src-tauri/src/main.rs
git commit -m "feat: migrate IPC to Tauri commands, wire AppStore/DM injection, and fix Windows blockers"
```

---

### Task 7: Local Settings Window & Drag-and-Drop Tab Bar Editor (`ui/settings.html`)

**Files:**
- Create: `ui/css/app.css`
- Create: `ui/settings.html`
- Create: `ui/js/settings.js`
- Create: `tests/tabbar.test.mjs`

**Interfaces:**
- Consumes: `ui/css/tokens.css`, `ui/js/i18n.js`, Tauri commands `get_settings`, `save_settings_state`, `get_cache_stats`, `clean_cache`, `wipe_webview_data`, `pick_download_dir`, `export_settings`, `import_settings`, `export_diagnostics`, `open_utility_window`, `get_platform_info`.
- Produces: grouped-inset Settings UI covering all 8 sections from spec Section 7.6 (General & Profiles + account→profile table, Appearance Light/Dark/OLED/System + accent presets/hex + font selector + scale slider, **Tab Bar Editor** with live preview strip + pointer/HTML5 drag-and-drop reorder + `Hidden` section + red `Restore defaults`, Feed/Reels/Stories, Privacy & Stealth with exclude chip lists & opt-in `dmRetainDeleted`, Profile Tools incl. local stat spoofs, Downloads & Storage incl. `Clean cache` + separate confirmed `Sign out & wipe WebView data`, Backup & Diagnostics). Inherits theme/font/accent from `?account=<id>`.

- [ ] **Step 1: Write failing test `tests/tabbar.test.mjs`**

Extract pure Tab Bar list logic into exportable helpers in `ui/js/tabbar-logic.js` (or shared inside `ui/js/settings.js` guarded for Node) and test:
1. `sanitizeTabBar({ visible: ['home','home','accounts','unknown'], hidden: ['create','reels'] })` strips duplicates, unknown IDs, and pinned `accounts`/`create`; ensures every editable ID appears exactly once across `visible`/`hidden`.
2. `moveTab(state, 'reels', 'hidden', 0)` moves `'reels'` to `hidden[0]`.
3. `restoreDefaultTabs()` returns `{ visible: ['home','explore','reels','messages','notifications','saved','profile'], hidden: ['places'] }`.

- [ ] **Step 2: Run test to verify failure**

Run: `node --test tests/tabbar.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Build `ui/css/app.css`, `ui/js/tabbar-logic.js`, `ui/settings.html`, and `ui/js/settings.js`**

Match Rocket Screenshot 06 (`#f2f2f7` / `#101116` / `#000000` grouped inset cards, crisp `1px` hairlines, sidebar section nav on `>= 860px`, single-column centered `max-width: 720px` on narrower windows, live Tab Bar preview strip directly beneath title, rounded red `Restore defaults` button). Apply theme/accent/font immediately on load & on every change, persisting via `save_settings_state`.

- [ ] **Step 4: Run test to verify pass**

Run: `node --test tests/tabbar.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add ui/css/app.css ui/settings.html ui/js/tabbar-logic.js ui/js/settings.js tests/tabbar.test.mjs
git commit -m "feat: add Rocket Settings window and drag-and-drop Tab Bar editor"
```

---

### Task 8: Local Downloads Manager & Retained DMs Window (`ui/downloads.html`)

**Files:**
- Create: `ui/downloads.html`
- Create: `ui/js/downloads.js`
- Modify: `ui/index.html` (update `<title>Rocket</title>`)

**Interfaces:**
- Consumes: `ui/css/tokens.css`, `ui/css/app.css`, `ui/js/i18n.js`, commands `get_settings`, `list_downloads`, `retry_download`, `delete_download`, `clear_downloads`, `reveal_in_folder`, `list_retained_dms`, `delete_retained_dm`, `clear_retained_dms`, event `rocket://download-progress`.
- Produces: 2-tab window (**Downloads** | **Retained DMs**) honoring `?account=<id>&section=retained-dms`, `asset://` local thumbnail rendering (`convertFileSrc`), account/type/status filters, search bar, live progress bars, Open/Reveal/Copy URL/Retry/Bulk delete, and Retained DMs viewer with local cached media preview + delete/clear per account.

- [ ] **Step 1: Build `ui/downloads.html`, `ui/js/downloads.js`, and update `ui/index.html`**

- Downloads tab: filter bar (Account, Type, Status, Search), virtual/clean row list with thumbnail preview (graceful SVG fallback if file missing/deleted), progress bar updated live from `rocket://download-progress`, actions (`Reveal`, `Copy URL`, `Retry`, `Delete` with optional checkbox to delete file on disk), header actions (`Clear completed`, `Retry failed`, `Bulk delete selected`).
- Retained DMs tab: filter by Account + search text, shows sender, thread, timestamp, muted `Unsent · kept locally` badge, inline local `asset://` previews for cached images/videos, `Copy`, `Reveal`, `Delete`, `Clear account`.

- [ ] **Step 2: Syntax-check JS and HTML structure**

Run: `node --check ui/js/downloads.js; node --check ui/js/settings.js; node --check ui/js/i18n.js`
Expected: exit 0, zero syntax errors.

- [ ] **Step 3: Commit**

```powershell
git add ui/downloads.html ui/js/downloads.js ui/index.html
git commit -m "feat: add Downloads Manager and Retained DMs local window"
```

---

### Task 9: Modular Overlay Core (`00-header`..`07-utils`, `15-discreet`, `99-bootstrap`) + JS Tests

**Files:**
- Create: `src-tauri/overlay/00-header.js`
- Create: `src-tauri/overlay/02-tokens.css.js`
- Create: `src-tauri/overlay/03-icons.js` (Lucide SVGs migrated from `inject.js:55-113` + Rocket diagonal brand glyph)
- Create: `src-tauri/overlay/04-ipc.js` (typed wrapper around `window.__TAURI_INTERNALS__.invoke` + `listen` + account ID detection)
- Create: `src-tauri/overlay/06-settings-sync.js` (loads `get_settings`, subscribes to `rocket://settings-updated`, applies `data-theme`, `--rk-accent`, `--rk-font-family`, `--rk-scale`, `i18n`)
- Create: `src-tauri/overlay/07-utils.js` (tracking-param stripper, custom date formatter, clipboard copy, safe DOM helpers, toast)
- Create: `src-tauri/overlay/15-discreet.js` (`{mod}Shift+D` toggles `discreetMode` via `set_account_quick_state`, adds `html.rk-discreet` hiding all Rocket chrome)
- Create: `src-tauri/overlay/99-bootstrap.js` (`shellMode` router keeping login/2FA/challenge untouched as `none`, `MutationObserver`, `window.__rocket` API + `window.__gridview` compat shim)
- Create: `tests/utils.test.mjs`

**Interfaces:**
- Produces: `window.__RocketCore` (internal namespace inside IIFE) providing `t(key, vars)`, `settings()`, `invoke(cmd, args)`, `stripTracking(url)`, `formatDate(date, fmt, lang)`, `copyText(text)`, `toast(msg, kind)`, `sanitizeTabBar(cfg)`, `icon(name, size)`.

- [ ] **Step 1: Write failing test `tests/utils.test.mjs`**

Test:
1. `stripTracking` strips `igsh`, `igshid`, `fbclid`, `utm_source`, `utm_medium`, `utm_campaign`, `ref`, `si`, `gclid` while preserving meaningful query params (`img_index`, `hl`).
2. `formatDate` handles `'relative'`, `'YYYY-MM-DD HH:mm'`, `'DD/MM/YYYY HH:mm'`, `'MMM D, YYYY h:mm A'`, and arbitrary custom tokens.
3. `sanitizeTabBar` matches Task 7 invariants (duplicates, unknown IDs, pinned `accounts`/`create`).

- [ ] **Step 2: Run test to verify failure**

Run: `node --test tests/utils.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Create the 8 overlay core modules**

Migrate `LUCIDE`/`icon()` (`inject.js:55-113`), `shellMode` (`inject.js:2021-2085`), `toast`, and `diagnose()` cleanly; embed `__ROCKET_TOKENS_CSS` + `__ROCKET_I18N_SRC` injected by `build.rs`; honor `font-src` spike outcome from Task 6 Step 5 (use data-URI only if permitted, else OS fallback inside IG while `ui/` windows always load `ui/fonts/*.woff2`).

- [ ] **Step 4: Run JS tests & Cargo check to confirm bundle compiles**

Run: `node --test tests/utils.test.mjs; cargo check --manifest-path src-tauri/Cargo.toml`
Expected: PASS & compile clean.

- [ ] **Step 5: Commit**

```powershell
git add src-tauri/overlay/00-header.js src-tauri/overlay/02-tokens.css.js src-tauri/overlay/03-icons.js src-tauri/overlay/04-ipc.js src-tauri/overlay/06-settings-sync.js src-tauri/overlay/07-utils.js src-tauri/overlay/15-discreet.js src-tauri/overlay/99-bootstrap.js tests/utils.test.mjs
git commit -m "feat: scaffold modular Rocket overlay core, IPC bridge, and discreet mode"
```

---

### Task 10: Top Bar, Frosted Action Menus, Feed/Grid/Adblock, Viewer, Profile Tools, Reels & Stories

**Files:**
- Create: `src-tauri/overlay/08-menus.js`
- Create: `src-tauri/overlay/09-feed-grid.js`
- Create: `src-tauri/overlay/10-viewer.js`
- Create: `src-tauri/overlay/11-profile-tools.js`
- Create: `src-tauri/overlay/12-reels-stories.js`
- Create: `src-tauri/overlay/14-topbar-tabs.js`
- Remove: legacy `src-tauri/src/inject.js` (once all behaviors are migrated and verified)

**Interfaces:**
- Consumes: `window.__RocketCore` (Task 9) and `window.__RocketMediaCache` (optional candidate ladder map populated by Task 11; falls back cleanly to single DOM URL when absent).
- Produces:
  - `08-menus.js`: Rocket frosted-glass popover (`22px` radius, `blur(28px) saturate(180%)`, inner rim, divider + `[Rocket] Settings` anchor) for **Post**, **Reels**, **Story**, **Profile**.
  - `14-topbar-tabs.js`: `.rk-bar` driven by `tabBar.visible`/`hidden` (`places` hidden default, `accounts` & `create` pinned), Rocket quick popover (`Settings`, `Downloads Manager`, `Discreet Mode`, `Theme`), Home feed selector (`For you` / `Following` / `Favorites`), layout presets (`List`, `Square`, `Brief`, `Vertical`, `Horizontal`), `{mod}+`/`{mod}-`.
  - `09-feed-grid.js`: migrated GridView 4-layout engine + ad/suggestion hiding (GraphQL flag + DOM `Sponsored`/`Được tài trợ` fallback), hide individual post actions (5 toggles), disable autoplay, like confirmation modal, prevent accidental multi-recipient group creation confirm, custom date formats, clickable caption/comment links (with tracking stripper on copy/click).
  - `10-viewer.js`: enhanced fullscreen photo/video/avatar viewer with Rocket menu actions, carousel nav, `Esc`/`←`/`→`, `{mod}S` download (shows clear toast for blob/MSE-only video).
  - `11-profile-tools.js`: follow-back badge (profile header + Following list), `View Image` avatar zoom, `Save all posts` (DOM-loaded posts confirmation dialog with count + quality picker if `ask`), `Copy to Clipboard >` submenu, Profile stats popover + local stat spoofing.
  - `12-reels-stories.js`: Reels Auto-scroll (per-account), `requestPictureInPicture()`, Disable doomscrolling (session cap + calm banner), Stories prevent auto-advance, Search Story viewers input, Story `Mark as seen` & exclude toggle hooks.

- [ ] **Step 1: Port & upgrade the 6 feature modules (`08`, `09`, `10`, `11`, `12`, `14`)**

Preserve working IG DOM extraction/caching/scroll-remount logic from legacy `inject.js` (`postImages`, `collectStories`, `readPostState`, `readComments`, `ensureArticle`, `triggerPostAction` incl. native Repost hook `inject.js:51,807-820,1067-1071`, `submitInlineComment`, `diagnose`). Add `Download + Copy caption` fallback when native Repost button is absent. Update every shortcut label to use `formatShortcut('{mod}...', platform)` (zero hardcoded `⌘`).

- [ ] **Step 2: Delete obsolete `src-tauri/src/inject.js` only after verifying zero references remain**

Search with `git grep "inject\.js"` to confirm only `OUT_DIR/inject.js` is included in `main.rs`, then remove `src-tauri/src/inject.js`.

- [ ] **Step 3: Syntax-check all overlay modules & run Cargo check**

Run: `Get-ChildItem src-tauri/overlay/*.js | ForEach-Object { node --check $_.FullName }; cargo check --manifest-path src-tauri/Cargo.toml`
Expected: zero JS syntax errors and clean Rust check.

- [ ] **Step 4: Commit**

```powershell
git add src-tauri/overlay src-tauri/src/inject.js
git commit -m "feat: add Rocket frosted menus, tab bar, feed hygiene, viewer, profile, reels, and stories modules"
```

---

### Task 11: Early Network Stealth Hooks (`05-stealth-net.js`) & DM Stealth (`13-dm-stealth.js`)

**Files:**
- Create: `src-tauri/overlay/05-stealth-net.js`
- Create: `src-tauri/overlay/13-dm-stealth.js`
- Create: `tests/stealth.test.mjs`

**Interfaces:**
- Produces:
  - `05-stealth-net.js` (runs at document-start before IG scripts):
    - Pure classifier helpers (also testable via `node --test`): `isStorySeenRequest(url, body)`, `isDmSeenRequest(url, body)`, `isDmTypingPayload(payload)`, `extractMediaVersions(json)`, `isSponsoredNode(node)`, `extractFriendshipStatus(json)`.
    - Populates `window.__RocketMediaCache` (`mediaId -> MediaCandidate[]`), `window.__RocketFriendshipCache` (`username -> { followedBy, following }`), and `window.__RocketBlockedAdIds`.
    - Respects `settings.stealth.storiesHideSeen`, `storiesExclude`, `dmHideSeen`, `dmHideTyping`, `dmExclude`, and one-shot manual allowlist (`window.__RocketAllowOnceSeen`) so manual **`Mark as seen`** sends the real beacon cleanly.
    - Tracks incoming DM messages (`id`, `threadId`, `sender`, `text`, `mediaUrls`, `originalTs`) in memory; on `unsend` / `item_removed`, forwards to `retain_dm_message` command when `dmRetainDeleted === true` (and triggers UI callback for inline `Unsent · kept locally` badge).
  - `13-dm-stealth.js` (active on `dm-{n}` & `/direct/*`): renders compact floating Rocket stealth pill (hide seen toggle, hide typing toggle, manual `Mark as seen`, exclude current thread user, shortcut to Retained DMs tab, Discreet mode respected) and annotates unsent messages inline when kept locally.

- [ ] **Step 1: Write failing test `tests/stealth.test.mjs`**

Test pure classifier functions:
1. `isStorySeenRequest` matches `story/seen` & GraphQL `PolarisAPIStorySeen` / `view_seen_at`, returns false for normal feed requests.
2. `isDmSeenRequest` / `isDmTypingPayload` match `mark_seen`/`update_seen` and `indicate_activity`/`is_typing` without matching regular message sends.
3. `extractMediaVersions` extracts sorted `image_versions2.candidates` and `video_versions` from mocked GraphQL node.
4. `isSponsoredNode` detects `is_sponsored: true`, non-empty `ad_id`, and `sponsored_data`.
5. `extractFriendshipStatus` parses `followed_by` / `following` accurately.

- [ ] **Step 2: Run test to verify failure**

Run: `node --test tests/stealth.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implement `05-stealth-net.js` and `13-dm-stealth.js`**

Keep classifiers defensive inside `try/catch` so unknown IG payloads pass through unaltered (zero risk of breaking DMs/Stories). Wire `dm-{n}` drawer controls cleanly into `13-dm-stealth.js`.

- [ ] **Step 4: Run JS tests & Cargo check**

Run: `node --test tests/*.test.mjs; cargo check --manifest-path src-tauri/Cargo.toml`
Expected: PASS & clean compile.

- [ ] **Step 5: Commit**

```powershell
git add src-tauri/overlay/05-stealth-net.js src-tauri/overlay/13-dm-stealth.js tests/stealth.test.mjs
git commit -m "feat: add document-start stealth network hooks and DM stealth/retained-message UI"
```

---

### Task 12: Cross-OS CI Matrix, Full Test Suite & Windows Runtime Verification

**Files:**
- Modify: `.github/workflows/build.yml`

**Interfaces:**
- Produces: GitHub Actions matrix building `aarch64-apple-darwin` (`dmg,app`), `x86_64-apple-darwin` (`dmg,app`), and `x86_64-pc-windows-msvc` (`nsis,msi`), running both `cargo test` and `node --test tests/*.test.mjs` on CI.

- [ ] **Step 1: Update `.github/workflows/build.yml`**

Matrix entries:
- `macos-latest` + `aarch64-apple-darwin` (`--bundles dmg,app`)
- `macos-15-intel` (or `macos-26-intel` matching repo) + `x86_64-apple-darwin` (`--bundles dmg,app`)
- `windows-latest` + `x86_64-pc-windows-msvc` (`--bundles nsis,msi`)
Steps: checkout, setup Rust + target, setup Node 22/24, `node --test tests/*.test.mjs`, `cargo test --manifest-path src-tauri/Cargo.toml`, `npx --yes @tauri-apps/cli@2 build --target <target> --bundles <bundles>`, upload artifact.

- [ ] **Step 2: Run full automated test suite locally**

Run: `node --test tests/*.test.mjs; cargo test --manifest-path src-tauri/Cargo.toml`
Expected: 100% PASS across all JS and Rust test suites.

- [ ] **Step 3: Windows build & live visual/functional smoke verification**

Build & launch debug binary on Windows WebView2 (`cargo run --manifest-path src-tauri/Cargo.toml` or `npx --yes @tauri-apps/cli@2 build --debug`). Verify end-to-end (capture screenshots if verifying visually):
1. App opens with Rocket orange icon, zero console errors, no global menu clutter on `dm-{n}` or utility windows.
2. Existing session/account data (`accounts.txt` / `store_id`) preserved.
3. Login/challenge page (`shellMode === 'none'`) stays completely untouched.
4. Settings window opens inheriting caller account's theme/font/accent; Light / Dark / OLED `#000` / Custom Orange & bundled `Inter`/`JetBrains Mono` fonts render crisply; Tab Bar Editor drag-and-drop reorder + hide `places` + red `Restore defaults` updates `.rk-bar` live.
5. Opening `dm-{n}` drawer succeeds **without deadlock**, docks right, runs `13-dm-stealth.js`.
6. Post/Reel/Story/Profile frosted glass menus open cleanly with `[Rocket] Settings` anchor; `{mod}` displays `Ctrl+` on Windows.
7. Downloads Manager opens, single save + `Save all` queue emits live progress, `asset://` thumbnail renders, `Clean cache` keeps IG cookies intact.
8. Discreet mode (`Ctrl+Shift+D`) hides all Rocket overlays on the focused account only without affecting a second account.
9. Document any live IG Web DOM selector tweaks needed (if IG markup shifted) and fix before declaring Phase 1 done.

- [ ] **Step 4: Commit final verified state**

```powershell
git add .github/workflows/build.yml
git commit -m "ci: add macOS arm64/x64 and Windows build matrix and verify Phase 1"
```
