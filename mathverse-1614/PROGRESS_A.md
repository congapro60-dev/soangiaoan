# PROGRESS_A — lớp học full game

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
