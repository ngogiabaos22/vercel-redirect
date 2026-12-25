=== TNP Trắc nghiệm (IQ, EQ, AQ, DISC, MBTI, Holland) ===
Requires at least: 5.8
Requires PHP: 7.4
Stable tag: 3.3.0

Tạo bài test IQ, EQ, DISC, MBTI, Holland cho WordPress: quản trị câu hỏi, chấm điểm trên máy chủ, trang kết quả chi tiết cho từng loại, lưu và thống kê kết quả.

== Cài đặt ==
1. Plugin → Cài mới → Tải plugin lên → chọn tnp-iq-test.zip → Kích hoạt. Menu mới: "Trắc nghiệm".
2. Trắc nghiệm → Cài đặt: bấm "Thêm 4 câu hỏi mẫu" (IQ) và "Tạo 4 bài test mẫu: EQ, DISC, MBTI, Holland" để xem thử.
3. Trắc nghiệm → Bài test: tạo bài test, đặt tên và chọn Loại. Bảng có sẵn shortcode để chép, ví dụ [tnp_test test="test-mbti"].
   Bài IQ chung: [tnp_iq_test] (các câu IQ không thuộc bài test nào).
   Tuỳ chọn: count="20" (số câu), time="15" (số phút tối đa; đồng hồ luôn đếm xuôi).

== Các loại bài test ==
* IQ: mỗi câu có 1 đáp án đúng. Bước cuối hỏi tuổi; kết quả là điểm IQ quy đổi theo độ tuổi.
* EQ: mỗi đáp án có Nhóm (Tự nhận thức, Tự điều chỉnh, Động lực, Đồng cảm, Kỹ năng xã hội) và Điểm (vd 1–4, phản ứng càng trưởng thành càng nhiều điểm). Kết quả: điểm EQ /100, mức độ, % từng nhóm, nhóm mạnh/yếu kèm gợi ý.
* AQ (chỉ số vượt khó, mô hình CORE của Paul Stoltz): mỗi câu đo một yếu tố C – Kiểm soát, O – Trách nhiệm, R – Phạm vi ảnh hưởng, E – Sức bền; đáp án tích cực hơn nhiều điểm hơn (vd 0–3). Kết quả: điểm AQ /100, mức độ, % từng yếu tố, yếu tố mạnh/yếu kèm gợi ý.
* DISC: mỗi đáp án thuộc D, I, S hoặc C (Điểm 1). Kết quả: nhóm chính (+ nhóm phụ nếu sát), biểu đồ DISC, điểm mạnh, điều cần lưu ý, phong cách làm việc.
* MBTI: mỗi câu thường 2 đáp án thuộc hai cực của một cặp (E/I, S/N, T/F, J/P). Nên có số câu đều cho 4 cặp. Kết quả: 1 trong 16 kiểu (vd INTJ – Nhà kiến trúc), % từng cặp, điểm mạnh, lưu ý, nghề gợi ý.
* Holland: mỗi câu là một hoạt động thuộc R, I, A, S, E hoặc C; đáp án là mức độ thích (vd Rất thích 3 … Không thích 0), cùng nhóm với câu. Kết quả: mã 3 chữ (vd RIA), mô tả và nghề gợi ý cho 3 nhóm, biểu đồ 6 nhóm.
Test tính cách không hỏi tuổi, không hiện đồng hồ (trừ khi đặt time="…").

== Nhập câu hỏi hàng loạt ==
Trắc nghiệm → Nhập câu hỏi: chọn bài test, dán văn bản, bấm "Kiểm tra" để xem trước rồi "Nhập câu hỏi".
  CÂU 1
  Nội dung câu hỏi
  A
  Đáp án A            (hoặc viết liền: A. Đáp án A)
  B
  Đáp án B
  ĐÁP ÁN: B                     ← bài IQ
  NHÓM: Tự điều chỉnh           ← EQ, Holland: một nhóm cho cả câu
  NHÓM: A=D, B=I, C=S, D=C      ← DISC, MBTI: nhóm từng đáp án
  ĐIỂM: A=1, B=3, C=1, D=0      ← điểm từng đáp án (bỏ trống = 1)
