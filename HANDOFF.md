# HANDOFF.md — Trạng thái hiện tại hệ thống

> Cập nhật: 05/11/2026 — **NGHIỆM THU HOÀN TẤT 24 BÀI TUẦN 18: ĐÃ XỬ LÝ TRIỆT ĐỂ 100% (39 FINDINGS + 2 LỖI KỸ THUẬT T01/T02) TỪ CODEX AUDIT — 218/218 BÀI TOÁN 10–12 ĐẠT CHUẨN V8.8 MASTER TEACHER**

## Danh mục 291 bài game — 30/12 (Claude, nhánh `claude/vao-tiet-game`; chủ máy duyệt tối 30/12: đăng web và gộp `main`)
- `src/data/gameLessons.json` (`ce53e3e`): giữ nguyên 227 bài cũ, thêm 64 tiết Toán 11 chương 1 đến 6. Sinh bằng `danh-muc-web.mjs` từ bản game `0d9dbf0`; trang game đã có trên mạng từ 29/12.
- Đã kiểm trước khi đăng: 5.548 test, lint, lint:api, build. Lùi web: `giaoandewey-00052-c6v`.
- Đang chạy từ 23:07 ngày 30/12: `giaoandewey-00053-r5b`, dựng từ `f51b625` (`main`), nhận 100% truy cập; 191/191 tệp trùng từng byte, cấu hình không đổi.
- `student-adaptive-submit.test.ts` từng hỏng vào ngày 30, 31 vì mốc giờ chứa "-3" trùng đáp án mẫu; đã sửa ở `f51b625`.
- Chưa kiểm: học sinh bấm "Vào game" bằng lớp thật, iPhone thật.

## Phát hành bốn phần — 29/12 (Claude, nhánh `claude/vao-tiet-game`; chủ máy duyệt tối 29/12: "Duyệt 4 mục")
- Bốn phần: giao diện điện thoại đợt 2 (`08839ea`), vào tiết học qua game (`7748797`), sửa xuất Word máy chủ (`43285b0`), chỉnh điện thoại học sinh và phụ huynh (`8522f6e`).
- Thứ tự: phiên Game đăng trang game `bcc08bf` (dựng từ `0d9dbf0`) trước, web sau. Máy chủ lớp (Worker) không đổi.
- Đang chạy từ 23:31 ngày 29/12: `giaoandewey-00052-c6v`, dựng từ `3ab2e65`, nhận 100% truy cập; 191/191 tệp trùng từng byte với bản dựng, cấu hình không đổi. Đã kiểm trước khi đăng: 5.548 test, lint, lint:api, build.
- Lùi web: `giaoandewey-00051-swv`. Lùi trang game: về `6691eeb`.
- Danh mục bài game trên web chưa đổi (227 bài); 64 bài mới của Toán 11 đăng đợt sau, xem mục trên.
- Chưa kiểm: iPhone thật, lớp thật, tài khoản thật, mở tệp Word bằng Word thật.

## Xuất Word phía máy chủ và rà lại điện thoại học sinh, phụ huynh — 29/12 (Claude, nhánh `claude/vao-tiet-game`; phát hành tối 29/12, xem mục trên)
- Word: `api/render-word-core.ts` mất phần chữ sau tích phân, tổng có cận. Đã chuyển `groupNaryBody` của `826c4ee` sang (commit `43285b0`), có test tái hiện.
- Điện thoại 375px: bảng thông báo của học sinh bị cắt mép trái (lỗi rõ nhất), hạn nộp và nút chụp bài chữa lệch phải, nút dưới 44px ở cổng phụ huynh và hồ sơ năng lực. Khung chờ nộp: ô chọn loại bài nay đứng trước nút nộp.
- Ảnh chụp bằng dữ liệu giả, API giả. Chưa kiểm: iPhone thật, tài khoản thật, mở tệp Word bằng Word thật.
- Còn lại: dòng "Xem điểm từng đợt" trong phiếu báo cáo cao 29px, để nguyên vì mẫu phiếu đã được duyệt.

## Vào tiết học qua game — 26/12 (Claude, nhánh `claude/vao-tiet-game` nối tiếp `claude/giao-dien-dot-2`; phát hành tối 29/12, xem mục trên)
- Học sinh: `studentWorkspace` trả thêm `openGames` nên nút "Vào game" tự hiện ở đầu mọi mục (tự làm mới 30 giây), kể cả khi đang mở bài tập; không tự chuyển trang. Đọc phòng game hỏng thì bài tập vẫn trả đủ, thiếu `openGames` thì trang giữ danh sách cũ.
- Giáo viên: `GameLessonsPanel` chia ba bước; `GameJoinScreen` là màn chiếu mã QR, chỉ có số em đã vào, không bao giờ đưa tên hay PIN lên. "Đã vào x/y" hỏi lại mỗi 15 giây khi trang đang hiện.
- Máy chủ: action `gameRoomEntered` chỉ đọc; gọi `/results` với con trỏ ở cuối để lấy danh sách người mà không kéo diễn biến. Máy chủ game và trang game không đổi.
- Đường vào của học sinh có thêm `back` = trang lớp, lấy từ `APP_ORIGIN`. Trang game đang chạy bỏ qua tham số này; phần nút quay về do phiên Game làm.
- Phòng mở quá 24 giờ coi như quên kết thúc: không nhắc ở đầu trang, mở lại bài đó thì tạo phòng mới, học sinh vẫn vào phòng cũ được từ mục Bài tập.
- Truy vấn mới: `gameRooms` lọc `classId` + `status` (hai phép bằng, không cần tạo chỉ mục).
- Chưa kiểm: phòng thật, lớp thật, điện thoại thật.

## Giao diện điện thoại, đợt 2 — 26/12 (Claude, nhánh `claude/giao-dien-dot-2` từ `b99b325`; phát hành tối 29/12, xem mục trên)
- Lý do: chủ máy mở bằng iPhone thấy trang giáo viên lộn xộn, nút không đều. Đợt này nhìn ảnh từng màn ở khổ 375px cho giáo viên, học sinh, phụ huynh.
- Gốc của viền đen rải rác: Tailwind v4 cho `border` không kèm màu lấy màu chữ. Sửa một chỗ trong `index.css` (`@layer base`, viền mặc định slate-200), nên áp dụng cho cả máy tính.
- Còn lại chỉ đổi cách xếp (lớp CSS, gần hết dùng `max-sm:`/`sm:`/`xl:`): thẻ lớp, thanh mục lớp (4 cột dưới 1280px), bài nộp, sổ điểm, SSM, báo cáo, cổng học sinh, cổng phụ huynh, cài đặt, tổng quan. Không đổi API, dữ liệu, quyền.
- Cảnh báo thiếu khoá AI chỉ còn một chỗ, ở `App.tsx`; đã bỏ bản lặp trong `AIToolsTab.tsx`, `ExamsTab.tsx`.
- `ClassesTab.tsx` có một dòng `\r\r\n` sau `} from 'lucide-react';`, giữ nguyên, nếu không git báo đổi cả file.
- Chưa kiểm: iPhone thật, tài khoản thật (ảnh chụp bằng dữ liệu giả trên máy).

## Giao diện điện thoại và máy tính bảng, đợt 1 — 25/12 (Claude, nhánh `claude/giao-dien-dien-thoai-may-tinh-bang`, chủ máy duyệt phát hành 26/12; đang chạy trên Cloud Run `giaoandewey-00051-swv`, dựng từ `285268e` nhánh `claude/ghep-giao-dien-va-game`)
- Điện thoại: menu tự đóng sau khi chọn, thêm `TeacherBottomNav` ở đáy (thay nút menu ở đầu trang). Dưới 1024px: menu thu gọn sẵn, ô tìm học sinh mở bằng nút kính lúp.
- Bảng Kiểm tra và Chấm điểm: trước đây khoá chiều cao nên nút "Bắt đầu" nằm ngoài màn hình; nay dưới 1024px cả trang cuộn tự nhiên. Từ 1024px giữ nguyên.
- Lớp `touch-readable` (`index.css`) nâng chữ từ 12px, nút từ 40px cho ba trang Soạn giáo án, Bảng Kiểm tra, Chấm điểm.
- `main` đã gộp đủ bản đang chạy (giao diện, tiết học qua game, tiến độ lớp, tìm Thư viện), chủ máy duyệt gộp 26/12. Trước khi đăng web, kiểm bản đang chạy có nằm trong `main` không. Lùi: `giaoandewey-00050-vjl`.
- Còn lại cho đợt 2: chia nhóm Công cụ AI. Ngoài phạm vi, chưa sửa: khung sửa đề trên máy tính 1366x768 chỉ cao khoảng 136px.

## Phát hành game 227 bài — 26/12 (Claude, nhánh `fix/tien-do-va-thu-vien`; chủ máy duyệt sáng 26/12)
- Trang game dựng từ `5ed6d3b` (nhánh `claude/mathverse-full-class`): 227 bài, đủ 148 tiết từ tuần 19 của Toán 10, 11, 12. Trang trước đó: `5ad9cfd`, 173 bài. Máy chủ lớp (Worker) không đổi, vẫn `b026497c`.
- Web chỉ đổi `src/data/gameLessons.json` (`27ec296`): giữ nguyên 173 bài cũ, thêm 54 bài. Không dùng `a7c87ac` vì nhánh đó thiếu các bản sửa đang chạy.
- Thứ tự: trang game trước, web sau. Lùi web: `giaoandewey-00049-wd6`. Lùi trang: `git push origin $(git commit-tree 5ad9cfd^{tree} -p <commit trang mới> -m 'lui trang game'):refs/heads/mathverse-1614-game`.
- Đang chạy từ 08:41 ngày 26/12: trang game `6691eeb`, web `giaoandewey-00050-vjl` dựng từ `f01baf1`, nhận 100% truy cập. Gói danh mục trên mạng trùng từng byte với bản dựng.
- Đã kiểm: 3.109 test gói bài, 5.530 test web, `lint`, `lint:api`, build, chạy thử lệnh phát hành. Chưa kiểm: iPhone thật, lớp thật, tài khoản giáo viên thật.

