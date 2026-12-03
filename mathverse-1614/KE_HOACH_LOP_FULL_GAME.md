# Kế hoạch: lớp học full game (mẫu: Bài 19 Lôgarit, tiết 1)

Lập 03/12/2026. Chủ máy đã yêu cầu lên kế hoạch và cho các luồng làm một mạch.
Chưa ai được đẩy web, deploy, tiêu tiền hay dùng dữ liệu học sinh thật.

## 1. Kết quả cần có

Một tiết 40 phút, 26 học sinh, một giáo viên (GV). Cả lớp vào game cùng nhau. Em nào gặp vấn đề mới tách luồng. GV biết từng em tự làm được gì, được ai giúp, đang kẹt ở đâu. Kết quả còn sau khi tắt trang.

## 2. Tiến trình

| Phút | Học sinh | GV | Màn chiếu |
|---|---|---|---|
| 0–5 | Vào game, xem bài toán mở đầu, ghi vở | Dẫn C01–C07 | Slide C, bấm mới hiện |
| 5–10 | Cùng làm D1–D4 | Nhìn em nào kẹt | C08–C11 |
| 10–32 | Đường khám phá; đổi sang Bàn thầy hoặc Đấu trường | Gọi nhóm cùng lỗi lên giảng | Câu hỏi chung, không có tên em yếu |
| 32–40 | Làm E03 một mình, đối chiếu, tự đánh giá | Thu bài, chọn lỗi cần chữa | E01–E06 |

Đồng hồ: lớp 40 phút. Mốc mở ba nơi dời từ phút 7 sang phút 10 (22 phút). GV vẫn mở sớm hoặc muộn được.

## 3. Luật đã chốt

1. Mỗi em bắt đầu ở Đường khám phá. Không gắn nhãn yếu, giỏi.
2. Sai lần 1 cùng một lỗi: hiện lời mời "Nhờ bạn" hoặc "Gặp thầy". Chỉ mời.
3. Sai lần 2 cùng lỗi: báo màn GV. GV quyết định gọi hay không.
4. Em được xin gặp thầy bất cứ lúc nào.
5. Bàn thầy xếp theo lỗi. Từ 4 em cùng lỗi: gợi ý giảng nhóm. Từ 8 em: gợi ý dừng cả lớp 3 phút. GV bấm mới dừng.
6. Rời Bàn thầy phải làm một câu mới, khác số. Sai thì về lại hàng, không bị chặn đi tiếp quá 2 lần.
7. Vào Đấu trường: tự làm đúng 3 câu cửa (đổi chiều, tính, điều kiện). Không qua thì về đúng phần còn hổng.
8. Nhờ bạn: ưu tiên bạn vừa tự làm đúng cùng dạng, ngồi gần. Tối đa 4 cặp cùng lúc, mỗi em giúp tối đa 3 lượt, mỗi lượt 3 phút. Được từ chối.
9. Nói trực tiếp, không chat tự do. Máy người giúp chỉ có câu nên hỏi, không có đáp án.
10. Em được giúp tự làm câu mới. Người giúp chỉ được ghi công khi câu đó đúng.
11. Không công khai ai nhờ giúp. Không xếp hạng theo tốc độ.
12. Không hiện gợi ý, đáp án trước khi HS bấm xin hoặc GV bấm mở. Lập luận viết vào vở.
13. Hết phút 32: mọi nơi dừng, tự lưu, chờ GV hội tụ.

## 4. Ghi nhận từng em

Sáu mức, không trộn: `ind` tự làm đúng ngay · `retry` tự sửa rồi đúng · `hint` đúng sau gợi ý · `peer` đúng sau khi bạn giúp · `teacher` đúng sau khi thầy giảng · `miss` chưa đúng hoặc đã xem lời giải.

Sự kiện (một dòng): `{id, sid, pid, t, kind, code, item, level, place, by?, ms?, ans?}`.
`kind`: answer, hint, shown, move, ask, help, call, e03, self. `place`: path, desk, arena, check. Sự kiện chỉ thêm, gửi lại không trùng (theo `id`). Mức của một kĩ năng tính từ sự kiện **mới nhất ở câu khác số**, không bị một lần đúng có hỗ trợ che mất lần tự làm.

Màn GV có ba thông tin tách riêng: đã làm xong · đã kiểm chứng · còn cần hỗ trợ. Mức Nâng cao chỉ GV xác nhận bằng nút.

## 5. Giao diện chung giữa các phần

Các file trong `mathverse-1614/src/class/` là ES module thuần, không đụng DOM, chạy được bằng `node --test`:

| File | Hàm xuất ra |
|---|---|
| `evidence.mjs` | `newLog(sid,pid)`, `add(log,ev)`, `merge(a,b)`, `levelOf(log,code)`, `summary(log)` → `{done,verified:[code],need:[code]}` |
| `flow.mjs` | `newFlow(cfg)`, `onAnswer(flow,ev)` → `{flow, actions:[{type:'invite'|'alertTeacher'|'openArena'}]}`, `queue(flows)` → nhóm theo lỗi, `gate(log)` |
| `help.mjs` | `newHelp(cfg)`, `request`, `accept`, `decline`, `tick(now)`, `finish`; trạng thái waiting → invited → talking → check → done / failed / expired |
| `arena.mjs` | `TEMPLATES`, `make(templateId, seed)` → `{id, code, level, q, fields|opts, answer, why, hints}`, `next(log, seed)`, `verify(item)` |
| `sync.mjs` | `connect({base, room, token, role})` → `{send(events), onState(cb), setCtrl(patch), close()}`; tự xếp hàng khi mất mạng |

