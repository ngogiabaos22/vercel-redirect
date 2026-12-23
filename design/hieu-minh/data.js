/* Dữ liệu mẫu. Đổi tên thương hiệu ở đây. */
const BRAND = 'Hiểu Mình';

const CATS = [
  { id: 'ca-nhan', name: 'Trắc nghiệm cá nhân', tab: 'Cá nhân', desc: 'Tính cách, năng lực, nghề nghiệp và sức khoẻ tinh thần.' },
  { id: 'dai-hoc', name: 'Trắc nghiệm đại học', tab: 'Đại học', desc: 'Đề ôn theo ngành và theo học phần.' },
  { id: 'lop', name: 'Trắc nghiệm lớp 1–12', tab: 'Lớp 1–12', desc: 'Đề giữa kì, cuối kì theo từng lớp và môn.' },
  { id: 'ngoai-ngu', name: 'Trắc nghiệm ngoại ngữ', tab: 'Ngoại ngữ', desc: 'Tiếng Anh, Nhật, Hàn và Trung.' },
  { id: 'giao-thong', name: 'Giao thông', tab: 'Giao thông', desc: 'Ôn luật và biển báo trước khi thi bằng lái.' }
];

/* ---------- Câu hỏi kiến thức: câu | đáp án đúng | sai | sai | sai | giải thích ---------- */
const BANK = {
  'Toán': `Nghiệm của phương trình 2x − 6 = 0 là|x = 3|x = −3|x = 6|x = 12|2x = 6 nên x = 3.
Đạo hàm của hàm số y = x³ là|3x²|x²|3x|x⁴/4|Quy tắc (xⁿ)′ = n·xⁿ⁻¹.
Giá trị của log₂ 8 là|3|2|4|8|Vì 2³ = 8.
Tam giác vuông có hai cạnh góc vuông 3 và 4 thì cạnh huyền bằng|5|6|7|25|Định lí Pythagoras: 3² + 4² = 25 = 5².
Gieo một con xúc xắc cân đối, xác suất ra mặt chẵn là|1/2|1/3|1/6|2/3|Có 3 mặt chẵn trong 6 mặt.`,
  'Ngữ văn': `Tác giả của Truyện Kiều là|Nguyễn Du|Nguyễn Trãi|Hồ Xuân Hương|Nguyễn Đình Chiểu|Truyện Kiều (Đoạn trường tân thanh) do Nguyễn Du sáng tác.
“Mặt trời của bắp thì nằm trên đồi / Mặt trời của mẹ, em nằm trên lưng” dùng biện pháp nổi bật nào ở câu sau?|Ẩn dụ|Nói quá|Liệt kê|Điệp âm|“Mặt trời của mẹ” ẩn dụ cho đứa con.
Tác phẩm “Vợ nhặt” là của nhà văn|Kim Lân|Nam Cao|Tô Hoài|Ngô Tất Tố|Truyện ngắn Vợ nhặt của Kim Lân.
Thể thơ lục bát có cặp câu|6 tiếng và 8 tiếng|7 tiếng và 7 tiếng|5 tiếng và 5 tiếng|8 tiếng và 6 tiếng|Câu lục 6 tiếng đi trước câu bát 8 tiếng.
Bình Ngô đại cáo được viết sau thắng lợi trước quân|Minh|Nguyên|Tống|Thanh|Nguyễn Trãi viết sau cuộc kháng chiến chống quân Minh.`,
  'Tiếng Anh': `She ___ to school every day.|goes|go|going|gone|Thì hiện tại đơn, chủ ngữ ngôi thứ ba số ít thêm -es.
If it rains, we ___ at home.|will stay|stayed|would stay|staying|Câu điều kiện loại 1: If + hiện tại đơn, will + V.
The opposite of “ancient” is|modern|old|huge|quiet|Ancient là cổ xưa, trái nghĩa với modern.
He has lived here ___ 2015.|since|for|from|at|Since đi với mốc thời gian.
This book is ___ than that one.|more interesting|interestinger|most interesting|interesting|So sánh hơn của tính từ dài dùng more.`,
  'Lịch sử': `Chiến thắng Bạch Đằng năm 938 gắn với nhân vật nào?|Ngô Quyền|Lý Thường Kiệt|Trần Hưng Đạo|Lê Hoàn|Ngô Quyền đánh tan quân Nam Hán năm 938.
Lý Công Uẩn dời đô từ Hoa Lư ra Đại La vào năm|1010|938|1054|1226|Năm 1010, đổi tên Đại La thành Thăng Long.
Bản Tuyên ngôn Độc lập được đọc tại Quảng trường Ba Đình ngày|2/9/1945|19/8/1945|19/12/1946|7/5/1954|Chủ tịch Hồ Chí Minh đọc ngày 2/9/1945.
Chiến dịch Điện Biên Phủ kết thúc thắng lợi vào ngày|7/5/1954|13/3/1954|21/7/1954|30/4/1975|Chiến dịch kéo dài từ 13/3 đến 7/5/1954.
Trống đồng Đông Sơn là hiện vật tiêu biểu của nền văn minh|Văn Lang – Âu Lạc|Chăm-pa|Phù Nam|Đại Việt|Trống đồng gắn với văn hoá Đông Sơn, thời Văn Lang – Âu Lạc.`,
  'Địa lí': `Đỉnh núi cao nhất Việt Nam là|Phan Xi Păng|Pu Ta Leng|Tây Côn Lĩnh|Ngọc Linh|Phan Xi Păng cao khoảng 3.143 m sau lần đo lại.
Việt Nam nằm ở phía đông của bán đảo|Đông Dương|Mã Lai|Triều Tiên|Ấn Độ|Nước ta ở rìa đông bán đảo Đông Dương.
Nguyên nhân chính tạo ra ngày và đêm luân phiên là|Trái Đất tự quay quanh trục|Trái Đất quay quanh Mặt Trời|Mặt Trăng quay quanh Trái Đất|Trục Trái Đất nghiêng|Trái Đất tự quay một vòng khoảng 24 giờ.
Đồng bằng lớn nhất nước ta là|Đồng bằng sông Cửu Long|Đồng bằng sông Hồng|Đồng bằng Thanh Hoá|Đồng bằng Tuy Hoà|Rộng khoảng 4 triệu ha.
Đại dương lớn nhất thế giới là|Thái Bình Dương|Đại Tây Dương|Ấn Độ Dương|Bắc Băng Dương|Thái Bình Dương chiếm khoảng một phần ba bề mặt Trái Đất.`,
  'Sinh học': `Bào quan được gọi là “nhà máy năng lượng” của tế bào là|Ti thể|Ribosome|Lysosome|Bộ máy Golgi|Ti thể là nơi hô hấp tế bào tạo ATP.
Quang hợp ở thực vật diễn ra chủ yếu tại|Lục lạp|Ti thể|Nhân tế bào|Không bào|Lục lạp chứa diệp lục hấp thụ ánh sáng.
Trong DNA, adenine liên kết bổ sung với|Thymine|Guanine|Cytosine|Uracil|A–T và G–C.
Đơn vị cấu tạo cơ bản của mọi cơ thể sống là|Tế bào|Mô|Cơ quan|Phân tử|Theo học thuyết tế bào.
Ở người bình thường, tế bào sinh dưỡng có số nhiễm sắc thể là|46|23|44|48|Bộ 2n = 46.`,
  'Hoá học': `Kí hiệu hoá học của natri là|Na|N|Ni|K|Na từ tên Latinh natrium.
Dung dịch có pH = 3 là môi trường|axit|bazơ|trung tính|lưỡng tính|pH nhỏ hơn 7 là môi trường axit.
Công thức phân tử của methane là|CH₄|C₂H₆|C₂H₄|CO₂|Methane là alkane đơn giản nhất.
Hạt mang điện tích dương trong hạt nhân là|proton|neutron|electron|ion âm|Neutron không mang điện, electron mang điện âm.
Liên kết trong phân tử NaCl chủ yếu là|liên kết ion|liên kết cộng hoá trị|liên kết hydrogen|liên kết kim loại|Hình thành giữa Na⁺ và Cl⁻.`,
  'Vật lí': `Đơn vị đo lực trong hệ SI là|newton|joule|watt|pascal|1 N = 1 kg·m/s².
Công thức định luật II Newton là|F = m·a|F = m·v|F = m/a|F = a/m|Gia tốc tỉ lệ thuận với lực, tỉ lệ nghịch với khối lượng.
Theo định luật Ohm, cường độ dòng điện bằng|U/R|U·R|R/U|U + R|I = U/R.
Vật rơi tự do gần mặt đất có gia tốc khoảng|9,8 m/s²|3,8 m/s²|19,6 m/s²|98 m/s²|Gia tốc trọng trường g ≈ 9,8 m/s².
Âm thanh không truyền được trong|chân không|nước|thép|không khí|Sóng âm cần môi trường vật chất.`,
  'Tin học': `Một byte gồm bao nhiêu bit?|8|4|16|10|1 byte = 8 bit.
Số nhị phân 101 bằng số thập phân nào?|5|3|6|101|4 + 0 + 1 = 5.
Thiết bị nào là thiết bị đầu vào?|Bàn phím|Loa|Máy in|Máy chiếu|Bàn phím đưa dữ liệu vào máy tính.
Trong Python, lệnh in ra màn hình là|print()|echo()|write()|show()|Hàm print() có sẵn trong Python.
Phần mềm nào là hệ điều hành?|Linux|Excel|Photoshop|Chrome|Linux quản lí phần cứng và chạy ứng dụng.`,
  'Kinh tế pháp luật': `Người đủ bao nhiêu tuổi có quyền bầu cử đại biểu Quốc hội?|18 tuổi|16 tuổi|20 tuổi|21 tuổi|Hiến pháp 2013: đủ 18 tuổi có quyền bầu cử.
Khi cung lớn hơn cầu, giá hàng hoá thường|giảm|tăng|không đổi|tăng gấp đôi|Người bán cạnh tranh để bán được hàng.
Cơ quan quyền lực nhà nước cao nhất của nước ta là|Quốc hội|Chính phủ|Toà án nhân dân tối cao|Viện kiểm sát|Theo Hiến pháp 2013.
Lạm phát là hiện tượng|mức giá chung tăng liên tục|giá một mặt hàng tăng|tiền tăng giá trị|sản lượng tăng|Lạm phát làm giảm sức mua của tiền.
Thuế giá trị gia tăng do ai chịu cuối cùng?|Người tiêu dùng|Nhà sản xuất|Ngân hàng|Người vận chuyển|Đây là thuế gián thu, tính trong giá bán.`,
  'Toán tiểu học': `7 × 8 bằng|56|54|48|64|Bảng nhân 7.
Hình vuông cạnh 5 cm có chu vi là|20 cm|25 cm|10 cm|15 cm|5 × 4 = 20.
Số liền sau của 99 là|100|98|101|90|99 + 1 = 100.
Lan có 12 cái kẹo, chia đều cho 3 bạn. Mỗi bạn được|4 cái|3 cái|6 cái|9 cái|12 : 3 = 4.
1 giờ bằng bao nhiêu phút?|60 phút|100 phút|30 phút|24 phút|1 giờ = 60 phút.`,
  'Tiếng Việt': `Từ nào viết đúng chính tả?|sạch sẽ|sạch sẻ|xạch sẽ|sạch xẽ|“Sạch sẽ” viết với s và dấu ngã.
Từ trái nghĩa với “chăm chỉ” là|lười biếng|siêng năng|cần cù|thông minh|Siêng năng, cần cù là từ đồng nghĩa.
Từ nào là từ láy?|long lanh|bàn ghế|sách vở|hoa quả|Long lanh lặp lại phụ âm đầu l.
Câu “Bạn làm bài xong chưa?” là kiểu câu|hỏi|kể|cảm|khiến|Cuối câu có dấu chấm hỏi.
Trong câu “Con mèo ngủ trên ghế”, từ chỉ hoạt động là|ngủ|mèo|ghế|trên|Ngủ là động từ.`,
  'Triết học Mác – Lênin': `Vấn đề cơ bản của triết học là mối quan hệ giữa|vật chất và ý thức|con người và xã hội|cái chung và cái riêng|lý luận và lịch sử|Ăngghen nêu là quan hệ giữa tư duy và tồn tại.
Quy luật chỉ ra nguồn gốc, động lực của sự phát triển là|thống nhất và đấu tranh của các mặt đối lập|lượng đổi – chất đổi|phủ định của phủ định|giá trị|Mâu thuẫn là nguồn gốc của vận động và phát triển.
Theo Lênin, vật chất là phạm trù chỉ|thực tại khách quan|cảm giác của con người|nguyên tử|ý niệm tuyệt đối|Thực tại khách quan tồn tại không lệ thuộc cảm giác.
Tiêu chuẩn của chân lý là|thực tiễn|ý kiến số đông|lý trí thuần tuý|niềm tin|Thực tiễn kiểm nghiệm tính đúng đắn của nhận thức.
Phép biện chứng duy vật gồm mấy quy luật cơ bản?|3|2|4|6|Ba quy luật và sáu cặp phạm trù.`,
  'Kinh tế vi mô': `Đường cầu dốc xuống thể hiện khi giá tăng thì|lượng cầu giảm|lượng cầu tăng|cầu tăng|cung giảm|Quy luật cầu, các yếu tố khác không đổi.
Chi phí cơ hội là|giá trị của lựa chọn tốt nhất bị bỏ qua|tổng tiền đã chi|chi phí cố định|chi phí chìm|Mọi lựa chọn đều có phương án bị bỏ qua.
Hai hàng hoá thay thế có hệ số co giãn chéo|dương|âm|bằng 0|bằng −1|Giá hàng này tăng làm cầu hàng kia tăng.
Doanh nghiệp tối đa hoá lợi nhuận tại mức sản lượng có|MR = MC|MR = 0|P = AVC|TR lớn nhất|Doanh thu biên bằng chi phí biên.
Thị trường có duy nhất một người bán là|độc quyền bán|cạnh tranh hoàn hảo|độc quyền nhóm|cạnh tranh độc quyền|Người bán duy nhất có sức mạnh định giá.`,
  'Marketing căn bản': `4P trong marketing gồm sản phẩm, giá, phân phối và|xúc tiến|con người|quy trình|lợi nhuận|Product, Price, Place, Promotion.
Phân khúc thị trường theo tuổi và thu nhập là phân khúc theo|nhân khẩu học|địa lý|hành vi|tâm lý|Tuổi, giới tính, thu nhập là biến nhân khẩu.
Giai đoạn doanh số tăng nhanh nhất trong vòng đời sản phẩm là|tăng trưởng|giới thiệu|bão hoà|suy thoái|Thị trường chấp nhận sản phẩm nhanh.
Chữ S trong SWOT là viết tắt của|Strengths|Sales|Strategy|Segments|Điểm mạnh, điểm yếu, cơ hội, thách thức.
Định giá thấp lúc mới ra mắt để giành thị phần là chiến lược|thâm nhập thị trường|hớt váng|theo gói|phân biệt|Ngược với hớt váng là đặt giá cao ban đầu.`,
  'Nguyên lý kế toán': `Phương trình kế toán cơ bản là|Tài sản = Nợ phải trả + Vốn chủ sở hữu|Tài sản = Doanh thu − Chi phí|Vốn = Tài sản + Nợ|Nợ = Tài sản + Vốn|Hai cách nhìn của cùng một nguồn lực.
Khi tài sản tăng, kế toán ghi vào bên|Nợ|Có|cả hai bên|không ghi|Tài khoản tài sản tăng ghi Nợ.
Báo cáo phản ánh tình hình tài chính tại một thời điểm là|bảng cân đối kế toán|báo cáo kết quả kinh doanh|báo cáo lưu chuyển tiền tệ|sổ nhật ký|Các báo cáo kia phản ánh một thời kỳ.
Hàng tồn kho thuộc nhóm|tài sản ngắn hạn|tài sản dài hạn|nợ ngắn hạn|vốn chủ sở hữu|Thường luân chuyển trong một chu kỳ kinh doanh.
Khấu hao là việc|phân bổ giá trị tài sản cố định vào chi phí|thanh lý tài sản|mua thêm tài sản|đánh giá lại nợ|Phân bổ dần trong thời gian sử dụng.`,
  'Pháp luật đại cương': `Văn bản có hiệu lực pháp lý cao nhất ở nước ta là|Hiến pháp|Bộ luật Dân sự|Nghị định|Thông tư|Mọi văn bản khác phải phù hợp với Hiến pháp.
Quy phạm pháp luật thường gồm giả định, quy định và|chế tài|kết luận|mở đầu|căn cứ|Ba bộ phận cấu thành.
Cơ quan ban hành luật là|Quốc hội|Chính phủ|Bộ Tư pháp|Uỷ ban nhân dân|Quốc hội thực hiện quyền lập hiến, lập pháp.
Theo Bộ luật Dân sự 2015, người thành niên là người từ đủ|18 tuổi|16 tuổi|20 tuổi|15 tuổi|Điều 20 Bộ luật Dân sự 2015.
Nghị định do cơ quan nào ban hành?|Chính phủ|Quốc hội|Toà án|Bộ trưởng|Chính phủ ban hành nghị định.`,
  'Mạng máy tính': `Mô hình OSI có mấy tầng?|7|4|5|6|Từ tầng vật lý đến tầng ứng dụng.
Giao thức đảm bảo truyền tin cậy ở tầng giao vận là|TCP|UDP|IP|ARP|TCP có bắt tay, đánh số và truyền lại.
Cổng mặc định của HTTPS là|443|80|22|21|HTTP dùng 80, SSH dùng 22.
DNS dùng để|phân giải tên miền thành địa chỉ IP|cấp phát IP động|mã hoá dữ liệu|định tuyến gói tin|Cấp IP động là việc của DHCP.
Địa chỉ IPv4 dài bao nhiêu bit?|32|64|128|48|IPv6 dài 128 bit.`,
  'Giải phẫu cơ sở': `Tim người có mấy ngăn?|4|2|3|5|Hai tâm nhĩ và hai tâm thất.
Xương dài nhất cơ thể người là|xương đùi|xương chày|xương cánh tay|xương mác|Xương đùi nối hông với gối.
Trao đổi khí ở phổi diễn ra tại|phế nang|khí quản|thanh quản|màng phổi|Phế nang có thành rất mỏng và nhiều mao mạch.
Đơn vị chức năng của thận là|nephron|neuron|phế nang|tiểu thuỳ|Mỗi thận có khoảng một triệu nephron.
Tuyến tiết insulin là|tuyến tuỵ|tuyến giáp|tuyến yên|tuyến thượng thận|Tế bào beta của đảo tuỵ tiết insulin.`,
  'Xác suất thống kê': `Xác suất của biến cố chắc chắn bằng|1|0|0,5|100|Xác suất nằm trong đoạn từ 0 đến 1.
Trung vị của dãy 2, 5, 9 là|5|2|9|5,33|Giá trị đứng giữa dãy đã sắp xếp.
Độ lệch chuẩn là|căn bậc hai của phương sai|bình phương phương sai|trung bình cộng|khoảng biến thiên|Cùng đơn vị với dữ liệu.
Nếu A và B độc lập thì P(A∩B) bằng|P(A)·P(B)|P(A)+P(B)|P(A)−P(B)|0|Định nghĩa của hai biến cố độc lập.
Trong phân phối chuẩn, khoảng ±1 độ lệch chuẩn chứa khoảng|68% dữ liệu|50% dữ liệu|95% dữ liệu|99,7% dữ liệu|Quy tắc 68–95–99,7.`,
  'Tâm lý học đại cương': `Thí nghiệm con chó và tiếng chuông gắn với|Pavlov|Freud|Maslow|Piaget|Phản xạ có điều kiện.
Tầng cao nhất trong tháp nhu cầu Maslow là|tự thể hiện|an toàn|được quý trọng|sinh lý|Phiên bản năm tầng phổ biến.
Phân tâm học do ai sáng lập?|Sigmund Freud|B. F. Skinner|Carl Rogers|Wilhelm Wundt|Freud đề xuất khái niệm vô thức.
Quên tên người vừa gặp vài phút trước liên quan chủ yếu đến|trí nhớ ngắn hạn|trí nhớ dài hạn|tri giác|tưởng tượng|Thông tin chưa được củng cố.
Các giai đoạn phát triển nhận thức của trẻ do ai đề xuất?|Jean Piaget|Ivan Pavlov|Alfred Adler|Carl Jung|Bốn giai đoạn từ cảm giác vận động đến thao tác hình thức.`,
  'Tiếng Nhật': `「ありがとう」 nghĩa là|Cảm ơn|Xin lỗi|Tạm biệt|Chào buổi sáng|Arigatou là lời cảm ơn.
Chữ 「水」 nghĩa là|nước|lửa|cây|đất|Đọc là mizu.
Trợ từ đánh dấu tân ngữ là|を|は|へ|も|Ví dụ: ごはんを食べる.
Số 7 trong tiếng Nhật đọc là|nana|hachi|roku|san|Cũng có thể đọc là shichi.
「おはよう」 dùng vào lúc|buổi sáng|buổi tối|trước khi ăn|khi ra về|Ohayou là chào buổi sáng.`,
  'Tiếng Hàn': `“감사합니다” nghĩa là|Cảm ơn|Xin chào|Xin lỗi|Tạm biệt|Gamsahamnida.
Bảng chữ cái tiếng Hàn gọi là|Hangeul|Hanja|Hiragana|Hán ngữ|Do vua Sejong ban hành.
“물” nghĩa là|nước|cơm|nhà|trường|Đọc là mul.
“학교” nghĩa là|trường học|bệnh viện|công ty|thư viện|Đọc là hakgyo.
Trật tự câu cơ bản của tiếng Hàn là|Chủ – Tân – Động|Chủ – Động – Tân|Động – Chủ – Tân|Tân – Chủ – Động|Động từ đứng cuối câu.`,
  'Tiếng Trung': `“谢谢” nghĩa là|Cảm ơn|Xin chào|Tạm biệt|Không sao|Đọc là xièxie.
Tiếng Trung phổ thông có mấy thanh điệu chính?|4|2|5|6|Bốn thanh, chưa kể thanh nhẹ.
“老师” nghĩa là|giáo viên|học sinh|bác sĩ|bạn bè|Đọc là lǎoshī.
“我是学生” nghĩa là|Tôi là học sinh|Tôi là giáo viên|Bạn là học sinh|Anh ấy đi học|是 nghĩa là “là”.
Hệ thống phiên âm Latinh của tiếng Trung là|Pinyin|Romaji|Hangeul|Kana|Bính âm Hán ngữ.`,
  'Luật giao thông': `Khi đèn tín hiệu màu đỏ, người lái xe phải|dừng trước vạch dừng|đi chậm qua giao lộ|bấm còi rồi đi|đi nếu đường vắng|Đèn đỏ là cấm đi.
Khi điều khiển xe tham gia giao thông, nồng độ cồn trong máu hoặc hơi thở|không được có|được dưới mức nhẹ|chỉ cấm với ô tô|chỉ cấm ban đêm|Luật cấm lái xe khi trong máu hoặc hơi thở có nồng độ cồn.
Người ngồi trên xe máy phải đội mũ bảo hiểm|và cài quai đúng quy cách|chỉ khi đi đường dài|chỉ khi trời mưa|chỉ người lái|Áp dụng cho cả người lái và người được chở.
Hiệu lệnh của cảnh sát giao thông khác với đèn tín hiệu thì phải theo|cảnh sát giao thông|đèn tín hiệu|biển báo|vạch kẻ đường|Hiệu lệnh của người điều khiển được ưu tiên cao nhất.
Khi có xe cứu thương phát tín hiệu ưu tiên đi tới, bạn phải|giảm tốc, nhường đường|tăng tốc chạy trước|giữ nguyên làn|bám theo sau|Mọi xe phải nhường đường cho xe ưu tiên.`,
  'Biển báo': `Biển hình tròn viền đỏ, nền trắng thường là biển|cấm|chỉ dẫn|cảnh báo nguy hiểm|hiệu lệnh|Nhóm biển báo cấm.
Biển tam giác viền đỏ, nền vàng là biển|cảnh báo nguy hiểm|cấm|hiệu lệnh|chỉ dẫn|Báo trước tình huống nguy hiểm.
Biển hình tròn nền xanh, hình vẽ trắng là biển|hiệu lệnh|cấm|cảnh báo|phụ|Báo điều phải thi hành.
Biển hình bát giác nền đỏ chữ STOP yêu cầu|dừng lại|giảm tốc độ|cấm đỗ|nhường đường khi cần|Xe phải dừng lại trước biển hoặc vạch.
Biển hình chữ nhật hoặc vuông nền xanh thường là biển|chỉ dẫn|cấm|cảnh báo|hiệu lệnh|Cung cấp thông tin hướng đi, địa điểm.`
};