## Tiến độ thẻ lớp, tìm trong Thư viện, số tiết game — 25/12 (Claude, nhánh `fix/tien-do-va-thu-vien` từ `4173750`; đang chạy trên Cloud Run `giaoandewey-00049-wd6`, chưa đẩy lên GitHub, chưa vào main)
- Thẻ lớp: bỏ "Tiến độ chung" (đọc trường `progress` luôn bằng 0), thay bằng "Đã nộp bài đang mở" tính từ bài nộp thật: `openAssignmentProgress.ts`. API `teacherSubmissions` có `summaryOnly: true`, chỉ trả cặp bài – học sinh.
- Thư viện: đang tìm hoặc lọc thì tự tải nốt các trang còn lại (trước đây chỉ tìm trong 20 giáo án đã tải). Tải lỗi thì dừng, còn nút bấm lại.
- Danh mục game: 71 bài ghi sai số tiết (lấy số dòng thay cho số tiết), đã sửa theo phân phối; `gameLessons.test.ts` chặn lặp lại.
- Đã kiểm: vitest đủ bộ ở `8aeb346` (2 test quá giờ khi máy tải nặng, chạy riêng đạt), `lint`; trang đang chạy khớp từng byte với bản dựng. Chưa kiểm: tài khoản giáo viên thật.
- Lùi: đưa lượt truy cập về `giaoandewey-00048-gvv` (chưa có số tiết) hoặc `giaoandewey-00047-582` (trước ngày 25/12).

## Học qua game: nối MathVerse với web — 25/12 (Claude, nhánh `claude/noi-game-web` từ `12bcb4f`), ĐÃ lên mạng 25/12
- Giáo viên: tab "Học qua game" trong lớp, chọn tiết, mở tiết, vào điều khiển, mở màn chiếu, xem kết quả từng em. Học sinh đã đăng nhập PIN bấm "Vào game" là vào đúng phòng, không gõ mã. Kết quả không tính vào sổ điểm.
- Mã: `api/_game-lessons.ts` (gọi từ `api/classroom.ts`, không thêm function), `src/lib/classroom/gameLessons.ts`, `GameLessonsPanel.tsx`, `student/StudentGameLessons.tsx`. Danh mục `src/data/gameLessons.json` do `mathverse-1614/src/danh-muc-web.mjs` (nhánh `claude/mathverse-full-class`) sinh ra, không sửa tay; chạy lại mỗi lần phát hành trang game.
- Tên thật và mã học sinh không sang máy chủ game: chỉ có tên gọi ngắn ("Minh A.") và mã băm riêng từng phòng. `gameRooms` chỉ đọc ghi qua API, `firestore.rules` không đổi.
- Đang chạy: Worker `mathverse-lop` bản `b026497c` từ `d65c68e` (lùi: `929811b4`); trang game nhánh `mathverse-1614-game` `5ad9cfd`, 173 bài (trước đó `65e1ab4`); khoá đã có trong Secret Manager.
- Lần đăng sau vẫn cần duyệt riêng, đúng thứ tự: (1) máy chủ lớp Cloudflare, (2) trang game, (3) tạo khoá `MATHVERSE_CREATE_KEY` trong Secret Manager (trùng khoá của Worker, không in ra chat hay log) và cho tài khoản chạy dịch vụ quyền đọc, (4) web. Không đặt biến thẳng trên Cloud Run: `cloudrun-deploy.py` thay toàn bộ biến mỗi lần đăng, và chỉ gắn khoá có tên trong `SECRET_NAMES`. Trước bước (4) phải kiểm tên khoá đã có trong Secret Manager, vì script thiếu khoá vẫn đăng và nút "Mở tiết" sẽ báo lỗi.
- Phòng game bị xoá thật sau 30 ngày. Kết quả chỉ về web khi giáo viên bấm "Xem kết quả" hoặc "Kết thúc tiết"; thẻ tiết đang mở có câu nhắc.
- Đã kiểm: chạy trọn luồng với lớp giả 27 em 20/20 (web và API thật, kho dữ liệu trong bộ nhớ thay Firestore), 57 test liên quan, `lint`, `lint:api`, build.
- Chưa kiểm: Firestore thật, iPhone thật, lớp thật.

## Luyện tập chấm theo đáp án thật — 25/12 (Claude, nhánh `fix/luyen-tap-dap-an` từ `0e02276`; đã lên Cloud Run `giaoandewey-00047-582`, đã vào main)
- Lỗi: bài được giao và bài thư viện dựng phần luyện tập từ bản đã bỏ đáp án (`stripAnswers`) nên luôn coi A là đúng.
- Sửa: nộp bài đầu xong, `api/_adaptive-submit.ts` trả thêm `practiceLesson` (`toPracticeLesson`). Bài đầu và bài cuối vẫn do máy chủ chấm và giấu đáp án.
- Câu luyện tập trùng câu cuối (215/218 bài): câu máy chấm thì bỏ, nhiệm vụ tự luận thì thay lời giải bằng lời nhắc.
- `revealSolution` trong `adaptiveEngine.ts` nay vẽ công thức khi mở lời giải.
- Đã kiểm: test liên quan 138/138 (5 test quá giờ khi máy quá tải, chạy riêng đạt), `lint`, `lint:api`, build đạt; quét 218 bài: 654 câu, 439 giữ nguyên, 215 giấu, 0 lệch.
- Chưa kiểm: tài khoản học sinh thật (trên web mới kiểm mã mới, cấu hình, trang thư viện).

## Tìm không dấu, giảm chuyển động — 23/12 (Claude, đã lên main và Cloud Run `giaoandewey-00045-xfz` 24/12, từ `8e4e6ba`)
- Commit `511d98a`. Hàm chung `src/utils/vietnameseSearch.ts` (`matchesSearch`) cho 14 ô tìm kiếm và bảng tiến độ lớp: gõ không dấu khớp mọi dấu, gõ có dấu phải đúng dấu. Ô tìm mới thì dùng hàm này.
- `MotionConfig reducedMotion="user"` ở `main.tsx` và khối `prefers-reduced-motion` cuối `index.css`; giữ `animate-spin`.
- Đã kiểm trên bản ghép `f96fdf4`: 5499 test (1 test Word quá giờ khi máy quá tải, chạy riêng đạt 6/6), lint, lint:api, build đạt; thử bản build ở `/discover-self-study`, trang chủ, chế độ demo. Trên web thật: `/discover-self-study`, `/adaptive-library` tìm không dấu đúng, log không lỗi. Chưa kiểm: tài khoản giáo viên, học sinh, phụ huynh thật. Lùi bản: `giaoandewey-00044-6qv`.
- Đã ghép `main` tới `f96fdf4` (phiếu báo cáo học tập của Codex, hồ sơ năng lực); code không xung đột.
## Phiếu báo cáo học tập theo bài học — 23/12 (Codex sửa, Claude kiểm và đăng)
- Phiếu phụ huynh/học sinh: kết quả theo bài SGK kèm điểm SSM, chỉ lấy bài có từ 3 câu cùng tiêu chí; bài lệch tổng điểm hiện dòng "đang được thầy cô đối chiếu"; "Bài gần nhất" tính theo ngày giao; một danh sách ưu tiên ôn (`learningSteps`) dùng chung cho mọi phần.
- Mục Điểm mạnh không khen nội dung có bài đang cần luyện. Chưa có gì để khen thì `noStrength` nói đúng lí do (từng tốt nhưng giảm / chưa nổi bật / ít bài).
- Bảng giáo viên và Excel vẫn tính mọi bài: `buildLoGrid` không đổi (1.200 bảng thử khớp). Vì vậy điểm có thể khác phiếu gia đình, màn giáo viên có ghi chú.
- 24/12, sửa sau khi Codex kiểm bản trên web:
  - Diễn biến, trung bình tháng và so sánh xếp bài theo hạn (`resultDate`), bài cũ nộp muộn không thành "bài gần nhất".
  - Nhận xét của giáo viên in nguyên văn ở mọi bản. `address` chỉ đổi từ xưng hô.
  - Không đọc được nhận xét đã lưu thì dừng em đó (`classReportNote`), không soạn hay lưu đè. Màn từng em khoá Lưu và PDF, có nút Tải lại.
  - Tên PDF có mã học sinh, `uniqueName` chống trùng trong ZIP. Hồ sơ Excel của năm khác năm của sổ điểm thì để trống Điểm theo dõi và ghi lưu ý.
- Chưa kiểm: học sinh thật, tài khoản phụ huynh.

