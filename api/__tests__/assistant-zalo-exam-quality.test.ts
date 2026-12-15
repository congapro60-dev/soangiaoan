import { describe, expect, it } from 'vitest';
import { buildExamGeneratePrompt } from '../../src/lib/examPrompt.js';
import { mergeExamSourceText, parseExamTemplateContract, validateExamOutput } from '../../src/lib/examTemplateContract.js';
import { preprocessExamMarkdown } from '../../src/utils/examMarkdown.js';

const referenceExam = `
ĐỀ KIỂM TRA CUỐI HỌC KỲ I NĂM HỌC 2026–2027
MÔN TOÁN – KHỐI 10
Thời gian làm bài: 90 phút
Đề số 3 – Mã đề 103
Họ và tên học sinh: ................ Số báo danh/Lớp: ...............
PHẦN I. (12 câu/3 điểm) TRẮC NGHIỆM NHIỀU PHƯƠNG ÁN
Câu 1. ...
Câu 2. ...
Câu 3. ...
Câu 4. ...
Câu 5. ...
Câu 6. ...
Câu 7. ...
Câu 8. ...
Câu 9. ...
Câu 10. ...
Câu 11. ...
Câu 12. ...
PHẦN II. (4 câu/4 điểm) ĐÚNG/SAI
Câu 1. a) ... b) ... c) ... d) ...
Câu 2. a) ... b) ... c) ... d) ...
Câu 3. a) ... b) ... c) ... d) ...
Câu 4. a) ... b) ... c) ... d) ...
PHẦN III. (4 bài/3 điểm) TỰ LUẬN
Bài 1. ...
Bài 2. ...
Bài 3. Hình vẽ ...
Bài 4. ...
`;

describe('hợp đồng chất lượng đề theo mẫu', () => {
  it('tóm tắt đủ phần, số câu, điểm, header và hình', () => {
    const contract = parseExamTemplateContract(referenceExam);
    expect(contract.durationMinutes).toBe(90);
    expect(contract.code).toBe('103');
    expect(contract.hasCandidateFields).toBe(true);
    expect(contract.visualHints).toBeGreaterThan(0);
    expect(contract.sections.map(section => [section.kind, section.questionCount, section.points])).toEqual([
      ['mcq', 12, 3], ['true_false', 4, 4], ['essay', 4, 3],
    ]);
  });

  it('chặn bản nháp thiếu phần, thiếu đáp án hoặc còn ghi chú sửa', () => {
    const contract = parseExamTemplateContract(referenceExam);
    const good = `${referenceExam}\n![Hình câu 3](diagram.png)\n--- HẾT ---\n## ĐÁP ÁN\nCâu 1: A\nCâu 2: B\nCâu 3: C\nCâu 4: D`;
    expect(validateExamOutput(good, contract).ok).toBe(true);
    const bad = `${referenceExam.replace('Câu 12. ...', '')}\n## ĐÁP ÁN\nCâu 9 sửa lại bảng`;
    expect(validateExamOutput(bad, contract).ok).toBe(false);
  });

  it('đưa hướng dẫn chấm và hợp đồng vào prompt', () => {
    const prompt = buildExamGeneratePrompt(null, 'giữ đúng mẫu', {
      id: 'sample', name: 'de.pdf', type: 'pdf', content: referenceExam, category: 'sample',
    } as any, undefined, 'HƯỚNG DẪN CHẤM\nCâu 1: 0,25 điểm\nTổng 10 điểm');
    expect(prompt).toContain('12 câu');
    expect(prompt).toContain('90 phút');
    expect(prompt).toContain('HƯỚNG DẪN CHẤM');
    expect(prompt).toContain('Không được bỏ hình');
  });

  it('PDF giữ phương án A-D là đoạn văn, không biến thành bullet', () => {
    const markdown = preprocessExamMarkdown('Câu 1. Chọn đáp án đúng\nA. $x^2$\nB. $x+1$\nC. $2x$\nD. $0$', { listifyOptions: false });
    expect(markdown).toContain('\nA.');
    expect(markdown).not.toContain('\n- A.');
  });

  it('ghép đề mẫu và hướng dẫn chấm gửi thành hai tin liên tiếp', () => {
    const merged = mergeExamSourceText(
      { title: 'de.pdf', text: referenceExam },
      { title: 'huong-dan-cham.pdf', text: 'HƯỚNG DẪN CHẤM\nCâu 1: 0,25 điểm' },
    );
    expect(merged.text).toContain('PHẦN I');
    expect(merged.text).toContain('===== HƯỚNG DẪN CHẤM KÈM =====');
  });
});
