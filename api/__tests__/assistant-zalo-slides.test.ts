import { describe, expect, it, vi } from 'vitest';
import { buildDeckSectionPrompt, generateDeck, normalizeSlide, richText, slideHtml } from '../_assistant-zalo-slides.js';

describe('slide Toán theo chuẩn của chủ máy', () => {
  it('chuẩn hoá slide: bỏ trường lạ, giới hạn số dòng, bỏ dấu $ quanh công thức chính', () => {
    const s = normalizeSlide({ kind: 'question', title: 'Kiểm tra nhanh', mode: 'LÀM VÀO VỞ', minutes: 3, bullets: ['1', '2', '3', '4', '5', '6'], formula: '$x^2$', hack: '<script>' });
    expect(s).toMatchObject({ kind: 'question', mode: 'LÀM VÀO VỞ', minutes: 3, formula: 'x^2' });
    expect(s?.bullets).toHaveLength(5);
    expect(normalizeSlide({ kind: 'question' })).toBeNull();
    expect(normalizeSlide({ kind: 'lạ', title: 'A', mode: 'KHÁC' })).toMatchObject({ kind: 'situation', mode: undefined });
  });
  it('chữ có công thức: escape HTML, công thức trong câu dựng KaTeX', () => {
    const html = richText('Tính $\\dfrac{1}{2}$ <b>');
    expect(html).toContain('class="katex"');
    expect(html).toContain('&lt;b&gt;');
    expect(html).not.toContain('$');
  });
  it('slide có nhãn trạng thái, thời gian, số trang; bìa không có', () => {
    const html = slideHtml({ kind: 'question', title: 'Câu 1', mode: 'LÀM VÀO VỞ', minutes: 3, phase: 'Luyện tập' }, 4, 20, 'Lôgarit');
    expect(html).toContain('LÀM VÀO VỞ');
    expect(html).toContain('3 phút');
    expect(html).toContain('5 / 20');
    expect(slideHtml({ kind: 'cover', title: 'Lôgarit' }, 0, 20, 'Lôgarit')).not.toContain('/ 20');
  });
  it('yêu cầu AI tách câu hỏi/đáp án, lời GV vào notes, 3 mục tiêu "Em có thể"', () => {
    const prompt = buildDeckSectionPrompt('GA', 'Lôgarit', { phase: 'Khởi động', brief: 'x', slides: 3 }, true);
    expect(prompt).toContain('slide "answer" riêng');
    expect(prompt).toContain('"notes"');
    expect(prompt).toContain('Em có thể');
    expect(prompt).toContain('cover');
  });
  it('dàn ý → các phần → thêm bìa nếu thiếu; phần lỗi bị bỏ qua', async () => {
    const call = vi.fn(async (p: string) => {
      if (p.includes('DÀN Ý')) return JSON.stringify([{ phase: 'Khởi động', brief: 'a', slides: 2 }, { phase: 'Luyện tập', brief: 'b', slides: 2 }, { phase: 'Tổng kết', brief: 'c', slides: 1 }]);
      if (p.includes('"Luyện tập"')) return 'không phải json';
      return JSON.stringify([{ kind: 'question', title: 'Câu hỏi', mode: 'QUAN SÁT', notes: 'GV hỏi' }]);
    });
    const slides = await generateDeck('giáo án', 'Lôgarit', call);
    expect(slides[0]).toMatchObject({ kind: 'cover', title: 'Lôgarit' });
    expect(slides.filter(s => s.kind === 'question')).toHaveLength(2);
    expect(call).toHaveBeenCalledTimes(4);
  });
});