## Hồ sơ năng lực cả lớp — 23/12 (Claude, đã lên main và Cloud Run `giaoandewey-00043-jd9`)
- Màn lớp → Báo cáo → "Hồ sơ năng lực cả lớp": tải ZIP, mỗi học sinh một file Excel "Mã - Họ tên" theo mẫu tổ Toán (chủ máy duyệt mẫu 23/12). Chỉ đọc, không ghi lên web hay Drive.
- File: `ClassPortfolioExport.tsx`, `src/lib/classroom/competency/classPortfolioExport.ts`, mẫu `public/mau/ho-so-nang-luc-toan-thpt.xlsx`. Đổi mẫu: sửa `scripts/mau-ho-so-nang-luc`, chạy `python -B dung_mau.py --web` (sinh cả file mẫu và vị trí ô trong `classPortfolioTemplate.json`).
- Đã kiểm: 252 test liên quan, lint, lint:api, build đạt; Excel tính lại khớp 238 ô công thức. Chưa kiểm: tài khoản giáo viên với lớp thật, Google Sheets.
- Việc sau, cần duyệt riêng: cập nhật thẳng file trên Drive theo mã học sinh, thử một lớp trước.

## Đợt sửa bài web lần 2 — 17/12 (Codex tìm và sửa, Claude kiểm chéo và đăng)
- Rà xong 218 bài (2.185 câu). Đợt này đăng các bản sửa toán còn lại trong `banToan-w11-batch2.snapshot.json` và `banToan-w5-w6.snapshot.json`; mỗi bài có test `tests/lesson*Correction.test.ts`. Claude giải lại từng bản sửa, loại `a0ec776` (12-11-79: 139/3 ≈ 46,33 là đúng).
- 12-18-137: nội dung HK1, HK2 ghi lại theo `PPCT THCS-THPT 26-27.xlsx`, sheet `G12` (HK2 có mặt phẳng, đường thẳng, mặt cầu, góc, xác suất có điều kiện).
- Còn 5 câu thiếu dữ kiện nguồn, chưa sửa: 10-15-115 bài tập 5; 10-15-116 bài tập 6; 10-15-117 bài tập 6; 10-15-119 ví dụ 2 và bài tập 4.
- Gộp vào main hai bản sửa chấm bài đã chạy trên web từ 15/12 (`0a1d04e1` đọc mã đề trên mọi trang, `23263bfd` học sinh phải chọn "bài mới" hay "đã chấm tay").
- `scripts/cloudrun-deploy.py` đặt lại model chấm theo web thật (`jpt/gpt-6.2-astra` → `occ/claude-haiku-5-5` → `jpt/gpt-6-luna`). Đổi model trên Cloud Run thì sửa luôn script này.

## Sửa 7 bài web sai toán — 04/12 (Codex tìm, Claude tính lại và đăng)
- 10-13-100 (cân tại A), 10-13-102 (đổi đề AM = a/2), 10-14-107 (H = (12/5; 6/5)), 12-14-100 (tổng = 4), 12-17-124 và 12-18-131 (S = 5√2/2), 10-18-136 (56; 28; 46). Mỗi bài có test `tests/lesson*Correction.test.ts`.
- 10-14-104 đã sửa sau đó: A(−1; 4), đáp án chứng minh đủ, test `tests/lesson1014104Correction.test.ts`. Rà toán 218 bài chưa xong: phần "OK" chưa có lời giải thật.

## Bài 12-11-78 tứ phân vị — 04/12 (Codex tìm, Claude kiểm và đăng)
- Q3(A) = 10 + (75−45)/35·2 ≈ 11,71 (đã nhân h = 2); ΔQ(A) ≈ 3,05. Web cũ ghi 13,43 và 4,76; ghi chú "thầy chốt 28/10" và dòng lỗi thường gặp dạy ngược. Chủ máy duyệt sửa 04/12.
- File: `banToan-w11-batch2.snapshot.json`, test `tests/lesson121178Correction.test.ts`. 810 test liên quan, lint, build đạt.

## Số tiết hai bài lớp 10 tuần 11 — 04/12 (Claude)
- PPCT 26–27 và unit plan lớp 10: "Số gần đúng và sai số" là tiết 81, "Các số đặc trưng đo xu thế trung tâm" là tiết 82; web ghi 79, 80.
- Chỉ đổi số tiết hiển thị (`PPCT_PERIOD_OVERRIDE` trong `lessonAdapter.ts`, thư viện tự học). Mã `10-11-79`, `10-11-80` và packageId giữ nguyên. Tra bằng tiết cũ và mới đều được.
- Đã kiểm: 811 bài kiểm tra liên quan, lint, build đạt. Bài giáo viên đã lưu có thể vẫn giữ số tiết cũ.

## Bản vá xuống dòng V8.3.2 — 03/12 (Codex sửa, Claude kiểm và đăng)
- Trên Windows, `core.autocrlf` đổi LF thành CRLF nên 4 bài kiểm tra hash V8.3.2 báo sai. `.gitattributes` giữ LF cho JSON ở `src/lib/lessonCompiler/v832/` và `tests/fixtures/v832/`. Không đổi hash mong đợi.
- Đã kiểm: 2 file hash 6/6 đạt. Codex chạy toàn bộ: 5282 đạt, 17 quá giờ khi máy quá tải (chưa chạy lại trên bản này).
- Chỉ đăng lên main, không deploy Cloud Run.

## Sửa 5 bài web Toán — 28/11 (Codex sửa, Claude gộp và đăng)
- Bài sửa: 10-14-110, 10-17-129 (khớp lõi đã kiểm g10-p110/g10-p129); 10-16-122 (thay parabol sai bằng tối ưu ràng buộc tuyến tính); 10-17-128 (thay phương trình chứa căn sai bằng mệnh đề, tập hợp, khoảng); 12-18-131 (bỏ phần HK2: mặt phẳng, mặt cầu, tích có hướng).
- File: `src/data/liveLessonPackages/banToan-w11-batch2.snapshot.json`, `src/lib/liveLesson/v4/week11Batch2Catalog.ts`, 5 test `tests/lesson*Correction.test.ts`, báo cáo `tasks/fix-five-web-lessons-report.md`.
- Nhánh gốc của Codex `codex/fix-five-web-lessons` dựa trên `codex/lesson-core-integration` (27 commit chưa vào main), nên chỉ chép phần nội dung bài lên nhánh `fix/five-web-lessons-main` từ origin/main; phần hash guard của nhánh tích hợp không mang theo.
- Đã kiểm: 9 file test (5 test sửa bài + 4 test live lesson v4) 568/568 đạt; `npm run build` đạt.

## Giải đề AI: lời giải chi tiết + pca chính + chống treo — 28/11 (Claude)
- Sự cố 27/11: `vilao/bfly` trả 423 (chờ xác nhận giá), Gemini trực tiếp 402, spd timeout, pca bị cắt → `solveAnswerKey` trả 500 sau ~9 phút, nút "AI đang giải đề..." treo.
- `src/services/gradingApi.ts`: `fetchSolve` giới hạn 8 phút cho `solveAnswerKey` và `solveAnswerKeyForAssignment`, quá giờ báo lỗi rõ.
- `src/lib/classroom/gradingPrompt.ts`: `DETAILED_SOLUTION_NOTE` — BTVN phải có lời giải chi tiết cho HS đọc lại (trắc nghiệm có giải thích, Đúng/Sai từng ý có lí do, tự luận đủ bước). Đề định kì giữ khuôn cũ.
- `scripts/cloudrun-deploy.py`: `pca/gemini-4-hydrogen` chính, `spd/gemini-3.8-flash-high` dự phòng. Test 28/11 trên G11 Đề 1 + G12 Đề 2: pca đúng hết, chia điểm đúng; spd sai 1 ý/đề; bfly 403 (khoá chưa đăng ký).
- Đã deploy revision `giaoandewey-00027-dsx` (từ f0eb26f + 3 file này); thử thật trên web: đáp án 4.009 ký tự. Test `gradingPrompt.test.ts` 117/117.
- Chưa rõ vì sao trình duyệt không thoát trạng thái "đang giải" khi máy chủ trả 500; giới hạn 8 phút chỉ là chốt chặn.

## Điểm hiển thị 9,1299999999 → làm tròn 2 chữ số — 06/11 (Claude)
Danh sách bài nộp hiện `9.129999999999999/10`: `coerceHomeworkGrade` (và `parsePracticeAssessment`) cộng điểm từng câu mà không làm tròn → sai số số thực. Sửa nguồn: `roundScore` (`src/lib/classroom/scoreFormat.ts`, 2 chữ số — giữ điểm lẻ 4,85 / 3,25 thầy cô cho) áp ở hai chỗ cộng điểm; hiển thị: `formatScore` ở danh sách bài nộp, báo cáo HS, cổng HS, xem ảnh bài, bài online. Bài ĐÃ chấm có số xấu trong Firestore chỉ được sửa ở màn hình (chưa ghi lại dữ liệu); chấm lại hoặc GV sửa tay thì lưu số sạch. Chủ dự án hỏi làm tròn 1 chữ số thập phân: chưa đổi vì sẽ làm 4,85 → 4,9, 3,25 → 3,3 (điểm thầy cô đã duyệt) — chờ quyết định.

## 1. Trạng thái hiện tại
- **TOÀN BỘ 218/218 BÀI TƯƠNG TÁC TOÁN 10–12 ĐẠT CHUẨN V8.8 MASTER TEACHER VÀ ĐƯỢC AUDIT NGHIỆM THU:**
  - Khối 10: **72 bài** (Tuần 5–6: 16 bài; Tuần 11: 2 bài; Tuần 12: 6 bài; Tuần 13: 8 bài; Tuần 14: 8 bài; Tuần 15: 8 bài; Tuần 16: 8 bài; Tuần 17: 8 bài; Tuần 18: 8/8 bài `10-18-136`..`143`).
  - Khối 11: **74 bài** (Tuần 5–6: 16 bài; Tuần 11: 4 bài; Tuần 12: 6 bài; Tuần 13: 8 bài; Tuần 14: 8 bài; Tuần 15: 8 bài; Tuần 16: 8 bài; Tuần 17: 8 bài; Tuần 18: 8/8 bài `11-18-130`..`137`).
  - Khối 12: **72 bài** (Tuần 5–6: 16 bài; Tuần 11: 4 bài; Tuần 12: 6 bài; Tuần 13: 8 bài; Tuần 14: 8 bài; Tuần 15: 8 bài; Tuần 16: 7 bài; Tuần 17: 7 bài; Tuần 18: 8/8 bài `12-18-130`..`137`).
