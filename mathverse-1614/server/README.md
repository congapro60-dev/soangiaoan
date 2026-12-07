# Máy chủ lớp học cục bộ

`worker.mjs` giữ HTTP Worker thuần, dùng một storage interface. `memory.mjs` là adapter Worker-safe. `storage.mjs` thêm SQLite adapter bằng `node:sqlite` có sẵn trong Node `v26.12.1` để chạy thử cục bộ. `local.mjs` bọc Worker bằng HTTP trên `127.0.0.1:9400`.

## Kiểm tra

```powershell
node --test src/test/class/arena.test.mjs src/test/class/sync.test.mjs src/test/class/server.test.mjs
```

Đã kiểm tra quyền giả mạo vai, mã sai, đọc/ghi chéo `sid`, phát lại cùng `id`, phiên cũ, thân request lớn, bí danh chứa HTML, xóa session, mất mạng và 27 máy giả lập. Worker dùng storage interface tương thích D1, D1 Cloudflare thật chưa xác minh.

## Đếm request

Mỗi 5 giây, 27 máy hỏi trạng thái và gửi một lô nếu có dữ liệu. Với tiết 40 phút, số hỏi trạng thái là `27 × 2400 / 5 = 12.960`, số POST lô tối đa cùng lịch là `12.960`. Đây là số request mô phỏng theo lịch client, chưa phải hạn mức Cloudflare đã xác minh. Hạn mức miễn phí cụ thể chưa xác minh.

Sự kiện chỉ lưu JSON không ảnh. Bí danh là text trong JSON, không được đưa vào HTML của Worker.
