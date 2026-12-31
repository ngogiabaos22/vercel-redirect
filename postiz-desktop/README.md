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

## Dữ liệu

Nằm trong `%LOCALAPPDATA%\PostizDesktop`, hoặc `C:\ProgramData\PostizDesktop\<mã>` nếu tên người dùng Windows có dấu. Gỡ ứng dụng không xoá dữ liệu. Để sao lưu, hãy **Thoát** ứng dụng rồi chép cả thư mục. File `config.json` chứa mật khẩu cơ sở dữ liệu và khoá API ở dạng chữ thường, đừng chia sẻ.

## Giới hạn

- Bài chỉ được đăng khi máy bật và ứng dụng đang chạy. Bài trễ dưới 2 ngày được đăng khi mở lại.
- Instagram, Threads, TikTok… tự tải ảnh/video từ địa chỉ công khai: cần cấu hình Cloudflare R2.
- Tự động trả lời bình luận cần địa chỉ công khai (webhook của Meta).

## Tự build

GitHub Actions (`.github/workflows/postiz-desktop.yml`) build, cài thử và kiểm tra trên Windows. Trên máy Windows có Git, Node 22.24.0 và Go 1.27:

```bash
npm ci
npm run build
npm run dist
```

Nâng Postiz: đổi `versions.json`, `version` trong `package.json`, rồi kiểm tra `patches/` còn áp dụng được.
