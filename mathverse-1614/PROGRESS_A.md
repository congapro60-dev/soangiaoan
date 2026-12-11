# PROGRESS_A — lớp học full game

## CẦN CLAUDE CHẠY — bản `dbd87f0` và hai sửa bố cục mới

- Claude đã xác nhận `436156a` là mốc đúng. HEAD hiện tại là `dbd87f0`, bản Chrome trước đạt **48/48**.
- Vòng sửa này xử lý đồng hồ bị cắt ở 320×568 và toast che tiêu đề `Lộ trình B`. Thêm assertion DOM cho đồng hồ 320 px.
- Kiểm tra tại chỗ: bộ Node **25/25**, `node --check` `places.js` và `class-round2.mjs`, `git diff --check` đạt. Dựng mới `patch3` → `vá 3 xong 507799`; `build` → `1888473`; `node --check game.js` đạt.

Claude cần chạy lần lượt từ `mathverse-1614/src`, rồi mở đủ 5 ảnh:

```powershell
node test/class/class-round2.mjs
node test/v14.mjs
node test/rl.mjs
node test/ed.mjs
node test/m9.mjs
```

Ảnh cần mở: `src/shots/class-student-390.png`, `class-student-320.png`, `class-teacher-390.png`, `class-teacher-1366.png`, `class-projector-1366.png`.

- Không ghi PASS bước browser nếu chưa có log Claude và ảnh của đúng bản dựng `out.html` hiện tại. Nếu `v14.mjs` lỗi wall-clock trong batch, chạy lại riêng như vòng trước.
- Handoff đã vào đúng phiên Claude, nhưng phiên trả giới hạn 5 giờ, mở lại lúc 17:10 ngày 10/12 (giờ Việt Nam). Chưa có browser log hoặc ảnh mới.

- Chrome vòng trước đạt **47/48** trên bản `vá 3 xong 504722`. Bốn bộ hồi quy khi chạy riêng đạt `v14` 47/47, `rl` 10/10, `ed` 8/8, `m9` 11/11. Đã mở 5 ảnh trong `src/shots/` bên dưới.
- Đã sửa thông báo che HUD, bố trí HUD hai hàng ở chiều rộng dưới 361 px, câu hỏi dẫn dắt trên màn người giúp, tên học sinh trong hàng lỗi riêng của GV, chữ tiến độ và tiêu đề phòng GV. `node --check` ba tệp A đã sửa và `git diff --check` đạt. Bảy tệp kiểm thử Node chạy **25/25** trong lúc kiểm tra, gồm cả 4 ca hồi quy B.
- HEAD hiện là `436156a`, khác `f22d30f` được ghi ở lần bàn giao trước. Dừng lệnh dựng đang xếp hàng theo BRIEF_A2. Ba tệp mã/test A vẫn ở worktree. Hai dòng thay đổi tạm ở phạm vi B đã được khôi phục về đúng nội dung tại HEAD. Cần xác nhận mốc `436156a` trước khi dựng và chạy Chrome với các sửa mới.
- Phiên Claude nhận báo cáo và trả giới hạn tuần, mở lại lúc 22:00 ngày 09/12 (giờ Việt Nam). Chưa có xác nhận mốc hoặc kết quả Chrome cho ba tệp vừa sửa.

Khi xác nhận mốc, chạy từ `mathverse-1614/src`:

```powershell
nang node patch3.mjs
nang node build.mjs out.html
node --check game.js
node test/class/class-round2.mjs
node test/v14.mjs
node test/rl.mjs
node test/ed.mjs
node test/m9.mjs
```

### Lịch sử trước lần Chrome đạt 47/48

Codex không chạy browser sau preflight Puppeteer `Code: 2147483651`. Handoff đã gửi đúng phiên Claude, nhưng phiên trả lời `You've hit your 5-hour limit · resets 1:50pm (Asia/Ho_Chi_Minh)`. Chỉ kết quả Chrome của Claude được tính cho bước 9–10.

### Đã kiểm chứng không cần browser

