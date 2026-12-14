# Chuẩn slide dạy Toán của chủ máy (tổng hợp 14/12/2026)

Nguồn: cuộc trò chuyện ChatGPT "Nhánh · Soạn PPTX Toán 10" (đọc trực tiếp trong Chrome đã đăng nhập; link chia sẻ báo 503) + `docs/TIEU_CHUAN_BAI_DAY_TOAN_V1.0.md` mục 9, 10, 11 (repo smart-lesson-plan-ai).
Yêu cầu nguyên văn 14/12: slide "đẹp và chuyên nghiệp như tạo bằng canva hay các phần mềm tạo pptx đỉnh cao", "các công thức toán học cũng phải hiển thị chuẩn".

## Nguyên tắc sư phạm (quyết định nội dung từng slide)
- Slide là **Student View**: chỉ nội dung cho HS. Lời dẫn, câu hỏi gợi mở riêng, dự kiến trả lời, đáp án chưa chiếu, xử lý lỗi → **Speaker Notes** (mỗi slide đều có).
- **Tách câu hỏi và đáp án** thành 2 slide vật lý; slide đáp án nhắc lại câu hỏi/dữ kiện để đối chiếu. "Hiện dần" làm bằng các slide trạng thái liên tiếp, không dùng animation.
- Mục tiêu: đúng **3 mục tiêu "Em có thể…"** (Cơ bản – Trọng tâm – Nâng cao), không tách WALT/WILF.
- Mỗi slide một nhiệm vụ, ghi rõ trạng thái: **QUAN SÁT / GHI VỞ / LÀM VÀO VỞ / ĐỐI CHIẾU**; nhiệm vụ có thời gian.
- Khung tiết 40 phút: khởi động có vấn đề → HS đề xuất mục tiêu → tối đa 2 chu kỳ hình thành kiến thức (dự đoán → hình thành công thức → kiểm tra nhanh) → luyện tập phân hoá MUST/SHOULD/COULD → kiểm tra nhanh, sửa lỗi → bảng so sánh tổng kết → đối chiếu mục tiêu + exit ticket (✓ △ ○ —).
- Dữ kiện/hình/bảng phải có trên màn hình suốt nhiệm vụ; bảng dài thì tách 2 trạng thái, không ép chữ nhỏ.
- Không gắn tên lớp, ngày dạy, năm học, tên GV.

## Chuẩn trình bày (mục 11.2 Tiêu chuẩn V1.0)
| Thành phần | Chuẩn |
|---|---|
| Khung | 16:9 |
| Tiêu đề | 36–44 pt |
| Câu hỏi chính | 32–44 pt |
| Công thức chính | 36–52 pt |
| Văn bản phụ | từ 24 pt |
| Công thức | hệ thống toán chuyên dụng (LaTeX/OMML), không gõ sai phân số/chỉ số/giới hạn |
- "HS ngồi cuối lớp đọc được"; không chữ nhỏ giữa khoảng trống lớn; không lạm dụng hộp, icon, hiệu ứng, trang trí; quá tải thì tách slide; không tăng số slide cho hoành tráng.
- QA trước bàn giao: không tràn khung, không chồng lấn, công thức đúng, thời lượng khớp 40 phút.

## Áp dụng cho bot Zalo
- Dựng mỗi slide bằng HTML/CSS + KaTeX, chụp 1920×1080 → công thức đúng tuyệt đối cả trong câu; Speaker Notes = kịch bản GV.
- Các kiểu slide: bìa, mục tiêu, tình huống, câu hỏi, đáp án/đối chiếu, ghi vở, bảng so sánh, luyện tập phân hoá, exit ticket.
