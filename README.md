# GridView

[English](README.en.md) · **Tiếng Việt**

App cá nhân xem Instagram dạng lưới trên macOS (Intel, macOS 14 trở lên). Viết bằng Rust + Tauri.

## Giao diện

| Vuông | Gọn |
|---|---|
| ![Bố cục vuông](docs/vuong.jpg) | ![Bố cục gọn](docs/gon.jpg) |
| **Dọc** | **Ngang** |
| ![Bố cục dọc](docs/doc.jpg) | ![Bố cục ngang](docs/ngang.jpg) |

![Xem ảnh lớn](docs/xem-anh.jpg)

- **Lưới là màn hình chính** ở Trang chủ và Khám phá. Cmd+G để tắt hoặc bật lại.
- **Thanh trên:** quay lại, tải lại, Trang chủ, Khám phá, Reels, Tin nhắn, Thông báo.
- **Hàng story** trên đầu lưới; bấm để xem.
- **Thêm trên thanh:** Đã lưu, Địa điểm, Trang cá nhân, Đăng bài (mở hộp tải lên của Instagram; chưa hỗ trợ đăng story).
- **Thông báo macOS** khi số mục chưa đọc tăng, lúc app đang mở.
- **Trợ giúp > Báo cáo chẩn đoán:** chỉ gồm số đếm, dùng khi báo lỗi.
- **4 bố cục:** Vuông, Gọn, Dọc, Ngang (Cmd+Option+1..4).
- **Xem ảnh lớn:** bấm vào ảnh; phím ← → để chuyển, Esc để đóng.
- **Tải ảnh:** bấm ↓ trên ô, hoặc Cmd+S khi đang xem ảnh lớn.

<sub>Ảnh minh hoạ: mã giao diện của app chạy trong Chromium trên trang thử, không phải Instagram thật. Ảnh mẫu lấy từ scikit-image (CC0 / phạm vi công cộng) và scikit-learn (hoa: vultilion, đền: danielbuechele, CC BY 2.0, đã cắt vuông).</sub>

## Rủi ro tài khoản

App chèn mã vào trang Instagram. Việc này có thể trái điều khoản của Meta và dẫn tới checkpoint hoặc hạn chế tài khoản. Nên thử bằng tài khoản phụ và bật xác thực hai lớp.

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