- `node --test src/test/class/client.test.mjs src/test/class/flow.test.mjs src/test/class/arena.test.mjs src/test/class/sync.test.mjs src/test/class/server.test.mjs src/test/class/class-sim.test.mjs` → **21/21 pass**. Diagnostic: 27 clients, 2400 seconds, 60-second outage, 755 stored event rows, one lost event ack and one lost help ack recovered.
- `node --check src/test/class/class-round2.mjs`, `node --check src/class/places.js`, `node --check src/teacher-class.js`, `node --check src/class/sync-client.js`, `node --check game.js` → pass.
- `class-round2.mjs` now serves `out.html` from the worktree root through a same-origin `/rooms` proxy, avoids browser CORS, and writes required screenshots under `src/shots/`.
- Từ `mathverse-1614/src`: `node patch3.mjs` → `vá 3 xong 500357`; `node build.mjs out.html` → `1881031` bytes; `node --check game.js` → pass.
- Static contract audit found `server/worker.mjs` drops helper rows for the requester’s own active code because `visibleCodes` excludes `own`. Minimal B fix is to include `own.map(help => help.code)`. A scope forbids editing `server/**`, so browser helper proof remains pending B.

### Lệnh browser chạy lần lượt từ `mathverse-1614/src`

```powershell
node test/class/class-round2.mjs
node test/v14.mjs
node test/rl.mjs
node test/ed.mjs
node test/m9.mjs
```

Lệnh đầu dùng `server/local.mjs`, tạo phòng mã `class-code`, static port `9391`, API port `9491`, bốn browser context độc lập. Mở và xem từng ảnh sau khi chạy:

- `src/shots/class-student-390.png`
- `src/shots/class-student-320.png`
- `src/shots/class-teacher-390.png`
- `src/shots/class-teacher-1366.png`
- `src/shots/class-projector-1366.png`

Kiểm tra console/page errors, raw notation, chữ cắt, chồng lớp, panel rỗng. Không ghi PASS bước 9–10 nếu lệnh hoặc ảnh chưa chạy và mở thật.

### Trạng thái bước A2

| Bước | Trạng thái | Bằng chứng hiện có |
|---|---|---|
| 1 | READY | `runtime.js` và `ui.mjs` đã xoá khỏi folder/build; game thật + Plan B giữ lại |
| 2 | READY | `places.js`, marker 3D, place bar, arena item/gate strict self-solve |
| 3 | READY | patch `classRecord` cho answer/hint/shown/move, flow invite/alert |
| 4 | CHỜ B | `sync.mjs`, `sync-client.js`, `board()`/`help()` and class suites 21/21 pass; server board requester-code defect remains |
| 5 | READY | `teacher-class.js`, queue/pairs/counts/call/stop/Nâng cao/CSV; teacher polls the server board for live pairs |
| 6 | READY | teacher/projector hooks giữ deck, không render hàng tên học sinh yếu |
| 7 | READY | API sync, PID/device key server-issued, SID/PID reload persistence, local-only notice, API students wait for teacher start |
| 8 | READY | E03 A/B/photo marker, E04 collect-gated, E05 self-evaluation |
| 9 | CHỜ | `test/class/class-round2.mjs` viết xong, same-origin proxy added, Claude quota reset trước khi chạy browser |
| 10 | CHỜ | bốn suite cũ và ảnh chưa có browser evidence vòng này |

## Vòng 2 — 07/12/2026 — BLOCKED trước bước 1 (preflight history)

- Nhánh `claude/mathverse-full-class`, HEAD `f22d30f`. So với `a1d5356`, trong thư mục game chỉ thêm hai brief.
- Từ `mathverse-1614/src`, đã chạy trong sandbox:

  ```powershell
  node --input-type=module -e "import {launch} from './test/harness.mjs'; const browser = await launch(['--remote-debugging-port=9398']); try { console.log(await browser.version()); } finally { await browser.close(); }"
  ```

- Mã thoát 1. Puppeteer báo `Failed to launch the browser process:  Code: 2147483651` trước khi mở trang. Dừng theo BRIEF_A2.md.
- Bước 1–10 chưa nghiệm thu. Chưa sửa mã vòng 2. Chạy 0/4 suite hồi quy, xem 0/5 ảnh bắt buộc.

