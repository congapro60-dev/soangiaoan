import { describe, expect, it, vi } from 'vitest';
import { classifyGroupIntent, clarifyReply, parseGroupIntent, worthClassifying } from '../_assistant-zalo-intent.js';

describe('đọc JSON ý định', () => {
  it('nhận đủ các loại hợp lệ', () => {
    expect(parseGroupIntent('{"kind":"ai_image","prompt":"cô giáo dạy Toán đang giận dữ"}')).toEqual({ kind: 'ai_image', prompt: 'cô giáo dạy Toán đang giận dữ' });
    expect(parseGroupIntent('```json\n{"kind":"file","format":"pdf"}\n```')).toEqual({ kind: 'file', format: 'pdf' });
    expect(parseGroupIntent('{"kind":"lesson_plan","topic":"Hàm số bậc hai","grade":"10"}')).toEqual({ kind: 'lesson_plan', topic: 'Hàm số bậc hai', grade: '10', format: 'docx' });
    expect(parseGroupIntent('Đây: {"kind":"slides","topic":"Vectơ","grade":""}')).toMatchObject({ kind: 'slides', topic: 'Vectơ' });
    expect(parseGroupIntent('{"kind":"clarify","question":"Bạn muốn soạn bài nào?","suggestions":["@bot soạn giáo án Hàm số bậc hai lớp 10","x","y","z"]}')).toMatchObject({ kind: 'clarify', suggestions: ['@bot soạn giáo án Hàm số bậc hai lớp 10', 'x', 'y'] });
  });
  it('JSON hỏng, thiếu trường, loại lạ → câu hỏi thường', () => {
    expect(parseGroupIntent('không phải json')).toEqual({ kind: 'answer' });
    expect(parseGroupIntent('{"kind":"ai_image","prompt":""}')).toEqual({ kind: 'answer' });
    expect(parseGroupIntent('{"kind":"file","format":"exe"}')).toEqual({ kind: 'answer' });
    expect(parseGroupIntent('{"kind":"lesson_plan","topic":""}')).toEqual({ kind: 'answer' });
    expect(parseGroupIntent('{"kind":"hack"}')).toEqual({ kind: 'answer' });
  });
});

describe('gọi AI phân loại', () => {
  it('ca cô Vân: câu nói tắt dựa vào lịch sử về ảnh', async () => {
    const call = vi.fn(async () => '{"kind":"ai_image","prompt":"một cô giáo dạy Toán đang giận dữ"}');
    const intent = await classifyGroupIntent(call, 'cho tôi 1 cô giáo dạy toán đang giận dữ', [{ question: 'bot vẽ ảnh được không', answer: 'Được, bạn nhắn tạo ảnh...' }]);
    expect(intent).toEqual({ kind: 'ai_image', prompt: 'một cô giáo dạy Toán đang giận dữ' });
    const [system, user] = call.mock.calls[0] as unknown as [string, string];
    expect(system).toContain('ai_image');
    expect(user).toContain('bot vẽ ảnh được không');
    expect(user).toContain('TIN NHẮN CẦN PHÂN LOẠI: cho tôi 1 cô giáo');
  });
  it('AI lỗi hoặc hết giờ → câu hỏi thường', async () => {
    expect(await classifyGroupIntent(async () => { throw new Error('timeout'); }, 'soạn giáo án đi')).toEqual({ kind: 'answer' });
  });
  it('báo tệp vừa gửi kèm cho bộ phân loại', async () => {
    const call = vi.fn(async () => '{"kind":"exam_from_template","request":"đề 45 phút"}');
    await classifyGroupIntent(call, 'soạn đề 45 phút theo mẫu này', [], { attachmentName: 'mau-de.docx' });
    expect((call.mock.calls[0] as unknown as [string, string])[1]).toContain('mau-de.docx');
  });
  it('câu quá ngắn không tốn lượt phân loại', () => {
    expect(worthClassifying('ok')).toBe(false);
    expect(worthClassifying('cảm ơn')).toBe(false);
    expect(worthClassifying('soạn giáo án đi')).toBe(true);
  });
  it('câu hỏi lại kèm gợi ý', () => {
    expect(clarifyReply({ kind: 'clarify', question: 'Bạn muốn soạn bài nào?', suggestions: ['@bot soạn giáo án Hàm số bậc hai lớp 10'] }))
      .toBe('Bạn muốn soạn bài nào?\n\nBạn có thể nhắn, ví dụ:\n• @bot soạn giáo án Hàm số bậc hai lớp 10');
  });
});