- **Khắc phục 100% các điểm chưa đạt từ Codex Audit (24 bài Tuần 18):**
  - **Lỗi kỹ thuật T01 (`boardKnowledge`):** Đã bổ sung trường `boardKnowledge` vào `SourceLessonSpec`, `V4SourceContent`, `buildSourceContent`, `boardTextFor` (`BẢNG LỚN`), `buildScreens` (`S3`), runtime definition (`S3`), và `adaptiveDraft.ts` (`knowledgeConclusion`). Có regression unit test kiểm chứng cả 24 contract Tuần 18.
  - **Lỗi kỹ thuật T02 (KaTeX & Raw LaTeX delimiter):** Bao bọc toàn bộ các biểu thức toán học bằng `$..$` hoặc `$$..$$`, đưa toàn bộ văn bản tiếng Việt ra ngoài math mode. Loại bỏ triệt để 33 trường hợp lộ mã raw LaTeX và triệt tiêu 100% KaTeX Unicode warnings.
  - **Khắc phục 39/39 findings nội dung (F01..F39):**
    - F01: Đổi thành 90 con (20 bò, 40 dê, 30 ngựa).
    - F02: Đặt giá bán cụ thể 100k, 200k, 300k, tổng 130 sản phẩm, thu 25 triệu đồng.
    - F03: Bổ sung điều kiện hệ tương thích và hạng ma trận để phân biệt vô số nghiệm với vô nghiệm.
    - F04: Đổi $C(4; 2) \to D(7; 0)$ để tránh suy biến thẳng hàng.
    - F05: Trực tâm giải ra $H(5/2; 5/2)$.
    - F06: Mẫu số liệu lương 9 nhân viên có ngoại lai duy nhất 25 triệu.
    - F07: Giả thiết 2 vectơ khác vectơ-không trước khi suy ra góc $180^\circ$.
    - F08: Bổ sung góc lệch hướng Đông $135^\circ$, tính khoảng cách $AC \approx 92,7$ hải lý.
    - F09: Tách điều kiện xác định $x - 2 > 0$ vào lời giải.
    - F10: Thêm điều kiện $a \neq 0$ trong trục đối xứng parabol.
    - F11: Làm rõ vai trò nền tảng của vectơ, tam thức bậc hai, hệ BPT.
    - F12: Thiết lập hàm đu quay $H(t) = 22 - 20\cos(\pi t / 30)$ với đáy 2 m.
    - F13: Ba số cấp số nhân tăng là 3, 6, 12 với công bội $q = 2$.
    - F14: Vay trả góp 500 triệu, 5 năm, lãi 0,8%/tháng ra $m \approx 10,53$ triệu đồng/tháng.
    - F15: Bổ sung điều kiện $q \neq 1$ cho tổng cấp số nhân (nếu $q = 1$ thì $S_n = n u_1$).
    - F16: Chứng minh nghiệm bằng $f(-3) = 47 > 0$, $f(0) = -1 < 0$, $f(2) = 7 > 0$.
    - F17: Bổ sung điều kiện liên tục trên đoạn $[a; b]$ trong định lý giá trị trung gian.
    - F18: Khử mẫu $x \to 2$ ra giới hạn 4 khác $f(2) = 3$.
    - F19: Bổ sung giao tuyến $b$ trong công thức giao tuyến mặt phẳng song song.
    - F20: Sửa lời dẫn giáo viên về hai đường thẳng cùng song song một mặt phẳng.
    - F21: Chỉnh hướng dẫn chọn Radian/Degree trên máy tính Casio.
    - F22: Chỉnh hướng dẫn chỉ tô số nguyên/thập phân trên phiếu trả lời ngắn.
    - F23: Thêm trường hợp 3 giao tuyến phân biệt.
    - F24: Hiệu chỉnh tính bền vững của khoảng tứ phân vị (ít nhạy hơn với giá trị ngoại lai).
    - F25: Điều kiện cực trị: giải $y'=0$ và xét sự đổi dấu của $y'$.
    - F26: Sửa nhầm lẫn dấu hàm số thành dấu đạo hàm $y'$.
    - F27: Bổ sung định nghĩa tiệm cận đứng bằng giới hạn một bên.
    - F28: Điều kiện $a \cdot b \cdot c \neq 0$ cho phương trình mặt phẳng đoạn chắn.
    - F29: Làm rõ ý nghĩa độ lệch chuẩn trong độ phân tán thời gian làm bài.
    - F30: Bảng tần số ghép nhóm 50 học sinh, phương sai 22,24, độ lệch chuẩn 4,72 kg.
    - F31: Dây chuyền sữa mẫu 100 hộp có $s = 0,7 < 0,8$ ml đạt tiêu chuẩn ổn định.
    - F32: Phân biệt độ dời $\Delta x = \int v(t)dt$ và quãng đường $s = \int |v(t)|dt$.
    - F33: Tên lửa phóng từ mặt đất $h(0) = 0$, gia tốc $6t$, vận tốc đầu $10$, độ cao $h(4) = 104$ m.
    - F34: Chứng minh nguyên hàm của hàm lẻ trên khoảng đối xứng là hàm chẵn.
    - F35: Điều kiện $0 \le g(x) \le f(x)$ cho thể tích hình phẳng giới hạn bởi 2 đồ thị.
    - F36: Thùng rượu elip có dung tích $V = 47,52\pi \approx 149,3$ lít.
    - F37: Giới hạn của phép thử đạo hàm Casio tại 1 điểm và cách phòng tránh.
    - F38: Xoá chữ "cơ bản" lặp từ.
    - F39: Giảm phạm vi khẳng định trọng tâm cho chương trình HK1 Toán 12.
    - **Bổ sung cụ thể mục 6:** 4 lựa chọn A/B/C/D cho các bài thi (10-18-140, 11-18-134, 12-18-135); hàm chi phí/doanh thu thực tế (10-18-141, 12-18-136).
- **Bộ dữ liệu chuẩn hóa:**
  - `src/data/liveLessonPackages/banToan-w5-w6.snapshot.json`: 51 bài.
  - `src/data/liveLessonPackages/banToan-w11-batch2.snapshot.json`: 167 bài (tổng cộng 218 bài).
  - Đăng ký đầy đủ 167 bài trong `W11BATCH2` và 170 bài trong `INTERACTIVE_SOURCE_KEYS`.
  - Mọi `aiError` đều đủ 11 trường, thuộc đúng 4 categories chuẩn và `teacherPrompt` chứa "sửa".
  - Kiểm chứng `displayTitleUnique.test.ts`: 218/218 bài có display title duy nhất 100% trong từng khối lớp (K10: 72 bài, K11: 74 bài, K12: 72 bài).
- **Kiểm định chất lượng:**
  - Vitest test suite: `src/lib/liveLesson/v4` đạt **794/794 PASS** (28 test files).
  - Lint: `tsc --noEmit` exit 0 không lỗi.
  - Production build: `npm run build` thành công, 0 lỗi TypeScript, 0 lỗi bundle.
- **Đồng bộ mã nguồn:**
  - Đã cập nhật và đồng bộ cả `feat/nop-bai-da-cham` và `main`.

  - Pha A: Đã hoàn thành giáo án chuẩn `tasks/giaoan-goc-10-12-88.md` và đặc tả Gate D 12 chặng V8.8 `tasks/gate-d-10-12-88.md` (commit `8482b87`). Thầy đã duyệt.
  - Pha B: Đã nạp thành công `newSpec10_12_88` và `newAiError10_12_88` vào `src/data/liveLessonPackages/banToan-w11-batch2.snapshot.json` (tổng 8 specs) và timeline `gateD101288` vào `src/lib/liveLesson/v4/lessonAdapter.ts`.
  - Đăng ký hệ thống: Thêm `10-12-88` vào `INTERACTIVE_SOURCE_KEYS`, `PULSE_CUE_IDS_BY_KEY`, danh mục `W11BATCH2` (nâng tổng gói portal lên 59 bài).
  - Validation: Cập nhật regex `validateContract.ts` hỗ trợ W12. Toàn bộ 27 test files (308 tests) Vitest pass 100%.
  - Portal & Xuất bản: Đã xuất bản tuần tự trọn vẹn 59/59 bài (0 lỗi, 0 audit fail).
  - QA Live: Chạy live session `3MvNb43261gPtzmZbQ49` với lớp `10Olinda`, duyệt qua toàn bộ 12 chặng (từ P0 đến P40), đồng bộ GV/HS thời gian thực (`tasks/qa-report-10-12-88.md`).
  - Git Sync: Đã đồng bộ push lên cả 2 nhánh `feat/nop-bai-da-cham` và `main`.

