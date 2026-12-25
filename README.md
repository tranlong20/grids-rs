# GridView

App cá nhân xem Instagram dạng lưới trên macOS (Intel, macOS 14 trở lên). Viết bằng Rust + Tauri.

## Hình minh hoạ

Ảnh chụp mã giao diện lưới của app chạy trong Chromium trên trang thử, với hình tạo ngẫu nhiên. Đây không phải ảnh chụp trên macOS hay từ Instagram thật.

### Xem lưới (Cmd+G)
![Ảnh hiển thị dạng lưới](docs/luoi.png)

### Ô lớn hơn (Cmd+=)
![Lưới với ô lớn](docs/o-lon.png)

### Tải ảnh (nút ↓ hoặc Cmd+S)
![Thông báo đã lưu vào Downloads](docs/tai-ve.png)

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