### Lưu ý khi đọc kết quả vòng 1

Các dấu PASS phía dưới là báo cáo lịch sử, chưa chứng minh luồng lớp 3D. Nút tự khai kết quả cửa đấu trường, nút CSV và bộ mô phỏng 26 log riêng chỉ kiểm tra được giao diện thử hoặc dữ liệu trong bộ test. Chưa chứng minh ba máy độc lập, ghép cặp thật, giám sát MQTT bằng bắt gói, hay thu E03 mở E04 trên máy học sinh.

Ngày kiểm tra: 04/12/2026 (Asia/Saigon)

## Trạng thái

| Việc | Trạng thái | Lệnh kiểm tra | Kết quả thực |
|---|---|---|---|
| A1 | PASS | `node --test src/test/class/flow.test.mjs` | 4/4 test lõi evidence/flow/help pass |
| A2 | PASS | `node src/patch3.mjs`; `node src/build.mjs out.html` | Dựng `out.html` thành công |
| A3 | PASS | `node src/test/class/class-mode.mjs` | thanh chọn nơi, lời mời, báo GV, Bàn thầy, Đấu trường pass |
| A4 | PASS | `node src/test/class/class-mode.mjs`; `node --test src/test/class/arena.test.mjs` | gate trượt/qua pass, arena B có 3 cửa, 2279 mẫu generator pass |
| A5 | PASS | `node src/test/class/class-mode.mjs` | màn GV, hội tụ, hàng hỗ trợ, CSV action, 390×844/1366×768 pass |
| A6 | PASS | `node src/test/class/class-mode.mjs` | E03 trên máy, E04 chỉ sau GV thu, hội tụ không lộ đáp án pass |
| A7 | PASS | `node src/test/class/class-mode.mjs`; `node --test src/test/class/class-sim.test.mjs` | reload giữ phiên, CSV UTF-8 BOM, 26 log tách sid pass |
| A8 | PASS có giới hạn | `node src/test/class/class-mode.mjs`; `node --test src/test/class/sync.test.mjs` | `?mode=class` không có public MQTT link, sync HTTP B pass |

## Bộ kiểm tra đã chạy

- `node --test src/test/class/*.test.mjs` → **14/14 pass**.
- `node src/test/class/class-mode.mjs` → **14/14 pass**.
- `node src/patch3.mjs` → pass.
- `node src/build.mjs out.html` → pass.

Năm suite cũ `v14.mjs`, `rl.mjs`, `ed.mjs`, `clk.mjs`, `m9.mjs` đã được gọi từ `src/test`. Lần chạy trong sandbox không khởi động được Chrome (`Puppeteer Code: 2147483651`). Lần chạy ngoài sandbox bị cổng cố định/permission review làm gián đoạn, chưa có số PASS đáng tin cậy. Không ghi chúng là đạt.

## Phạm vi thay đổi

- `src/class/evidence.mjs`
- `src/class/flow.mjs`
- `src/class/help.mjs`
- `src/class/runtime.js`
- `src/patch3.mjs`
- `src/test/class/flow.test.mjs`
- `src/test/class/class-sim.test.mjs`
- `src/test/class/class-mode.mjs`
- `PROGRESS_A.md`

`src/class/arena.mjs`, `src/class/sync.mjs`, `src/test/class/arena.test.mjs`, `src/test/class/sync.test.mjs`, `server/`, `PROGRESS_B.md`, `index.html` không bị chỉnh sửa trong luồng A.

## Khoảng trống còn lại

- Năm suite browser cũ chưa được xác nhận PASS do lỗi môi trường Chrome/cổng cố định. Cần chạy lại trên máy có Chrome harness ổn định trước khi coi Done-when đầy đủ.
- Luồng class runtime dùng `BroadcastChannel`/localStorage khi không có `?api=` và HTTP `?api=` khi có. Chưa triển khai Cloudflare Worker thật hay thu ảnh lên máy chủ.