- Tuần 12 — Khối 11 (`tds-g11-82` / `11-12-82`) Tiết 2: Tứ phân vị và mốt của mẫu số liệu ghép nhóm:
  - Pha A: Đã hoàn thành giáo án chuẩn `tasks/giaoan-goc-11-12-82.md` và đặc tả Gate D 12 chặng V8.8 `tasks/gate-d-11-12-82.md`.
  - Pha B: Đã nạp thành công spec và AI error vào `src/data/liveLessonPackages/banToan-w11-batch2.snapshot.json` (tổng 9 specs) và timeline `gateD111282` (3-4-2-5-3-1-8-3-5-3-3 phút) vào `src/lib/liveLesson/v4/lessonAdapter.ts`.
  - Đăng ký hệ thống: Thêm `11-12-82` vào `INTERACTIVE_SOURCE_KEYS`, `PULSE_CUE_IDS_BY_KEY` (`['P18', 'P26']`), danh mục `W11BATCH2` (nâng tổng gói portal lên 60 bài).
  - Validation: Toàn bộ 27 test files (312 tests) Vitest pass 100%. `npm run build` PASS.
  - Portal & Xuất bản: Đã xuất bản tuần tự trọn vẹn 60/60 bài (0 lỗi, 0 audit fail).
  - QA Live: Chạy live session `rZ7jL9sGKAxfGcBOlcHj` với lớp `11A1 - Khối 11` (`K8268Y`), duyệt qua toàn bộ 12 chặng (từ P0 đến P40), đồng bộ GV/HS thời gian thực (`tasks/qa-report-11-12-82.md`).
  - Git Sync: Đã đồng bộ push lên cả 2 nhánh `feat/nop-bai-da-cham` và `main` (commit `72703ce`).

- Tuần 12 — Khối 12 (`tds-g12-82` / `12-12-82`) Nguyên hàm: Tiết 3 Tính chất cơ bản của nguyên hàm:
  - Pha A: Đã hoàn thành giáo án chuẩn `tasks/giaoan-goc-12-12-82.md` và đặc tả Gate D 12 chặng V8.8 `tasks/gate-d-12-12-82.md`.
  - Pha B: Đã nạp thành công spec và AI error vào `src/data/liveLessonPackages/banToan-w11-batch2.snapshot.json` (tổng 10 specs), timeline `gateD121282` (3-4-2-6-3-1-7-3-5-3-3 phút) vào `src/lib/liveLesson/v4/lessonAdapter.ts`.
  - Đăng ký hệ thống: Thêm `12-12-82` vào `INTERACTIVE_SOURCE_KEYS`, `PULSE_CUE_IDS_BY_KEY` (`['P19', 'P26']`), danh mục `W11BATCH2` (nâng tổng gói portal lên 61 bài). Đặt tiêu đề hiển thị `Tính chất cơ bản của nguyên hàm` để duy nhất trong khối 12.
  - Validation: Toàn bộ 27 test files (316 tests) Vitest pass 100%. `npm run build` PASS.
  - Portal & Xuất bản: Đã xuất bản tuần tự trọn vẹn 61/61 bài (0 lỗi, 0 audit fail).
  - QA Live: Chạy live session `9iKRvkMqm4vDbX1e2f4K` với lớp `12A1 - Toán 12` (`K1282Z`), duyệt qua toàn bộ 12 chặng (từ P0 đến P40), đồng bộ GV/HS thời gian thực (`tasks/qa-report-12-12-82.md`).
  - Git Sync: Đã đồng bộ push lên cả 2 nhánh `feat/nop-bai-da-cham` và `main` (commit `5d3ece6`).

- Tuần 12 — Khối 12 (`tds-g12-86` / `12-12-86`) Phương sai và độ lệch chuẩn: Tiết 2 Sử dụng phương sai, độ lệch chuẩn đo độ rủi ro:
  - Pha A: Đã hoàn thành giáo án chuẩn `tasks/giaoan-goc-12-12-86.md` và đặc tả Gate D 12 chặng V8.8 `tasks/gate-d-12-12-86.md`. Sửa số kế thừa Tiết 1 (x̄_A = x̄_B = 9, s²_A = 0,8, s²_B = 2,8) khớp quyết định thầy duyệt 2026-10-25 (khoá số trong `g12VarianceNumbers.test.ts`).
  - Pha B: Đã nạp thành công spec và AI error ("Thiếu điều kiện" — khuyến nghị đầu tư thiếu khẩu vị rủi ro) vào `src/data/liveLessonPackages/banToan-w11-batch2.snapshot.json` (tổng 11 specs), timeline `gateD121286` (3-4-2-6-3-1-7-3-5-3-3 phút) vào `src/lib/liveLesson/v4/lessonAdapter.ts`.
  - Đăng ký hệ thống: Thêm `12-12-86` vào `INTERACTIVE_SOURCE_KEYS`, `PULSE_CUE_IDS_BY_KEY` (`['P19', 'P26']`), danh mục `W11BATCH2` (nâng tổng gói portal lên 62 bài).
  - Validation: 6 file test liên quan 104/104 PASS (batch2 = 11 gói). Full suite 4684/4700 (16 fail không liên quan: 12 timeout môi trường — chạy riêng PASS, 4 hash v832 nền sẵn trên nhánh). `npm run build` PASS.
  - Portal & Xuất bản: Đã xuất bản tuần tự trọn vẹn 62/62 bài (0 lỗi, 0 audit fail).
  - QA Live: Chạy live session `KcPYWecqYriSZ84Xzzh5` với lớp `12A1 - Toán 12` (`K1282Z`), duyệt qua toàn bộ 12 chặng (từ P0 đến P40), HS nhận diện đúng phiên GV (`tasks/qa-report-12-12-86.md`).
  - Git Sync: Đã đồng bộ push lên cả 2 nhánh `feat/nop-bai-da-cham` và `main` (commit `c7c7d65`).

- Tuần 12 — Khối 12 (`tds-g12-83` / `12-12-83`) Nguyên hàm: Tiết 4 Nguyên hàm của hàm số lũy thừa:
  - Pha A: Đã hoàn thành giáo án chuẩn `tasks/giaoan-goc-12-12-83.md` và đặc tả Gate D 12 chặng V8.8 `tasks/gate-d-12-12-83.md`. Kế thừa tính chất tuyến tính Tiết 3 và bảng nguyên hàm Tiết 2.
  - Pha B: Đã nạp thành công spec (2 công thức $\int x^{\alpha} dx$ với $\alpha \neq -1$ và $\int \frac{dx}{x} = \ln|x| + C$) và AI error ("Lỗi khái niệm" — áp công thức ngoài điều kiện $\alpha \neq -1$) vào `banToan-w11-batch2.snapshot.json` (tổng 12 specs), timeline `gateD121283` (3-4-2-6-3-1-7-3-5-3-3 phút) vào `lessonAdapter.ts`.
  - Đăng ký hệ thống: Thêm `12-12-83` vào `INTERACTIVE_SOURCE_KEYS`, `PULSE_CUE_IDS_BY_KEY` (`['P19', 'P26']`), danh mục `W11BATCH2` (nâng tổng gói portal lên 63 bài). Hiển thị: "Nguyên hàm — Tiết 2"; `12-12-86` tự đổi thành "— Tiết 3" theo sequence (quy tắc batch2).
  - Validation: 7 file test liên quan 114/114 PASS (batch2 = 12 gói). `npm run build` PASS (8m15s, zero lỗi).
  - Portal & Xuất bản: Đã xuất bản tuần tự trọn vẹn 63/63 bài (0 bỏ qua, 0 audit fail, 0 lỗi).
  - QA Live: Chạy live session `La9N8SalKCEz1xzgkPku` với lớp `12LoTrinh1` (`AD4GKT`), duyệt qua toàn bộ 12 chặng (từ P0 đến P40), HS nhận diện đúng phiên GV (`tasks/qa-report-12-12-83.md`). Lưu ý hạ tầng: Chrome 136+ chặn debug port trên profile mặc định → dùng `chrome_debug_profile` + bridge auth từ production (`tmp-bridge-auth-local.cjs`); lớp `12A1` không còn, dùng `12LoTrinh1`.
  - Git Sync: Đã đồng bộ push lên cả 2 nhánh `feat/nop-bai-da-cham` và `main` (commit `7daec78`).

- Tuần 12 — Khối 12 (`tds-g12-84` / `12-12-84`) Nguyên hàm: Tiết 5 Nguyên hàm của hàm số mũ:
  - Pha A: Đã hoàn thành giáo án chuẩn `tasks/giaoan-goc-12-12-84.md` (đã tự sửa 1 lỗi số Casio: R(3) = 21/ln2 ≈ 30,30) và đặc tả Gate D 12 chặng V8.8 `tasks/gate-d-12-12-84.md`.
  - Pha B: Đã nạp thành công spec (2 công thức ∫e^x dx = e^x + C và ∫a^x dx = a^x/ln a + C) và AI error ("Lỗi đại số" — quên chia ln a) vào `banToan-w11-batch2.snapshot.json` (tổng 13 specs), timeline `gateD121284` (3-4-2-6-3-1-7-3-5-3-3 phút) vào `lessonAdapter.ts`.
  - Fix trùng tiêu đề: test `lessonAdapter.test.ts` bắt "Phương sai và độ lệch chuẩn — Tiết 4" trùng giữa `12-12-80` (w11) và `12-12-86` (w12) khi thêm `12-12-84` → đổi tiêu đề spec `12-12-86` thành "Sử dụng phương sai, độ lệch chuẩn đo độ rủi ro" (tiền lệ `12-12-82`); cập nhật snapshot + catalog + `gate-d-12-12-86.md`.
  - Đăng ký hệ thống: Thêm `12-12-84` vào `INTERACTIVE_SOURCE_KEYS`, `PULSE_CUE_IDS_BY_KEY` (`['P19', 'P26']`), danh mục `W11BATCH2` (nâng tổng gói portal lên 64 bài).
  - Validation: 7 file test liên quan 118/118 PASS (batch2 = 13 gói). `npm run build` PASS (2m42s, zero lỗi).
  - Portal & Xuất bản: Đã xuất bản tuần tự trọn vẹn 64/64 bài (0 bỏ qua, 0 audit fail, 0 lỗi).
  - QA Live: Chạy live session `ILHiLDgBZTIiRardKCxw` với lớp `12LoTrinh1` (`AD4GKT`), duyệt qua toàn bộ 12 chặng (từ P0 đến P40), HS nhận diện đúng phiên GV (`tasks/qa-report-12-12-84.md`).
  - Git Sync: Đã đồng bộ push lên cả 2 nhánh `feat/nop-bai-da-cham` và `main` (commit `01ad41b`).

