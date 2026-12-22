# Hiểu Mình: bản thiết kế web trắc nghiệm

Mở `index.html` bằng trình duyệt là chạy, không cần cài đặt.

- `data.js`: tên thương hiệu, danh mục, câu hỏi, quà, điều khoản
- `app.js`: các trang, chấm bài, credit, đổi quà
- `style.css`: màu và bố cục, sáng và tối

Dữ liệu là mẫu và chỉ lưu trong trình duyệt. Chưa có máy chủ, đăng nhập thật hay đối tác nhiệm vụ thật.

## Linh vật

`mascot.js` vẽ toàn bộ nhân vật bằng SVG, không dùng ảnh ngoài. `M('cat', { mood, prop, acc, shirt, scarf, pose })` trả về một hình.
`CAST` gán con vật cho 16 kiểu tính cách, `ACTOR` gán cho từng bài và từng môn.

## Bìa bài test

`cover.js` vẽ cảnh riêng cho từng bài và từng môn: `cover(q)`, `cover.icon(q)`, `cover.gift(g)`. Thêm bài mới thì thêm một cảnh trong `S`.

## Nối nhiệm vụ thật

Danh sách mẫu là `QUESTS` trong `data.js`. Luồng nằm trong `app.js`, mục "nhiệm vụ lấy mã": `startQuest`, `qOpen`, `finishQuest`.
Bản thật phải để máy chủ cấp nhiệm vụ, kiểm mã và cộng 500 credit; trình duyệt chỉ hiển thị.

## Trang quản trị

`admin.js`, mở bằng `#quan-tri`. Gồm: tổng quan, duyệt đổi quà, nhiệm vụ, người dùng, kho quà, nhật ký.
Đề thi do plugin riêng quản lý nên không có ở đây.
Dữ liệu mẫu lưu riêng trên trình duyệt (`hieu-minh-qt-1`), `sync()` đẩy nhiệm vụ và kho quà sang trang người dùng.
Bản thật: chặn theo vai trò ở máy chủ, mã thẻ và credit chỉ do máy chủ cấp, mọi thao tác ghi nhật ký kèm tên người làm.
