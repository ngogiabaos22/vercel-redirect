# Postiz Desktop cho Windows

Đóng gói [Postiz](https://github.com/gitroomhq/postiz-app) v1.47.0 (AGPL-3.0) thành một file cài cho Windows 10/11 64-bit. Không cần Docker hay máy chủ. Đây là bản đóng gói không chính thức, không phải của nhóm Postiz.

## Bên trong có gì

| Phần | Là gì |
|---|---|
| `app/` | Ứng dụng Electron: cửa sổ, khay hệ thống, trang cài đặt, bật/tắt các dịch vụ |
| `app/gateway.js` | Địa chỉ duy nhất `http://localhost:4007`, thay cho nginx trong bản Docker |
| `runtime/` | Đảm bảo mọi tiến trình tắt theo ứng dụng và chỉ lắng nghe trên máy này |
| `kvserver/` | Máy chủ tương thích Redis, chỉ lưu trong bộ nhớ |
| `patches/` | Thay đổi trên mã nguồn Postiz: build gọn (standalone) và dùng workflow đã đóng gói sẵn |
| `versions.json` | Phiên bản Postiz, Node, Temporal, PostgreSQL |

PostgreSQL 17 và Temporal (chế độ một máy, lưu bằng SQLite) nằm sẵn trong bộ cài.

## Cần gì

Windows 10/11 64-bit, RAM từ 8 GB (Postiz dùng khoảng 2–2,5 GB), 4 GB đĩa trống khi cài, quyền quản trị để cài. Bộ cài chưa ký số nên Windows SmartScreen sẽ cảnh báo.

## Tài khoản

Không cần đăng ký hay đăng nhập: lần đầu mở, ứng dụng tự tạo một tài khoản trên máy này rồi vào thẳng Lịch. Ai mở được máy (đúng người dùng Windows) cũng mở được Postiz. Dữ liệu có từ bản trước, đã đăng ký bằng tay, vẫn dùng tài khoản đó.

Email và mật khẩu của tài khoản tự tạo nằm ở mục `owner` trong `config.json`, chỉ cần khi đăng nhập từ máy khác qua địa chỉ công khai. Muốn nhận thông báo qua email, điền **Email của bạn** trong Cài đặt → Nâng cao → Gửi email.

## Dữ liệu

Nằm trong `%LOCALAPPDATA%\PostizDesktop`, hoặc `C:\ProgramData\PostizDesktop\<mã>` nếu tên người dùng Windows có dấu. Gỡ ứng dụng không xoá dữ liệu. Để sao lưu, hãy **Thoát** ứng dụng rồi chép cả thư mục. File `config.json` chứa mật khẩu cơ sở dữ liệu và khoá API ở dạng chữ thường, đừng chia sẻ.

## Giới hạn

- Bài chỉ được đăng khi máy bật và ứng dụng đang chạy. Bài trễ dưới 2 ngày được đăng khi mở lại.
- Instagram, Threads, TikTok… tự tải ảnh/video từ địa chỉ công khai: cần cấu hình Cloudflare R2.
- Tự động trả lời bình luận cần địa chỉ công khai (webhook của Meta).

## Tự build

Cần Git, Node 22.24.0 và Go 1.27. Trên Windows:

```bash
npm ci
npm run build
npm run dist
```

Trên Linux cũng tạo được bộ cài Windows (bước cuối cần Wine 10 có phần 32-bit):

```bash
npm ci
TARGET=win32 npm run build
npm run dist
```

File cài nằm trong `dist/`. Workflow `.github/workflows/postiz-desktop.yml` build, cài thử và kiểm tra trên Windows, cần bật GitHub Actions cho repo.

`scripts/smoke.mjs` thử các dịch vụ từ đầu đến cuối (tài khoản tự tạo, tải ảnh, nối kênh WordPress giả, lên lịch và đăng bài). `scripts/ui-smoke.mjs` điều khiển cửa sổ thật.

Nâng Postiz: đổi `versions.json`, `version` trong `package.json`, rồi kiểm tra `patches/` còn áp dụng được.
