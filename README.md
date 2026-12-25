# GridView

[English](README.en.md) · **Tiếng Việt**

App cá nhân xem Instagram dạng lưới trên macOS (Intel, macOS 14 trở lên). Viết bằng Rust + Tauri.

## Giao diện

![Xem lưới, nền tối](docs/luoi.jpg)

| Xem ảnh lớn | Nền sáng |
|---|---|
| ![Xem ảnh lớn](docs/xem-anh.jpg) | ![Lưới nền sáng](docs/sang.jpg) |

- **Lưới (Cmd+G):** ảnh đã lướt qua được gom thành lưới, chỉnh cỡ ô bằng − và +, đổi nền bằng ◐.
- **Xem ảnh lớn:** bấm vào ảnh; dùng phím ← → để chuyển, Esc để đóng.
- **Tải ảnh:** bấm ↓ trên ô, hoặc Cmd+S khi đang xem ảnh lớn.

<sub>Ảnh minh hoạ: mã giao diện của app chạy trong Chromium trên trang thử, không phải Instagram thật. Ảnh mẫu lấy từ scikit-image (CC0 / phạm vi công cộng) và scikit-learn (hoa: vultilion, đền: danielbuechele, CC BY 2.0, đã cắt vuông).</sub>

## Phím tắt

| Phím | Chức năng |
|---|---|
| Cmd+G | Bật/tắt lưới |
| Cmd+= / Cmd+- | Ô lớn hơn / nhỏ hơn |
| Cmd+S | Tải ảnh/video đang xem vào Downloads |
| Cmd+1..9 | Chuyển tài khoản |

File DMG nằm ở tab Actions, mục Artifacts của lần build mới nhất.

App không có chữ ký Apple Developer: nếu macOS chặn, vào System Settings > Privacy & Security và chọn Open Anyway.

Không liên kết với Instagram hay Meta.
