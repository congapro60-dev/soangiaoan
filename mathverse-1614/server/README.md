# Máy chủ lớp học cục bộ

`worker.mjs` giữ HTTP Worker thuần, dùng một storage interface. `memory.mjs` là adapter Worker-safe. `storage.mjs` thêm SQLite adapter bằng `node:sqlite` có sẵn trong Node `v26.12.1` để chạy thử cục bộ. `local.mjs` bọc Worker bằng HTTP trên `127.0.0.1:9400`.

Round 2 thêm sequence theo bộ đếm từng phòng, token hash/session/attempts bền qua restart, định danh `pid` + `deviceKey`, board trợ giúp và các action `request`, `accept`, `decline`. `done`/`failed` do server suy ra từ event tự làm sau khi nhận giúp.

Board student chỉ trả request của chính em, hoặc request mở cùng mã kỹ năng em vừa tự làm đúng. Request của bạn khác giấu alias trước khi nhận. Teacher và observer thấy đầy đủ. Skill table theo `pid`/`code` được cập nhật khi nhận event, nên board không quét lại toàn bộ event log.

Cross-origin dùng `ALLOWED_ORIGINS` dạng danh sách cách nhau bằng dấu phẩy. `local.mjs` mặc định nhận `http://127.0.0.1:<port>` và `http://localhost:<port>`, trả preflight `OPTIONS` trong 600 giây và không dùng wildcard với credentials.

## Kiểm tra

```powershell
node --test src/test/class/
node --test src/test/class/repro-b-loi.mjs
```

Đã kiểm tra quyền giả mạo vai, mã sai, đọc/ghi chéo `sid`, phát lại cùng `id`, phiên cũ, thân request lớn, bí danh chứa HTML, xóa session, mất mạng và 27 máy giả lập. Worker dùng storage interface tương thích D1, D1 Cloudflare thật chưa xác minh.

## Đếm request

Client nhàn rỗi hỏi trạng thái mỗi 8 giây, sau hoạt động giữ nhịp 4 giây trong 30 giây. Mốc lý thuyết cho 27 máy là `8.100` lượt ở nhịp 8 giây hoặc `16.200` lượt ở nhịp 4 giây trong 40 phút. Test outage thực tế ghi `10.179` state attempts, `1.042` event POST attempts, `30` board requests và `14` help requests, có 60 giây mất mạng, một event ACK và một help ACK bị mất rồi gửi lại, `755` event rows sau dedupe. Đây là số đo mô phỏng, chưa phải hạn mức Cloudflare đã xác minh. Hạn mức miễn phí cụ thể chưa xác minh.

Sự kiện chỉ lưu JSON không ảnh. Bí danh là text trong JSON, không được đưa vào HTML của Worker.
