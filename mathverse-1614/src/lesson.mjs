// Nguồn nội dung DUY NHẤT của tiết dạy. log[a|b] = lôgarit; ^[x] = số mũ.
export const GOALS = {
  G0: ['Em có thể viết số mũ cần tìm dưới dạng lôgarit.', 'Em có thể tính được lôgarit.', 'Em có thể giải thích vì sao một kết quả tìm số mũ đúng hoặc sai.'],
  G1: ['Em có thể chuyển đổi giữa dạng lũy thừa và dạng lôgarit.', 'Em có thể tính được lôgarit.', 'Em có thể giải thích vì sao một kết quả tìm số mũ đúng hoặc sai.'],
  G2: ['Em có thể chuyển đổi giữa dạng lũy thừa và dạng lôgarit.', 'Em có thể tính lôgarit sau khi kiểm tra điều kiện xác định.', 'Em có thể giải thích tính đúng sai của một lập luận về lôgarit.'],
};
const nb = (s) => s.replace(/ (S{1,3})$/, ' $1').replace(/ ([=<>≠≈⇔]) /g, ' $1 ');
const g = (k) => GOALS[k].map((s, i) => `${['Cơ bản', 'Trọng tâm', 'Nâng cao'][i]}: ${s}`);
const S = (id, t, cue, title, body, notes, lead) => ({ lead: lead !== undefined ? lead : (['ĐỐI CHIẾU', 'VÍ DỤ MẪU', 'GHI VỞ'].includes(cue) ? 1 : body.length), id, t, cue, title, body: body.map(nb), notes, aud: id[0] === 'F' ? 'foundation' : 'all' });
export const SLIDES = [
  S('C01', '0:00–0:55', 'QUAN SÁT', 'Tính 32 × 16 dựa vào bảng', ['#POW2', '32 × 16 = ?', '32 = 2^[5]; 16 = 2^[4]', '32 × 16 = 2^[5+4] = 2^[9] = 512'], 'Chỉ chiếu bảng và câu hỏi. Chờ 20–30 giây, mời HS nói cách làm. Có người nói đúng ý mới bấm: lần 1 hiện hai lũy thừa, lần 2 hiện kết quả. HS nói nhân thẳng nhanh hơn: "Đúng, với hai số này nhân trực tiếp rất nhanh. Ta thử cách khác để thấy một ý tưởng toán học."', 2),
  S('C03', '0:55–2:20', 'QUAN SÁT', 'Tìm số thực x', ['2^[x] = 10', 'A. x = 3  B. 3 < x < 4  C. x = 4  D. x = 5', 'Làm thế nào để tìm số mũ\nkhi đã biết cơ số và kết quả của một lũy thừa?'], 'Chỉ chiếu 2ˣ = 10. Chờ HS đoán, nghe 2–3 ý, chưa nói đúng sai. Bấm lần 1: bốn phương án; HS chọn và nói lý do (2 mũ 3 = 8 < 10 < 16 = 2 mũ 4 nên chọn B). Bấm lần 2: câu hỏi định hướng. Im lặng: "2 mũ 3 bằng mấy? 2 mũ 4 bằng mấy?"', 1),
  S('C04', '2:20–3:00', 'QUAN SÁT', 'Bài 19. Lôgarit', ['Tiết 1: Khái niệm lôgarit', '2^[x] = 10. Ta viết x = log[2|10]', 'Đọc: lôgarit cơ số 2 của 10'], 'Hiện tên bài, HS ghi vở. Bấm mới hiện cách viết, rồi cách đọc. Chưa dạy điều kiện, chưa bấm máy.', 1),
  S('C07', '3:00–4:00', 'QUAN SÁT', 'Cuối tiết, em muốn làm được gì?', ['Với bài toán 2^[x] = 10, em muốn làm được gì sau tiết học?', ...g('G0')], 'Chờ 8–10 giây, mời 1–2 HS nói trước. Ghi nhận rồi mới bấm hiện từng mục tiêu. Viết ba từ khóa lên góc bảng.', 1),
  S('C08', '4:00–6:00', 'LÀM VÀO VỞ', 'Tìm tất cả số thực x', ['D1: 2^[x] = 16', 'D2: 3^[x] = 1/27', 'D3: 4^[x] = 2', 'D4: 1^[x] = 5', 'Cá nhân, không máy tính, 2 phút.'], 'Quan sát vở, không gợi ý. Đây là đo nền lũy thừa, không phải đánh giá lôgarit.'),
  S('C09', '6:00–6:25', 'ĐỐI CHIẾU', 'Kết quả', ['D1:  x = 4', 'D2:  x = −3', 'D3:  x = 1/2', 'D4:  vô nghiệm, vì 1^[x] = 1 với mọi x'], 'Giữ bài gốc, khoanh câu sai. Câu D4 chỉ chốt phương trình này, chưa nói điều kiện lôgarit.'),
  S('C10', '6:25–6:45', 'QUAN SÁT', 'Chọn cách học của em', ['Khám phá: tự tìm ra trong game 3D.', 'Tăng tốc: tự nghiên cứu trên trang riêng.', 'Chắc gốc: học trực tiếp cùng thầy.', 'D1 sai → nên chọn Chắc gốc.\nD2, D3 sai → Khám phá hoặc Chắc gốc.\nĐúng cả 4 → Tăng tốc hoặc Khám phá.'], 'HS được chọn Chắc gốc dù đúng cả 4. Không ép chia đều, không gọi nhóm yếu/giỏi. D4 sai: chú ý kĩ phần điều kiện ở mọi lộ trình.'),
  S('C11', '6:45–7:00', 'QUAN SÁT', 'Bắt đầu lộ trình', ['Mở đúng lộ trình. Làm bài vào vở.', 'Vở ghi đủ ba phần:\nII. Khái niệm\nIII. Tính chất\nIV. Luyện tập', 'Phút 32: cả lớp quay lại.'], 'Hiệu lệnh: "Chọn cách học của em. Mở đúng lộ trình. Làm bài vào vở. Phút 32 cả lớp quay lại." Em nào quá 60 giây chưa vào được thì học độc lập hoặc sang Chắc gốc.'),
  S('F01', '7:00–7:45', 'QUAN SÁT', 'Ta đang tìm đại lượng nào?', ['2^[3] = 8', 'Nếu đã biết 2 và 8, ta cần tìm gì?'], 'Chốt: số mũ là đại lượng cần tìm.'),
  S('F02', '7:45–8:30', 'VÍ DỤ MẪU', 'Hai cách viết của một quan hệ', ['2^[3] = 8   ⇔   log[2|8] = 3', 'Cơ số 2 · số mũ 3 · kết quả 8'], 'Chỉ rõ cơ số, số mũ, kết quả ở cả hai cách viết.'),
  S('F03', '8:30–9:30', 'LÀM VÀO VỞ', 'Đổi dạng', ['a) Viết 5^[2] = 25 dưới dạng lôgarit.', 'b) Viết log[3|27] = 3 dưới dạng lũy thừa.'], 'Chờ cá nhân. Trong lúc HS làm, liếc màn hình GV.'),
  S('F04', '9:30–10:10', 'ĐỐI CHIẾU', 'Đổi dạng', ['a) log[5|25] = 2', 'b) 3^[3] = 27'], 'HS sai: hỏi "Số nào là cơ số?"'),
  S('F05', '10:10–11:00', 'LÀM VÀO VỞ', 'Tính', ['a) log[2|(1/4)]', 'b) log[4|2]'], 'Gợi ý: đặt bằng x rồi đổi sang lũy thừa.'),
  S('F06', '11:00–12:00', 'ĐỐI CHIẾU', 'Tính', ['a) −2,  vì 2^[−2] = 1/4', 'b) 1/2,  vì 4^[1/2] = 2', 'Vừa rồi em đã đổi theo những chiều nào?'], 'Chờ HS nói "hai chiều" rồi cập nhật mục tiêu cơ bản: "Em có thể chuyển đổi giữa dạng lũy thừa và dạng lôgarit." Chậm thì giảm ví dụ, không bỏ phần điều kiện.'),
  S('F07', '12:00–12:30', 'QUAN SÁT', 'Biểu thức nào có nghĩa trong R?', ['(−2)^[3]', '(−2)^[1/2]', '0^[−1]'], 'HS dự đoán. Chưa nêu kết luận.'),
  S('F08', '12:30–12:55', 'ĐỐI CHIẾU', 'Vì sao cơ số a > 0?', ['(−2)^[3] = −8: có nghĩa.', '(−2)^[1/2]: không xác định trong R.', '0^[−1]: không xác định.', 'Muốn lũy thừa xác định với mọi số mũ thực,\nta chọn a > 0.'], 'HS nêu (−2)² = 4: "Một phương trình riêng lẻ có nghiệm không có nghĩa lôgarit cơ số −2 được định nghĩa." Không nói mọi lũy thừa cơ số âm đều sai.'),
  S('F09', '12:55–13:25', 'QUAN SÁT', 'Tìm tất cả nghiệm', ['1^[x] = 5', '1^[x] = 1'], 'HS tìm tất cả x thực.'),
  S('F10', '13:25–13:50', 'ĐỐI CHIẾU', 'Vì sao a ≠ 1?', ['1^[x] = 5: vô nghiệm.', '1^[x] = 1: vô số nghiệm.', 'Cơ số 1 không cho duy nhất một số mũ,\nnên a ≠ 1.'], 'HS nói x = 1: cho thử x = 2.'),
  S('F11', '13:50–14:20', 'QUAN SÁT', 'Có số thực x nào không?', ['2^[x] = 0', '2^[x] = −8'], 'Dự đoán trước, chưa giải thích.'),
  S('F12', '14:20–15:00', 'ĐỐI CHIẾU', 'Vì sao b > 0?', ['Với a > 0 thì a^[x] > 0 với mọi x thực.', 'Cả hai phương trình đều vô nghiệm.', 'b là kết quả của lũy thừa, nên b > 0.'], 'x càng âm thì 2^x càng gần 0 nhưng luôn dương; với 0 < a < 1 chiều biến thiên ngược lại, vẫn dương. Thử vài số chỉ là minh họa.'),
  S('F13', '15:00–16:30', 'GHI VỞ', 'II. Khái niệm lôgarit', ['Cho a > 0, a ≠ 1, b > 0.\nSố thực duy nhất α sao cho a^[α] = b\ngọi là lôgarit cơ số a của b.', 'log[a|b] = α   ⇔   a^[α] = b', 'a > 0: lũy thừa xác định với mọi số mũ thực.', 'a ≠ 1 và b > 0: có đúng một số mũ α để a^[α] = b.'], 'Dành 90 giây ghi vở. Không đọc bài mới khi HS đang ghi. Vì sao có đúng một số mũ: với a > 0, a ≠ 1, lũy thừa a mũ x nhận mọi giá trị dương, mỗi giá trị đúng một lần; tính chất này sẽ làm rõ ở bài hàm số mũ.'),
  S('F14', '16:30–17:00', 'QUAN SÁT', 'Mục tiêu sau khi khám phá', ['Trước khi tính lôgarit, em cần kiểm tra thêm điều gì?', ...g('G2')], 'Chiếu câu hỏi, chờ HS trả lời rồi mới bấm hiện từng mục tiêu.', 1),
  S('F15', '17:00–17:40', 'LÀM VÀO VỞ', 'Đổi sang dạng lôgarit', ['Cho a > 0, a ≠ 1.', 'a) a^[0] = 1', 'b) a^[1] = a'], 'Yêu cầu đổi sang dạng LÔGARIT.'),
  S('F16', '17:40–18:00', 'ĐỐI CHIẾU', 'Hai tính chất đầu', ['a) log[a|1] = 0', 'b) log[a|a] = 1'], 'Suy thẳng từ định nghĩa, không học vẹt.'),
  S('F17', '18:00–19:10', 'LÀM VÀO VỞ', 'Hai thao tác ngược nhau', ['a) x = log[a|b]\nViết dạng lũy thừa, rồi thay x.', 'b) c = a^[α]\nViết α theo lôgarit, rồi thay c.'], 'HS bí mới gợi ý: dùng đúng định nghĩa vừa ghi.'),
  S('F18', '19:10–19:40', 'ĐỐI CHIẾU', 'Hai thao tác ngược nhau', ['a) a^[x] = b, nên a^[log[a|b]] = b', 'b) log[a|c] = α, nên log[a|(a^[α])] = α'], 'Lấy lũy thừa và lấy lôgarit cùng cơ số là hai thao tác ngược nhau.'),
  S('F19', '19:40–20:55', 'GHI VỞ', 'III. Tính chất', ['Với a > 0, a ≠ 1, b > 0, α là số thực:', 'log[a|1] = 0', 'log[a|a] = 1', 'a^[log[a|b]] = b', 'log[a|(a^[α])] = α'], '75 giây ghi vở. Nhìn màn hình GV, không ngắt các nhóm.'),
  S('F20', '20:55–21:35', 'LÀM VÀO VỞ', 'Tính nhanh', ['a) 3^[log[3|5]]', 'b) log[2|(2^[−4])]'], 'HS tự làm, nói rõ dùng tính chất nào.'),
  S('F21', '21:35–22:00', 'ĐỐI CHIẾU', 'Tính nhanh', ['a) 5', 'b) −4'], 'Nhắc kiểm tra điều kiện. Chuyển sang luyện tập.'),
  S('F22', '22:00–25:00', 'LÀM VÀO VỞ', 'IV. Luyện tập', ['1) log[2|32]', '2) log[5|(1/25)]', '3) log[9|3]', '4) log[0|3] có nghĩa không?'], 'HS làm cá nhân, ghi bước đổi dạng. GV đi hỗ trợ nhanh cả ba nhóm, ưu tiên em bật 🟡/🔴.'),
  S('F23', '25:00–25:40', 'ĐỐI CHIẾU', 'IV. Luyện tập', ['1) 5', '2) −2', '3) 1/2', '4) Không có nghĩa, vì a = 0'], 'HS khoanh câu sai và chọn dòng luyện tiếp. GV nhìn vở để biết lỗi thật.'),
  S('F24', '25:40–28:20', 'LÀM VÀO VỞ', 'Chọn dòng theo lỗi của em', ['Đổi dạng: viết 6^[2] = 36 dạng lôgarit', 'Số mũ âm: log[3|(1/27)]', 'Số mũ phân số: log[25|5]', 'Điều kiện: log[1|8] và log[2|0] có nghĩa không?', 'Thử thách: log[1/2|8]'], 'Xong sớm làm dòng thử thách. Gợi ý riêng theo lỗi.'),
  S('F25', '28:20–29:00', 'ĐỐI CHIẾU', 'Chọn dòng theo lỗi của em', ['Đổi dạng: log[6|36] = 2', 'Số mũ âm: −3', 'Số mũ phân số: 1/2', 'Điều kiện: đều không có nghĩa (a = 1; b = 0)', 'Thử thách: −3'], 'Sửa bằng bút khác màu. Chép lại đáp án chưa phải là làm được.'),
  S('F26', '29:00–31:10', 'LÀM VÀO VỞ', 'Làm lại 1–2 câu mới', ['Đổi dạng: viết 8^[2] = 64 dạng lôgarit', 'Số mũ dương: log[3|81]', 'Số mũ âm: log[7|(1/49)]', 'Số mũ phân số: log[36|6]', 'Điều kiện: log[−3|9] có nghĩa không?', 'Thử thách: log[1/3|9]'], 'Không gợi ý. Ít thời gian thì chỉ một câu theo lỗi.'),
  S('F27', '31:10–32:00', 'ĐỐI CHIẾU', 'Làm lại 1–2 câu mới', ['Đổi dạng: log[8|64] = 2', 'Số mũ dương: 4', 'Số mũ âm: −2', 'Số mũ phân số: 1/2', 'Điều kiện: không có nghĩa, vì a = −3 < 0', 'Thử thách: −2'], 'Phút 31:30 báo cả lớp còn 30 giây. Phút 32 bấm Hội tụ.'),
  S('E01', '32:00–33:15', 'LÀM VÀO VỞ', 'Trở lại bài toán đầu giờ', ['2^[x] = 10', '1) Viết giá trị chính xác của x.', '2) Dùng máy tính tìm giá trị gần đúng.'], 'Bấm HỘI TỤ: game và trang Tăng tốc dừng. Máy không có log cơ số bất kì thì GV cho kết quả sau khi HS viết chính xác.'),
  S('E02', '33:15–34:00', 'ĐỐI CHIẾU', 'Trở lại bài toán đầu giờ', ['Chính xác: x = log[2|10]', 'Gần đúng: x ≈ 3,321928', 'Lôgarit cho ta viết chính xác\nsố mũ cần tìm.'], 'Nói: "Log cho ta cách viết chính xác số mũ; số thập phân chỉ là gần đúng."'),
  S('E03', '34:00–37:00', 'TỰ KIỂM TRA', 'Làm một mình, 3 phút, không máy tính', ['A. Đổi dạng:\n7^[2] = 49 sang lôgarit; log[4|64] = 3 sang lũy thừa.', 'B. Tính, hoặc nói vì sao không có nghĩa:\nlog[7|(1/343)]; log[16|4]; log[0|7]', 'C. Bạn nói: "log[1|1] = 0 vì 1^[0] = 1."\nĐúng hay sai? Vì sao?'], 'Làm vào vở, ưu tiên A và B. GV đi quan sát, không hỗ trợ.'),
  S('E04', '37:00–38:00', 'ĐỐI CHIẾU', 'Đáp án', ['A. log[7|49] = 2;  4^[3] = 64', 'B. −3;  1/2;  log[0|7] không có nghĩa vì a = 0', 'C. Sai. 1^[x] = 1 với mọi x nên số mũ không duy nhất;\ncơ số 1 bị loại.'], 'Giữ bài gốc, sửa khác màu. Không nói "1^x = 1 vô nghiệm".'),
  S('E05', '38:00–39:00', 'ĐỐI CHIẾU', 'Em đã đạt đến đâu?', [...g('G2'), '✓ tự làm được △ cần hỗ trợ\n○ chưa làm được — chưa có bài làm'], 'HS ghi 3 dòng tự đánh giá. Phần GV chưa xem thì chưa xác nhận đạt.', 4),
  S('E06', '39:00–40:00', 'GHI VỞ', 'Hôm nay em học được gì?', ['Lôgarit là gì? Cần điều kiện nào?', 'log[a|b] là số mũ để a thành b.', 'Điều kiện: a > 0, a ≠ 1, b > 0.', 'Bốn tính chất đều suy ra từ định nghĩa.', 'Về nhà: học định nghĩa, điều kiện, bốn tính chất;\nlàm lại câu sai vào vở; bài SGK thầy giao.'], 'Hỏi trước, HS trả lời rồi mới bấm từng dòng. Nêu một lỗi thật của ngày. Giao bài về nhà theo SGK sau khi thầy kiểm tra số bài.'),
];