Câu hỏi theo đúng dạng có sẵn trong `lesson.mjs` (`num`, `mc`, `pick`; kí hiệu `log[a|b]`, `^[x]`).

## 6. Từng công việc

### Luồng A — Lớp học (file: mọi thứ trong `src/`, trừ phần của luồng B)

| Việc | Làm gì | Kiểm bằng |
|---|---|---|
| A1 | `evidence.mjs`, `flow.mjs`, `help.mjs` | `node --test test/class/*.test.mjs`: mỗi luật mục 3, mỗi chuyển trạng thái, hết giờ, trùng sự kiện |
| A2 | Đưa các module vào trang trong bước dựng `patch3.mjs` (không cần mạng ngoài) | Dựng được, không lỗi JavaScript |
| A3 | Ba nơi trên máy HS: thanh chọn nơi, lời mời, phiếu chờ; trên bản đồ 3D có Bàn thầy và Đấu trường | Trình duyệt: em sai, nhờ bạn, gặp thầy, quay lại |
| A4 | Đấu trường gọi `arena.mjs`; chưa có thì dùng bản giả theo mục 5 | Qua cửa, trượt cửa, 20 câu liên tiếp không trùng |
| A5 | Màn GV: hàng theo lỗi, cặp đang giúp, gọi nhóm, dừng cả lớp, ba thông tin mục 4, nút xác nhận Nâng cao | 26 HS giả lập, màn 390×844 và 1366×768 |
| A6 | E03 nhập đáp án A, B; chụp ảnh câu C (chỉ lưu trên máy, nén nhỏ); E04 chỉ mở sau khi GV thu; E05 tự đánh giá trên máy | Không lộ E04; em không có máy được ghi "làm giấy" |
| A7 | Lưu lại sau tải trang; xuất CSV cho GV | Tải lại giữa giờ không mất; CSV mở được, chữ Việt đúng |
| A8 | Dùng `sync.mjs` khi có `?api=`; không có thì học trên máy. Không gửi dữ liệu HS qua MQTT công cộng trong chế độ lớp full game (`?mode=class`) | Bắt gói: không có kết nối tới broker công cộng |

Chế độ cũ (Phương án A, B) phải chạy như trước: `v14`, `rl`, `ed`, `clk`, `m9` vẫn đạt.

### Luồng B — Đấu trường và máy chủ (file: `src/class/arena.mjs`, `src/class/sync.mjs`, `test/class/arena*.mjs`, `test/class/sync*.mjs`, toàn bộ `server/`)

| Việc | Làm gì | Kiểm bằng |
|---|---|---|
| B1 | Ít nhất 14 khuôn: đổi hai chiều, số mũ dương / âm / phân số, ba điều kiện, bốn tính chất, tìm cơ số, tìm b, so sánh, tìm lỗi sai. 5 mức | Tính đáp án bằng số hữu tỉ chính xác; 10 000 hạt giống/khuôn không sai, không chia 0, không trùng phương án |
| B2 | `next`: đúng 2 câu liền thì khó lên, sai thì về dạng gần; không lặp 12 câu gần nhất; mức 5 có "tìm lỗi sai" và "tự ra đề" (viết vào vở) | Chạy mô phỏng 1000 em |
| B3 | Máy chủ Cloudflare Worker + D1 chạy thử trên máy: phòng, mã vào, bí danh, quyền GV / màn chiếu / người dự / HS, phiên, sự kiện, trạng thái lớp | Thử bằng Miniflare hoặc bản giả tương đương; nêu rõ dùng cái nào |
| B4 | Quyền: HS chỉ ghi và đọc của mình; màn chiếu chỉ xin đổi slide; người dự chỉ xem; GV điều khiển. Mã GV khác mã HS, chỉ lưu bản băm; giới hạn số lần thử | Mỗi vai thử một việc bị cấm |
| B5 | `sync.mjs`: gộp gửi mỗi 5 giây, hỏi trạng thái 4–6 giây, mất mạng thì xếp hàng, vào lại không trùng | 27 máy giả, rớt mạng 60 giây; đếm số yêu cầu trong 40 phút |
| B6 | Tính số yêu cầu và số dòng ghi mỗi tiết so với hạn mức miễn phí; ghi nguồn công bố. Không tra được thì ghi "chưa xác minh" | Bảng trong `server/README.md` |
| B7 | Xóa dữ liệu một phiên; tự xóa sau số ngày GV chọn (mặc định 30). Không lưu ảnh, không lưu tên thật | Thử xóa |

### Sau hai luồng — Claude

Đọc mã, chạy lại mọi phép thử, ghép B vào A, giả lập 26 em, xem ảnh màn HS / GV / màn chiếu, rồi đưa chủ máy chơi thử.

## 7. Bản nhỏ nhất dạy được

A1–A7 cộng B1–B2, học trên máy từng em. Kết quả xuất CSV từng máy **không gộp được lên màn GV**. Muốn GV thấy cả lớp phải có B3–B5 và chủ máy duyệt đưa lên Cloudflare.

## 8. Việc phải hỏi chủ máy (chưa làm)

- Đưa máy chủ lên Cloudflare miễn phí bằng tài khoản của chủ máy.
- Đẩy bản mới lên web.
- Thu ảnh câu C về máy chủ (hiện chỉ lưu trên máy em).
- Hướng "một khung game, thay nội dung" so với quyết định 18/11 "mỗi bài một game riêng".
