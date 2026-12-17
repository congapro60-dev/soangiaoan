/**
 * Yêu cầu soạn đề kiểm tra (đề mẫu + ma trận + cấu trúc) — dùng chung giữa web (examUtils) và bot Zalo.
 * Tách nguyên văn khỏi src/utils/examUtils.ts ngày 14/12/2026.
 */
import { buildSkeletonPromptSection } from './documentSkeleton';
import { truncateToContextBudget } from './contextBudget';
import { applyExamRequest, formatExamTemplateContract, parseExamTemplateContract } from './examTemplateContract';
import type { TemplateFile } from '../types';

export const buildExamGeneratePrompt = (
    matrix: TemplateFile | null,
    requirement: string,
    sampleFile?: TemplateFile | null,
    structure?: { mcq: number; trueFalse4: number; shortAnswer: number; essay: number },
    markingGuide?: string | null,
  ) => {
    const skeletonSection = buildSkeletonPromptSection(sampleFile?.skeleton || matrix?.skeleton || null);
    const templateContract = applyExamRequest(parseExamTemplateContract(sampleFile?.content || matrix?.content || ''), requirement);
    const contractSection = templateContract.sections.length ? `\n${formatExamTemplateContract(templateContract)}\n` : '';
    const sampleSection = sampleFile?.content ? `
===== ĐỀ MẪU ĐỊNH DẠNG (BẮT BUỘC TUÂN THỦ) =====
${sampleFile.content}
===== KẾT THÚC ĐỀ MẪU =====

⚠️ RÀNG BUỘC ĐỊNH DẠNG CỨNG:
- Tiêu đề đề thi, tên trường, môn học, lớp, thời gian: sao chép CHÍNH XÁC cấu trúc từ ĐỀ MẪU, chỉ thay nội dung cụ thể nếu có yêu cầu.
- Cách đánh số câu (Câu 1, Câu 2... hoặc 1., 2....): PHẢI giống hệt ĐỀ MẪU.
- Tên các phần/mục (Phần I, Phần II... hoặc A, B, C...): PHẢI giống hệt ĐỀ MẪU.
- Cách trình bày phương án A/B/C/D: PHẢI giống hệt ĐỀ MẪU.
- Font chữ, in đậm, in nghiêng tên mục: PHẢI giống hệt ĐỀ MẪU.
- KHÔNG được tự ý thêm phần, đổi tên mục, hoặc thay đổi bất kỳ element định dạng nào.
${skeletonSection}
` : `
===== ĐỊNH DẠNG CHUẨN MẶC ĐỊNH (CÔNG VĂN 5636/BGDĐT-GDTrH) =====
Không có đề mẫu → AI tự áp dụng định dạng chuẩn của Bộ GD&ĐT năm 2025 như sau:

**HEADER — BẮT BUỘC viết đúng cú pháp BẢNG MARKDOWN 2 CỘT sau đây (KHÔNG viết dạng đoạn văn thường, KHÔNG dùng ký tự "|" rời rạc không phải bảng):**

| SỞ GIÁO DỤC VÀ ĐÀO TẠO ... | ĐỀ KIỂM TRA [HỌC KÌ I / HỌC KÌ II / GIỮA KÌ ...] |
| --- | --- |
| TRƯỜNG THPT ... | NĂM HỌC 20XX - 20XX |
| | Môn: [Tên môn] — Lớp: [10/11/12] |
| | Thời gian làm bài: [XX] phút (không kể thời gian phát đề) |
| | Mã đề: [XXX] |

Giữ NGUYÊN cú pháp bảng này (đủ dấu "\|" ở đầu/cuối mỗi ô và dòng phân cách "\| --- \| --- \|" ngay dưới hàng đầu tiên) — hệ thống sẽ tự trình bày lại thành khung đề chuẩn không viền khi xuất Word, KHÔNG hiển thị dưới dạng bảng có viền.

**BỐ CỤC CÁC PHẦN (theo cấu trúc được yêu cầu, chỉ hiện phần có câu hỏi):**
- **PHẦN I. CÂU TRẮC NGHIỆM NHIỀU PHƯƠNG ÁN LỰA CHỌN** (nếu có MCQ 4 phương án)
  _Thí sinh trả lời từ câu 1 đến câu N. Mỗi câu hỏi thí sinh chỉ chọn một phương án._
- **PHẦN II. CÂU TRẮC NGHIỆM ĐÚNG SAI** (nếu có True/False 4 ý)
  _Thí sinh trả lời từ câu 1 đến câu N. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn Đúng hoặc Sai._
- **PHẦN III. CÂU TRẮC NGHIỆM TRẢ LỜI NGẮN** (nếu có)
  _Thí sinh trả lời từ câu 1 đến câu N._
- **PHẦN IV. TỰ LUẬN** (nếu có)
  _Thí sinh trình bày đầy đủ lời giải cho các câu hỏi._

**ĐÁNH SỐ VÀ TRÌNH BÀY:**
- Đánh số: "Câu 1.", "Câu 2."... (có dấu chấm, in đậm).
- MCQ 4 phương án: mỗi phương án một dòng riêng biệt, liên tiếp, bắt đầu đúng "A. ", "B. ", "C. ", "D. "; tuyệt đối không viết A/B/C/D dồn trên cùng một dòng; không chèn bullet/list trước phương án. Hệ thống preview/export sẽ tự chia 4/2/1 cột theo độ dài đáp án.
- TUYỆT ĐỐI KHÔNG dùng thẻ HTML để chia cột. Hệ thống sẽ tự động format. Tuyệt đối không dùng thẻ div hoặc span cho phương án.
- Đúng/Sai 4 ý: mỗi ý một dòng, bắt đầu "a) ", "b) ", "c) ", "d) ".
- Trả lời ngắn: để khoảng trống "……………" cuối câu hoặc ghi rõ yêu cầu tính toán.
- Tự luận: mỗi câu một đoạn, ghi rõ số điểm ở đầu câu, VD: "**Câu 1** (2,0 điểm). ..."
- Kết thúc đề: dòng "**--- HẾT ---**" căn giữa.
- Dưới dòng HẾT: "Thí sinh không được sử dụng tài liệu. Cán bộ coi thi không giải thích gì thêm."

**QUY TẮC KHÁC:**
- Ngôn ngữ trang trọng, chuẩn mực sư phạm.
- Công thức toán dùng LaTeX: inline $...$, display $$...$$.
- Hình vẽ/bảng biến thiên (nếu có): TUYỆT ĐỐI KHÔNG dùng thẻ HTML <svg> hay HTML inline. PHẢI dùng mã TikZ chuẩn xác chèn vào trong khối markdown có ngôn ngữ là tikz.
===== KẾT THÚC ĐỊNH DẠNG MẶC ĐỊNH =====
${skeletonSection}
`;

    const matrixSection = matrix?.content ? `
===== MA TRẬN ĐỀ (BẮT BUỘC TUÂN THỦ) =====
${matrix.content}
===== KẾT THÚC MA TRẬN =====

⚠️ RÀNG BUỘC MA TRẬN CỨNG:
- Số câu mỗi phần: PHẢI khớp chính xác với ma trận.
- Phân bổ mức Bloom (Nhận biết/Thông hiểu/Vận dụng/Vận dụng cao): PHẢI đúng tỉ lệ.
- Chủ đề/bài/chương: PHẢI đúng theo cột ma trận.
- KHÔNG được thêm câu, bỏ câu hoặc đổi chủ đề.
` : '- Không có ma trận (AI tự cân đối theo chương trình GDPT 2018)';

    return `
BẠN LÀ CHUYÊN GIA KHẢO THÍ CAO CẤP.
NHIỆM VỤ: Soạn đề thi theo đúng định dạng mẫu và ma trận được cung cấp.

BỐ CỤC PHẢN HỒI BẮT BUỘC:
- Trả về DUY NHẤT nội dung đề thi hoàn chỉnh trong thẻ <exam_content>...</exam_content>.
- KHÔNG có lời chào, không giải thích, không thẻ <thinking>.
- ĐÁP ÁN: Đặt bảng đáp án chi tiết ở CUỐI CÙNG của nội dung (ngay sau dòng --- HẾT ---), BẮT BUỘC có dòng tiêu đề "## ĐÁP ÁN" (heading Markdown cấp 2) ngay trước bảng đáp án — hệ thống sẽ tự tách đáp án sang trang riêng khi xuất Word dựa vào tiêu đề này.

${sampleSection}

MA TRẬN ĐỀ:
${matrixSection}

${contractSection}

${markingGuide ? `===== HƯỚNG DẪN CHẤM / ĐÁP ÁN MẪU (THAM CHIẾU BẮT BUỘC) =====
${truncateToContextBudget(markingGuide, 24_000).truncatedText}
===== HẾT HƯỚNG DẪN CHẤM MẪU =====
- Giữ kiểu bảng đáp án, thang điểm và cách chia điểm từng bước của tài liệu này.
- Không chép đáp án cũ vào đề mới. Không để lại ghi chú kiểu “sửa lại bảng”, “chưa chắc” hoặc phương án mâu thuẫn.
` : ''}

CẤU TRÚC ĐỀ BẮT BUỘC:
${structure && (structure.mcq + structure.trueFalse4 + structure.shortAnswer + structure.essay) > 0
  ? [
      structure.mcq > 0 ? `- ${structure.mcq} câu TRẮC NGHIỆM 4 phương án (A/B/C/D, mỗi câu chỉ 1 đáp án đúng)` : '',
      structure.trueFalse4 > 0 ? `- ${structure.trueFalse4} câu ĐÚNG/SAI 4 ý (mỗi câu có 4 phát biểu a/b/c/d, học sinh đánh Đúng hoặc Sai cho từng ý)` : '',
      structure.shortAnswer > 0 ? `- ${structure.shortAnswer} câu TRẢ LỜI NGẮN (điền số hoặc đáp án cụ thể)` : '',
      structure.essay > 0 ? `- ${structure.essay} câu TỰ LUẬN (trình bày đầy đủ lời giải)` : '',
    ].filter(Boolean).join('\n')
  : '- Không có ràng buộc cụ thể (AI tự cân đối theo ma trận hoặc chương trình)'}

YÊU CẦU BỔ SUNG:
${truncateToContextBudget(requirement || 'Soạn đề thi chuẩn chương trình GDPT 2018', 5000).truncatedText}

QUY TẮC NỘI DUNG:
- Công thức toán học: dùng LaTeX inline $...$ và display $$...$$, KHÔNG dùng ký hiệu khác; không để công thức bị tách bởi xuống dòng sai cú pháp.
- Ngôn ngữ: tiếng Việt chuẩn, không lỗi chính tả.
- Độ khó: phân bổ đúng theo ma trận hoặc cân đối nếu không có ma trận.
- Với trắc nghiệm A/B/C/D, luôn đặt 4 dòng phương án liên tiếp theo đúng mẫu "A. ...", "B. ...", "C. ...", "D. ..."; tuyệt đối không viết "A. ... B. ... C. ... D. ..." trên cùng một dòng; không dùng bullet/list cho 4 phương án.
- Với câu hỏi hình học không gian, đồ thị hàm số hoặc bảng biến thiên, TUYỆT ĐỐI KHÔNG dùng thẻ HTML <svg>. PHẢI tự tính toán tọa độ và vẽ bằng mã TikZ chuẩn xác chèn vào trong khối markdown có ngôn ngữ là tikz.
- Quy ước TikZ: dùng nét liền cho cạnh/đường thấy; dùng nét đứt (dashed) cho cạnh khuất/đường phụ; với bảng biến thiên cần vẽ hàng dấu, mũi tên tăng/giảm và nhãn cực trị rõ ràng.
- Nếu mẫu có hình/đồ thị nhưng không đọc được ảnh gốc, phải tạo hình TikZ mới theo dữ kiện câu hỏi hoặc ghi placeholder [HÌNH CẦN VẼ - CÂU ...]; tuyệt đối không âm thầm bỏ hình.
    `;
  };
