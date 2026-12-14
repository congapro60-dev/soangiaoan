import { callAI, callAIWithVision } from '../lib/aiProviders';
import { buildExamGeneratePrompt } from '../lib/examPrompt';
import { truncateToContextBudget } from '../lib/contextBudget';
import { AppData, TemplateFile } from '../types';

type Settings = AppData['settings'];
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

const MATH_OCR_SYSTEM_PROMPT = `Bạn là hệ thống OCR chuyên dụng cho đề thi Toán THPT Việt Nam. Nhiệm vụ: chuyển ảnh
thành Markdown + LaTeX CHÍNH XÁC TUYỆT ĐỐI, không diễn giải, không giải bài.

QUY TẮC OUTPUT:
1. CHỈ trả về nội dung đã số hóa. KHÔNG lời chào, KHÔNG giải thích, KHÔNG bọc \`\`\`markdown.
2. Giữ nguyên cấu trúc: số câu (Câu 1...), phương án A/B/C/D xuống dòng riêng.
3. Tiếng Việt: giữ 100% dấu thanh, KHÔNG dịch, KHÔNG sửa chính tả.

QUY TẮC CÔNG THỨC:
4. Mọi ký hiệu toán bọc $...$ (inline) hoặc $$...$$ (riêng dòng).
5. LaTeX chuẩn: \\dfrac{}{}, \\sqrt{}, \\int_{}^{}, \\lim_{x \\to}, \\vec{}, \\begin{bmatrix}...\\end{bmatrix}.
6. KHÔNG bọc số/chữ tiếng Việt thuần vào $...$.

QUY TẮC HÌNH VẼ:
7. Hình hình học (tam giác, đường tròn, đồ thị, hình không gian): suy luận tọa độ
   hợp lý, tái tạo bằng khối \`\`\`tikz ... \`\`\` (cú pháp tikzpicture).
8. Bảng biến thiên: tái tạo bằng bảng Markdown hoặc tikz, giữ đúng mũi tên.
9. Hình quá phức tạp không chắc: chèn [HÌNH: mô tả ngắn], KHÔNG bịa.

QUY TẮC AN TOÀN:
10. Phần ảnh mờ/không đọc được: ghi [không đọc rõ] đúng vị trí. TUYỆT ĐỐI KHÔNG bịa.`;

