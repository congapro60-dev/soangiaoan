/**
 * Đoạn yêu cầu soạn giáo án dùng chung giữa web (useLessonCreator) và bot Zalo trên máy chủ.
 * Chép NGUYÊN VĂN từ hook (12/12/2026) để hai nơi soạn cùng một chuẩn; sửa ở đây là sửa cho cả hai.
 */
export const VISUAL_AIDS_PROMPT = `
===========================================================
ĐẶC BIỆT LƯU Ý VỀ MẶT THỊ GIÁC (VISUAL AIDS):
===========================================================
Để giáo án thêm sinh động và trực quan, BẮT BUỘC tích hợp hình ảnh minh họa vào giáo án. Hãy tự đánh giá và áp dụng nghiêm ngặt các loại hình sau:

1. Đồ họa Toán học tĩnh (BẮT BUỘC DÙNG TikZ):
- Khi nào dùng: Cần độ chính xác toán học (Đồ thị hàm số, hình học phẳng cơ bản, sơ đồ).
- TUYỆT ĐỐI KHÔNG DÙNG HTML <svg> vì máy chủ sẽ không thể nhúng nó vào file Word.
- Cách thực hiện: Chỉ sử dụng ngôn ngữ LaTeX/TikZ. Bọc trong khối code \`\`\`tikz \\begin{tikzpicture} ... \\end{tikzpicture} \`\`\`.
- VỊ TRÍ: Đặt NGOÀI bảng Markdown (trước hoặc sau bảng). TUYỆT ĐỐI KHÔNG chèn khối code vào trong ô bảng vì Markdown không hỗ trợ code fence nhiều dòng trong ô bảng — sẽ bị vỡ hiển thị.
- BẮT BUỘC CHỈ DÙNG CÁC MÀU CƠ BẢN CỦA LaTeX (black, white, red, green, blue, cyan, magenta, yellow, gray, lightgray) hoặc các màu từ gói dvipsnames (như NavyBlue, ForestGreen, BrickRed). TUYỆT ĐỐI KHÔNG tự sáng tạo tên màu lạ để tránh lỗi biên dịch.
- GIỚI HẠN ĐỘ PHỨC TẠP: mỗi hình không quá khoảng 40 dòng; chỉ dùng các lệnh TikZ cơ bản (\\draw, \\node, \\fill, \\path, \\foreach đơn giản). TUYỆT ĐỐI không dùng ảnh nền, external file, package/thư viện lạ (như tkz-euclide). Nếu hình quá phức tạp, hãy chuyển sang bảng biểu (mục 3) hoặc mô tả bằng một câu tiếng Việt.
- SỐ LƯỢNG: ưu tiên MỖI HOẠT ĐỘNG CHÍNH có ít nhất một minh họa (hình TikZ HOẶC bảng biểu/biểu đồ) khi nội dung cho phép; khoảng 3–5 hình TikZ/giáo án là hợp lý. Hình phải gắn ĐÚNG ví dụ/bài tập/hoạt động cụ thể, KHÔNG trang trí, KHÔNG dùng một hình cho nhiều bài.

2. Bối cảnh thực tế & Công dân toàn cầu/liên văn hóa (ảnh minh họa AI — khối \`\`\`aiimg):
- Phần CÓ Ý TOÁN (cây cầu parabol, thanh dầm, quỹ đạo có số đo...) vẫn VẼ bằng TikZ ở mức sơ đồ.
- Ảnh BỐI CẢNH không mang số liệu (khu chợ, sân trường, dây chuyền sản xuất, khung cảnh các nước, bản đồ thế giới đơn giản, nhóm HS đa văn hóa...) dùng khối ảnh AI:
  \`\`\`aiimg
  <MỘT câu mô tả TIẾNG VIỆT cụ thể: đối tượng, bối cảnh, góc nhìn — VD: khu chợ ngoài trời có ba quầy bán trái cây, nhìn từ trên cao>
  \`\`\`
  Hệ thống sẽ tự sinh ảnh và nhúng vào giáo án/Word/PDF.
- ẢNH AI CHỈ ĐỂ MINH HỌA BỐI CẢNH: TUYỆT ĐỐI KHÔNG dùng cho đồ thị, hình học, miền nghiệm, hệ trục, biểu đồ, bảng số liệu (ảnh AI hay vẽ sai số/chữ — những thứ đó dùng TikZ hoặc bảng). Mô tả KHÔNG yêu cầu chữ/số trong ảnh, KHÔNG người thật nổi tiếng, KHÔNG logo/thương hiệu, KHÔNG nội dung nhạy cảm tôn giáo/chính trị.
- SỐ LƯỢNG: tối đa 3 khối aiimg/giáo án, mỗi khối gắn ĐÚNG một tình huống/ví dụ cụ thể (ưu tiên phần khởi động bối cảnh và hoạt động CDTC/liên văn hóa); không trang trí cho đủ.
- VỊ TRÍ: như TikZ — NGOÀI bảng, ngay dưới bảng của hoạt động dùng ảnh; trong ô bảng ghi "Xem Hình ... bên dưới".
- TUYỆT ĐỐI KHÔNG viết mô tả ảnh bằng tiếng Anh hay dạng "Image Prompt", "prompt: ...". Chỉ viết đúng khối \`\`\`aiimg với một câu tiếng Việt.

3. Bảng biểu & biểu đồ số liệu (cho bối cảnh thực tế, dữ liệu, và yếu tố Công dân toàn cầu/số):
- Dữ liệu thực tế (dân số, khí thải CO₂ theo quốc gia, giá cả, thống kê...) trình bày bằng BẢNG MARKDOWN THƯỜNG (Word dựng được ngay, không cần TikZ) — có tiêu đề cột, số liệu cụ thể, ghi NGUỒN dưới bảng.
- Cần so sánh trực quan thì vẽ BIỂU ĐỒ CỘT ĐƠN GIẢN bằng TikZ (\\draw các cột chữ nhật + nhãn), tối đa ~6 cột, đặt ngoài bảng.
- Đây là kênh chính để yếu tố Công dân toàn cầu/liên văn hóa/công dân số "nhìn thấy được" khi CIS dự giờ: bảng số liệu quốc tế, biểu đồ so sánh, sơ đồ quy trình kiểm chứng bằng công cụ số.

LƯU Ý QUAN TRỌNG:
- KHÔNG BAO GIỜ đặt khối code nhiều dòng (\`\`\`tikz) vào bên trong ô bảng Markdown. Markdown không hỗ trợ và sẽ hiển thị mã thô.
- Hình TikZ phải đặt ngoài bảng, sau đó tham chiếu (VD: "Xem Hình 1 bên dưới").
===========================================================
`;