/* ---------- Bài trắc nghiệm cá nhân ---------- */
const LIKERT = ['Rất không đúng', 'Không đúng', 'Lúc đúng lúc không', 'Đúng', 'Rất đúng'];
const FREQ = ['Không ngày nào', 'Vài ngày', 'Hơn một nửa số ngày', 'Gần như mỗi ngày'];
const DASSO = ['Không đúng với tôi', 'Đúng một phần', 'Đúng phần nhiều', 'Hoàn toàn đúng'];
/* câu trait: "khoá|câu" ; dấu trừ trước khoá = tính ngược */
const L = s => s.trim().split('\n').map(x => { const [k, t] = x.split('|'); return { t, k: k.replace('-', ''), r: k[0] === '-' } });

const HERO = [
  { ax: 'EI', t: 'Hết tuần, bạn nạp lại sức bằng cách', o: ['gặp bạn bè', 'ở một mình'] },
  { ax: 'NS', t: 'Nghe chuyện mới, bạn để ý', o: ['ý nghĩa phía sau', 'chi tiết cụ thể'] },
  { ax: 'FT', t: 'Khi phải chọn, bạn nghiêng về', o: ['cảm xúc mọi người', 'lý lẽ rõ ràng'] },
  { ax: 'PJ', t: 'Một chuyến đi vui là chuyến đi', o: ['tới đâu hay tới đó', 'có lịch trình'] }
];
const MBTIQ = `EI|Trong một buổi tiệc đông người, bạn thường|bắt chuyện với cả người lạ|ở gần vài người quen
EI|Khi có ý tưởng mới, bạn thích|nói ra để nghĩ tiếp|nghĩ kĩ rồi mới nói
EI|Sau một ngày họp liên tục, bạn thấy|còn hào hứng|cần yên tĩnh
EI|Trong nhóm mới, bạn thường|lên tiếng sớm|quan sát trước
EI|Điện thoại đổ chuông, bạn|bắt máy luôn|mong họ nhắn tin
NS|Khi đọc hướng dẫn, bạn|lướt lấy ý chính|đọc từng bước
NS|Bạn tin hơn vào|linh cảm về hướng đi|kinh nghiệm đã có
NS|Câu chuyện hấp dẫn bạn vì|những khả năng nó gợi ra|những chi tiết rất thật
NS|Khi học, bạn thích bắt đầu từ|bức tranh chung|ví dụ cụ thể
NS|Bạn hay nghĩ về|điều có thể xảy ra|việc đang diễn ra
FT|Bạn bè tâm sự chuyện buồn, bạn|lắng nghe và đồng cảm|cùng tìm cách giải quyết
FT|Một quyết định tốt là quyết định|hợp với giá trị của mình|hợp lý nhất
FT|Khi góp ý, bạn ưu tiên|sự nhẹ nhàng|sự thẳng thắn
FT|Khi nhóm tranh luận, bạn lo hơn về|không khí của nhóm|lập luận đúng sai
FT|Lời khen khiến bạn vui nhất là|“bạn thật ấm áp”|“bạn thật sắc sảo”
PJ|Với hạn nộp, bạn thường|dồn sức lúc gần hạn|làm đều từ sớm
PJ|Bàn làm việc của bạn|bày ra theo hứng|có chỗ cho từng thứ
PJ|Kế hoạch thay đổi phút chót, bạn thấy|cũng thú vị|khó chịu
PJ|Bạn thích để mọi việc|mở, còn đổi được|chốt xong sớm
PJ|Đi siêu thị, bạn|thấy gì cần thì mua|có danh sách trước`.split('\n').map(x => { const [ax, t, a, b] = x.split('|'); return { ax, t, o: [a, b] } });

