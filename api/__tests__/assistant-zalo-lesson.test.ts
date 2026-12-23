import { describe, expect, it, vi } from 'vitest';
import { FakeDb } from './_fake-db.js';
import { aiImageBlocksToCaptions, buildToanLessonContext, generateToanLessonMarkdown, keHoachFor } from '../_assistant-zalo-lesson.js';
import { claimGroupJob, lessonFilename, teacherOnlyReply } from '../_assistant-zalo-jobs.js';
import { TOAN_ADDITIONAL_REQUIREMENTS, TOAN_COMMON_FORMAT } from '../../src/prompts/toanFormats.js';
import { VISUAL_AIDS_PROMPT } from '../../src/prompts/lessonCreatorShared.js';

describe('giáo án qua Zalo dùng đúng mẫu Ban Toán của web', () => {
  it('ngữ cảnh gồm đủ mẫu chung, yêu cầu riêng, hình minh hoạ và bộ gọi AI máy chủ', () => {
    const invoke = vi.fn();
    const ctx = buildToanLessonContext({ topic: 'Hàm số bậc hai', grade: '10', requirement: 'soạn giáo án hàm số bậc hai', invoke });
    expect(ctx.templateFormat).toBe('Toan');
    expect(ctx.templateContext).toContain(TOAN_COMMON_FORMAT.slice(0, 200));
    expect(ctx.templateContext).toContain(VISUAL_AIDS_PROMPT.slice(0, 200));
    expect(ctx.additionalRequirements).toBe(TOAN_ADDITIONAL_REQUIREMENTS);
    expect(ctx.mathRestrictions).toContain('QUY TẮC LATEX');
    expect(ctx.invoke).toBe(invoke);
  });
  it('tiết luyện tập/ôn tập dùng mẫu luyện tập', () => {
    expect(keHoachFor('Luyện tập hàm số bậc hai')).toBe('luyen_tap');
    expect(keHoachFor('Ôn tập chương II')).toBe('luyen_tap');
    expect(keHoachFor('Hàm số bậc hai')).toBe('kien_thuc');
  });
  it('khối ảnh AI thành chú thích gợi ý', () => {
    expect(aiImageBlocksToCaptions('A\n```aiimg\nkhu chợ ngoài trời\n```\nB')).toBe('A\n*Ảnh minh hoạ gợi ý: khu chợ ngoài trời*\nB');
  });
  it('chạy đủ chuỗi 3 tác tử của web bằng bộ gọi AI máy chủ', async () => {
    const lesson = '# KẾ HOẠCH DẠY HỌC\n\nNội dung '.padEnd(400, 'x');
    const invoke = vi.fn(async () => `<outline>dàn ý</outline><draft_content>${lesson}</draft_content><lesson_content>${lesson}</lesson_content>`);
    const out = await generateToanLessonMarkdown({ topic: 'Hàm số bậc hai', grade: '10', requirement: 'soạn', invoke });
    expect(invoke.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(out).toContain('KẾ HOẠCH DẠY HỌC');
  });
});

describe('việc dài trong nhóm', () => {
  it('mỗi tin chỉ chạy một lần', async () => {
    const fake = new FakeDb();
    const job = { kind: 'lesson' as const, topic: 'Vectơ', grade: '10', format: 'docx' as const, request: 'soạn' };
    const msg = (id: string) => ({ id, botId: 'bot', chatId: 'group', senderName: 'An', question: 'soạn' });
    expect(await claimGroupJob(fake.db as never, 'q', msg('m1'), job)).toBe(true);
    expect(await claimGroupJob(fake.db as never, 'q', msg('m1'), job)).toBe(false);
    expect(await claimGroupJob(fake.db as never, 'q', msg('m2'), job)).toBe(true);
  });
  it('tên file không dấu, có lớp', () => {
    expect(lessonFilename('Hàm số bậc hai', '10', 'docx')).toBe('Giao_an_Ham_so_bac_hai_lop_10.docx');
  });
  it('người chưa liên kết giáo viên được hướng dẫn liên kết', () => {
    expect(teacherOnlyReply('soạn giáo án')).toContain('vai giáo viên');
  });
});