- Tuần 12 — Khối 12 (`tds-g12-85` / `12-12-85`) Nguyên hàm: Tiết 6 Nguyên hàm của hàm số lượng giác:
  - Pha A: Đã hoàn thành giáo án chuẩn `tasks/giaoan-goc-12-12-85.md` và đặc tả Gate D 12 chặng V8.8 `tasks/gate-d-12-12-85.md`. Kế thừa tuyến tính Tiết 3 và công thức mũ Tiết 4-5.
  - Pha B: Đã nạp thành công spec (2 công thức ∫cos x dx = sin x + C và ∫sin x dx = −cos x + C) và AI error ("Lỗi khái niệm" — nhầm chiều đạo hàm — nguyên hàm) vào `banToan-w11-batch2.snapshot.json` (tổng 14 specs), timeline `gateD121285` (3-4-2-6-3-1-7-3-5-3-3 phút) vào `lessonAdapter.ts`.
  - Đăng ký hệ thống: Thêm `12-12-85` vào `INTERACTIVE_SOURCE_KEYS`, `PULSE_CUE_IDS_BY_KEY` (`['P19', 'P26']`), danh mục `W11BATCH2` (nâng tổng gói portal lên 65 bài). Hiển thị "Nguyên hàm — Tiết 4", `12-12-86` → "— Tiết 5".
  - Validation: 7 file test liên quan 122/122 PASS (batch2 = 14 gói, test tiêu đề duy nhất PASS). `npm run build` PASS (1m19s, zero lỗi).
  - Portal & Xuất bản: Đã xuất bản tuần tự trọn vẹn 65/65 bài (0 bỏ qua, 0 audit fail, 0 lỗi).
  - QA Live: Chạy live session `96LHQ85J4cfbIMq7xWhD` với lớp `12LoTrinh1` (`AD4GKT`), duyệt qua toàn bộ 12 chặng (từ P0 đến P40), HS nhận diện đúng phiên GV (`tasks/qa-report-12-12-85.md`).
  - Git Sync: Đang chuẩn bị đồng bộ push lên cả 2 nhánh `feat/nop-bai-da-cham` và `main`.

- Tuần 12 — Khối 12 (`tds-g12-87` / `12-12-87`) Phương sai và độ lệch chuẩn: Tiết 3 Luyện tập:
  - Pha A: Đã hoàn thành giáo án chuẩn `tasks/giaoan-goc-12-12-87.md` và đặc tả Gate D 12 chặng V8.8 `tasks/gate-d-12-12-87.md` (kế thừa công thức ghép nhóm và đo rủi ro từ Tiết 1-2 `12-11-80`, `12-12-86`).
  - Tiêu chuẩn V8.8 Master Teacher: Trục dữ liệu thực nghiệm xuyên suốt 50 đơn hàng giờ cao điểm giữa 2 ứng dụng GiaoNhanh (A) và SieuToc (B) trên 5 khoảng có $c=[15,25,35,45,55]$; cùng $\bar{x}=35$ phút; $s^2_A=72 \implies s_A\approx 8{,}49$ phút; $s^2_B=200 \implies s_B\approx 14{,}14$ phút; hướng dẫn cụ thể cho học sinh yếu; câu hỏi phân tầng có hint; bẫy AI quên trừ $\bar{x}^2$; Exit Ticket cô đọng.
  - Pha B: Đã nạp thành công spec và AI error vào `banToan-w11-batch2.snapshot.json` (tổng 15 specs), timeline `gateD121287` (3-4-2-6-3-1-7-3-5-3-3 phút) vào `lessonAdapter.ts`.
  - Đăng ký hệ thống: Thêm `12-12-87` vào `INTERACTIVE_SOURCE_KEYS`, `PULSE_CUE_IDS_BY_KEY` (`['P19', 'P26']`), danh mục `W11BATCH2` (nâng tổng gói portal lên 66 bài). Hiển thị: "Luyện tập phương sai và độ lệch chuẩn — Tiết 6", tiêu đề duy nhất 100% trong toàn khối 12.
  - Validation: 39 file test Vitest PASS 442/442 (100%). Test tiêu đề duy nhất PASS toàn bộ 66 bài. `npm run build` PASS (2m28s, zero lỗi).
  - Portal & Xuất bản: Đã xuất bản tuần tự trọn vẹn 66/66 bài (0 audit fail, 0 lỗi).
  - QA Live: Chạy live session `hJedovT1shHfMCLdWU0z` với lớp `12LoTrinh1` (`AD4GKT`), duyệt qua toàn bộ 12 chặng (từ P0 đến P40), HS nhận diện đúng phiên GV (`tasks/qa-report-12-12-87.md`).
  - Git Sync: Đang chuẩn bị đồng bộ push lên cả 2 nhánh `feat/nop-bai-da-cham` và `main`.

- Tuần 12 — Khối 12 (`12-12-82`) Nguyên hàm: Tiết 3 Tính chất cơ bản — NÂNG CẤP HỒI TỐ V8.8 MASTER TEACHER (03/11/2026):
  - Trục thực nghiệm mới: Tàu Metro tuyến số 1 rời ga, cảm biến IMU $a(t) = t^2 + 3t$ (dữ liệu 0/4/10/18 m/s²), $v(t) = t^3/3 + 3t^2/2$, $v(3) = 22{,}5$ m/s = 81 km/h, $s(3) = 20{,}25$ m.
  - AI Error viết lại: $\int t(t+3)dt = t\int(t+3)dt$ → $v_{AI}(3) = 40{,}5$ m/s = 145,8 km/h vô lý; đáp án đúng nằm đúng trong 2 tính chất của tiết (bỏ lỗi cũ cần từng phần — ngoài phạm vi tiết học).
  - Bổ sung: interactive question S1 (3 options), teacherCue lớp yếu (S1/S3/S4/S10), hint phân tầng M/S/C, bài Challenge phanh $a=-4t+8$ dừng $t=5$s quãng đường 200/3 m (sửa số liệu sai cũ $v(6)\neq 0$).
  - Validation: Vitest 442/442 PASS; build PASS 56s; xuất bản 66/66 (0 audit fail); QA live session `2LcMkY5ExQ6r7LQ6JViK` lớp `12LoTrinh1` 12 chặng + nút Sau disabled ở chặng 12; HS đồng bộ đúng lớp (`tasks/qa-report-12-12-82-upgrade.md`).

- Tuần 12 — Khối 12 (`12-12-83`) Nguyên hàm: Tiết 4 Nguyên hàm của hàm số lũy thừa — NÂNG CẤP HỒI TỐ V8.8 MASTER TEACHER (03/11/2026):
  - Trục thực nghiệm mới: Chuyến thám hiểm Mặt Trăng. Phóng: Tsiolkovsky Δv = v_e·ln(m₀/m_f) = 3·ln4 ≈ 4,16 km/s (m₀=200 tấn, m_f=50 tấn, v_e=3 km/s). Bay tự do: F = k/r², W = k/R = 6,25×10¹¹ J, tốc độ thoát v ≈ 11,2 km/s khớp thực tế (F(R) ≈ g kiểm chứng ✓).
  - AI Error viết lại: AI thay α = −1 → "Δv không tồn tại, tàu không thể tăng tốc" + bằng chứng thực tế tàu Apollo; phân biệt "không xác định" ≠ "không tồn tại".
  - Bổ sung: interactive question S1 (3 options), teacherCue lớp yếu (S1/S3/S4/S10), hint phân tầng M/S/C.
  - Validation: Vitest 442/442 PASS; build PASS 3m5s; xuất bản 1 bài mới / 65 bỏ qua (0 audit fail); QA live session `fbbdl3hlD5kH7H5h0T44` lớp `12LoTrinh1` 12 chặng + nút Sau disabled ở chặng 12; HS đồng bộ đúng lớp (`tasks/qa-report-12-12-83-upgrade.md`).

- Tuần 12 — Khối 12 (`12-12-84`) Nguyên hàm: Tiết 5 Nguyên hàm của hàm số mũ — NÂNG CẤP HỒI TỐ V8.8 MASTER TEACHER (03/11/2026):
  - Trục thực nghiệm mới: Cuộc đua lãi kép 2 ngân hàng (Lan gửi 10 triệu, 10 năm). BlueBank ghép mỗi năm B(t) = 10·(1,06)^t → B(10) ≈ 17,91 triệu; GreenBank ghép liên tục A(t) = 10·e^(0,06t) → A(10) ≈ 18,22 triệu — e thắng 0,31 triệu.
  - AI Error viết lại: AI dự báo lãi BlueBank "∫(1,06)^t dt = (1,06)^t + C" — quên chia ln 1,06 (kiểm chứng đạo hàm thừa hệ số); hậu quả: bảng dự báo lãi lệch hệ số.
  - Bổ sung: interactive question S1 (3 options, có bẫy t(1,06)^(t−1)), teacherCue lớp yếu (S1/S3/S4/S10), hint phân tầng M/S/C.
  - Validation: Vitest 442/442 PASS; build PASS 4m23s; QA live session `DzHFVh8pJIStuxIO89hW` lớp `12LoTrinh1` 12 chặng + nút Sau disabled ở chặng 12; nội dung mới (BlueBank/GreenBank, 17,91/18,22) xác nhận live ở chặng 2,3,5,6,8,11,12; HS đồng bộ đúng lớp (`tasks/qa-report-12-12-84-upgrade.md`).

