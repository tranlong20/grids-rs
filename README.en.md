# GridView

**English** · [Tiếng Việt](README.md)

A personal Instagram grid viewer for macOS (Intel, macOS 14 or later), built with Rust and Tauri.

The app's interface is in Vietnamese.

## Interface

| Square | Brief |
|---|---|
| ![Square layout](docs/vuong.jpg) | ![Brief layout](docs/gon.jpg) |
| **Vertical** | **Horizontal** |
| ![Vertical layout](docs/doc.jpg) | ![Horizontal layout](docs/ngang.jpg) |

![Photo viewer](docs/xem-anh.jpg)

- **The grid is the main screen** on Home and Explore. Press Cmd+G to hide or show it.
- **Top bar:** back, reload, Home, Explore, Reels, Messages, Notifications.
- **Stories row** above the grid; click to view.
- **Also on the bar:** Saved, Places, Profile, New post (opens Instagram's upload dialog; posting stories is not supported).
- **macOS notifications** when the unread count goes up while the app is open.
- **Trợ giúp > Báo cáo chẩn đoán** (Help > Diagnostic report): counts only, for bug reports.
- **4 layouts:** Square, Brief, Vertical, Horizontal (Cmd+Option+1..4).
- **Photo viewer:** click a photo, use ← → to move and Esc to close.
- **Download:** click ↓ on a tile, or press Cmd+S in the viewer.
- **Multiple accounts:** add them from the **Tài khoản** (Accounts) menu. Each has its own login.

<sub>Screenshots are illustrative: the app's interface code running in Chromium on a test page, not real Instagram. Sample photos come from scikit-image (CC0 / public domain) and scikit-learn (flower: vultilion, temple: danielbuechele, CC BY 2.0, cropped square).</sub>

## Account risk

The app injects code into Instagram's website. This may be against Meta's terms and can lead to checkpoints or account restrictions. Try a secondary account first and enable two-factor authentication.

## Shortcuts

| Keys | Action |
|---|---|
| Cmd+G | Show or hide the grid |
| Cmd+= / Cmd+- | Larger / smaller tiles |
| Cmd+S | Download the current photo or video |
| Cmd+1..9 | Switch account |
| Cmd+Shift+H | Home |
| Cmd+R | Reload |

## Install

1. Open the **Actions** tab, pick the latest successful build and download **GridView-intel-dmg** under Artifacts (requires a GitHub login).
2. Unzip, open the DMG and drag **GridView** into Applications.
3. The app is not signed with an Apple Developer ID. If macOS blocks it, go to System Settings > Privacy & Security and choose **Open Anyway**.

## Limitations

- Some videos cannot be downloaded.
- A change to Instagram's website can break the grid or downloads.
- Modifying the site and downloading content may be against Instagram's terms. Use it for personal purposes only.

Not affiliated with Instagram or Meta.
