# Chấm thử / soạn thử model mới (chỉ đọc)

- `benchmarkGradeSubmission(db, id)` (api/grade-homework.ts): chấm lại một bài đúng như bot, không ghi Firestore, không dùng điểm GV đã sửa.
- Đổi đuôi `.txt` thành `.ts`, chép vào `api/__tests__/`, chạy `node node_modules/vitest/vitest.mjs run api/__tests__/bench-run.test.ts`; xoá file sau khi chạy.
- Khoá nạp từ Secret Manager vào bộ nhớ (`secrets.ts`), không in ra. `recordAiUsage` bị thay bằng bộ đếm tạm.
- Chọn bài có GV sửa điểm tay (`questionResults[].teacherEdited`): bài duyệt nguyên thì điểm chuẩn chính là điểm model cũ.
- Xem trường `served`: model yêu cầu có thể bị cắt rồi rơi xuống model dự phòng.