// ---------- Nhiệm vụ cho Khám phá và Tăng tốc ----------
// type: say | note | slider | slider2 | mc (1 đáp án) | pick (phân loại) | num (các ô số) | open (làm vở rồi đối chiếu)
const num = (id, code, q, fields, hints, why, re) => ({ id, code, type: 'num', q, fields, hints, why, re });
const mc = (id, code, q, opts, hints, why, re) => ({ id, code, type: 'mc', q, opts, hints, why, re });
const Ltri = (base, rhs, exp) => [{ l: 'Cơ số', v: base }, { l: 'Số trong log', v: rhs }, { l: 'Giá trị', v: exp }];
const Ptri = (base, exp, rhs) => [{ l: 'Cơ số', v: base }, { l: 'Số mũ', v: exp }, { l: 'Kết quả', v: rhs }];
const yn = (ok, why) => [{ t: 'Có nghĩa', ok }, { t: 'Không có nghĩa', ok: !ok, ...(why || {}) }];
const COND = (k) => [{ t: 'Cơ số không dương (vi phạm a > 0)', ok: k === 'A' }, { t: 'Cơ số bằng 1 (vi phạm a ≠ 1)', ok: k === '1' }, { t: 'Số trong log không dương (vi phạm b > 0)', ok: k === 'B' }, { t: 'Biểu thức có nghĩa', ok: k === 'OK' }];