const TYPES = {
  INTJ: ['Người lập bản đồ', 'Bạn nhìn xa, tự đặt chuẩn cao và thích biến ý tưởng phức tạp thành kế hoạch rõ ràng.'],
  INTP: ['Người gỡ nút', 'Bạn tò mò về cách mọi thứ vận hành và sẵn sàng nghĩ lại từ đầu nếu lập luận chưa ổn.'],
  ENTJ: ['Người cầm nhịp', 'Bạn quyết nhanh, sắp xếp người và việc tốt, thấy thoải mái khi phải chịu trách nhiệm.'],
  ENTP: ['Người mở lối', 'Bạn bật ra nhiều phương án, thích tranh luận và chán những gì lặp lại.'],
  INFJ: ['Người thắp đèn', 'Bạn nhạy với cảm xúc người khác và làm việc vì một ý nghĩa đủ lớn.'],
  INFP: ['Người giữ lửa', 'Bạn sống theo giá trị riêng, giàu tưởng tượng và rất trung thành với điều mình tin.'],
  ENFJ: ['Người kết nối', 'Bạn giúp người khác tiến bộ, đọc được không khí của nhóm và dẫn dắt bằng sự quan tâm.'],
  ENFP: ['Người gieo hứng', 'Bạn ấm áp, nhiều ý tưởng và khiến người xung quanh muốn thử điều mới.'],
  ISTJ: ['Người giữ nhịp', 'Bạn đáng tin, làm đến nơi đến chốn và thích quy tắc rõ ràng.'],
  ISFJ: ['Người chăm chút', 'Bạn nhớ những điều nhỏ của người khác và lặng lẽ giữ cho mọi việc êm xuôi.'],
  ESTJ: ['Người dựng khung', 'Bạn thực tế, tổ chức tốt và muốn việc chạy đúng như đã thống nhất.'],
  ESFJ: ['Người gắn bó', 'Bạn chu đáo, coi trọng tập thể và vui khi mọi người thấy được chào đón.'],
  ISTP: ['Người thợ khéo', 'Bạn bình tĩnh, giỏi xử lý tình huống và học nhanh nhất khi tự tay làm.'],
  ISFP: ['Người cảm sắc', 'Bạn nhẹ nhàng, tinh tế về cái đẹp và thích tự do theo cách riêng.'],
  ESTP: ['Người bắt sóng', 'Bạn phản ứng nhanh, thích hành động và học từ thực tế hơn là lý thuyết.'],
  ESFP: ['Người khuấy động', 'Bạn sống trọn hiện tại, dễ gần và mang năng lượng cho cả nhóm.']
};
const AXN = { E: 'Hướng ngoại', I: 'Hướng nội', N: 'Trực giác', S: 'Giác quan', F: 'Cảm xúc', T: 'Lý trí', P: 'Linh hoạt', J: 'Nguyên tắc' };