- Tuần 12 — Khối 12 (`12-12-85`) Nguyên hàm: Tiết 6 Nguyên hàm của hàm số lượng giác — NÂNG CẤP HỒI TỐ V8.8 MASTER TEACHER (03/11/2026):
  - Trục thực nghiệm mới: Con lắc Foucault bảo tàng Khoa học (l ≈ 9,8 m → ω = 1 rad/s → T = 2π ≈ 6,28 s). Cảm biến v(t) = 0,5·cos t, s(0) = 0 → s(t) = 0,5·sin t, biên độ 0,5 m. S8 nối trục Tiết 3: hệ thống treo cabin tàu metro, F(0) = 5 → F(t) = −cos t + 2 sin t + 6.
  - AI Error viết lại: AI trợ lý bảo tàng dựng li độ sai chiều → "AI làm con lắc chạy ngược chiều" (v > 0 nhưng s′ < 0); sửa đúng s(t) = −cos t + C, với s(0) = 0 → s(t) = 1 − cos t.
  - Bổ sung: interactive question S1 (3 options, bẫy "giống đạo hàm"), teacherCue lớp yếu (S1/S3/S4/S10), hint phân tầng M/S/C.
  - Validation: Vitest 442/442 PASS; build PASS 1m37s; QA live session `6bSogl7CqrBwInBbthXx` lớp `12LoTrinh1` 12 chặng + nút Sau disabled ở chặng 12; nội dung con lắc live ở 7/12 chặng; HS đồng bộ đúng lớp (`tasks/qa-report-12-12-85-upgrade.md`).

- Tuần 12 — Khối 12 (`12-12-86`) Phương sai đo độ rủi ro — NÂNG CẤP HỒI TỐ V8.8 MASTER TEACHER (03/11/2026) — **BÀI CUỐI, MỤC 13 HOÀN THÀNH**:
  - Trục thực nghiệm mới: 3 cổ phiếu X/Y/Z cùng x̄ = 6,8%/phiên (n = 40): X s² = 7,36 (dồn giữa 20/40), Y s² = 12,16 (dồn hai đầu), Z s² = 8,96 — xếp hạng rủi ro X < Z < Y; chốt quyết định chị Hương (100 triệu) theo khẩu vị rủi ro.
  - Bổ sung: interactive question S1 (3 options), teacherCue lớp yếu (S1/S3/S4/S10), hint phân tầng M/S/C, bài tập mới khuyến nghị theo khẩu vị 3 nhà đầu tư; AI Error gắn chặt trục chị Hương.
  - Validation: Vitest 442/442 PASS; build PASS 3m6s; xuất bản 66/66 (0 audit fail); QA live session `zzHtlZJAhuCDBOMW4naj` lớp `12LoTrinh1` 12 chặng + nút Sau disabled ở chặng 12; nội dung 3 cổ phiếu live ở cả 12 chặng; HS đồng bộ đúng lớp (`tasks/qa-report-12-12-86-upgrade.md`).

## 2. Việc tiếp theo
1. Trình duyệt kết quả nâng cấp hồi tố toàn bộ 5 bài `12-12-82` → `12-12-86` (mục 13 XONG).
2. Khối 12 Tuần 12 hoàn chỉnh 6/6 bài chuẩn V8.8 Master Teacher — sẵn sàng cho các tuần tiếp theo theo PPCT.

## Chấm quá giờ bài nhiều ảnh (13/11/2026)
- Bài Nam Phong (11 ảnh) và Hoàng Tuấn Minh (3 ảnh) báo "lỗi hệ thống"; Chi tiết kỹ thuật: "AI xử lý quá lâu…" = hết hạn chót chung của chuỗi chấm (`runChain`), trước đây là `Error` thường nên bị gộp nhãn chung.
- Sửa (`bbbd604`): lỗi này là `GeminiResponseError('provider')` có chữ rõ; trần lớp chưa cuối tăng theo số ảnh (tối đa chừa 20 giây cho lớp sau). 1–4 ảnh giữ 120 giây.
- Đã kiểm: 68 test PASS, tsc sạch, deploy READY, chấm lại cả hai bài trên web đều ra điểm (Nam Phong 6,75/10 bằng model chính, chờ duyệt).
- Chưa làm: chia lượt chấm theo nhóm ảnh (bỏ vì một câu có thể trải nhiều ảnh). Nếu bài lớn vẫn quá giờ thì cân nhắc.

## Chuyển hosting sang Google Cloud Run (14/11/2026)
- Lý do: Vercel Hobby khoá dự án (402 DEPLOYMENT_DISABLED) vì Fluid Active CPU 3h47m/4h trong 30 ngày; tự mở lại sau ~29 ngày. Chủ dự án chọn không nâng Pro.
- Địa chỉ mới: https://giaoandewey-kzlwaer35a-de.a.run.app (cùng dịch vụ: https://giaoandewey-1030734458631.asia-east1.run.app). Dịch vụ `giaoandewey`, vùng asia-east1, dự án GCP smartplan-ai-14200.
- Cách chạy: `server/index.ts` (express) phục vụ dist/ và gọi nguyên các hàm `api/*.ts` kiểu Vercel (đọc body theo Content-Type, req.query phẳng, req.cookies; `assistant` đọc luồng thô). Cùng một địa chỉ nên cookie phụ huynh vẫn cùng site; timeout 900 giây.
- Triển khai: `python scripts/cloudrun-deploy.py` (build trên máy → Cloud Build từ Dockerfile). Khoá bí mật ở Secret Manager; nhập bằng `python scripts/cloudrun-nhap-khoa.py` (gõ ẩn, không ghi file). Vercel KHÔNG cho đọc lại khoá "Sensitive".
- Đã đổi: APP_ORIGIN thay địa chỉ cứng (Sheet BTVN, upload origin); frontend dùng window.location.origin cho QR học sinh và URL webhook SePay; workflow cron dùng biến repo `APP_URL`; GitHub secret AUTO_GRADE_CRON_SECRET đã đổi giá trị mới (khớp Secret Manager).
- Đã cấu hình: miền Cloud Run trong Firebase Auth authorized domains + referrer của Browser key.
- Lưu ý: `chayNgam` (waitUntil) không có trên Cloud Run → chấm chờ xong mới trả lời; CPU chỉ cấp trong lúc có request.
- Còn chờ: khoá AI/SePay/Zalo do chủ dự án nhập; webhook SePay và Zalo phải trỏ sang địa chỉ mới; link cũ gửi HS/PH cần đổi.
- Khoá (14/11): Vercel chặn cả build nên không xuất được khoá cũ. Vilao + xKiro chép từ 9router trên máy chủ dự án (khoá "Vilao60 riêng" — cùng ví Vilao); Gemini lấy khoá "Gemini Developer API key" của dự án Firebase; cron secret + SEPAY_WEBHOOK_KEY tạo mới. PShare (khoá chết 401), OpenCode, Zalo bot: CHƯA có trên Cloud Run.
- Đã kiểm: cron auto-grade qua GitHub Actions trả `{"approved":0,"graded":0,"failed":0,"remaining":0}`. Chưa kiểm: chấm một bài thật bằng AI trên Cloud Run.