export const BANK = {
  'C-FWD': [num('L-CFWD', 'C-FWD', 'Viết 6^[2] = 36 dưới dạng lôgarit: log của số nào, cơ số nào, bằng mấy?', Ltri('6', '36', '2'), ['Trong 6^[2] = 36, số nào là cơ số?', 'Cơ số giữ nguyên; giá trị của lôgarit là số mũ.', 'Ví dụ khác: 4^[2] = 16 ⇔ log[4|16] = 2.'], 'log[6|36] = 2.'), num('R-CFWD', 'C-FWD', 'Viết 8^[2] = 64 dưới dạng lôgarit.', Ltri('8', '64', '2'), [], 'log[8|64] = 2.')],
  'C-REV': [num('L-CREV', 'C-REV', 'Viết log[5|125] = 3 dưới dạng lũy thừa.', Ptri('5', '3', '125'), ['Lôgarit trả lời câu hỏi: 5 mũ mấy bằng 125?', 'Giá trị của lôgarit trở thành số mũ.', 'Ví dụ khác: log[2|16] = 4 ⇔ 2^[4] = 16.'], '5^[3] = 125.'), num('R-CREV', 'C-REV', 'Viết log[6|216] = 3 dưới dạng lũy thừa.', Ptri('6', '3', '216'), [], '6^[3] = 216.')],
  POS: [num('L-POS', 'POS', 'Tính log[2|32].', [{ l: 'Kết quả', v: '5' }], ['2 mũ mấy bằng 32?', 'Đặt log[2|32] = x rồi viết 2^[x] = 32.', 'Ví dụ khác: log[2|8] = 3 vì 2^[3] = 8.'], 'log[2|32] = 5 vì 2^[5] = 32.'), num('R-POS', 'POS', 'Tính log[3|81].', [{ l: 'Kết quả', v: '4' }], [], 'log[3|81] = 4.')],
  NEG: [num('L-NEG', 'NEG', 'Tính log[3|(1/27)].', [{ l: 'Kết quả', v: '-3' }], ['1/27 là 1 chia cho 3 mũ mấy?', 'a^[−n] = 1/a^[n]', 'Ví dụ khác: log[2|(1/4)] = −2.'], 'log[3|(1/27)] = −3 vì 3^[−3] = 1/27.'), num('R-NEG', 'NEG', 'Tính log[7|(1/49)].', [{ l: 'Kết quả', v: '-2' }], [], 'log[7|(1/49)] = −2.')],
  FRAC: [num('L-FRAC', 'FRAC', 'Tính log[9|3].', [{ l: 'Kết quả', v: '1/2' }], ['3 là căn bậc hai của số nào?', 'Căn bậc hai ứng với số mũ 1/2.', 'Ví dụ khác: log[4|2] = 1/2 vì 4^[1/2] = 2.'], 'log[9|3] = 1/2 vì 9^[1/2] = 3.'), num('R-FRAC', 'FRAC', 'Tính log[25|5].', [{ l: 'Kết quả', v: '1/2' }], [], 'log[25|5] = 1/2.')],
  'DK-A': [mc('L-DKA', 'DK-A', 'Vì sao log[−2|4] không được định nghĩa, dù (−2)^[2] = 4?', [{ t: 'Vì 4 là số chẵn', ok: false }, { t: 'Vì cơ số phải dương để lũy thừa xác định với mọi số mũ thực', ok: true }, { t: 'Vì (−2)^[2] khác 4', ok: false }], ['Thử (−2)^[1/2]: có xác định trong R không?', 'Một phép thử đúng chưa đủ; cơ số phải dùng được với mọi số mũ thực.', 'Ví dụ khác: log[0|3] cũng không có nghĩa vì cơ số 0 không dương.'], 'Cơ số −2 không thỏa a > 0.'), mc('R-DKA', 'DK-A', 'log[−3|9]: điều gì xảy ra?', COND('A'), [], 'Không có nghĩa vì a = −3 < 0, dù (−3)^[2] = 9.')],
  'DK-ONE': [mc('L-DK1', 'DK-ONE', 'log[1|8]: điều gì xảy ra?', COND('1'), ['1^[x] bằng bao nhiêu?', 'Có x nào để 1^[x] = 8 không?', 'Ví dụ khác: 1^[x] = 5 vô nghiệm.'], 'Không có nghĩa vì a = 1; 1^[x] = 8 vô nghiệm.'), mc('R-DK1', 'DK-ONE', 'log[1|4]: điều gì xảy ra?', COND('1'), [], 'Không có nghĩa vì a = 1.')],
  'DK-B': [mc('L-DKB', 'DK-B', 'log[2|0]: điều gì xảy ra?', COND('B'), ['2^[x] có thể bằng 0 không?', 'Lũy thừa của cơ số dương luôn dương.', 'Ví dụ khác: log[3|(−4)] không có nghĩa vì −4 < 0.'], 'Không có nghĩa vì b = 0.'), mc('R-DKB', 'DK-B', 'log[5|(−2)]: điều gì xảy ra?', COND('B'), [], 'Không có nghĩa vì b = −2 < 0.')],
  PROP: [num('L-PROP', 'PROP', 'Tính log[7|1] + log[7|7].', [{ l: 'Kết quả', v: '1' }], ['7^[0] = ?  7^[1] = ?', 'log[a|1] = 0; còn log[a|a] thì sao?', 'Ví dụ khác: log[2|1] = 0 và log[2|2] = 1.'], '0 + 1 = 1.'), num('R-PROP', 'PROP', 'Tính 2^[log[2|7]] và log[5|(5^[−2])].', [{ l: 'Câu thứ nhất', v: '7' }, { l: 'Câu thứ hai', v: '-2' }], [], '7 và −2.')],
};
export const ADV = [
  num('ADV-BASE', 'ADV', 'Tính log[1/2|8].', [{ l: 'Kết quả', v: '-3' }], ['(1/2)^[x] = 8. Viết hai vế theo cơ số 2.', '(1/2)^[x] = 2^[−x]', 'Ví dụ khác: log[1/2|4] = −2.'], '(1/2)^[−3] = 8 nên kết quả là −3.', null),
  num('ADV-EST', 'ADV', 'log[3|20] nằm giữa hai số nguyên liên tiếp nào?', [{ l: 'Số nhỏ', v: '2' }, { l: 'Số lớn', v: '3' }], ['Tìm hai lũy thừa liên tiếp của 3 kẹp lấy 20.', '3^[2] và 3^[3] bằng bao nhiêu?', 'Ví dụ khác: 1 < log[4|10] < 2 vì 4 < 10 < 16.'], '3^[2] = 9 < 20 < 27 = 3^[3].', null),
  mc('ADV-ARG', 'ARG', 'Một bạn nói: "Mọi lôgarit có số trong log dương đều có nghĩa." Em chọn nhận xét đúng.', [{ t: 'Đúng, chỉ cần b > 0', ok: false }, { t: 'Sai. Ví dụ log[1|5]: b = 5 > 0 nhưng cơ số bằng 1', ok: true }, { t: 'Sai, vì b phải lớn hơn 1', ok: false }], ['Còn điều kiện nào của cơ số?', 'Tìm một biểu thức có b > 0 mà cơ số không hợp lệ.', 'Ví dụ khác: log[0|7].'], 'Cần đủ a > 0, a ≠ 1 và b > 0.', mc('R-ARG', 'ARG', 'Một bạn nói: "log[−2|16] = 4 vì (−2)^[4] = 16." Em chọn nhận xét đúng.', [{ t: 'Đúng', ok: false }, { t: 'Sai, vì (−2)^[4] = −16', ok: false }, { t: 'Sai, vì cơ số −2 không thỏa a > 0', ok: true }], [], 'Phép tính (−2)^[4] = 16 đúng, nhưng cơ số phải dương.')),
];
const T2 = [
  { id: 'T2.0', type: 'say', cue: 'QUAN SÁT', q: 'Bài toán đang chờ em: 2^[x] = 10.', body: ['Em sẽ tìm cách viết và tính số mũ x.'], goal: 'G0' },
  { id: 'T2.1', type: 'slider', cue: 'QUAN SÁT', q: 'Tìm hai giá trị x: một giá trị làm 2^[x] nhỏ hơn 10, một giá trị làm 2^[x] lớn hơn 10, đều lệch không quá 0,15.', why: '2^[3,32] ≈ 9,9866 và 2^[3,33] ≈ 10,0561, nên 3,32 < x < 3,33.' },
  mc('T2.2', 'EXACT', 'Số em vừa tìm được là chính xác hay gần đúng?', [{ t: 'Chính xác: 2^[3,32] = 10', ok: false }, { t: 'Gần đúng; viết chính xác là x = log[2|10]', ok: true }, { t: 'Không có số x nào', ok: false }], ['2^[3,32] có bằng đúng 10 không?', 'Cần một kí hiệu cho số mũ chính xác.', 'Ví dụ khác: căn bậc hai của 2 là kí hiệu chính xác, 1,41 là gần đúng.'], 'x ≈ 3,32; kí hiệu chính xác là x = log[2|10].', null),
  { id: 'T2.n', type: 'note', cue: 'GHI VỞ', q: 'I. Đặt vấn đề', body: ['2^[x] = 10', 'Chính xác: x = log[2|10]', 'Gần đúng: x ≈ 3,32'] },
  { id: 'T2.ex', type: 'say', cue: 'VÍ DỤ MẪU', q: '2^[3] = 8   ⇔   log[2|8] = 3', body: ['Biết 2 và 8, ta tìm số mũ 3. Lôgarit chính là số mũ.'] },
  num('T2.3a', 'C-FWD', 'Viết 5^[2] = 25 dưới dạng lôgarit.', Ltri('5', '25', '2'), ['Số nào là cơ số?', 'Giá trị của lôgarit là số mũ.', 'Ví dụ khác: 2^[3] = 8 ⇔ log[2|8] = 3.'], 'log[5|25] = 2.', BANK['C-FWD'][0]),
  num('T2.3b', 'C-REV', 'Viết log[3|27] = 3 dưới dạng lũy thừa.', Ptri('3', '3', '27'), ['3 mũ mấy bằng 27?', 'Giá trị của lôgarit trở thành số mũ.', 'Ví dụ khác: log[2|8] = 3 ⇔ 2^[3] = 8.'], '3^[3] = 27.', BANK['C-REV'][0]),
  { id: 'T2.g', type: 'say', cue: 'QUAN SÁT', q: 'Vừa rồi em đã đổi được theo những chiều nào?', body: ['Nói thầm câu trả lời, rồi so với mục tiêu vừa cập nhật.'], goal: 'G1' },
  num('T2.4', 'NEG', 'Tìm x: 5^[x] = 1/5', [{ l: 'x =', v: '-1' }], ['1/5 viết thành lũy thừa của 5 thế nào?', 'a^[−n] = 1/a^[n]', 'Ví dụ khác: 2^[x] = 1/8 thì x = −3.'], 'x = −1, tức log[5|(1/5)] = −1.', null),
];
const T3A = [
  { id: 'T3A.1', type: 'pick', code: 'DK-A', cue: 'LÀM VÀO VỞ', q: 'Biểu thức nào có nghĩa trong R?', items: [{ t: '(−2)^[3]', a: 0 }, { t: '(−2)^[1/2]', a: 1 }, { t: '0^[−1]', a: 1 }], choices: ['Có nghĩa', 'Không có nghĩa'], hints: ['(−2)^[1/2] là căn bậc hai của số nào?', '0^[−1] nghĩa là 1 chia cho 0.', 'Ví dụ khác: (−3)^[1/2] cũng không xác định trong R.'], why: '(−2)^[3] = −8. Hai biểu thức còn lại không xác định. Để lũy thừa dùng được với mọi số mũ thực, ta chọn a > 0.', re: BANK['DK-A'][0] },
  { id: 'T3A.2', type: 'pick', code: 'DK-ONE', cue: 'LÀM VÀO VỞ', q: 'Mỗi phương trình có bao nhiêu nghiệm thực?', items: [{ t: '1^[x] = 5', a: 0 }, { t: '1^[x] = 1', a: 2 }], choices: ['0 nghiệm', '1 nghiệm', 'Vô số nghiệm'], hints: ['1 mũ bất kì bằng mấy?', 'Thử x = 2, x = −1 vào 1^[x] = 1.', 'Ví dụ khác: 1^[x] = 3 vô nghiệm.'], why: '1 mũ bất kì số thực nào cũng bằng 1. Cơ số 1 không cho duy nhất một số mũ, nên a ≠ 1.', re: BANK['DK-ONE'][0] },
  { id: 'T3A.3', type: 'pick', code: 'DK-B', cue: 'LÀM VÀO VỞ', q: 'Dự đoán: có số thực x nào thỏa mãn không?', items: [{ t: '2^[x] = 0', a: 1 }, { t: '2^[x] = −8', a: 1 }], choices: ['Có', 'Không'], hints: ['Thử x = −1, −2, −10.', 'Giá trị nhỏ dần nhưng có thành 0 không?', 'Ví dụ khác: 3^[x] = −1 vô nghiệm.'], why: 'Với a > 0 thì a^[x] > 0 với mọi x thực. b là kết quả của lũy thừa, nên b > 0. Thử vài số chỉ là minh họa.', re: BANK['DK-B'][0], lab: true },
  { id: 'T3A.4', type: 'pick', code: 'DK-ALL', cue: 'LÀM VÀO VỞ', q: 'Mỗi biểu thức vi phạm điều kiện nào?', items: [{ t: 'log[0|4]', a: 0 }, { t: 'log[1|5]', a: 1 }, { t: 'log[3|(−1)]', a: 2 }, { t: 'log[1/2|4]', a: 3 }], choices: ['a > 0', 'a ≠ 1', 'b > 0', 'Có nghĩa'], hints: ['Xét lần lượt: cơ số dương chưa, khác 1 chưa, số trong log dương chưa?', 'Cơ số có thể là phân số dương.', 'Ví dụ khác: log[0|3] vi phạm a > 0.'], why: 'log[1/2|4] = −2 có nghĩa. Ba biểu thức còn lại lần lượt vi phạm a > 0, a ≠ 1, b > 0.', re: null },
  { id: 'T3A.5', type: 'note', cue: 'GHI VỞ', q: 'II. Khái niệm lôgarit', body: ['Cho a > 0, a ≠ 1, b > 0. Số thực duy nhất α sao cho a^[α] = b gọi là lôgarit cơ số a của b.', 'log[a|b] = α   ⇔   a^[α] = b', 'a > 0: lũy thừa xác định với mọi số mũ thực.', 'a ≠ 1 và b > 0: có đúng một số mũ α để a^[α] = b (bài hàm số mũ sẽ làm rõ).'] },
  { id: 'T3A.6', type: 'say', cue: 'QUAN SÁT', q: 'Trước khi tính lôgarit, em cần kiểm tra thêm điều gì?', body: ['Trả lời rồi đối chiếu mục tiêu vừa cập nhật.'], goal: 'G2' },
];
const T3B = [
  mc('P1', 'P1', 'Với a > 0, a ≠ 1: từ a^[0] = 1, viết dạng lôgarit.', [{ t: 'log[a|0] = 1', ok: false }, { t: 'log[a|1] = 0', ok: true }, { t: 'log[1|a] = 0', ok: false }], ['Trong a^[0] = 1, kết quả là số nào?', 'Giá trị lôgarit là số mũ.', 'Ví dụ khác: 2^[3] = 8 ⇔ log[2|8] = 3.'], 'log[a|1] = 0.', null),
  mc('P2', 'P2', 'Từ a^[1] = a, viết dạng lôgarit.', [{ t: 'log[a|a] = 1', ok: true }, { t: 'log[a|1] = a', ok: false }, { t: 'log[1|a] = a', ok: false }], ['Số mũ là mấy?', 'Cơ số và kết quả đều là a.', 'Ví dụ khác: log[5|5] = 1.'], 'log[a|a] = 1.', null),
  mc('P3', 'P3', 'Đặt x = log[a|b], tức a^[x] = b. Thay x trở lại, em được gì?', [{ t: 'a^[log[a|b]] = b', ok: true }, { t: 'a^[log[a|b]] = a', ok: false }, { t: 'log[a|b] = a^[b]', ok: false }], ['a^[x] bằng gì?', 'Thay x bằng log[a|b] vào a^[x] = b.', 'Ví dụ khác: 2^[log[2|5]] = 5.'], 'a^[x] = b và x = log[a|b] nên a^[log[a|b]] = b.', null),
  mc('P4', 'P4', 'Đặt c = a^[α] > 0, tức log[a|c] = α. Thay c trở lại, em được gì?', [{ t: 'log[a|(a^[α])] = a', ok: false }, { t: 'log[a|(a^[α])] = α', ok: true }, { t: 'log[a|α] = a', ok: false }], ['log[a|c] bằng gì?', 'Thay c bằng a^[α].', 'Ví dụ khác: log[3|(3^[4])] = 4.'], 'log[a|c] = α và c = a^[α] nên log[a|(a^[α])] = α.', null),
  { id: 'T3B.n', type: 'note', cue: 'GHI VỞ', q: 'III. Tính chất', body: ['Với a > 0, a ≠ 1, b > 0, α là số thực:', 'log[a|1] = 0', 'log[a|a] = 1', 'a^[log[a|b]] = b', 'log[a|(a^[α])] = α'] },
  num('T3B.k', 'PROP', 'Tính 3^[log[3|5]] và log[2|(2^[−4])].', [{ l: 'Câu thứ nhất', v: '5' }, { l: 'Câu thứ hai', v: '-4' }], ['Mỗi câu ứng với tính chất nào vừa ghi?', 'Hai thao tác ngược nhau triệt tiêu nhau.', 'Ví dụ khác: 7^[log[7|2]] = 2.'], '5 và −4.', BANK.PROP[0]),
];
const T5 = [
  { id: 'T5.1', type: 'say', cue: 'ĐỐI CHIẾU', q: 'Kiểm tra vở của em', body: ['I. Đặt vấn đề: giá trị chính xác và gần đúng của x', 'II. Định nghĩa, ba điều kiện và lý do', 'III. Bốn tính chất', 'IV. Bài luyện tập và chỗ đã sửa', 'V. Tự kiểm tra (làm ngay bây giờ)'], goal: 'G2' },
  num('T5.a', 'V1', 'Tự kiểm tra 1. Viết 9^[2] = 81 dưới dạng lôgarit.', Ltri('9', '81', '2'), [], 'log[9|81] = 2.', null),
  num('T5.b', 'V2', 'Tự kiểm tra 2. Tính log[8|(1/64)].', [{ l: 'Kết quả', v: '-2' }], [], 'log[8|(1/64)] = −2 vì 8^[−2] = 1/64.', null),
  mc('T5.c', 'V3', 'Tự kiểm tra 3. log[1|7]: điều gì xảy ra?', COND('1'), [], 'Không có nghĩa vì a = 1.', null),
  { id: 'T5.2', type: 'say', cue: 'LÀM VÀO VỞ', q: 'Bổ sung phần còn thiếu vào vở.', body: ['Bấm "Sẵn sàng hội tụ" khi xong. Phút 32 cả lớp quay lại.'], last: 'Sẵn sàng hội tụ' },
];
const ACC1 = [
  { id: 'A1.0', type: 'say', cue: 'QUAN SÁT', q: 'Tự nghiên cứu trong 25 phút', body: ['Mỗi màn hình một nhiệm vụ. Làm vào vở trước, rồi mới nộp trên máy.', 'Bài toán: 2^[x] = 10.'], goal: 'G0' },
  ...T2.slice(1, 2), ...T2.slice(2, 5),
  mc('A1.q', 'MEAN', 'log[2|8] = 3 cho em biết đại lượng nào?', [{ t: 'Cơ số', ok: false }, { t: 'Số mũ cần đặt trên 2 để được 8', ok: true }, { t: 'Kết quả của lũy thừa', ok: false }], ['Nhìn 2^[3] = 8.', 'Đã biết 2 và 8, số nào là ẩn?', 'Ví dụ khác: log[5|25] = 2 vì 5^[2] = 25.'], 'Lôgarit là số mũ.', null),
  ...T2.slice(5),
];
const ACC2 = [...T3A.slice(0, 3),
  { id: 'A2.arg', type: 'open', code: 'ARG-W', cue: 'LÀM VÀO VỞ', q: 'Phản biện vào vở: "log[−2|4] = 2 vì (−2)^[2] = 4."', why: 'Phép tính (−2)^[2] = 4 đúng, nhưng lôgarit yêu cầu cơ số a > 0 để lũy thừa xác định với mọi số mũ thực; (−2)^[1/2] chẳng hạn không xác định. Vì vậy log[−2|4] không được định nghĩa.' },
  ...T3A.slice(3)];
