import { describe, expect, it } from 'vitest';
import { extractExamContent, lessonFilename } from '../_assistant-zalo-jobs.js';
import { buildExamGeneratePrompt } from '../../src/lib/examPrompt.js';
import { examUtils } from '../../src/utils/examUtils.js';
import { createDocumentSkeleton } from '../../src/lib/documentSkeleton.js';

describe('soạn đề theo mẫu', () => {
  it('web và bot dùng chung một hàm dựng yêu cầu', () => {
    expect(examUtils.getGeneratePrompt).toBe(buildExamGeneratePrompt);
  });
  it('yêu cầu giữ nguyên định dạng đề mẫu và đặt đáp án cuối', () => {
    const template = 'SỞ GD&ĐT HÀ NỘI\nĐỀ KIỂM TRA GIỮA KÌ I\nPHẦN I. TRẮC NGHIỆM\nCâu 1. ...\nPHẦN II. TỰ LUẬN\nCâu 1 (2,0 điểm). ...';
    const prompt = buildExamGeneratePrompt(null, 'đề Toán 10 hàm số', { id: 's', name: 'mau.docx', type: 'docx', content: template, category: 'sample', skeleton: createDocumentSkeleton(template, 'mau.docx') } as any);
    expect(prompt).toContain('ĐỀ MẪU ĐỊNH DẠNG');
    expect(prompt).toContain('PHẦN II. TỰ LUẬN');
    expect(prompt).toContain('## ĐÁP ÁN');
    expect(prompt).toContain('đề Toán 10 hàm số');
  });
  it('lấy nội dung đề trong thẻ, kể cả khi thiếu thẻ đóng', () => {
    expect(extractExamContent('<thinking>x</thinking><exam_content>Câu 1. A</exam_content>')).toBe('Câu 1. A');
    expect(extractExamContent('<exam_content>Câu 1. B')).toBe('Câu 1. B');
    expect(extractExamContent('Câu 1. C')).toBe('Câu 1. C');
  });
  it('tên file đề', () => {
    expect(lessonFilename('Giữa kì Toán 10', '', 'exam')).toBe('De_kiem_tra_Giua_ki_Toan_10.exam');
  });
});