const RIASEC = { R: ['Kỹ thuật', 'Hợp việc làm với máy móc, công cụ, ngoài trời: cơ khí, xây dựng, nông nghiệp, kỹ thuật viên.'], I: ['Nghiên cứu', 'Hợp việc phân tích, tìm hiểu: khoa học, y dược, dữ liệu, công nghệ.'], A: ['Nghệ thuật', 'Hợp việc sáng tạo, tự do biểu đạt: thiết kế, viết, âm nhạc, truyền thông.'], S: ['Xã hội', 'Hợp việc giúp và dạy người khác: giáo dục, tư vấn, điều dưỡng, công tác xã hội.'], E: ['Quản lý', 'Hợp việc thuyết phục, dẫn dắt: kinh doanh, bán hàng, quản lý, luật.'], C: ['Nghiệp vụ', 'Hợp việc cần chính xác, có quy trình: kế toán, hành chính, ngân hàng, kiểm toán.'] };
const OCEAN = { O: ['Cởi mở', 'Bạn thích ý tưởng mới, nghệ thuật và trải nghiệm lạ.'], C: ['Tận tâm', 'Bạn ngăn nắp, có kế hoạch và làm đến cùng.'], E: ['Hướng ngoại', 'Bạn lấy năng lượng từ người khác và dễ bắt chuyện.'], A: ['Dễ chịu', 'Bạn đồng cảm, dễ hợp tác và tin người.'], N: ['Nhạy cảm', 'Bạn cảm nhận căng thẳng và thay đổi tâm trạng rõ hơn người khác.'] };