## Bot Zalo trên Cloud Run (15/11/2026)
- Dịch vụ `spai-assistant-ph` (asia-east1): https://spai-assistant-ph-kzlwaer35a-de.a.run.app — dựng từ worktree `C:\Users\ADMIN\Downloads\spai-assistant-ph-hs` (nhánh `preview/zalo-live-test`), triển khai bằng `python scripts/cloudrun-deploy.py` trong worktree đó. Biến thường nằm ở `cloudrun-env.json` (không commit); khoá ở Secret Manager tiền tố `BOT_`.
- Webhook Zalo đã trỏ sang Cloud Run (`node scripts/zalo-webhook-sync.cjs <file env>` → verify webhook.ok). Workflow `zalo-deadline.yml` dùng biến repo `ZALO_BOT_URL` + secret mới; gọi thử: processed 3, failed 0.
- Khoá: token/ID Zalo lấy từ Vercel (dạng không ẩn); CRON_SECRET + ZALO_DEADLINE_CRON_SECRET tạo mới; PH_CHAT_VILAO_KEY = khoá Vilao "SmartPlan-lane2". ASSISTANT_NAME (bị ẩn trên Vercel) CHƯA đặt lại. ASSISTANT_WEB_ORIGIN = web Cloud Run mới.
- Còn chờ chủ dự án: xác nhận đăng ký model `glm-5.3-flash` vào khoá SmartPlan-lane2 trên Vilao (hộp cảnh báo billing) — chưa có thì bot chat trả 403; ví Vilao còn ~14.000 ₫; 3 model bfly trong khoá chờ xác nhận giá mới (tăng ~100 lần).
- Không tạo Cloud Scheduler: bản tin 07:00 đi qua poller GitHub 5 phút/lần như trước.
- QA bot 15/11 23:18–23:27 (Zalo thật, vai PH Minh Khôi rồi trả về GV): menu 0/2/7/11, lệnh `web` → link Cloud Run → xác nhận `mở web <mã>` trong chat → web mở cổng PH (dừng ở bước đặt PIN lần đầu, không đặt); hỏi đáp AI trả lời được (glm-5.3-flash đã đăng ký vào khoá lane2). Sửa `e615afc`: link chuẩn trong câu trả lời AI còn là giaoandewey.vercel.app → dùng APP_ORIGIN; ảnh công thức dùng PUBLIC_BASE_URL = URL bot.
- Chưa kiểm trên Cloud Run: HS đăng nhập PIN + nộp ảnh thật; PH xem báo cáo sau khi nhập PIN; nộp ảnh qua bot (mục 8). Log từ 14/11 02:20 UTC: 0 lỗi 5xx nhưng mới có 2 IP (chưa có HS thật vì chưa gửi link mới).
- SePay: webhook #59302 vẫn trỏ Vercel; cần chủ dự án dán khoá `SEPAY_WEBHOOK_KEY` và lưu.
- 16/11 (theo QA của Codex, thread 01a1df4c, báo cáo ở `C:\Users\ADMIN\.codex\qa-reports\cloud-run-20261115\REPORT.md`): trình duyệt gửi `uploadOrigin`, máy chủ nhận cả 2 URL Cloud Run (`APP_ORIGIN_ALIASES`); thử PUT phiên resumable từ cả hai origin → 200 (tệp tạm đã xoá). Tiện ích SSM thêm 2 origin Cloud Run (phải tải lại tiện ích trong trình duyệt). Chữ hướng dẫn SePay bỏ "Vercel".
- SePay: máy chủ trả 401 với khoá sai, `{success:true,ignored:true}` với khoá đúng + giao dịch tiền ra. Lịch sử gửi SePay: webhook #59302 chưa từng bắn lần nào → không có khoản nạp bị rơi lúc Vercel sập. Còn lại: chủ dự án dán khoá vào SePay và lưu, rồi bấm "Gửi thử".
- PIN HS/PH: scrypt + muối riêng lưu trong Firestore (`_classroom-core.hashPin`), không phụ thuộc biến môi trường → giữ nguyên sau khi đổi hosting.

## Model mới + tự xoay khoá riêng (25/11/2026)
- Danh mục `src/data/models.ts` (+ `GEMINI_RUNTIME_MODELS`): thêm Gemini 4 Carbon/Hydrogen/Neon, 3.1 Flash-Lite (theo GET /v1beta/models); Claude Fable 5.2, Haiku 5.5; GPT-6.2 Sol/Astra, 6.1 Terra (đối chiếu xKiro). Giới hạn rpd/tpm của model mới CHƯA xác minh; chưa thêm giá vào providerGuide/aiPricing. Vilao giữ nguyên (VILAO_MODELS phải khớp RELAY_MODELS).
- `src/lib/ownKeyRotation.ts`: nhiều khoá cho mọi hãng (`settings.ownApiKeys`), xoay khi lỗi do khoá (isOwnKeyFailure), dùng chung bộ nhớ khoá nghỉ với Gemini. Tuỳ chọn `keyRotation.crossProvider` (mặc định tắt) chuyển sang hãng khác có khoá riêng theo `keyRotation.order`. Bọc ở `callAIOnceDirect`, `callAIWithVisionDirect`, `callAIStreamDirect` (luồng chữ không đổi khi đã hiện chữ). Thứ tự: khoá riêng mọi hãng trước, ví web sau.
- Cài đặt: `OwnKeysField` + `KeyRotationCard`. `ownApiKeys` không đồng bộ Firebase (settingsSecrets). Lưu ý cũ: `nvidiaApiKey`, `vilaoApiKey`, `openaiCompatibleApiKey` vẫn đang đồng bộ lên Firebase (chưa sửa, cần chủ dự án quyết).
- Test: 7 test mới; đủ bộ 5265 qua, 4 test lesson compiler v832 đỏ sẵn từ trước.
- 26/11: khoá Vilao RIÊNG trên máy chủ (`teacherAiKeys.vilaoKey`, mục "AI của tôi", kiểm bằng GET /models). Chủ dự án chọn để khoá Vilao/NVIDIA/OpenAI-compatible phía trình duyệt TIẾP TỤC đồng bộ Firebase (không sửa).
- Sửa rò rỉ: giáo viên/học sinh dùng KHOÁ RIÊNG trước đây vẫn được lớp Vilao/xKiro chấm bằng khoá CHUNG mà không trừ ví. Nay `callOpenAiCompatibleVision`: source 'own' → lớp Vilao chạy bằng `choice.vilaoKey` (bỏ tiền tố nhà bán), lớp khác ném `SkipTierError`; lớp Gemini bỏ qua khi khoá riêng không có Gemini. `runChain` không gác lớp với SkipTierError. Bot (`spai-assistant-ph-hs`) có bản sao code cũ — đã báo luồng bot.
- 26/11 phí dịch vụ ví: giá trừ ví = giá hãng × (1 + markupPct%), `adminSettings/billing.markupPct` (mặc định 20, Quản trị → Cài đặt tính tiền, 0–200). `aiUsage` ghi thêm `costVnd` (giá hãng) + `markupPct`; `grossVnd` giờ là GIÁ BÁN. Sao kê tháng Quản trị có cột "Giá hãng" và "Lãi" (lượt cũ không có costVnd coi giá hãng = giá bán). Màn "AI của tôi" ghi rõ "+20% phí dịch vụ". Nhắc ví thấp/hết có nút "Nạp ngay (QR)" mở TopupDialog. Nhóm quản trị (exempt) vẫn không bị trừ.

## 26/11/2026 — Chấm bài lỗi hàng loạt (web + bot) — đã xử lý dứt điểm
- Nguyên nhân: (1) Vilao đổi giá model -high (423, chủ máy đã xác nhận); (2) Gemini dự án hết tiền trả trước (402, CHƯA nạp);
  (3) bản gemini-3.8-flash-high viết 13–33 nghìn token/bài → 2–6 phút, trần cũ 120–300s cắt mất; (4) khoá Gemini riêng của
  chủ dự án hết tiền: lớp Vilao bị bỏ qua và 402 không được nhận là hỏng.
- Sửa: model chính `bfly/gemini-3.8-flash` (bài thật 30–72s), dự phòng `GRADING_VILAO_BACKUP_MODELS=spd/gemini-3.8-flash-high`,
  rồi deepseek, rồi Gemini trực tiếp. Trần hàm 840s, ngân sách 780s, mỗi lớp Vilao 300s, khoá chết 15 phút, tắt requestTimeout
  của Node. 402 = exhausted; khoá riêng hỏng → khoá chung → thử lại lớp Vilao vừa bỏ qua. Bỏ hẳn xKiro.
- Canh khoá: bot `?transport=ai-watch` (GitHub `.github/workflows/ai-watch.yml` mỗi giờ) thử từng kênh, nhắn Zalo chủ máy khi cần
  xử lý; gợi ý người bán Vilao rẻ hơn mỗi ngày (bảng giá công khai `vilao.ai/api/v1/llm/marketplace/models`).
- Đã chấm lại 24 bài lỗi (không duyệt). Bài 18/11 `f7ef18bc` ra 0/10 — cần GV xem tay.

## 07/12/2026 — Web grading chain và dấu ảnh khi chấm tay
- Baseline sạch từ `origin/main` (`fb3e386`), tách khỏi checkout `feat/ssm-bridge` đang có WIP.
- Bỏ `reasoningEffort: 'none'` trong `getGradingChain`; chain production được đặt qua env khi deploy: `GRADING_VILAO_MODEL=jpt/gpt-6.2-astra`, `GRADING_VILAO_BACKUP_MODELS=occ/claude-haiku-5-5;jpt/gpt-6-luna`. Giữ tier DeepSeek và toàn bộ env/secret khác của revision live.
- Khi lưu chấm tay, `photoSteps` chỉ còn tồn tại nếu tổng điểm các bước khớp điểm và thang điểm câu mới. Nút `Bổ sung dấu chấm trên ảnh` và `Vẽ bút đỏ từng bước` xuất hiện trong `GradeReviewModal`; sau khi vẽ lại modal tải lại submission.
- Kiểm thử: related `4 files / 32 tests PASS`; full Vitest `470 files / 5318 tests PASS`; `npm run lint:api` PASS; `npm run lint` PASS; `npm run build:cloudrun` PASS. Build còn các cảnh báo chunk/import đã có từ trước.
- Commit code: `dcca5ed5`; đã push `main` và deploy Cloud Run revision `giaoandewey-00034-tw2`, traffic `100%`.
- Env live: `GRADING_VILAO_MODEL=jpt/gpt-6.2-astra`; `GRADING_VILAO_BACKUP_MODELS=occ/claude-haiku-5-5;jpt/gpt-6-luna`; 13 env entries, 6 secret refs; unrelated env và secret refs khớp revision `00033-77p`.
- Smoke Admin → “Đo model chấm” với assignment `asg_905ef5ed-a4b8-4275-a6c9-b4017fa44abb`: Astra hiện 27 bài, lệch TB `0,29`/10, lệch lớn nhất `1,05`, `0,88` câu hỏi lại/bài, `15₫`/bài, `139,6` giây/bài. Không ghi vào submissions.
- Đối chiếu Firestore sau smoke: lượt Astra mới nhất của assignment có điểm AI `9,75/10`, điểm GV `10/10`.
- Cloud Run stdout: `[ai-chain] vilao/jpt/gpt-6.2-astra phục vụ` (revision `giaoandewey-00034-tw2`). Không đổi bot Zalo, scheduler hoặc Vilao subscriptions.
