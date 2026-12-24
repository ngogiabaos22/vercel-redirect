# Sổ chi tiêu

Nhắn “ăn trưa 30k” cho bot Telegram, khoản đó được ghi vào Google Sheet và hiện trên web. Web mở được ngay trong Telegram hoặc bằng trình duyệt.

App này độc lập với app redirect ở gốc repo.

## Dữ liệu nằm ở đâu

Google Sheet là nơi lưu duy nhất, không có cơ sở dữ liệu khác.

| Tab | App dùng thế nào |
| --- | --- |
| `Sheet1` | Đọc và ghi nhật ký, bắt đầu từ dòng dưới tiêu đề `THỜI GIAN` (cột A đến E). Không đụng phần tổng hợp phía trên. |
| `Cài đặt` | Chỉ đọc danh mục: thu nhập `D5:E9`, chi phí `D13:E21`, trả nợ `J5:K9`, tiết kiệm `J13:K21`. Đổi danh mục ở đây thì bot và web đổi theo. |
| `App_NoTietKiem` | App tự tạo khi bạn ghi khoản trả nợ hoặc tiết kiệm đầu tiên. |
| `App_MucTieu` | App tự tạo khi bạn lưu mục tiêu lần đầu. Mỗi dòng là một danh mục với 12 tháng, sửa tay trong sheet cũng được. |

Các tab báo cáo cũ (`Dữ liệu`, `Mục tiêu`, `Báo cáo tháng`, `Báo cáo năm`…) không bị sửa và app cũng không lấy số từ đó.

## Bốn màn hình

Bạn nhập tay hai thứ: các khoản phát sinh và mục tiêu. Còn lại app tự tính.

| Màn hình | Có gì |
| --- | --- |
| Tháng | Tổng bốn nhóm, tiền chưa phân bổ, bảng mục tiêu, thực tế, chênh lệch theo danh mục, chi cộng dồn theo ngày |
| Nhập liệu | Form nhập thu nhập, chi phí, trả nợ, tiết kiệm. Bấm vào một khoản để sửa hoặc xoá |
| Năm | Như màn hình Tháng nhưng tính cả năm, kèm biểu đồ 12 tháng |
| Mục tiêu | Nhập mục tiêu và ngân sách cho một tháng, đến hết năm hoặc cả 12 tháng |

Chưa phân bổ = thu nhập trừ chi phí, trả nợ và tiết kiệm.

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
| `tiết kiệm mua nhà 1tr` | Tiết kiệm 1.000.000đ, Mua nhà |
| `trả nợ thẻ tín dụng 900k` | Trả nợ 900.000đ, Thẻ tín dụng |
| `hôm qua ăn nhậu 230k` | Chi, ghi vào ngày hôm qua |
| `15/12 tiền điện 330k` | Chi, ghi vào ngày 15/12 |

Nhiều dòng là nhiều khoản. Ghi chú từng dùng sẽ được xếp vào danh mục của lần gần nhất, nên bấm **Đổi danh mục** hoặc **Đổi nhóm** một lần là bot nhớ.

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
