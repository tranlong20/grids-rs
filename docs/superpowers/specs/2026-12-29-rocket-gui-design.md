# Rocket for Desktop (`grids-rs-main`) — GUI & Functional Adaptation Design

**Date**: 2026-12-29
**Status**: Ready for User Approval (Builder Check resolved)
**Target Codebase**: `C:\Users\Admin\Downloads\grids-rs-main\grids-rs-main` (currently GridView v0.2.0, Tauri v2 + Wry)
**Reference Product**: [Rocket for Instagram](https://getrocketapp.io/) (`me.alfhaily.rocket`, v4.27.8)
**Target Platforms**: **macOS** (primary: `aarch64-apple-darwin` + `x86_64-apple-darwin`, macOS 14+) and **Windows** (temporary dev/test target: `x86_64-pc-windows-msvc`, WebView2)

> **Attribution Legend**: Every decision is marked **[User-decided]** (explicitly chosen by the user in brainstorming) or **[Builder call]** (proposed default settled during research/design; user may override during approval).

---

## 1. Intent & Why

Adapt `grids-rs-main` (GridView v0.2.0, a lightweight Tauri v2 wrapper injecting vanilla JS onto `https://www.instagram.com/`) into a faithful desktop counterpart of **Rocket for Instagram** — matching its frosted-glass UI language, brand palette, typography, context menus, customization controls, privacy/stealth workflows, and media management — while targeting macOS as the final app and compiling/testing cleanly on Windows during development.

Research confirmed that `getrocketapp.io` is **Rocket for Instagram**, an iOS tweak injected into the official Instagram app (not a native macOS app, and not Matthew Palmer's unrelated Rocket emoji launcher). Because of that, its UI overlays native Instagram with translucent frosted-glass action menus (`Save`, `Copy media URL`, `Repost`, `Copy caption`, `[Rocket] Settings`), a dense Grid feed toggle, a drag-and-drop Tab Bar editor, and grouped-inset Settings screens. This desktop adaptation faithfully mirrors those patterns while adding desktop ergonomics (multi-account windows, keyboard shortcuts, Downloads Manager, and cross-OS font/window parity).

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals (Phase 1 — **Hướng A [User-decided]**)
1. **Fix all 6 Windows/macOS cross-platform blockers** in `grids-rs-main` so the app compiles, launches, and operates without deadlocks or broken icons on Windows WebView2 and macOS WKWebView (Intel + Apple Silicon).
2. **Rocket Visual System & Typography** **[User-decided: Option 1]**:
   - Monochrome frosted-glass Light & Dark surfaces + **OLED pure-black (`#000000`)** theme + **Rocket Orange (`#F99131` / `#f47b20`)** brand accent.
   - **i18n EN + VI** switchable at runtime from Settings (default: `vi` on Vietnamese OS locale, `en` otherwise **[Builder call]**).
   - Native Apple `SF Pro` system stack on macOS, backed by **bundled `Inter` & `JetBrains Mono`** fonts so Windows previews match macOS metrics tightly, plus a **Custom Font** picker in Settings **[Builder call — proposed and accepted without objection]**.
3. **Full ~90% Feasible Rocket Feature Set on Tauri WebView**:
   - Frosted-glass context/action menus on **Posts, Reels, Stories, and Profiles** (each anchored at the bottom by `[Rocket] Settings`).
   - Feed / Grid / List customization (preserve GridView's 4 layouts `square`/`brief`/`vertical`/`horizontal` as presets + Rocket List/Grid toggle, Following/Favorites/For You feed selector, default Following option, custom columns/rows, adaptive wide-window resizing).
   - Downloads & Clipboard (direct save without IG collection sheet, `Save all` on Stories & Profiles, download quality picker, copy media URL, copy caption/comment/comment sticker, `Disable link tracking` URL sanitizer, clickable links in captions/comments).
   - **Clean cache & Downloads Manager** window (per-account queue/history, previews via `asset://`, filters, retry, reveal in folder, bulk delete, app-managed cache usage & `Clean cache` — separate confirmed button for wiping WebView login data).
   - **Ad Blocking & Feed Hygiene** (hide sponsored posts/Reels/Stories/Explore ads, hide friend suggestions in Reels & Stories tray, hide individual post action buttons, disable video autoplay, like confirmation, prevent accidental group creation on multi-share, custom date formats for Posts & Stories).
   - **Profile Tools** (follow-back / friendship status badge on profiles & Following list, `View Image` avatar zoom, `Copy to Clipboard` submenu, Profile stats popover, local stat spoofing).
   - **Reels & Stories Extras** (Reels Auto-scroll, PiP via Web Picture-in-Picture API, disable doomscrolling; Stories prevent auto-advance, search story viewers by username/full name).
   - **Privacy & Stealth** (Discreet mode hiding Rocket UI overlays; Stories stealth: disable seen receipts, manual `Mark as seen` button, local auto-mark seen, per-user exclude list; DMs stealth inside `dm-{n}`: disable seen receipts, hide typing indicator, local mark seen, exclude list, **`Retain deleted messages`** with eager local media caching capped per account, opt-in default).
   - **Settings Window** (grouped inset-list UI inspired by Rocket Screenshot 06, **Tab Bar Editor** with live preview strip + drag-and-drop reorder + `Hidden` section + red `Restore defaults`, Themes/OLED/Custom accent & font, per-account **Settings Profiles**, **Import/Export** JSON settings, Diagnostics/crash report export).
4. **Clean Hybrid Modular Architecture** **[User-decided: Hướng 1]** — zero npm/React/Vite build bloat, pure Rust + modular vanilla JS/HTML/CSS.

### Non-Goals (Deferred to Phase 2 — **[User-decided: Hướng A]**)
- **Call Recording** (native audio/video capture via macOS `ScreenCaptureKit` / Windows WASAPI).
- **Watch Profile background daemon** (scheduled auto-downloading while windows are closed).
- **Full Profile API pagination for `Save all posts`** (Phase 1 queues **all DOM-loaded posts** safely without checkpoint risk **[User-decided: 4b]**; GraphQL pagination deferred to Phase 2).
- **`ffmpeg` / DASH MSE blob video downloading** (Phase 1 handles all direct HTTPS CDN media URLs + progressive MP4/WebM; blob-only streams show a clear actionable toast instead of silently failing).
- **Selective native WebView2/WKWebView HTTP disk-cache wiping** (Phase 1 `Clean cache` clears **app-managed files only** **[User-decided: 3a]**; no native COM/Obj-C cache-clearing bindings needed).
- **iOS-only features**: Safari `"Open in"` extension, custom iOS Home Screen app icons, iPhone Duo fold handling. (iOS Photos library upload for Instants maps to standard desktop file picker if/when IG Web exposes Instants.)

### Anti-Goals (Failure even if it technically compiles)
- Introducing Node/npm/React/Vite/`node_modules` into the repository.
- Leaving `gridview-*://` custom URI schemes or synchronous window creation inside `on_navigation` (known WebView2 deadlock).
- Hardcoding macOS-only `⌘` labels, Safari UA, or `set_badge_count` unconditionally on Windows.
- Overwriting or losing the user's Instagram sessions/cookies or breaking login/2FA/challenge pages (`shellMode === 'none'` must stay untouched).
- Breaking Instagram when a DOM selector shifts (all DOM hooks must degrade gracefully, log diagnostics, and never block normal IG scrolling/clicking).
- Sending any user credentials, DMs, media, or telemetry to any external server. (Strictly local storage.)

---

## 3. Constraints

- **App identity & session continuity [User-decided: 1a]**: In-place upgrade keeping `identifier` **`com.tranlong20.gridview`** in `tauri.conf.json` and the exact 16-byte `store_id` layout in `src-tauri/src/main.rs:213-217` (`*b"gridview-acct-00"` with **raw non-ASCII byte `id[15] = n`**, NOT ASCII `'1'..'9'`). Display name/UI rebrands to Rocket while keeping all existing cookies and `accounts.txt` / `account-{n}.txt` intact.
- **Codebase baseline**: `grids-rs-main` is **not** a git repository. Before writing code in implementation, initialize git (or snapshot a backup copy) so changes can be reviewed and reverted safely **[Builder call: confirm or run `git init` as step 0 of the plan]**.
- **Toolchain available locally**: `rustc 1.100.0`, `cargo 1.100.0`, `node v24.18.0` (useful for running JS unit tests via `node --test` without adding npm packages). `tauri`/`wry` crates are not yet cached in `~/.cargo/registry/src`; building on Windows requires downloading crates on first build plus MSVC Build Tools & WebView2 Runtime.
- **Required Cargo/Tauri config additions [Builder call]**: enable `protocol-asset` (plus `assetProtocol` scope in `tauri.conf.json`) for local thumbnails in Downloads Manager and Retained DMs, `image-png`/`image-ico` for Windows `set_overlay_icon`, and `tauri-plugin-dialog` (or `rfd`) for native file/folder pickers. Configure per-OS bundle targets (`["dmg","app"]` macOS, `["msi","nsis"]` Windows via CLI/platform config).
- **No external runtime dependencies**: `ui/fonts/` bundles SIL OFL `Inter` + `JetBrains Mono` `.woff2` files directly inside the app bundle.
- **Tauri v2 Security & Remote Origin IPC**: Main windows (`account-{1..9}` and `dm-{1..9}`) load remote `https://www.instagram.com/`. Tauri v2 requires explicit `capabilities/` permissions including `remote.urls` (`https://www.instagram.com/*`, `https://*.instagram.com/*`).
  - **`capabilities/local-ui.json`** (Settings & Downloads windows only): `save_settings_state`, `export_settings`, `import_settings`, `clean_cache`, `wipe_webview_data`, `pick_download_dir`, `delete_download`, `clear_downloads`, `delete_retained_dm`, `clear_retained_dms`, `reveal_in_folder`.
  - **`capabilities/instagram-remote.json`** (strictly scoped remote commands): `get_settings`, `set_account_quick_state`, `enqueue_downloads`, `retain_dm_message`, `open_utility_window`, `open_dm_drawer`, `account_action`, `set_account_username`, `get_platform_info`. Native OS dialogs (`export_settings`/`import_settings`/`pick_download_dir`) always run in Rust — **no raw filesystem paths accepted from JS**.
- **Phase 1a Live Instagram CSP Verification [Builder call]**: Before building features on top of `instagram-remote.json`, verify on live WebView2/WKWebView: (1) whether IG's `connect-src` CSP interferes with Tauri v2 `http://ipc.localhost` vs `postMessage` IPC, and (2) whether IG's `font-src` CSP allows inlined `Inter`/`JetBrains Mono` `@font-face` inside `inject.js` (relative `../fonts/...` paths will 404 on `instagram.com`, so overlay uses data-URI only if CSP allows & startup impact stays small, otherwise OS fallback while `ui/` windows always load bundled `ui/fonts/*.woff2`).
- **Instagram Web API reality**: Unlike an iOS tweak hooking Objective-C classes, a desktop Tauri app operates over web DOM + `fetch`/`XMLHttpRequest`/`WebSocket` in WKWebView/WebView2. Stealth/adblock/retained-DM features rely on intercepting JSON/GraphQL responses and blocking read/typing beacons *before* IG sends them. Where IG Web omits an iOS-only surface (e.g., Instants), degrade gracefully and mark the toggle as Web-limited in Settings.

---

## 4. Approaches Considered

| Approach | Summary | Tradeoffs | Decision |
|---|---|---|---|
| **1. Hybrid Modular Tauri v2** | Split `inject.js` into modular vanilla JS sources assembled via `build.rs` (zero npm) and injected into both `account-{n}` and `dm-{n}`. Build Settings, Tab Bar Editor, Downloads Manager, and Retained DMs viewer as dedicated local Tauri HTML/CSS/JS windows (`ui/*.html`) sharing tokens, i18n, and bundled fonts. Migrate IPC to `#[tauri::command]` + `capabilities/`. | Keeps repo ultra-light and fast to compile; isolates Settings/Downloads from IG CSS/CSP/login pages; clean cross-OS behavior. Small care needed to keep CSS tokens synced between `ui/` and injected overlay. | **Picked [User-decided]** |
| **2. Pure `inject.js` Single Window** | Render Settings, Tab Bar Editor, and Downloads as floating modals inside `instagram.com`. | Single-window feel, but IG CSS/React/CSP can break Settings, login/challenge hides it, and `inject.js` swells past 6,000+ lines. | Rejected |
| **3. React + Vite + TypeScript Frontend** | Add `package.json`, Node, Vite, React, TS for `ui/` while still injecting JS onto `instagram.com`. | Strong component ecosystem for large multi-dev apps, but adds heavy npm/`node_modules`/CI overhead to a zero-npm Rust repo for ~5–8 focused screens. | Rejected |

---

## 5. Architecture & File Layout

```text
grids-rs-main/
├── .github/workflows/build.yml        # Matrix: macOS (aarch64 + x86_64) + Windows (x86_64)
├── docs/superpowers/specs/
│   └── 2026-12-29-rocket-gui-design.md
├── ui/                                # Local Tauri frontend (loaded by utility windows)
│   ├── index.html                     # Minimal fallback/splash
│   ├── settings.html                  # Settings + Tab Bar Editor + Profiles + Backup/Diagnostics
│   ├── downloads.html                 # Downloads Manager + Retained DMs tab
│   ├── css/
│   │   ├── tokens.css                 # Shared Rocket Light/Dark/OLED/Custom CSS vars + font faces
│   │   └── app.css                    # Grouped-inset iOS/macOS Settings & Manager styles
│   ├── js/
│   │   ├── i18n.js                    # Shared EN + VI dictionary & lookup helper
│   │   ├── settings.js                # Settings UI logic + drag-and-drop Tab Bar editor
│   │   └── downloads.js               # Downloads Manager + Retained DMs logic
│   └── fonts/
│       ├── Inter-Variable.woff2       # SIL OFL (Windows fallback behind SF Pro)
│       └── JetBrainsMono-Variable.woff2 # SIL OFL (mono fallback behind SF Mono)
└── src-tauri/
    ├── Cargo.toml                     # Add target-gated deps if needed (e.g. window-vibrancy optional)
    ├── build.rs                       # Bundles src-tauri/overlay/*.js -> OUT_DIR/inject.js (zero npm)
    ├── tauri.conf.json                # withGlobalTauri: true, bundle targets per OS, icons incl. .ico/.icns
    ├── capabilities/
    │   ├── local-ui.json              # Permissions for settings/downloads local windows
    │   └── instagram-remote.json      # Tightly scoped remote.urls for instagram.com -> app commands only
    ├── icons/                         # Rocket-themed 32/128/256/512 PNG + icon.ico + icon.icns
    ├── overlay/                       # Modular injected scripts (concatenated in deterministic order by build.rs)
    │   ├── 00-header.js               # IIFE open, constants, window.__rocket guard
    │   ├── 01-i18n.js                 # Embedded subset or synced EN/VI strings (loaded/injected by Rust)
    │   ├── 02-tokens.css.js           # Rocket Light/Dark/OLED + glass + layout CSS
    │   ├── 03-icons.js                # Lucide outline SVGs + Rocket diagonal brand glyph
    │   ├── 04-ipc.js                  # Thin wrapper over window.__TAURI_INTERNALS__.invoke + event listener
    │   ├── 05-stealth-net.js          # Early fetch/XHR/WebSocket interceptor (runs at document start!)
    │   ├── 06-settings-sync.js        # Live settings cache + push updates from Rust events
    │   ├── 07-utils.js                # URL tracking stripper, custom date formatter, clipboard helpers
    │   ├── 08-menus.js                # Frosted glass context menus (Post/Reel/Story/Profile) + [Rocket] Settings
    │   ├── 09-feed-grid.js            # List/Grid + 4 layouts + Following/Favorites + adblock + hygiene
    │   ├── 10-viewer.js               # Fullscreen post/video/avatar viewer modal + shortcuts
    │   ├── 11-profile-tools.js        # Follow-back badge, avatar zoom, copy submenu, stats popover/spoof
    │   ├── 12-reels-stories.js        # Reels Auto-scroll/PiP/no-doomscroll; Stories stealth/search/no-auto-advance
    │   ├── 13-dm-stealth.js           # Active on dm-{n} & /direct/*: seen/typing block, exclude, retain deleted
    │   ├── 14-topbar-tabs.js          # Floating Liquid Glass top bar respecting Tab Bar Editor config
    │   ├── 15-discreet.js             # Discreet mode hotkey/toggle hiding Rocket overlay chrome
    │   └── 99-bootstrap.js            # shellMode router, MutationObserver, window.__gridview compat + __rocket API
    └── src/
        ├── main.rs                    # App init, window lifecycle, event wiring, state
        ├── commands.rs                # All #[tauri::command] handlers (strict validation)
        ├── store.rs                   # Atomic JSON persistence (settings, profiles, downloads, retained_dms)
        ├── download.rs                # Multi-item queue, progress events, retry, bulk save, CDN allowlist
        ├── notify.rs                  # Unread title parser + #[cfg] Dock badge (macOS) / overlay icon (Windows)
        └── platform.rs                # #[cfg] UA selection, menu bar strategy, vibrancy, shortcut labels, reveal folder
```

> **Note on `05-stealth-net.js`**: Must execute **before** Instagram's own scripts (via Tauri `initialization_script` — guaranteed document-start injection in both WKWebView and WebView2) so `window.fetch`, `XMLHttpRequest`, and `WebSocket` wrappers catch GraphQL feed ads, Story seen beacons, DM seen/typing frames, and unsent message events immediately.

> **Note on i18n sharing**: `ui/js/i18n.js` is the single source of truth for EN/VI strings. `src-tauri/build.rs` can embed it directly into `OUT_DIR/inject.js` alongside `ui/css/tokens.css` (escaped as a JS string constant) so **there is zero duplication** between local Tauri windows and injected IG overlay **[Builder call]**.

---

## 6. Visual Design System, Typography & i18n

### 6.1 Color Tokens (`ui/css/tokens.css` — verified from Rocket web CSS & screenshots + OLED)
| Token | Light | Dark | OLED (`data-theme="oled"`) |
|---|---|---|---|
| `--rk-bg` | `#f2f2f7` (grouped) / `#ffffff` | `#101116` | `#000000` |
| `--rk-surface` | `#ffffff` | `#181a22` | `#0c0c0e` |
| `--rk-surface-raised` | `#f7f8fb` | `#222530` | `#16161a` |
| `--rk-ink` | `#16151d` | `#f3f5f8` | `#ffffff` |
| `--rk-ink-2` | `#3c3f4a` | `#c5cbd6` | `#d1d5db` |
| `--rk-muted` | `#5d6675` | `#a7afbf` | `#8e95a2` |
| `--rk-line` | `rgba(22, 21, 29, 0.12)` | `rgba(255, 255, 255, 0.13)` | `rgba(255, 255, 255, 0.16)` |
| `--rk-glass` | `rgba(255, 255, 255, 0.78)` | `rgba(24, 26, 34, 0.78)` | `rgba(12, 12, 14, 0.82)` |
| `--rk-glass-strong` | `rgba(255, 255, 255, 0.92)` | `rgba(24, 26, 34, 0.92)` | `rgba(12, 12, 14, 0.94)` |
| `--rk-accent` | `#F99131` (Rocket orange; overridable by Custom Theme) | `#F99131` | `#f47b20` |
| `--rk-accent-hover` | `#e57b1b` | `#f7a455` | `#F99131` |
| `--rk-accent-soft` | `rgba(249, 145, 49, 0.16)` | `rgba(249, 145, 49, 0.20)` | `rgba(244, 123, 32, 0.22)` |
| `--rk-danger` | `#ea4f5e` / `#e73527` | `#ff6b7a` | `#ff6b7a` |
| `--rk-info` | `#2f69b7` | `#8bbcff` | `#8bbcff` |
| `--rk-ig-grad` | `linear-gradient(90deg, #8134af 0%, #dd2a7b 42%, #feda77 100%)` | same | same |

- **Frosted Glass Popovers** (matching Rocket Screenshots 01/02/03/05):
  - `backdrop-filter: blur(28px) saturate(180%)`
  - `border-radius: 22px` (desktop-tuned from iOS `~24–28px` **[Builder call]**); modal/card `16px–20px`; buttons `10px`; URL mono field `10px`
  - Inner hairline rim: `1px solid rgba(255,255,255,0.22)` (dark/OLED) / `1px solid rgba(0,0,0,0.08)` (light)
  - Elevation shadow: `0 18px 55px rgba(21,24,34,0.16)` (light), `0 22px 60px rgba(0,0,0,0.52)` (dark/OLED)
  - Accessibility: respect `prefers-reduced-transparency: reduce` (solid `--rk-surface`) and `prefers-reduced-motion: reduce` (no scale/fade transitions).
- **Custom Theme support**: Users can pick Light / Dark / OLED / System, override `--rk-accent` from presets (Rocket Orange `#F99131`, Coral Red `#ea4f5e`, IG Violet `#8134af`, Ocean Blue `#2f69b7`, Classic Teal `#2dd4bf`) or custom hex color.

### 6.2 Typography
- **Sans stack**: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`
- **Mono stack**: `ui-monospace, "SF Mono", SFMono-Regular, Menlo, "JetBrains Mono", Monaco, Consolas, monospace`
- **Bundled fonts** (`ui/fonts/`): `Inter-Variable.woff2` (`@font-face` font-family `"Inter"`, weights `400..800`) and `JetBrainsMono-Variable.woff2` (`@font-face` font-family `"JetBrains Mono"`, weights `400..700`), ensuring crisp identical weight curves on Windows where SF Pro / SF Mono are absent.
- **Custom Font picker in Settings**: `System (SF Pro / Inter)`, `Inter`, `JetBrains Mono`, or user-typed local OS font name + font scale slider (`90%–125%`, default `100%`).
- **Type Scale**:
  - Settings page title: `22px` / `700` / `-0.025em`
  - Section headers: `11.5px` / `650` / `0.06em` uppercase muted
  - Context menu rows: `14px` / `500` / `1.3` (`18px` outline icon left, optional chevron right)
  - Body / captions / Settings labels: `13.5px` / `400–500` / `1.45`
  - Meta / counts / timestamps: `12px` / `400–500` / `tabular-nums`
  - Mono URLs / diagnostics: `12px` / `400` / `1.5`

### 6.3 Localization (`i18n.js`)
- Full EN + VI dictionary covering every menu row, popover, Settings section, Downloads filter, toast, shortcut hint, and empty state.
- Platform-aware shortcut tokens: `{mod}` resolves to `⌘` on macOS and `Ctrl+` on Windows; `{alt}` resolves to `⌥` / `Alt+`.

---

## 7. Complete Screen & Feature Specification (Phase 1)

### 7.1 In-Page Frosted Glass Context Menus (Anchored with `[Rocket] Settings`)
Triggered via subtle floating button on each surface (or right-click / quick action button), matching Rocket Screenshots 01, 02, 03, 05:
- **Post Action Menu**: `Save`, `Save all` (if carousel), `Copy media URL`, `Repost` (hooks IG Web's native Repost button when present as in existing `inject.js:51,807-820,1067-1071`; falls back to **`Download + Copy caption`** when absent **[Builder call]**), `Copy caption`, `Open in Viewer`, `—`, `[Rocket] Settings`.
- **Reels Action Menu**: `Auto-scroll` (checkmark toggle, saved per account), `Picture-in-Picture`, `Save`, `Copy media URL`, `Repost` (same native-first + fallback rule), `Copy caption`, `—`, `[Rocket] Settings`.
- **Story Action Menu**: `Save`, `Save all` (downloads full current story reel), `Copy media URL`, `Mark as seen` (visible when Story stealth is ON), `Exclude user from stealth` (toggle, profile-scoped), `—`, `[Rocket] Settings`.
- **Profile Tools Popover**: `View Image` (fullscreen zoomable avatar), `Save all posts` (**queues all currently DOM-loaded posts** with confirmation count & quality; API pagination deferred to Phase 2 **[User-decided: 4b]**), `Copy to Clipboard >` (submenu: `Username`, `Profile URL`, `Bio`, `Posts count`, `Followers count`, `Following count`), `—`, info rows (`Profile: Public/Private`, `Posts`, `Followers`, `Following` — clickable to spoof locally when stat-spoof enabled), `—`, `[Rocket] Settings`.
- Profile header also renders **follow-back badge** (`Follows you` / `Does not follow you`) when friendship status is known from GraphQL/DOM, and in **Following** list modal rows.

### 7.2 Floating Top Bar & Navigation (`14-topbar-tabs.js`)
- Mirrors GridView's floating Liquid Glass top bar (`.rk-bar`), restyled in Rocket monochrome glass + orange active indicator + **Rocket icon** button (opens quick popover with `Settings`, `Downloads Manager`, `Discreet Mode`, `Theme`).
- Editable Tab Bar items affect **only Rocket's floating top bar (`.rk-bar`)**, not IG's native responsive sidebar in `page` mode **[Builder call]**.
- Defaults: **`visible`**: `["home","explore","reels","messages","notifications","saved","profile"]`; **`hidden`**: `["places"]` (preserves GridView's existing Places link without cluttering the default bar); **`pinned`** outside hide/reorder: **`accounts`** switcher & **`create`** post button so users cannot accidentally lock themselves out **[Builder call]**.
- Feed selector dropdown on Home: `For you`, `Following`, `Favorites` (respects `defaultFeed` setting).
- Layout switcher: `List` (native IG or GridView `horizontal`), `Grid` (`square` 1:1 dense 3–N col, `brief` compact card, `vertical` 4:5 card). Tile size slider / `{mod}+` / `{mod}-`.

### 7.3 Privacy, Stealth & Retained DMs (`05-stealth-net.js`, `13-dm-stealth.js`, `12-reels-stories.js`)
- **Stories Stealth**:
  - Intercept outgoing GraphQL/API Story-seen mutations (`PolarisAPIStorySeen` / `seen` / `view_seen_at` requests — exact signatures verified during implementation against live IG web traffic).
  - If stealth enabled and author is **not** in `stealth.storyExcludeUsers`: block beacon from leaving the browser.
  - Optional `autoMarkSeenLocally`: marks avatar ring visually greyed locally without notifying IG.
  - Manual **`Mark as seen`** button lets user send the real seen beacon on demand.
- **DM Stealth (active in both `dm-{n}` and main window `/direct/*`)**:
  - Block outgoing read-receipt requests/WS frames (`mark_seen`, `update_seen`) unless user clicks manual `Mark as seen` or sender is in `stealth.dmExcludeUsers`.
  - Block outgoing typing indicator frames (`indicate_activity` / `typing`).
  - **`Retain deleted messages`** (default **`false` / opt-in** **[Builder call]** for privacy since plaintext DMs + media are written locally): keep an in-memory map of seen DM messages per thread from incoming WS/GraphQL payloads and **eagerly download incoming DM media bytes** to a capped local cache dir (`retained_media/`, e.g., 500 MB cap with oldest-eviction **[User-decided: 2b]**) so photos/videos/voice notes stay viewable after IG signed CDN URLs expire. On `unsend` / `item_removed` event, persist text + local file paths via `retain_dm_message` and render inline with a muted badge (`Unsent · kept locally`).
- **Discreet Mode**: toggle via `{mod}Shift+D` or Rocket quick menu (stored **per account** **[User-decided: 5]**); hides all Rocket overlay buttons, badges, and top-bar indicators cleanly for screenshots.

### 7.4 Feed Hygiene & Ad Blocking (`09-feed-grid.js`)
- Filter sponsored posts/Reels/Stories/Explore tiles via both GraphQL response field inspection (`is_sponsored`, `ad_id`, `sponsored_data`) and DOM label fallback (`Sponsored` / `Được tài trợ`).
- Hide friend suggestions in Stories tray & Reels (`suggested_users` / `Suggested for you`).
- Individual visibility toggles for Post action buttons: `Like`, `Comment`, `Repost`, `Share`, `Save`.
- **Disable video autoplay** in Home feed (pause on mount, click to play).
- **Like confirmation** dialog before sending like click/API (prevents accidental likes).
- **Prevent accidental group creation** when selecting >1 recipient in Share sheet (shows confirm bar before creating group thread).
- **Custom date formats** for Feed posts & Stories (presets: `Relative (2h)`, `YYYY-MM-DD HH:mm`, `DD/MM/YYYY HH:mm`, `MMM D, YYYY h:mm A`, or custom token string).
- **Disable link tracking**: strips `igsh`, `igshid`, `fbclid`, `utm_*`, `ref`, `si`, `gclid` from copied/shared URLs.
- **Clickable links** in captions & comments (safe `https://` anchorization with link-tracking stripping applied on click/copy).

### 7.5 Reels & Stories Extras (`12-reels-stories.js`)
- **Reels Auto-scroll**: advances to next Reel automatically on `ended` event of active `<video>`.
- **Reels Picture-in-Picture**: triggers `video.requestPictureInPicture()` (supported on both Chromium WebView2 and WKWebView).
- **Disable doomscrolling**: caps continuous Reels scrolling per session (configurable limit, e.g., 5/10/20 or hard stop after current Reel) with a calm banner.
- **Stories prevent auto-advance**: intercepts progress completion/timer advance so a Story stays paused/held until user clicks next.
- **Search Story viewers**: adds an inline filter input inside the Story viewers list dialog filtering by username or full name.

### 7.6 Local Settings Window (`ui/settings.html` — Inspired by Rocket Screenshot 06)
Single-column grouped inset-list layout (`max-width: 720px`, sidebar section nav on wide windows ≥ 860px **[Builder call]**):
1. **General & Profiles**: Language (`EN` / `VI`), Active **Settings Profile** selector (`Default`, create/rename/duplicate/delete profiles), **Account → Profile mapping** table (`account-1..9`), Discreet mode shortcut.
2. **Appearance**: Theme (`System` / `Light` / `Dark` / `OLED Black`), Accent color presets + custom hex picker, Font (`System (SF Pro / Inter)`, `Inter`, `JetBrains Mono`, custom font name), Font scale (`90%–125%`).
3. **Tab Bar** *(direct match to Rocket Screenshot 06)*: Live interactive preview strip of visible tabs, drag-and-drop reorder list, **`Hidden`** section (`≡` drag handle), and rounded destructive **`Restore defaults`** button.
4. **Feed, Reels & Stories**: Default Home feed (`For you` / `Following` / `Favorites`), Default layout (`List` / `Square` / `Brief` / `Vertical`), Grid columns/tile size, Adblock toggles (Posts/Reels/Stories/Explore/Suggestions), Hide action buttons (5 toggles), Disable autoplay, Like confirmation, Prevent share group creation, Reels (`Auto-scroll`, `PiP`, `Disable doomscrolling` + limit), Stories (`Prevent auto-advance`, `Search viewers`), Custom date formats (Posts & Stories).
5. **Privacy & Stealth**: Stories (`Disable seen receipts`, `Auto-mark seen locally`, exclude usernames chip list), DMs (`Disable seen receipts`, `Hide typing indicator`, `Retain deleted messages`, exclude usernames chip list), Link tracking stripper, Discreet mode.
6. **Profile Tools**: Toggle `View Image`, `Copy to Clipboard`, `Profile stats`, `Follow-back badge`, Local stats spoofing editor (per username: custom Posts/Followers/Following display values).
7. **Downloads & Storage**: Default download folder picker/display, `Choose download quality` (`Ask each time` prompts once per batch on `Save all`; `Highest` picks max width/bitrate from captured `image_versions2`/`video_versions` or single DOM URL fallback; `Balanced` targets `<=1080px` width / mid-tier video **[Builder call]**), filename pattern, button to open Downloads Manager, live app-managed cache size (partial downloads, thumbnails, optional retained-DM media cache checkbox) + **`Clean cache`** button (**app-managed files only, keeps IG login cookies intact, no restart** **[User-decided: 3a]**), plus a separate confirmed **`Sign out & wipe all WebView data`** button (`wipe_webview_data`).
8. **Backup & Diagnostics**: `Import settings` / `Export settings` (JSON file dialog), `Export diagnostics / crash report` (JSON/text including Rust OS info, Tauri version, DOM selector health counts from `diagnose()`), `Reset all settings`.

### 7.7 Local Downloads Manager Window (`ui/downloads.html`)
Two top tabs: **Downloads** | **Retained DMs**:
- **Downloads tab**:
  - Filter bar: Account (`All` / `account-1..9`), Type (`All` / `Post` / `Reel` / `Story` / `DM`), Status (`All` / `Active` / `Done` / `Failed`), text search (author/filename/URL).
  - Item row/card: thumbnail preview (local file via `asset://` or fallback icon), `@author`, type badge, resolution/size/timestamp, progress bar for active jobs, actions: `Open` / `Reveal in folder`, `Copy URL`, `Retry` (failed), `Delete record` (+ optional delete file on disk).
  - Header actions: `Clear completed`, `Retry all failed`, `Bulk delete selected`.
- **Retained DMs tab**:
  - Filter by Account & thread/sender, search text, timestamp, unsent badge, media URL preview/download button, `Copy`, `Delete`, `Clear account retained DMs`.

---

## 8. Rust Backend, Data Schemas & Cross-Platform Parity

### 8.1 IPC Commands (`src-tauri/src/commands.rs`)
Replacing all legacy `gridview-*://` custom URI schemes (which risk deadlocks on WebView2 `on_navigation`):
- `get_settings(account_id: u8) -> EffectiveSettings` (merges global `language`, assigned profile, and per-account `accountState[account_id]`)
- `save_settings_state(state: SettingsStore) -> ()` *(local-ui only)* — emits `rocket://settings-updated` to all windows
- `set_account_quick_state(account_id: u8, patch: QuickStatePatch)` *(remote-allowed)* — updates **per-account** quick toggles (`discreetMode`, `autoScroll`, `layout`, `tileSize`) without affecting other accounts sharing the same profile **[User-decided: 5]**
- `open_utility_window(kind: UtilityKind, section: Option<String>, account_id: u8)` (`Settings` | `Downloads` | `RetainedDms` — dispatched asynchronously on main thread, never inside `on_navigation`; shared window inherits theme/font/accent from `account_id` that opened it **[User-decided: 5]**)
- `open_dm_drawer(account_id: u8)` (async-safe positioning docked to `account-{id}` right edge; injects `inject.js`!)
- `account_action(action: AccountAction)` (`List` | `Add` | `Switch(u8)`)
- `set_account_username(account_id: u8, username: String)`
- `enqueue_downloads(account_id: u8, items: Vec<DownloadRequest>) -> Vec<String>` (returns job IDs; accepts optional quality candidate lists from `image_versions2`/`video_versions`; bounded worker pool, max 3 concurrent **[Builder call]**, emits `rocket://download-progress`)
- `list_downloads(filter: DownloadFilter) -> Vec<DownloadRecord>` *(local-ui only)*
- `retry_download(job_id: String)` / `delete_download(job_id: String, delete_file: bool)` / `clear_downloads(mode: String)` *(local-ui only)*
- `reveal_in_folder(path: String)` *(local-ui only; validates path is inside configured download dir or retained media dir)*
- `pick_download_dir() -> Option<String>` *(local-ui only; native dialog in Rust)*
- `get_cache_stats() -> CacheStats` / `clean_cache(include_retained_media: bool) -> u64` *(local-ui only; app-managed files only)*
- `wipe_webview_data(account_id: Option<u8>)` *(local-ui only; confirmed full sign-out & WebView wipe)*
- `retain_dm_message(account_id: u8, msg: RetainedDmInput)` *(remote-allowed; caches media bytes eagerly under capped `retained_media/`)*
- `list_retained_dms(account_id: Option<u8>, query: Option<String>) -> Vec<RetainedDmRecord>` *(local-ui only)*
- `delete_retained_dm(id: String)` / `clear_retained_dms(account_id: u8)` *(local-ui only)*
- `export_settings()` / `import_settings() -> Option<SettingsStore>` *(local-ui only; opens native OS Save/Open dialogs in Rust — zero raw paths from JS)*
- `export_diagnostics(payload: serde_json::Value) -> String` *(local-ui only)*
- `get_platform_info() -> PlatformInfo` (`os`, `mod_key`, `alt_key`, `app_version`, `arch`)

### 8.2 JSON Persistence (`src-tauri/src/store.rs`)
Stored under `app.path().app_data_dir()` with atomic write-temp-rename (`*.tmp` → final file):
- `settings.json` (**scoping [User-decided: 5]**: `language` is global; `appearance`, `tabBar`, `downloads.dir`, `stealth.*Exclude`, and `profileTools.statSpoofs` are **profile-scoped**; quick toggles `discreetMode`, `autoScroll`, `layout`, `tileSize` are **per-account** in `accountState`):
  ```json
  {
    "version": 1,
    "language": "vi",
    "defaultProfileId": "default",
    "accountProfiles": { "1": "default" },
    "accountState": {
      "1": { "discreetMode": false, "autoScroll": false, "layout": "square", "tileSize": 260 }
    },
    "profiles": {
      "default": {
        "id": "default",
        "name": "Default",
        "appearance": { "theme": "oled", "accent": "#F99131", "fontFamily": "system", "fontScale": 100 },
        "tabBar": { "visible": ["home","explore","reels","messages","notifications","saved","profile"], "hidden": ["places"] },
        "feed": { "defaultFeed": "following", "hideAds": true, "hideSuggestions": true, "hiddenActions": [], "disableAutoplay": false, "likeConfirm": false, "preventGroupShare": true, "dateFormat": "relative" },
        "reels": { "disableDoomscroll": false, "doomscrollLimit": 10, "hideSuggestions": true },
        "stories": { "preventAutoAdvance": false, "hideSuggestions": true, "searchViewers": true, "dateFormat": "relative" },
        "stealth": { "storiesHideSeen": false, "storiesLocalAutoSeen": false, "storiesExclude": [], "dmHideSeen": false, "dmHideTyping": false, "dmRetainDeleted": false, "dmExclude": [], "stripLinkTracking": true },
        "profileTools": { "viewImage": true, "copyMenu": true, "showStats": true, "followBackBadge": true, "statSpoofs": {} },
        "downloads": { "dir": null, "quality": "ask", "filenameTemplate": "rocket-{author}-{id}-{index}" }
      }
    }
  }
  ```
- `downloads.json`: array of `{ id, accountId, url, author, mediaType, status, filePath, bytesTotal, bytesDone, error, createdAt, finishedAt }`.
- `retained_dms.json`: capped ring buffer (default 1,000 messages/account **[Builder call]**) of `{ id, accountId, threadId, sender, text, mediaUrls, localMediaPaths, originalTs, unsentAt }` (media eagerly saved under `app_data_dir()/retained_media/` with 500 MB default cap and oldest-eviction).
- Legacy `accounts.txt` / `account-{n}.txt` preserved and migrated automatically so existing accounts keep working, keeping exact `store_id` byte layout (`main.rs:213-217`, `id[15] = n` raw byte).

### 8.3 Fixing All 6 Verified Cross-Platform Blockers (`src-tauri/src/platform.rs`, `notify.rs`, `build.yml`)
1. **Icons**: Generate Rocket-styled planet/rocket PNGs (`32/128/256/512`), `src-tauri/icons/icon.ico` (Windows), and `src-tauri/icons/icon.icns` (macOS); reference all in `tauri.conf.json`.
2. **Deadlock-free IPC**: Zero window creation inside `on_navigation`; all actions flow through `#[tauri::command]` + async dispatch.
3. **Capabilities & Tauri v2**: Add `src-tauri/capabilities/local-ui.json` and `src-tauri/capabilities/instagram-remote.json` (scoping remote IG pages strictly to our validated app commands; no raw `fs`/`shell` plugins exposed to remote origins).
4. **Badge count (`notify.rs`)**: `#[cfg(target_os = "macos")]` calls `set_badge_count(Some(count))`; `#[cfg(target_os = "windows")]` draws a small orange/red numeric badge icon via `set_overlay_icon` (or safe no-op fallback on error).
5. **Menu bar (`platform.rs`)**: macOS keeps global top menu bar (i18n EN/VI, Rocket/View/Layout/Account/Help); Windows omits the global menu bar on `dm-{n}` and utility windows (and uses compact per-window menu or relies on the in-page Rocket top bar + shortcuts) so Vietnamese menus don't clutter every drawer.
6. **User-Agent & CI**:
   - `#[cfg(target_os = "macos")]`: Safari 18 desktop UA (`account-{n}`) + iPhone Safari 18 UA (`dm-{n}`).
   - `#[cfg(target_os = "windows")]`: omit Safari UA spoofing on `account-{n}` so Chromium WebView2 sends its native Chrome UA (avoids IG codec/DOM mismatches); use Android/Chrome mobile UA or desktop responsive inbox on `dm-{n}` **[Builder call: test both during Windows verification]**.
   - `.github/workflows/build.yml`: build matrix covering `aarch64-apple-darwin` (Apple Silicon), `x86_64-apple-darwin` (Intel), and `x86_64-pc-windows-msvc` (Windows test artifact).
   - Keep `profile_identifier` on both OSes (verified supported in Tauri v2 on macOS 14+ & Windows WebView2 Runtime 101+).

---

## 9. Testing & Verification Strategy

- **Rust unit tests** (`cargo test`): store atomic write/migration, CDN allowlist & filename template sanitization, download queue state machine & retry/cancel, URL tracking-param stripper parity, command validation (`valid_username`, `account_id` bounds, path traversal rejection in `reveal_in_folder`), unread title parser.
- **JS unit tests** (`node --test` using installed `node v24.18.0`, zero npm): `i18n` key parity (every EN key has a VI key), URL tracking stripper (`igsh`, `fbclid`, `utm_*`), custom date formatter, Tab Bar reorder/hide/restore logic, stealth payload detection helpers, Settings schema merge/migration.
- **Build & Windows visual verification**: `cargo check` / `cargo test` / `tauri build` (or dev run) on Windows WebView2 checking: fonts (`Inter`/`JetBrains Mono` rendered), Rocket Orange + Light/Dark/OLED themes, frosted menus, Settings + Tab Bar drag-and-drop + Downloads Manager, multi-account isolation, DM drawer launch with zero deadlock, toast/error states, and screenshot review.
- **macOS parity check**: CI matrix in `.github/workflows/build.yml` checks both `aarch64-apple-darwin` and `x86_64-apple-darwin` builds.

---

## 10. What Is Left to the Builder

- Exact live Instagram Web GraphQL query names, WebSocket message opcodes, and DOM selectors for Stories seen, DM read/typing/unsend, friendship follow-back status, and Sponsored labels (must be verified carefully and kept behind graceful fallbacks in `05-stealth-net.js` and `09-feed-grid.js`).
- Exact pixel tuning of frosted glass blur/rim/shadows on WebView2 vs WKWebView (may optionally add `window-vibrancy` crate on local utility windows if CSS blur alone feels flat).
- Concrete SVG path art for the Rocket diagonal icon and generated `icon.ico`/`icon.icns` rasterization (no external paid assets).
- Exact concurrency limit (`3`), retained DM ring-buffer cap (`1,000`/account), and debounce intervals (`45–150ms`) for scroll/observer hooks.
- Splitting the build into clean incremental phases/tasks during `writing-plans` (e.g., Phase 1a: cross-platform blockers + Rust IPC + store + fonts/tokens; Phase 1b: Settings/Tab Bar/Downloads local windows; Phase 1c: Modular overlay + menus + feed/adblock/profile/reels/stories; Phase 1d: stealth hooks + retained DMs + Windows runtime testing).