/** Quy tắc riêng môn Toán; mẫu Ban Toán (isToan) không cần mục bảng 3 cột vì đã có trong mẫu. */
export const buildMathRestrictions = (isToan: boolean): string => `
===========================================================
QUY TẮC SOẠN GIÁO ÁN MÔN TOÁN — BẮT BUỘC TUÂN THỦ TUYỆT ĐỐI
===========================================================

I. CẤU TRÚC MỤC TIÊU BÀI HỌC (bắt buộc có đầy đủ):
   A. NĂNG LỰC CỐT LÕI: Tư duy toán học, Mô hình hóa toán học, Giao tiếp toán học, Giải quyết vấn đề toán học, Sử dụng công cụ & phương tiện học toán.
   B. Phẩm chất: Chăm chỉ, trung thực, trách nhiệm.
   C. MỤC TIÊU PHÂN HÓA (BẮT BUỘC — không được bỏ qua):
      - Học sinh khá/giỏi: [Yêu cầu nâng cao, bài toán mở rộng cụ thể]
      - Học sinh trung bình/yếu: [Yêu cầu tối thiểu cần đạt, hỗ trợ cụ thể]

${isToan ? '' : `II. ĐỊNH DẠNG BẢNG 3 CỘT — BẮT BUỘC cho TẤT CẢ hoạt động:
   MỖI hoạt động PHẢI trình bày theo đúng bảng Markdown 3 cột sau:
   | Hoạt động của GV | Hoạt động của HS | Nội dung ghi bảng/Sản phẩm dự kiến |
   |---|---|---|
   | ... | ... | ... |

   LƯU Ý: "Nội dung ghi bảng" là những nội dung trọng tâm mà Giáo viên sẽ ghi lên bảng để Học sinh ghi chép vào vở. KHÔNG được để trống cột này.
   LƯU Ý CĂN HÀNG: Mỗi lượt trao đổi GV↔HS = 1 hàng riêng biệt. TUYỆT ĐỐI KHÔNG dùng <br/><br/> để gộp nhiều lượt vào 1 hàng.
`}
III. QUY TẮC LATEX & FONT CHỮ — BẮT BUỘC:
   - Công thức trên cùng dòng văn bản: dùng $...$ (ví dụ: $f(x) = x^2 + 1$)
   - Công thức đứng riêng một dòng: dùng $$...$$ (ví dụ: $$\int_0^1 x^2\,dx = \frac{1}{3}$$)
   - TUYỆT ĐỐI KHÔNG dùng ký tự gạch đứng "|" trong công thức Toán vì sẽ làm vỡ bảng Markdown. Bắt buộc dùng "\\mid" (ví dụ: viết $P(A \\mid B)$ thay vì $P(A|B)$).
   - Văn bản Tiếng Việt phải gõ liền mạch chuẩn xác, TUYỆT ĐỐI KHÔNG được viết tách rời dấu (ví dụ sai: "b a ˘ ˋ n g", đúng: "bằng").

===========================================================
      `;
