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

- **Lưới tự động điền đầy màn hình** ở Trang chủ, Khám phá, Trang cá nhân và Đã lưu (chống lặp ảnh theo shortcode và tên file CDN). Cmd+G để chuyển giữa dạng lưới và trang gốc ngay trong app.
- **Thanh điều khiển Liquid Glass cố định** trên mọi trang đã đăng nhập: quay lại, tải lại, Trang chủ, Khám phá (kèm ô tìm `@username` / `#hashtag`), Reels, Tin nhắn, Thông báo, Đã lưu, Địa điểm, Trang cá nhân (kèm tab `Bài viết` / `Reels` / `Đã lưu` / `Gắn thẻ`) và Đăng bài (mở hộp tải lên của Instagram ngay trong app; chưa hỗ trợ đăng story).
- **Hàng story** trên đầu lưới Trang chủ; bấm để xem trực tiếp trong app.
- **Giao diện tối giản, màu bổ túc dịu mắt** (Teal / Coral-Amber trên nền trung tính slate-graphite), hỗ trợ sáng/tối và giảm trong suốt/chuyển động theo cài đặt macOS.
- **Thông báo macOS** khi số mục chưa đọc tăng, lúc app đang mở.
- **Trợ giúp > Báo cáo chẩn đoán:** chỉ gồm số đếm, dùng khi báo lỗi.
- **4 bố cục:** Vuông, Gọn, Dọc, Ngang (Cmd+Option+1..4).
- **Xem ảnh lớn:** bấm vào ảnh; phím ← → để chuyển, Esc để đóng, hỗ trợ phát video khi có nguồn trực tiếp.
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