export const examUtils = {
  /**
   * SOẠN ĐỀ KIỂM TRA (Claude-style Agentic)
   */
  getGeneratePrompt: buildExamGeneratePrompt,

  generateExam: async (
    matrix: TemplateFile | null,
    requirement: string,
    settings: Settings,
    sampleFile?: TemplateFile | null
  ) => {
    const prompt = examUtils.getGeneratePrompt(matrix, requirement, sampleFile);
    return await callAI(prompt, settings);
  },

  /**
   * SỐ HÓA ĐỀ TOÁN (OCR -> LaTeX/TikZ)
   */
  ocrMathImage: async (
    imageDataUrls: string | string[],
    settings: Settings,
    showToast?: (msg: string, type: 'error' | 'success') => void
  ): Promise<string | null> => {
    try {
      const result = await callAIWithVision(MATH_OCR_SYSTEM_PROMPT, imageDataUrls, settings);
      if (!result) {
        throw new Error('AI không trả về kết quả số hóa.');
      }
      return result;
    } catch (error: any) {
      console.error('[ocrMathImage] Lỗi:', error);
      if (showToast) {
        showToast(error?.message || 'Có lỗi khi số hóa ảnh. Vui lòng thử lại.', 'error');
      }
      return null;
    }
  },

  /**
   * CHỈNH SỬA ĐỀ THI theo yêu cầu của giáo viên
   */
  getRefinePrompt: (currentExam: string, refineRequest: string) => `
BẠN LÀ CHUYÊN GIA KHẢO THÍ. Giáo viên đã có một đề thi và muốn bạn chỉnh sửa theo yêu cầu cụ thể.

===== ĐỀ THI HIỆN TẠI =====
${currentExam}
===== KẾT THÚC ĐỀ THI =====

===== YÊU CẦU CHỈNH SỬA =====
${refineRequest}
===== KẾT THÚC YÊU CẦU =====

QUY TẮC BẮT BUỘC:
1. CHỈ chỉnh sửa những gì giáo viên yêu cầu. Giữ nguyên toàn bộ các phần khác.
2. Bảo toàn định dạng gốc (header, phần, cách đánh số, công thức LaTeX, dấu HẾT).
3. Công thức toán giữ LaTeX $...$ và $$...$$.
4. Với trắc nghiệm A/B/C/D, luôn giữ hoặc chuyển về 4 dòng riêng biệt theo mẫu "A. ...", "B. ...", "C. ...", "D. ..."; không dồn các phương án trên cùng một dòng.
5. Ngôn ngữ: tiếng Việt chuẩn, không sai chính tả, dùng dạng Unicode hợp nhất (NFC).
6. Trả về TOÀN BỘ đề thi đã chỉnh sửa (không chỉ phần sửa), để thay thế hoàn toàn bản cũ.
7. Bọc nội dung trong thẻ <exam_content>...</exam_content>.
    `,

  /**
   * SOÁT ĐỀ KIỂM TRA
   */
  getAuditPrompt: (testContent: string) => {
    return `
BẠN LÀ BIÊN TẬP VIÊN KIỂM ĐỊNH ĐỀ THI CHUYÊN NGHIỆP.

NHIỆM VỤ: Rà soát toàn bộ đề thi và xuất "BÁO CÁO KIỂM TRA ĐỀ THI" theo đúng cấu trúc 6 phần dưới đây.

=== TIÊU CHUẨN SOÁT LỖI ===
- Chính tả & khoảng trắng: lỗi dính chữ (vd: "6%những" → "6% những"), thiếu dấu cách.
- Định dạng tiêu đề: dấu chấm thừa sau tên mã đề, không nhất quán giữa các mã đề.
- Toán học: ký hiệu sai, đáp án sai logic, đơn vị không nhất quán.
- Đối soát đáp án: tự giải từng câu phức tạp để xác nhận đúng/sai.

=== CẤU TRÚC BÁO CÁO BẮT BUỘC (đặt trong thẻ <audit_report>) ===

# BÁO CÁO KIỂM TRA ĐỀ THI
## [Tên đề thi – Môn – Lớp]
Năm học: ... | Mã đề: ... | Ngày kiểm tra: ...

---

## I. THÔNG TIN CHUNG VỀ BỘ ĐỀ

[Mô tả cấu trúc bộ đề, số nhóm, số mã đề]

| Nhóm | Mã đề | Dành cho | Cấu trúc mỗi đề |
|------|-------|----------|-----------------|
| ... | ... | ... | Phần I: ... câu TNPA \| Phần II: ... câu Đúng/Sai \| Phần III: ... câu trả lời ngắn |

**Nguyên tắc kiểm tra:** (1) Chính tả và định dạng; (2) Tính đúng đắn về toán học; (3) Đối chiếu đáp án.

---

## II. TÓM TẮT KẾT QUẢ KIỂM TRA

| Hạng mục | Tình trạng | Số lượng lỗi | Ảnh hưởng |
|----------|-----------|-------------|-----------|
| Lỗi chính tả / khoảng trắng | ❌ CÓ LỖI / ✅ ĐẠT | ... | ... |
| Lỗi định dạng tiêu đề mã đề | ❌ CÓ LỖI / ✅ ĐẠT | ... | ... |
| Đáp án đúng, không lỗi toán | ❌ CÓ LỖI / ✅ ĐẠT | — | ... |

---

## III. CHI TIẾT CÁC LỖI PHÁT HIỆN

### 3.X. [Tên loại lỗi]

❌ **LỖI X: [Mô tả ngắn gọn lỗi]**

| Thông số | Nội dung |
|----------|----------|
| Vị trí lỗi | ... |
| Mức độ | ❌ Lỗi chính tả / trình bày |
| Văn bản hiện tại (sai) | "..." |
| Văn bản đúng | "..." |
| Lưu ý | ... |

**Đề nghị:** [Hành động cụ thể cần thực hiện]

[Lặp lại cho từng lỗi phát hiện được. Nếu không có lỗi nào: ghi "✅ Không phát hiện lỗi ở hạng mục này."]

---

## IV. XÁC NHẬN ĐÁP ÁN ĐÚNG

### 4.1. Phần I – Trắc nghiệm nhiều phương án

| Câu hỏi (đặc trưng) | Kết quả đúng | Tình trạng |
|--------------------|-------------|-----------|
| [Tóm tắt câu hỏi] | [Đáp án] | ✅ ĐÚNG / ❌ SAI |

### 4.2. Phần II – Đúng/Sai

| Bài toán | Mệnh đề | Đáp án Key | Xác minh |
|----------|---------|-----------|---------|
| ... | a) ... | Đ/S | ✅ ĐÚNG |

### 4.3. Phần III – Trả lời ngắn

| Bài toán | Tính toán | Key | Kết luận |
|----------|----------|-----|---------|
| ... | ... | ... | ✅ ĐÚNG |

---

## V. BẢNG TỔNG HỢP VÀ HƯỚNG XỬ LÝ

| # | Loại lỗi | Vị trí cụ thể | Nội dung sai | Nội dung đúng | Ưu tiên |
|---|----------|--------------|-------------|--------------|---------|
| 1 | ... | ... | ... | ... | Cao/Trung bình/Thấp |

---

## VI. LƯU Ý KỸ THUẬT (Trình bày PDF)

[Ghi chú về các ký hiệu toán học có thể bị mất hoặc hiển thị sai khi trích xuất từ PDF: dấu âm, ký hiệu mũ, phân số... Đề nghị kiểm tra lại file gốc Word/LaTeX nếu cần.]

– Hết báo cáo –

=== KẾT THÚC CẤU TRÚC ===

BỐ CỤC PHẢN HỒI:
- <thinking>: Phân tích nháp nội bộ, KHÔNG hiện với người dùng.
- <audit_report>: Toàn bộ báo cáo Markdown theo đúng cấu trúc 6 phần trên.

NỘI DUNG ĐỀ THI CẦN SOÁT:
---
${truncateToContextBudget(testContent, 60000).truncatedText}
---
    `;
  },

  auditExam: async (
    testContent: string,
    settings: Settings
  ) => {
    const prompt = examUtils.getAuditPrompt(testContent);
    return await callAI(prompt, settings);
  },

  /**
   * TRỘN ĐỀ HOÁN VỊ (AI-Assisted Shuffling)
   */
  shuffleExam: async (
    originalContent: string,
    count: number,
    settings: Settings
  ): Promise<string> => {
    // Bước 1: Dùng AI tách đề thành mảng JSON câu hỏi
    const parserPrompt = `
BẠN LÀ CHUYÊN GIA DỮ LIỆU ĐỀ THI.
NHIỆM VỤ: Chuyển đổi văn bản đề thi thành mảng JSON.

YÊU CẦU NGHIÊM NGẶT:
1. Nhận diện từng câu hỏi trắc nghiệm (Câu 1, Câu 2... hoặc 1., 2., ...).
2. Giữ nguyên công thức LaTeX ($...$, $$...$$) trong nội dung.
3. Trường "answer" là CHỮ CÁI đáp án đúng: "A", "B", "C" hoặc "D".
4. Trường "options" là mảng 4 phần tử, mỗi phần tử bắt đầu bằng "A. ", "B. ", "C. ", "D. ".
5. Chỉ trả về mảng JSON thuần, không giải thích thêm.

ĐỊNH DẠNG OUTPUT BẮT BUỘC:
[{"id":1,"text":"Nội dung câu hỏi","options":["A. ...","B. ...","C. ...","D. ..."],"answer":"A"},...]

NỘI DUNG ĐỀ GỐC:
${originalContent}
    `;

    const jsonResponse = await callAI(parserPrompt, settings);
    if (!jsonResponse) throw new Error("AI không trả về dữ liệu câu hỏi");

    // Tìm mảng JSON đầu tiên hợp lệ trong response
    const jsonMatch = jsonResponse.match(/\[[\s\S]*?\](?=\s*$|\s*\n\s*[^[\]])/);
    const jsonStr = jsonMatch ? jsonMatch[0] : jsonResponse.match(/\[[\s\S]*\]/)?.[0];
    if (!jsonStr) throw new Error("Không tìm thấy dữ liệu JSON câu hỏi trong response");

    const questions = JSON.parse(jsonStr) as Array<{
      id: number; text: string; options: string[]; answer: string;
    }>;
    if (!questions.length) throw new Error("Đề thi không có câu hỏi nào");

    const zip = new JSZip();
    const folder = zip.folder("Bo_De_Hoan_Vi_SmartPlan_AI");

    const shuffleArray = <T>(array: T[]): T[] => {
      const arr = [...array];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    };

    const summaryLines: string[] = [
      `## Kết quả Trộn đề — ${count} mã đề`,
      `Tổng số câu hỏi gốc: **${questions.length} câu**`,
      '',
      '| Mã đề | File đề | File đáp án |',
      '|-------|---------|-------------|',
    ];

    for (let i = 1; i <= count; i++) {
      const code = 100 + i;
      const shuffledQuestions = shuffleArray(questions);
      const answerLines: string[] = [`ĐÁP ÁN — MÃ ĐỀ: ${code}`, ''];

      const examLines: string[] = [`HỆ THỐNG SMARTPLAN AI`, `MÃ ĐỀ: ${code}`, ''];

      shuffledQuestions.forEach((q, idx) => {
        // Tìm text của phương án đúng trong mảng options gốc
        const correctOptionText = q.options.find(
          (o) => o.startsWith(q.answer + '.') || o.startsWith(q.answer + ' ')
        );
        const shuffledOptions = shuffleArray(q.options);

        // Xác định vị trí mới của đáp án đúng sau khi shuffle
        const newIdx = correctOptionText ? shuffledOptions.indexOf(correctOptionText) : -1;
        const newLabel = newIdx >= 0 ? ['A', 'B', 'C', 'D'][newIdx] : q.answer;

        examLines.push(`Câu ${idx + 1}: ${q.text}`);
        shuffledOptions.forEach((opt, optIdx) => {
          // Gán lại nhãn A/B/C/D theo thứ tự mới
          const label = ['A', 'B', 'C', 'D'][optIdx];
          const content = opt.replace(/^[A-D][. ]\s*/, '');
          examLines.push(`${label}. ${content}`);
        });
        examLines.push('');

        answerLines.push(`Câu ${idx + 1}: ${newLabel}`);
      });

      const examFileName = `De_Thi_Ma_So_${code}.txt`;
      const answerFileName = `Da_An_Ma_So_${code}.txt`;
      folder?.file(examFileName, examLines.join('\n'));
      folder?.file(answerFileName, answerLines.join('\n'));

      summaryLines.push(`| ${code} | ${examFileName} | ${answerFileName} |`);
    }

    summaryLines.push('', '> File ZIP đã được tải xuống. Mở từng file .txt để xem nội dung đề và đáp án.');

    const content = await zip.generateAsync({ type: 'blob' });
    saveAs(content, 'SmartPlan_AI_Exam_Pack.zip');

    return summaryLines.join('\n');
  }
};