const PERSONAL = [
  { g: 'Tính cách', items: [
    { id: 'mbti', s: 'MBTI', n: '16 kiểu tính cách (MBTI)', kind: 'axes', qs: MBTIQ, d: '20 tình huống đời thường, bốn cặp xu hướng, một chân dung riêng của bạn.' },
    { id: 'enneagram', s: 'ENNE', n: 'Enneagram – 9 kiểu động lực', kind: 'traits', d: 'Tìm động lực đứng sau cách bạn phản ứng.', tr: { '1': ['Kiểu 1 – Cầu toàn', 'Bạn muốn làm đúng và sửa cho tốt hơn.'], '2': ['Kiểu 2 – Giúp đỡ', 'Bạn thấy mình có ích khi chăm lo cho người khác.'], '3': ['Kiểu 3 – Thành tựu', 'Bạn được thúc đẩy bởi mục tiêu và sự công nhận.'], '4': ['Kiểu 4 – Cá tính', 'Bạn tìm điều chân thật và khác biệt của mình.'], '5': ['Kiểu 5 – Quan sát', 'Bạn cần hiểu rõ trước khi hành động.'], '6': ['Kiểu 6 – Trung thành', 'Bạn lường trước rủi ro và tìm chỗ dựa tin cậy.'], '7': ['Kiểu 7 – Nhiệt tình', 'Bạn tìm niềm vui, tự do và nhiều lựa chọn.'], '8': ['Kiểu 8 – Bảo vệ', 'Bạn mạnh mẽ, thẳng thắn và che chở người yếu.'], '9': ['Kiểu 9 – Hoà giải', 'Bạn giữ bình yên và thấy được nhiều phía.'] },
      qs: L(`1|Tôi khó chịu khi việc làm chưa đúng chuẩn.
2|Tôi nhận ra người khác cần gì trước khi họ nói.
3|Tôi thấy ổn nhất khi đang đạt được điều gì đó.
4|Tôi thường thấy mình khác với số đông.
5|Tôi cần thời gian một mình để suy nghĩ.
6|Tôi hay nghĩ trước về điều có thể trục trặc.
7|Tôi luôn có vài kế hoạch vui đang chờ.
8|Tôi nói thẳng ngay cả khi khó nghe.
9|Tôi tránh xung đột để giữ không khí êm.
1|Tôi tự nhắc mình phải cố hơn nữa.
2|Tôi khó từ chối khi có người nhờ.
3|Tôi để ý người khác đánh giá mình thế nào.
4|Tôi sống sâu với cảm xúc của mình.
5|Tôi thích quan sát hơn là tham gia ngay.
6|Tôi hỏi ý kiến người tin cậy trước khi quyết.
7|Tôi mau chán khi việc lặp lại.
8|Tôi tự nhiên đứng ra bảo vệ người yếu thế.
9|Tôi dễ xuôi theo ý của mọi người.`) },
    { id: 'disc', s: 'DISC', n: 'DISC – phong cách làm việc', kind: 'pick', d: 'Chọn mô tả giống bạn nhất. Bản rút gọn 12 câu.', tr: { D: ['Nhóm D – Quyết đoán', 'Bạn đi thẳng vào kết quả, quyết nhanh và thích thử thách.'], I: ['Nhóm I – Ảnh hưởng', 'Bạn truyền hứng, cởi mở và thuyết phục bằng cảm xúc.'], S: ['Nhóm S – Ổn định', 'Bạn kiên nhẫn, lắng nghe và giữ nhịp cho cả nhóm.'], C: ['Nhóm C – Chuẩn mực', 'Bạn chính xác, cẩn thận và cần đủ dữ liệu.'] },
      qs: `Trong nhóm, tôi là người|đẩy việc về đích|làm mọi người vui|giữ hoà khí|soát lỗi
Khi có vấn đề, tôi|xử lý ngay|gọi mọi người cùng bàn|bình tĩnh chờ rõ ràng|tìm nguyên nhân
Tôi thích sếp|giao mục tiêu rồi để tôi làm|khen và truyền hứng|ổn định, dễ đoán|nói rõ tiêu chuẩn
Người khác hay nói tôi|quyết đoán|vui tính|dễ chịu|kĩ tính
Khi họp, tôi muốn|chốt nhanh|trao đổi sôi nổi|ai cũng được nói|có số liệu
Điều làm tôi mệt nhất là|chậm trễ|bị bỏ qua|thay đổi đột ngột|làm ẩu
Tôi thuyết phục bằng|sự chắc chắn|câu chuyện|sự kiên nhẫn|bằng chứng
Tôi tự hào khi|thắng thử thách|được yêu mến|được tin cậy|làm chuẩn xác
Lúc gấp, tôi|ra lệnh|động viên|làm phần của mình|lập danh sách kiểm tra
Email của tôi thường|ngắn, vào việc|thân mật|nhẹ nhàng|đầy đủ chi tiết
Tôi ngại nhất|mất quyền chủ động|bị từ chối|xung đột|bị sai
Cuối tuần lý tưởng là|chinh phục điều mới|tụ họp đông vui|ở bên gia đình|làm nốt sở thích tỉ mỉ`.split('\n').map(x => { const [t, ...o] = x.split('|'); return { t, o, ks: 'DISC' } }) },
    { id: 'big-five', s: 'BIG5', n: 'Big Five – 5 nét tính cách', kind: 'traits', tr: OCEAN, d: 'Năm nét lớn được dùng nhiều trong nghiên cứu tâm lý.', qs: L(`E|Tôi là linh hồn của các buổi tụ tập.
A|Tôi đồng cảm với cảm xúc của người khác.
C|Tôi làm việc nhà ngay, không để dồn.
N|Tâm trạng tôi thay đổi thường xuyên.
O|Tôi có trí tưởng tượng phong phú.
-E|Tôi không nói nhiều.
-A|Tôi ít quan tâm đến vấn đề của người khác.
-C|Tôi hay quên để đồ về chỗ cũ.
-N|Phần lớn thời gian tôi thấy thư giãn.
-O|Tôi không hứng thú với ý tưởng trừu tượng.
E|Tôi nói chuyện với nhiều người khác nhau ở bữa tiệc.
A|Tôi cảm nhận được cảm xúc của người khác.
C|Tôi thích sự ngăn nắp.
N|Tôi dễ buồn bực.
O|Tôi hiểu nhanh những ý tưởng phức tạp.`) },
    { id: 'hexaco', s: 'HEXA', n: 'HEXACO – 6 nét tính cách', kind: 'traits', d: 'Bổ sung nét Trung thực – Khiêm tốn vào năm nét quen thuộc.', tr: { H: ['Trung thực – Khiêm tốn', 'Bạn không thích lợi dụng người khác hay phô trương.'], M: ['Giàu cảm xúc', 'Bạn gắn bó và dễ xúc động.'], X: ['Hướng ngoại', 'Bạn tự tin khi ở cùng mọi người.'], A: ['Ôn hoà', 'Bạn dễ bỏ qua và ít giận lâu.'], C: ['Tận tâm', 'Bạn có tổ chức và chăm chỉ.'], O: ['Cởi mở', 'Bạn tò mò và yêu cái đẹp.'] }, qs: L(`H|Tôi không nịnh ai để được lợi.
M|Tôi dễ xúc động khi chia tay người thân.
X|Tôi thấy thoải mái khi nói trước đông người.
A|Tôi hiếm khi giận ai lâu.
C|Tôi lên kế hoạch trước để khỏi vội.
O|Tôi có thể ngắm tranh hay nghe nhạc rất lâu.
H|Tôi không thấy mình đáng được ưu ái hơn người khác.
M|Khi lo lắng, tôi cần có người ở bên.
X|Tôi thường là người mở lời trước.
A|Tôi nhẹ nhàng khi góp ý.
C|Tôi kiểm tra lại việc mình làm.
O|Tôi thích những cách nghĩ khác thường.`) },
    { id: 'huong-noi-ngoai', s: 'I/E', n: 'Hướng nội hay hướng ngoại', kind: 'traits', vs: 1, d: 'Bài ngắn 4 câu cho lúc chờ xe.', tr: { E: ['Hướng ngoại', 'Bạn được tiếp sức khi ở cùng người khác.'], I: ['Hướng nội', 'Bạn được tiếp sức khi có khoảng riêng.'] }, qs: L(`E|Tôi thích có nhiều cuộc hẹn trong tuần.
I|Tôi cần ở một mình sau khi gặp nhiều người.
E|Tôi nói ra để suy nghĩ rõ hơn.
I|Tôi thích trò chuyện một người hơn cả nhóm.`) },
    { id: 'sbti', s: 'SBTI', n: 'SBTI', soon: 1 }] },
  { g: 'Năng lực', items: [
    { id: 'iq', s: 'IQ', n: 'Tư duy logic (kiểu IQ)', kind: 'score', d: '8 câu quy luật, suy luận và hình khối. Cho biết điểm, không quy ra chỉ số IQ.', bank: `Số tiếp theo của dãy 2, 4, 8, 16 là|32|24|20|30|Mỗi số gấp đôi số trước.
Số tiếp theo của dãy 1, 1, 2, 3, 5, 8 là|13|11|12|10|Mỗi số bằng tổng hai số trước.
Mọi A là B. Mọi B là C. Kết luận nào chắc chắn đúng?|Mọi A là C|Mọi C là A|Không có C nào là A|Mọi B là A|Quan hệ bắc cầu.
Từ nào khác nhóm?|cà rốt|chuối|xoài|cam|Cà rốt là rau củ, còn lại là quả.
5 máy làm 5 sản phẩm trong 5 phút. 100 máy làm 100 sản phẩm trong|5 phút|100 phút|20 phút|1 phút|Mỗi máy làm một sản phẩm trong 5 phút.
Khối lập phương có bao nhiêu cạnh?|12|6|8|10|6 mặt, 8 đỉnh, 12 cạnh.
Hôm nay thứ Ba. 10 ngày nữa là thứ|Sáu|Năm|Bảy|Tư|10 = 7 + 3, thứ Ba thêm 3 ngày.
Ngày : Đêm = Nóng : ?|Lạnh|Lửa|Hè|Nắng|Cặp từ trái nghĩa.` },
    { id: 'eq', s: 'EQ', n: 'Trí tuệ cảm xúc (EQ)', kind: 'traits', d: 'Bốn mặt: hiểu mình, làm chủ mình, hiểu người, ứng xử.', tr: { M: ['Hiểu mình', 'Bạn gọi được tên cảm xúc của mình.'], Q: ['Làm chủ cảm xúc', 'Bạn bình tĩnh lại nhanh và chọn cách phản ứng.'], N: ['Thấu hiểu người khác', 'Bạn đọc được điều người khác chưa nói.'], U: ['Ứng xử', 'Bạn giữ được quan hệ tốt cả khi bất đồng.'] }, qs: L(`M|Tôi biết vì sao mình đang vui hay bực.
Q|Khi giận, tôi dừng lại trước khi nói.
N|Tôi nhận ra ai đó không ổn dù họ nói ổn.
U|Tôi nói lời khó mà vẫn giữ được quan hệ.
M|Tôi nhận ra cảm xúc của mình qua cơ thể.
Q|Tôi lấy lại bình tĩnh khá nhanh.
N|Tôi thử đặt mình vào vị trí người khác.
U|Tôi biết xin lỗi khi sai.
M|Tôi biết điều gì dễ làm mình nổi nóng.
Q|Tôi vẫn làm được việc khi tâm trạng xấu.
N|Tôi nghe hết rồi mới trả lời.
U|Tôi giúp hai người đang mâu thuẫn hiểu nhau.`) },
    { id: 'via', s: 'VIA', n: 'Điểm mạnh nổi bật', kind: 'traits', d: 'Sáu nhóm phẩm chất, tìm ra nhóm nổi trội của bạn.', tr: { W: ['Trí tuệ', 'Tò mò, ham học, sáng tạo.'], G: ['Can đảm', 'Dám nói, dám làm, bền bỉ.'], H: ['Nhân ái', 'Yêu thương và tử tế.'], J: ['Công bằng', 'Có trách nhiệm với tập thể.'], T: ['Tiết độ', 'Biết dừng, khiêm nhường.'], V: ['Siêu việt', 'Biết ơn, hy vọng, hài hước.'] }, qs: L(`W|Tôi hay tự học điều mới dù không ai yêu cầu.
G|Tôi nói điều mình tin dù thiểu số.
H|Tôi thích làm điều nhỏ cho người khác vui.
J|Tôi đối xử công bằng cả với người mình không thích.
T|Tôi biết dừng trước khi quá đà.
V|Tôi thường thấy biết ơn những điều bình thường.
W|Tôi thích nhìn một việc theo nhiều cách.
G|Tôi không bỏ giữa chừng.
H|Tôi dễ tha thứ và quan tâm người khác.
J|Tôi làm tròn phần việc của mình trong nhóm.
T|Tôi không cần khoe điều mình làm được.
V|Tôi tìm được chuyện vui cả trong ngày tệ.`) },
    ...['WAIS', 'WISC', 'Raven', 'Watson–Glaser', 'DAT', 'BMCT-II', 'CliftonStrengths'].map(n => ({ id: 'soon-' + n.toLowerCase().replace(/[^a-z0-9]/g, ''), s: ({ 'Watson–Glaser': 'WG', 'BMCT-II': 'BMCT', CliftonStrengths: 'CLIF', Raven: 'RAVN' })[n] || n, n, soon: 1 }))] },
  { g: 'Môn học thế mạnh', items: [['WIAT', 'WIAT-4'], ['KTEA', 'KTEA-3'], ['WRAT', 'WRAT5']].map(([s, n]) => ({ id: 'soon-' + s.toLowerCase(), s, n, soon: 1 })) },
  { g: 'Nghề nghiệp', items: [
    { id: 'holland', s: 'RIAS', n: 'Holland – nhóm nghề phù hợp', kind: 'traits', tr: RIASEC, d: 'Sáu nhóm sở thích nghề nghiệp, gợi ý ngành để tìm hiểu tiếp.', qs: L(`R|Tôi thích sửa đồ hỏng trong nhà.
I|Tôi thích tìm hiểu vì sao một hiện tượng xảy ra.
A|Tôi thích vẽ, viết, chụp ảnh hoặc chơi nhạc.
S|Tôi thích hướng dẫn người khác.
E|Tôi thích thuyết phục người khác theo ý mình.
C|Tôi thích sắp xếp giấy tờ, số liệu gọn gàng.
R|Tôi thích làm việc bằng tay hơn ngồi họp.
I|Tôi thích giải bài toán khó.
A|Tôi thích làm việc không theo khuôn mẫu.
S|Tôi thấy vui khi giúp ai đó vượt qua chuyện khó.
E|Tôi thích đứng ra tổ chức một việc.
C|Tôi thích quy trình rõ ràng.`) },
    { id: 'onet', s: 'ONET', n: 'Sở thích công việc', kind: 'traits', tr: RIASEC, d: 'Hỏi thẳng: bạn có thích làm việc này không?', qs: L(`R|Lắp ráp linh kiện điện tử
I|Nghiên cứu một loại thuốc mới
A|Sáng tác một bản nhạc
S|Dạy trẻ em đọc
E|Mở một cửa hàng riêng
C|Lập bảng tính theo dõi chi phí
R|Trồng và chăm sóc cây
I|Phân tích dữ liệu khảo sát
A|Thiết kế bìa sách
S|Tư vấn cho người gặp khó khăn
E|Đàm phán hợp đồng
C|Kiểm tra hồ sơ xem có sai sót`) },
    ...['SDS', 'Strong', 'KCIA', 'SWVI-r'].map(n => ({ id: 'soon-' + n.toLowerCase().replace('-', ''), s: ({ Strong: 'STRG', 'SWVI-r': 'SWVI' })[n] || n, n, soon: 1 }))] },
  { g: 'Sức khoẻ tinh thần', items: [
    { id: 'phq-9', s: 'PHQ9', n: 'Sàng lọc trầm cảm PHQ-9', kind: 'sum', opt: FREQ, screen: 1, d: '9 câu về 2 tuần vừa qua, thang bác sĩ thường dùng để sàng lọc.', src: 'PHQ-9 của Spitzer, Williams, Kroenke và cộng sự, được phép sao chép tự do.', pre: 'Trong 2 tuần qua, bạn có thường bị phiền vì:', bands: [[4, 'Tối thiểu'], [9, 'Nhẹ'], [14, 'Trung bình'], [19, 'Trung bình nặng'], [27, 'Nặng']], alarm: 8, qs: `Ít hứng thú hoặc ít thấy vui khi làm mọi việc
Cảm thấy buồn, chán nản hoặc tuyệt vọng
Khó ngủ, ngủ không yên hoặc ngủ quá nhiều
Mệt mỏi hoặc thiếu sức lực
Chán ăn hoặc ăn quá nhiều
Thấy mình tệ, thất bại hoặc làm gia đình thất vọng
Khó tập trung, ví dụ khi đọc báo hay xem tivi
Cử động, nói chậm đi, hoặc bồn chồn hơn bình thường
Nghĩ rằng thà chết đi hoặc muốn tự làm đau mình` },
    { id: 'gad-7', s: 'GAD7', n: 'Sàng lọc lo âu GAD-7', kind: 'sum', opt: FREQ, screen: 1, d: '7 câu về mức lo lắng, bồn chồn trong 2 tuần qua.', src: 'GAD-7 của Spitzer, Kroenke, Williams và cộng sự, được phép sao chép tự do.', pre: 'Trong 2 tuần qua, bạn có thường bị phiền vì:', bands: [[4, 'Tối thiểu'], [9, 'Nhẹ'], [14, 'Trung bình'], [21, 'Nặng']], qs: `Căng thẳng, lo âu hoặc bồn chồn
Không thể ngừng hoặc kiểm soát lo lắng
Lo lắng quá nhiều về nhiều chuyện
Khó thư giãn
Bứt rứt đến mức khó ngồi yên
Dễ bực bội, cáu kỉnh
Sợ như thể có chuyện khủng khiếp sắp xảy ra` },
    { id: 'dass-21', s: 'DASS', n: 'DASS-21', kind: 'dass', opt: DASSO, screen: 1, d: '21 câu đo ba mặt: trầm cảm, lo âu và căng thẳng trong tuần qua.', src: 'DASS-21 của Lovibond và Lovibond (1995), thuộc phạm vi công cộng.', pre: 'Trong tuần vừa qua:', qs: `S|Tôi thấy khó mà thoải mái được
A|Tôi bị khô miệng
D|Tôi dường như chẳng có chút cảm xúc tích cực nào
A|Tôi bị khó thở dù không làm việc gì nặng
D|Tôi thấy khó bắt tay vào làm việc
S|Tôi có xu hướng phản ứng thái quá
A|Tôi bị run, ví dụ run tay
S|Tôi thấy mình suy nghĩ quá nhiều
A|Tôi lo về tình huống khiến tôi hoảng sợ hoặc mất mặt
D|Tôi thấy chẳng có gì để mong đợi
S|Tôi thấy mình dễ bị kích động
S|Tôi thấy khó thư giãn
D|Tôi thấy chán nản, thất vọng
S|Tôi không chịu được điều gì cản trở việc đang làm
A|Tôi thấy mình gần như hoảng loạn
D|Tôi không thấy hăng hái với việc gì
D|Tôi thấy mình chẳng đáng làm người
S|Tôi thấy mình khá dễ tự ái
A|Tôi nghe rõ nhịp tim dù không vận động
A|Tôi hay sợ vô cớ
D|Tôi thấy cuộc sống vô nghĩa` },
    ...[['ADHD', 'ADHD'], ['ASRS', 'ASRS'], ['RADS', 'RADS'], ['BDI', 'BDI'], ['EPDS', 'EPDS']].map(([s, n]) => ({ id: 'soon-' + s.toLowerCase(), s, n, soon: 1 }))] }
];

