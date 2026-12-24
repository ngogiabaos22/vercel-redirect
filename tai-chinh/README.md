# Sổ chi tiêu

Nhắn “ăn trưa 30k” cho bot Telegram, khoản đó được ghi vào Google Sheet và hiện trên web. Web mở được ngay trong Telegram hoặc bằng trình duyệt.

App này độc lập với app redirect ở gốc repo.

## Dữ liệu nằm ở đâu

Google Sheet là nơi lưu duy nhất, không có cơ sở dữ liệu khác.

| Tab | App dùng thế nào |
| --- | --- |
| `Sheet1` | Đọc và ghi nhật ký, bắt đầu từ dòng dưới tiêu đề `THỜI GIAN` (cột A đến E). Không đụng phần tổng hợp phía trên. |
| `Cài đặt` | Chỉ đọc danh mục thu `D5:E9` và danh mục chi `D13:E21`. Đổi danh mục ở đây thì bot và web đổi theo. |
| `App_NganSach` | App tự tạo khi bạn lưu ngân sách lần đầu. |

Các tab báo cáo cũ (`Dữ liệu`, `Mục tiêu`, `Báo cáo tháng`, `Báo cáo năm`…) không bị sửa. Chúng chỉ tính năm 2024. Trả nợ và tiết kiệm chưa có trong app.

## Cài đặt

### 1. Tạo bot

Nhắn `/newbot` cho [@BotFather](https://t.me/BotFather), giữ lại token.

### 2. Cho app quyền sửa sheet

1. Vào [Google Cloud Console](https://console.cloud.google.com/), tạo một project.
2. Bật [Google Sheets API](https://console.cloud.google.com/apis/library/sheets.googleapis.com).
3. Vào [Service Accounts](https://console.cloud.google.com/iam-admin/serviceaccounts), tạo một tài khoản, không cần gán vai trò. Mở tài khoản đó, chọn **Keys → Add key → JSON** để tải file.
4. Mở Google Sheet, bấm **Chia sẻ**, thêm email của service account (dạng `ten@project.iam.gserviceaccount.com`) với quyền **Người chỉnh sửa**.

### 3. Đưa lên Vercel

Tạo **project mới** từ repo này, đặt **Root Directory** là `tai-chinh`, rồi thêm các biến:

| Biến | Giá trị |
| --- | --- |
| `TELEGRAM_BOT_TOKEN` | Token ở bước 1 |
| `SHEET_ID` | Link Google Sheet, hoặc đoạn giữa `/d/` và `/edit` |
| `GOOGLE_SERVICE_ACCOUNT` | Toàn bộ nội dung file JSON ở bước 2 |
| `TELEGRAM_ALLOWED_IDS` | Để trống ở lần deploy đầu, điền ở bước 4 |

Nếu không chạy trên Vercel, thêm `APP_URL` là địa chỉ của app.

### 4. Kết nối

1. Mở `https://<địa-chỉ-app>/cai-dat`, bấm **Kết nối bot**.
2. Nhắn `/id` cho bot, điền số nhận được vào `TELEGRAM_ALLOWED_IDS` (nhiều người thì cách nhau bằng dấu phẩy), rồi deploy lại.
3. Trang `/cai-dat` báo “xong” cả bốn mục là dùng được.

## Cách nhắn

| Tin nhắn | Được ghi |
| --- | --- |
| `ăn trưa 30k` | Chi 30.000đ, Ăn uống |
| `đổ xăng 70` | Chi 70.000đ, Xăng xe |
| `lương 9tr4` | Thu 9.400.000đ, Lương |
| `+500k bán đồ cũ` | Thu 500.000đ, Thu nhập khác |
| `hôm qua ăn nhậu 230k` | Chi, ghi vào ngày hôm qua |
| `15/12 tiền điện 330k` | Chi, ghi vào ngày 15/12 |

Nhiều dòng là nhiều khoản. Ghi chú từng dùng sẽ được xếp vào danh mục của lần gần nhất, nên bấm **Đổi danh mục** một lần là bot nhớ.

Lệnh: `/homnay`, `/thang`, `/thang 11/2024`, `/gannhat`, `/web`.

## Bảo mật

- Chỉ các ID trong `TELEGRAM_ALLOWED_IDS` ghi và xem được. Người khác nhắn bot chỉ thấy ID của chính họ.
- Đăng nhập web bằng nút trong bot, không có mật khẩu. Link trình duyệt hết hạn sau 10 phút, phiên đăng nhập kéo dài 30 ngày.
- Nếu lộ token bot: lấy token mới từ BotFather, thay biến, deploy lại rồi bấm **Kết nối bot**. Mọi phiên cũ mất hiệu lực.

## Chạy trên máy

Cần Node 22.18 trở lên.

```bash
npm install
npm run demo   # dữ liệu mẫu, không cần cài đặt gì
npm test
```
