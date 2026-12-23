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

## Đổi quà phía người dùng

- Trang Đổi quà có khối giới hạn, số credit đang giữ. Yêu cầu của tôi có thanh tiến trình từng đơn.
- Chuông thông báo đọc `S.noti`; `tell()` trong `admin.js` ghi vào đó mỗi khi đơn đổi trạng thái.
- Không có trang lịch sử và ô tìm kiếm ở Khám phá. Bài chờ mở kết quả nằm ở Tổng quan.

## Trang quản trị

`admin.js`, mở bằng `#quan-tri`. Gồm: tổng quan, đổi quà, khiếu nại, kho mã thẻ, kho quà, sổ credit, người dùng, cấu hình, phân quyền, nhật ký.
Đề thi và nhiệm vụ do hệ thống khác quản lý nên không có ở đây.

- `plan()` xếp mỗi đơn vào một luồng: tự duyệt, duyệt tay hoặc tạm giữ, kèm lý do.
- `tick()` chạy mỗi giây: tự gửi mã khi hết giờ chờ, tự dừng khi nhiều thẻ lỗi, tự huỷ đơn quá hạn bổ sung.
- Credit: giữ khi gửi đơn, trừ hẳn khi duyệt, hoàn khi từ chối hoặc huỷ. Trang Sổ credit tự đối soát.
- Dữ liệu mẫu nằm ở `hieu-minh-qt-2` trong trình duyệt.

Bản thật: chạy `plan()` và cấp mã trong cùng một giao dịch ở máy chủ, mã hoá mã thẻ khi lưu, kiểm quyền từng thao tác, để tự duyệt ở trạng thái tắt trong vài tuần đầu.

- Phân quyền: `NEED` nối mỗi quyền với các thao tác. `gate()` ẩn nút, lớp bọc cuối tệp chặn thao tác. Ở bản thật máy chủ phải kiểm lại.
- Khiếu nại: của người dùng nằm ở `S.kn`, của tài khoản mẫu ở `D.kn`. Xử lý xong đơn thẻ lỗi thì khiếu nại liên quan tự đóng.
- `testBox()` trong `app.js` là công cụ test (cấp credit, bỏ giới hạn). Xoá trước khi chạy thật.