/* ---------- Đề theo cấp học ---------- */
const HK = ['Giữa kì 1', 'Cuối kì 1', 'Giữa kì 2', 'Cuối kì 2'];
const S_THPT = ['Toán', 'Ngữ văn', 'Tiếng Anh', 'Lịch sử', 'Địa lí', 'Sinh học', 'Hoá học', 'Vật lí', 'Tin học', 'Kinh tế pháp luật'];
const S_TH = [['Toán', 'Toán tiểu học'], ['Tiếng Việt', 'Tiếng Việt'], ['Tiếng Anh', 'Tiếng Anh']];
const UNI = { 'Lý luận chính trị': ['Triết học Mác – Lênin'], 'Kinh tế': ['Kinh tế vi mô'], 'Quản trị và marketing': ['Marketing căn bản'], 'Tài chính, kế toán': ['Nguyên lý kế toán'], 'Pháp luật': ['Pháp luật đại cương'], 'Công nghệ thông tin': ['Mạng máy tính'], 'Y dược và sức khoẻ': ['Giải phẫu cơ sở'], 'Toán và thống kê': ['Xác suất thống kê'], 'Khoa học xã hội': ['Tâm lý học đại cương'] };

const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const QUIZ = [];
for (const { g, items } of PERSONAL) for (const q of items) {
  if (typeof q.qs === 'string') q.qs = q.qs.split('\n').map(x => { const p = x.split('|'); return p[1] ? { k: p[0], t: p[1] } : { t: x } });
  if (q.bank) q.count = q.bank.split('\n').length;
  QUIZ.push({ cat: 'ca-nhan', group: g, subject: g, ...q, count: q.count || (q.qs || []).length });
}
const paper = (cat, group, subject, bank, name, code) => QUIZ.push({ id: slug([cat, group, subject, name].join(' ')), cat, group, subject, bankKey: bank, kind: 'score', n: name, s: code, count: BANK[bank].split('\n').length, d: '' });
for (let g = 12; g >= 1; g--) for (const x of g > 5 ? S_THPT.map(s => [s, s]) : S_TH) HK.forEach(h => paper('lop', 'Lớp ' + g, x[0], x[1], `Đề ${h.toLowerCase()} ${x[0]} ${g}`, String(g)));
for (const [g, ss] of Object.entries(UNI)) for (const s of ss) for (let i = 1; i <= 4; i++) paper('dai-hoc', g, s, s, `${s} – Đề ${i}`, 'ĐH');
for (const s of ['Tiếng Anh', 'Tiếng Nhật', 'Tiếng Hàn', 'Tiếng Trung']) for (let i = 1; i <= 4; i++) paper('ngoai-ngu', s, s, s, `${s} cơ bản – Đề ${i}`, { 'Tiếng Anh': 'EN', 'Tiếng Nhật': 'JP', 'Tiếng Hàn': 'KR', 'Tiếng Trung': 'CN' }[s]);
for (const [g, s, c] of [['Bằng A1', 'Luật giao thông', 'A1'], ['Bằng B', 'Luật giao thông', 'B'], ['Biển báo', 'Biển báo', 'BB']]) for (let i = 1; i <= 3; i++) paper('giao-thong', g, s, s, `${g} – Đề ${i}`, c);
QUIZ.forEach((q, i) => { q.min = Math.max(2, Math.ceil(q.count * (q.kind === 'score' ? 1.2 : .4))); q.ord = i });
const QMAP = Object.fromEntries(QUIZ.map(q => [q.id, q]));