Nhóm ghi bằng chữ cái/khoá (sr, D, E…) hoặc tên (Tự điều chỉnh, Thủ lĩnh, Influence…). Dòng bắt đầu bằng # là ghi chú.
Ảnh (tải lên Thư viện Media trước, ghi theo tên ảnh, tên file, đường dẫn hoặc ID):
  ẢNH: câu 1                    ← đặt trước các đáp án: ảnh đề bài
  A. [ảnh: 1.1]                 ← đáp án là ảnh (có thể thêm chữ phía sau)
Quản trị viên cũng có thể nhập qua REST: POST /wp-json/tnp-iq/v1/admin/import (test, name, type, text, status, dry_run, replace, allow_no_answer).
GET /wp-json/tnp-iq/v1/admin/questions?test=… liệt kê câu hỏi; POST cùng đường dẫn với items=[{id, category, difficulty, explain}] để sửa hàng loạt.
Bài IQ: ghi "ĐÁP ÁN: ?" (hoặc bỏ trống) và bật allow_no_answer → câu được lưu Bản nháp; vào Sửa câu hỏi, chọn "Đáp án đúng" rồi Đăng.

== Xáo trộn đáp án ==
Trong Bài test → Sửa: "Xáo trộn thứ tự đáp án mỗi lượt làm" (mặc định bật khi tạo bài mới). Nhãn A, B, C… theo thứ tự hiển thị; máy chủ chấm theo đáp án gốc.

== Xuất / nhập đề bằng JSON ==
Chuyển trọn bộ đề (cài đặt bài test + toàn bộ câu hỏi, đáp án, nhóm/điểm, ảnh) sang bài khác hoặc web khác.
* Xuất: Trắc nghiệm → Bài test → rê chuột vào tên bài → "Xuất JSON" (hoặc nút "Xuất JSON" ở trang Sửa bài test).
* Nhập: cuối trang Bài test → khung "Nhập đề từ JSON": chọn file hoặc dán JSON, chọn "Tạo bài test mới" (dùng tên, loại, cài đặt trong file;
  slug trùng thì tự thêm -2, -3…) hoặc một bài có sẵn (giữ cài đặt của bài đó; câu cũ: giữ và thêm vào cuối, hoặc chuyển vào thùng rác).
  Tuỳ chọn: tải ảnh từ web khác về Thư viện, nhập dạng Bản nháp, chỉ kiểm tra file.
* Ảnh được ghi bằng link: cùng web thì dùng lại ảnh có sẵn; web khác thì tải về Thư viện (nếu bật tuỳ chọn).
* Quy ước (xem đầy đủ trong khung "Quy ước JSON"):
  { "format": "tnp-test", "version": 1,
    "test": { "name", "slug", "type": iq|eq|aq|disc|mbti|holland, "layout": step|list, "multi", "shuffle", "task": { "on", "tag" } },
    "questions": [ { "title", "type": question|image|grid, "body", "image", "status": publish|draft,
                     "correct" (IQ), "category" (IQ: logic|number|verbal|spatial), "difficulty" (IQ: 1–5), "explain",
                     "options": [ { "text", "image", "group" (test tính cách), "points" } ] } ] }
  group — EQ: sa, sr, mo, em, ss · AQ: C, O, R, E · DISC: D, I, S, C · MBTI: E, I, S, N, T, F, J, P · Holland: R, I, A, S, E, C.
  IQ thiếu "correct" → câu lưu nháp. Câu sai quy ước (thiếu tiêu đề, ít hơn 2 hoặc hơn 8 đáp án, group sai) bị bỏ qua và báo lỗi theo số câu.
* REST cho quản trị viên: GET /wp-json/tnp-iq/v1/admin/export?test=slug · POST /wp-json/tnp-iq/v1/admin/import-json (data, test, mode, status, sideload, dry_run).