const ACC3 = [
  { id: 'A3.w', type: 'open', code: 'PROP-W', cue: 'LÀM VÀO VỞ', q: 'Tự suy ra bốn tính chất từ định nghĩa, mỗi ý một dòng: log[a|1];  log[a|a];  a^[log[a|b]];  log[a|(a^[α])].', why: 'a^[0] = 1 ⇒ log[a|1] = 0.  a^[1] = a ⇒ log[a|a] = 1.  Đặt x = log[a|b] thì a^[x] = b ⇒ a^[log[a|b]] = b.  Đặt c = a^[α] thì log[a|c] = α ⇒ log[a|(a^[α])] = α.' },
  ...T3B];
export const CHAPTERS = {
  2: T2, 3: [...T3A, ...T3B], 4: 'PRACTICE', 5: T5,
};
export const ACCEL = [
  { t: '7–12', name: 'Khái niệm', items: ACC1 }, { t: '12–17', name: 'Điều kiện', items: ACC2 }, { t: '17–22', name: 'Tính chất', items: ACC3 },
  { t: '22–29', name: 'Luyện tập', items: 'PRACTICE' }, { t: '29–32', name: 'Kiểm tra lại', items: T5 },
];
ADV.forEach((x) => { x.opt = true; });
export const LESSON = { GOALS, SLIDES: SLIDES.map(({ notes, ...s }) => s), CHAPTERS, ACCEL, BANK, ADV };