/* ---------- Quà ---------- */
const GIFTS = [
  ...[10, 20, 50, 100].map(k => ({ id: 'the' + k, type: 'card', cat: 'Thẻ điện thoại', n: `Thẻ nạp ${k}.000đ`, face: k + 'K', cost: k * 1000 })),
  { id: 'sach100', type: 'ship', cat: 'Sách', n: 'Sách tự chọn đến 100.000đ', face: 'SÁCH', cost: 80000 },
  { id: 'sach200', type: 'ship', cat: 'Sách', n: 'Sách tự chọn đến 200.000đ', face: 'SÁCH', cost: 150000 },
  { id: 'mua100', type: 'ship', cat: 'Mua sắm', n: 'Món đồ tự chọn đến 100.000đ', face: 'MUA', cost: 100000 },
  { id: 'mua200', type: 'ship', cat: 'Mua sắm', n: 'Món đồ tự chọn đến 200.000đ', face: 'MUA', cost: 200000 }
];
const TERMS = {
  'dk-doi-qua': ['Điều khoản đổi quà', [
    ['Credit là gì', 'Credit là điểm thưởng khuyến khích học tập. Credit không phải tiền, không quy đổi thành tiền mặt, không mua bán và không chuyển cho tài khoản khác. Giá quà, danh sách quà và mức credit có thể thay đổi; thay đổi được báo trên trang này.'],
    ['Cách nhận credit', 'Mỗi nhiệm vụ nhập đúng mã được 500 credit, dù là nhiệm vụ nhận nhanh hay nhiệm vụ sau khi nộp bài. Mỗi ngày tính tối đa 40 nhiệm vụ, chia thành hai đợt 20, nghỉ 3 giờ tính từ nhiệm vụ cuối của đợt. Làm lại một bài vẫn được tính.'],
    ['Khi nào không được cộng', 'Bài làm quá nhanh, chưa trả lời đủ câu, chọn cùng một phương án cho mọi câu, hoặc nhiệm vụ làm trong giờ nghỉ sẽ không được cộng credit.'],
    ['Khi chưa đăng nhập', 'Credit được giữ trên trình duyệt đó trong 7 ngày. Lúc đăng nhập, bạn chọn có cộng vào tài khoản hay không. Giới hạn mỗi ngày vẫn áp dụng.'],
    ['Một tài khoản, một thiết bị', 'Mỗi tài khoản đăng nhập trên một thiết bị tại một thời điểm. Đăng nhập ở máy mới thì máy cũ tự đăng xuất.'],
    ['Đổi quà', 'Cần email đã xác thực và thông tin chính chủ. Credit được giữ ngay khi gửi yêu cầu, thường duyệt trong 1–3 ngày làm việc. Yêu cầu bị từ chối hoặc bạn tự huỷ khi còn chờ thì credit được hoàn lại. Mỗi số điện thoại chỉ nhận quà cho một tài khoản.'],
    ['Nhận thẻ và sách', 'Mã thẻ chỉ hiện trên trang sau khi đăng nhập, không gửi qua email hay tin nhắn. Thẻ dùng cho đúng nhà mạng bạn chọn; thẻ không nạp được thì gửi ở mục Khiếu nại. Sách được gửi tới địa chỉ bạn điền.'],
    ['Giới hạn đổi quà', 'Mỗi lúc chỉ có một yêu cầu đang chờ. Số lần đổi trong 7 ngày và mức tối đa của lần đầu hiện ngay ở trang Đổi quà. Khi được yêu cầu bổ sung thông tin, bạn có 3 ngày để trả lời; quá hạn thì yêu cầu tự huỷ và credit được hoàn.'],
    ['Gian lận', 'Dùng nhiều tài khoản, công cụ tự động, thông tin không chính chủ hoặc lạm dụng lỗi có thể bị từ chối yêu cầu, thu hồi credit và khoá tính năng đổi quà.'],
    ['Dữ liệu cá nhân', 'Họ tên, năm sinh, số điện thoại, email và địa chỉ nhận chỉ dùng để xác minh chủ tài khoản, chống gian lận và giao quà. Dữ liệu chỉ chia sẻ với đơn vị nạp thẻ, giao quà.']]],
  'dk-su-dung': ['Điều khoản sử dụng', [
    ['Phạm vi', 'Các bài trắc nghiệm phục vụ học tập và tự tìm hiểu bản thân.'],
    ['Kết quả sàng lọc', 'Bài về sức khoẻ tinh thần chỉ để sàng lọc, không thay thế chẩn đoán của bác sĩ hay chuyên gia.'],
    ['Tài khoản', 'Mỗi người một tài khoản. Bạn chịu trách nhiệm giữ mật khẩu của mình.'],
    ['Nội dung', 'Không sao chép, phát hành lại đề và câu hỏi khi chưa được đồng ý.']]],
  'dk-bao-mat': ['Chính sách bảo mật', [
    ['Dữ liệu thu thập', 'Tên, email, lịch sử làm bài. Khi đổi quà có thêm năm sinh, số điện thoại và địa chỉ nhận.'],
    ['Mục đích', 'Lưu kết quả, xác minh chủ tài khoản và giao quà.'],
    ['Kết quả sức khoẻ', 'Kết quả bài sàng lọc chỉ mình bạn xem được và có thể xoá bất cứ lúc nào trong Lịch sử.'],
    ['Quyền của bạn', 'Bạn có thể sửa, tải hoặc xoá toàn bộ dữ liệu trong phần Tài khoản.']]]
};
/* Nhiệm vụ mẫu. Bản thật: thay danh sách này bằng nhiệm vụ máy chủ lấy từ đối tác. */
const QUESTS = [
  { by: 'Đối tác mẫu A', t: '5 cách ghi nhớ từ vựng lâu quên' },
  { by: 'Đối tác mẫu B', t: 'Lập thời gian biểu ôn thi trong 15 phút' },
  { by: 'Đối tác mẫu C', t: 'Chọn sách tham khảo lớp 12 thế nào' },
  { by: 'Đối tác mẫu D', t: 'Ngủ đủ giấc giúp nhớ bài ra sao' }
];