== Cửa sổ làm bài nằm trên popup khác ==
Cửa sổ bài test (mở bằng nút #tnp-test=…) luôn nằm trên các popup khác của trang (khuyến mãi, lightbox của theme…), chỉ nằm dưới popup nhiệm vụ Traffic Hila.

== Bắt buộc trả lời đủ câu ==
Trắc nghiệm → Bài test → Sửa → mục "Nộp bài": tích "Phải trả lời đủ tất cả câu mới được nộp bài". Khi người làm bấm Nộp bài mà còn câu trống, hiện thông báo "Bạn còn N câu chưa trả lời. Vui lòng trả lời toàn bộ câu hỏi để nhận kết quả chính xác." với hai nút Đóng và "Đến câu chưa làm" (đưa tới câu trống đầu tiên; dạng dải câu thì các câu trống được viền đỏ). Hết giờ thì bài vẫn tự nộp. Bài không tích giữ hộp hỏi "Vẫn nộp bài?" như cũ. Bật/tắt nhanh ngay ở danh sách Trắc nghiệm → Bài test: công tắc ở cột "Làm đủ câu", hoặc tích nhiều bài rồi chọn Hành động hàng loạt → "Bật bắt buộc làm đủ câu" / "Tắt bắt buộc làm đủ câu" → Áp dụng.

== Cách trình bày và chọn nhiều đáp án ==
Trắc nghiệm → Bài test → Sửa (hoặc khi thêm mới) → "Cách trình bày". Hai tuỳ chọn độc lập, dùng cho mọi loại bài:
* Từng câu (mặc định): mỗi lần một câu, bấm "Câu tiếp" (câu chọn một tự sang câu sau).
* Dải câu: tất cả câu trên một trang, cuộn để làm. Mỗi câu có nút "Lát kiểm tra lại" để đánh dấu; thanh dưới cùng hiện số câu đã trả lời,
  số câu cần xem lại (bấm để nhảy tới) và nút "Nộp bài". Nộp khi còn câu trống: các câu đó được đánh dấu đỏ.
* "Cho chọn nhiều đáp án mỗi câu" (không áp dụng cho IQ): đáp án hiện ô vuông, chọn/bỏ chọn tuỳ ý; điểm của mọi đáp án được chọn
  đều được cộng vào nhóm của đáp án đó. Phần trăm mỗi nhóm = điểm đạt / tổng điểm có thể đạt của nhóm.
  Ví dụ Holland: mỗi câu 6 đáp án thuộc R, I, A, S, E, C (NHÓM: A=R, B=I, C=A, D=S, E=E, F=C), người làm chọn mọi đáp án đúng với mình.
Cột "Loại" trong danh sách Bài test ghi thêm "Dải câu" / "Chọn nhiều" nếu bật.

== Nhiệm vụ (kết nối Traffic Hila) ==
Bắt người làm bài làm nhiệm vụ của Traffic Hila (traffic.io.vn) và nhập mã đúng mới xem được kết quả, giống TestSpace.
* Trắc nghiệm → Cài đặt → "Web nhiệm vụ (Traffic Hila)": địa chỉ web cài Traffic Hila (mặc định https://traffic.io.vn).
* Trắc nghiệm → Bài test → Sửa (hoặc khi thêm mới) → mục "Nhiệm vụ":
  - Công tắc "Yêu cầu làm nhiệm vụ trước khi xem kết quả": bật/tắt yêu cầu.
  - Ô Tag: trùng "Tag phân loại" của nhiệm vụ bên Traffic Hila (để trống = nhiệm vụ bất kỳ). Tắt công tắc vẫn giữ Tag.
  Bảng danh sách Bài test có cột "Nhiệm vụ": bấm công tắc để bật/tắt ngay (lưu tự động, không cần mở trang Sửa), kèm tag.
* Khi nộp bài: hiện popup nhiệm vụ của Traffic Hila (giao diện chỉnh ở Hila → Cài đặt → Giao diện Popup). Người dùng nhập mã → máy chủ web này
  gửi mã sang Hila (/iats/v1/code/verify) để kiểm tra; đúng mới chấm điểm và trả kết quả, sai thì popup báo lỗi để nhập lại.
* Kết quả chỉ được tính sau khi mã đúng; mỗi mã dùng một lần, mỗi lượt làm bài cần một mã.
* Nếu máy chủ Traffic Hila không phản hồi hoặc lỗi, kết quả không được mở: popup báo "Chưa kiểm tra được mã nhiệm vụ…" để người làm bài thử lại sau (bài làm vẫn giữ trên trang).
* Hết nhiệm vụ: trước khi mở popup, plugin hỏi Traffic Hila còn nhiệm vụ cho người này không. Nếu Hila báo không còn (người này đã làm hết nhiệm vụ của tag hôm nay, hoặc mọi nhiệm vụ đã đạt giới hạn / đang tắt) thì cho xem kết quả luôn, không hiện popup. Tối đa 20 lần mỗi IP mỗi ngày.

== Mở bài test bằng nút (cửa sổ bật lên) ==
Bấm nút là bài test hiện ngay trong cửa sổ bật lên, vào thẳng câu 1, không cần trang riêng. Dùng được với mọi nút/liên kết trên web (Flatsome Button, menu, ảnh…):
* Đặt Link của nút là:  #tnp-test=test-iq   (thay test-iq bằng slug bài test; "#tnp-test" = bài IQ chung).
  Có thể giữ link cũ phía trước, ví dụ https://tracnghiemplus.com/bai-thi/test-iq-mien-phi/#tnp-test=test-iq — khi plugin tắt, nút vẫn mở trang cũ.
* Hoặc thêm thuộc tính data-tnp-test="test-iq" cho phần tử bất kỳ.
* Hoặc dùng shortcode nút: [tnp_button test="test-iq" text="Test IQ nhanh"] (class="primary" mặc định, đổi được).
* Gửi link thẳng tới bài test: https://tracnghiemplus.com/trang-bat-ky/#tnp-test=test-iq
Đóng bằng nút ×, phím Esc hoặc bấm ra ngoài. Mã mở cửa sổ rất nhẹ (~3 KB); phần bài test chỉ tải khi bấm nút.

== Câu hỏi trong bài test ==
Trắc nghiệm → Bài test → bấm Sửa một bài: cuối trang có bảng toàn bộ câu hỏi của bài (hình, đề bài, nhóm, độ khó, đáp án, trạng thái, thứ tự), số câu đang được dùng trong bài thi, nút "Thêm câu hỏi vào bài này" (tự chọn sẵn bài test) và "Mở trong Quản lý câu hỏi".

== Hiển thị trên điện thoại ==
Mỗi câu (đề, ảnh đề, đáp án và nút Câu trước/Câu tiếp) tự co ảnh để vừa một màn hình, không cần cuộn; trang tự cuộn để câu hỏi nằm ngay dưới thanh menu.

== Thêm câu hỏi ==
Trắc nghiệm → Thêm câu hỏi (chọn bài test ở khung "Bài test" bên phải trước):
* Tiêu đề = câu hỏi (ví dụ: Hình nào điền vào ô trống?).
* Kiểu đề bài:
  - Câu hỏi: đề bằng chữ; ô "Nội dung câu hỏi" cho đề dài (đoạn văn, dữ kiện, dãy số) và ảnh minh hoạ tuỳ chọn.
  - Ảnh đề bài: đề nằm trong một ảnh (ví dụ ma trận hình đã ghép sẵn), ảnh là bắt buộc.
* Đáp án: từ 2 đến 8 (A–H). Bấm "+ Thêm đáp án" để thêm, "Xoá" để bỏ; chữ cái tự đánh lại. Mỗi đáp án là chữ, ảnh hoặc cả hai.
  - Bài IQ: chọn "Đáp án đúng" ở một đáp án.
  - Bài EQ, DISC, MBTI, Holland: mỗi đáp án chọn "Nhóm" và nhập "Điểm".
* Hiển thị đáp án tự động: có ảnh → lưới thẻ 2–4 cột; chỉ có chữ → danh sách (2 cột nếu đáp án ngắn, 1 cột trên điện thoại).
* Giải thích (ghi chú nội bộ, không hiện cho người làm). Với IQ: Nhóm năng lực, Độ khó 1–5 (trọng số điểm).
* Trường "Thứ tự" bên phải quyết định thứ tự câu khi không bật ngẫu nhiên.
Câu thiếu dữ liệu (thiếu đáp án đúng với IQ, đáp án chưa chọn nhóm với test tính cách…) được đánh dấu "Thiếu dữ liệu" và không đưa vào bài thi.

Mẹo ảnh: ảnh đáp án nên vuông, nền trong suốt (PNG/WebP), hình nằm giữa và cùng kích thước. Câu tạo bằng kiểu "Lưới hình" ở bản cũ vẫn hiển thị bình thường.

== Giao diện làm bài MBTI ==
Chỉ áp dụng cho bài loại MBTI ở cách trình bày "Từng câu", không bật "Chọn nhiều". Các bài IQ, EQ, AQ, DISC, Holland giữ nguyên giao diện cũ.
* Câu có 2 đáp án: hai thẻ A (tím) và B (cam) đặt cạnh nhau, bên dưới là thang 5 mức: Rất giống A, Hơi giống A, Phân vân, Hơi giống B, Rất giống B.
  - Chấm điểm: "Rất giống" tính gấp đôi điểm của đáp án, "Hơi giống" tính một lần, "Phân vân" không cộng cho bên nào nhưng vẫn tính là đã trả lời.
* Câu có từ 3 đáp án trở lên: đáp án là các thẻ lớn, chọn một.
* Chọn xong tự sang câu tiếp theo; vẫn có nút Câu trước / Câu tiếp để quay lại sửa. Ô số câu gập lại dưới nút "Danh sách n câu".
* Trên máy tính: phím 1–5 chọn mức (hoặc A, B… với câu nhiều đáp án), mũi tên trái/phải để chuyển câu.
* Tab Phân tích câu hỏi hiện thêm tỉ lệ "Phân vân" (dấu ?) cho từng câu.

== Giao diện làm bài Holland ==
Bài Holland vẫn trình bày như cài đặt của bài (dải câu lướt dọc hoặc từng câu). Mỗi đáp án có màu và biểu tượng theo nhóm sở thích mà đáp án đó được chấm: 🔧 Kỹ thuật (R), 🔬 Nghiên cứu (I), 🎨 Nghệ thuật (A), 🤝 Xã hội (S), 🚀 Quản lý (E), 📋 Nghiệp vụ (C); đáp án chưa gán nhóm hiện chữ cái A, B, C… Đáp án được chọn đổi sang màu nhóm và có dấu ✓. Câu có ảnh đáp án giữ kiểu thẻ ảnh cũ. Cách chấm điểm không đổi.

== Giao diện làm bài DISC ==
Bài DISC vẫn trình bày theo cài đặt của bài. Dạng từng câu: mỗi màn một câu, thanh tiến độ chia vạch theo số câu (bấm vạch để chuyển câu). Dạng dải câu: lướt dọc như cũ, đáp án là thẻ màu. Đáp án tô màu theo phong cách được chấm: 🎯 Quyết đoán (D), ✨ Ảnh hưởng (I), 🤝 Kiên định (S), 📐 Tuân thủ (C). Chọn một đáp án là tự sang câu sau. Phím A–D để chọn, ← → để chuyển câu. Cách chấm điểm không đổi.

== Giao diện làm bài EQ ==
Bài EQ dạng từng câu: câu có đúng 5 đáp án chữ (ví dụ Hoàn toàn không đồng ý → Hoàn toàn đồng ý) hiện thành thang 5 vòng tròn, vòng to ở hai đầu, nhãn lấy từ chữ của đáp án đầu, giữa và cuối, kèm dòng "Bạn chọn: …". Thứ tự vòng theo khoá đáp án gốc A→E (kể cả khi bật xáo trộn). Chọn là tự sang câu sau; "Danh sách N câu" để nhảy câu; phím 1–5 hoặc A–E để chọn. Dạng dải câu, câu có ảnh hoặc số đáp án khác 5 giữ giao diện cũ. Cách chấm điểm không đổi.

== Kết quả và thống kê ==
Trắc nghiệm → Kết quả (trang "Thống kê" cũ đã gộp vào đây). Bộ lọc chung cho mọi tab: bài test, thiết bị, khoảng ngày (mặc định Hôm nay; Hôm nay, Hôm qua, 7 ngày, 30 ngày, Tất cả, Tháng này hoặc chọn Từ ngày / Đến ngày theo lịch), so sánh với kỳ trước cùng số ngày, và cách xử lý lượt làm quá nhanh (dưới 2 giây mỗi câu: ẩn khỏi số liệu, tính cả, hoặc chỉ xem những lượt này).
* Tổng quan: lượt xem đề, lượt xem kết quả, thời gian làm trung bình và trung vị, giây mỗi câu, số lượt làm quá nhanh, số lượt mở kết quả bằng nhiệm vụ / hết nhiệm vụ; phễu hoàn thành (xem đề → trả lời câu 1 → nửa bài → bấm nộp → mở kết quả); phân bố thời gian làm bài; bảng theo từng bài test; giờ làm bài trong ngày; thiết bị và trang mở bài; bảng theo ngày. Cảnh báo khi một bài bật nhiệm vụ có từ 5 lượt bấm nộp từ hôm qua mà chưa lượt nào mở được kết quả bằng mã nhiệm vụ.
* Lượt làm: danh sách từng lượt (lọc theo cách mở kết quả, tìm theo kết quả như INFP hoặc 104), bấm một lượt để xem chi tiết: thời gian từng câu, điểm theo nhóm, thiết bị, trang mở bài, nút xoá lượt. Cuối trang: xoá mọi kết quả của bài đang lọc (hoặc toàn bộ khi chọn Tất cả bài test).
* Phân bố kết quả: MBTI (16 nhóm, 4 nhóm tính cách lớn, 4 cặp xu hướng), IQ (so với phân bố chuẩn), Holland (điểm trung bình từng nhóm, mã 3 chữ hay gặp), DISC (nhóm nổi trội), EQ / AQ (mức điểm, điểm trung bình từng nhóm).
* Phân tích câu hỏi (chọn một bài test): mỗi câu có số lượt, tỉ lệ chọn từng đáp án, tỉ lệ đúng (IQ), thời gian trung bình, tỉ lệ bỏ trống; đánh dấu câu rất ít người đúng hoặc câu gần như ai cũng chọn cùng một đáp án.
* Chuẩn IQ theo tuổi: so chuẩn đang dùng với dữ liệu thực tế.
* Xuất Excel: tệp .xlsx đúng theo bộ lọc đang chọn, gồm trang "Lượt làm" (mỗi lượt một dòng) và "Tổng hợp" (theo bài test). Máy chủ thiếu tiện ích ZipArchive thì xuất CSV.
Thời gian từng câu, các mốc phễu, thiết bị, trang mở bài và cách mở kết quả chỉ được ghi từ bản 3.0.0; các lượt làm trước đó vẫn hiện bình thường nhưng để trống những mục này.

== Trang kết quả IQ ==
Hiển thị: điểm IQ, xếp loại, phần trăm người cùng độ tuổi có điểm thấp hơn, vị trí trên đường cong phân phối chuẩn, ý nghĩa kết quả (đặc điểm + gợi ý phát triển), phân tích theo nhóm năng lực (điểm mạnh nhất, nên luyện thêm) và thang xếp loại. Không hiện số câu đúng, thời gian, tuổi hay đáp án.

== Cách tính IQ ==
Tỉ lệ điểm = tổng độ khó các câu đúng / tổng độ khó tất cả câu.
IQ = 100 + 15 × (tỉ lệ điểm − trung bình nhóm tuổi) / độ lệch chuẩn nhóm tuổi, cộng thưởng tốc độ (nếu bật; so với thời gian chuẩn = số câu × số giây chuẩn mỗi câu), giới hạn trong khoảng cài đặt.
Bảng chuẩn theo nhóm tuổi chỉnh ở Cài đặt. Trang Kết quả hiển thị tỉ lệ trung bình thực tế theo từng nhóm tuổi để hiệu chỉnh khi đã có đủ dữ liệu.

== Bảo mật ==
Đáp án đúng không gửi xuống trình duyệt; bài làm được chấm trên máy chủ. Mỗi lượt làm có mã ký số (không sửa được danh sách câu và giờ bắt đầu). Giới hạn 30 lượt nộp/giờ/IP. Địa chỉ IP chỉ lưu dạng mã băm.
