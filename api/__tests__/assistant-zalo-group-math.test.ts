import { describe, expect, it, vi } from 'vitest';
import { FakeDb } from './_fake-db.js';
import { isGeometryProblem, needsMathImage } from '../_assistant-zalo-group.js';
import { documentHtml, prepareDocument } from '../_assistant-zalo-artifact.js';
import { GROUP_AI_IMAGES_PER_DAY, generateGroupImage, requestedAiImage } from '../_assistant-zalo-ai-image.js';
import { buildGroupSystemPrompt } from '../_assistant-ph-hs-chat.js';

describe('chọn gửi ảnh hay chữ', () => {
  it('phép tính đơn giản gửi chữ', () => {
    expect(needsMathImage('Kết quả là 5 nhé')).toBe(false);
    expect(needsMathImage('$2+3=5$ nhé')).toBe(false);
    expect(needsMathImage('Ta có $x=3$ và $y=4$')).toBe(false);
  });
  it('công thức xếp tầng, công thức đứng riêng dòng hoặc từ 3 công thức → ảnh', () => {
    expect(needsMathImage('Ta có $\\dfrac{1}{2}$')).toBe(true);
    expect(needsMathImage('Bước 1:\n$$x+1=2$$')).toBe(true);
    expect(needsMathImage('$a=1$, $b=2$, $c=3$')).toBe(true);
    expect(needsMathImage('Góc $\\widehat{ABC}=90^\\circ$')).toBe(true);
  });
  it('nhận ra bài hình học để bật vẽ hình', () => {
    expect(isGeometryProblem('Cho tam giác ABC vuông tại A, đường cao AH')).toBe(true);
    expect(isGeometryProblem('Cho hình chóp S.ABCD có đáy là hình vuông')).toBe(true);
    expect(isGeometryProblem('Giải phương trình x^2 - 5x + 6 = 0')).toBe(false);
  });
  it('prompt nhóm buộc viết công thức bằng LaTeX', () => {
    expect(buildGroupSystemPrompt()).toContain('MỌI biểu thức toán');
  });
});

describe('PDF dựng công thức bằng KaTeX', () => {
  it('công thức trong câu và đứng riêng dòng đều thành KaTeX, không còn dấu $', async () => {
    const html = await documentHtml('# Đề\nTính $\\dfrac{1}{2}+\\sqrt{x}$\n\n$$\\int_0^1 x\\,dx$$\n\n| a | b |\n|---|---|\n| $x^2$ | 2 |');
    expect(html).toContain('class="katex"');
    expect(html).toContain('math-block');
    expect(html).toContain('<table>');
    expect(html).not.toMatch(/\$[^<]*\$/);
  });
  it('công thức đứng riêng thành đoạn riêng, tiêu đề # không lặp', () => {
    const out = prepareDocument('Tai lieu', '# Phiếu luyện tập\nTa có, nên\n$$x=\\dfrac{5\\pm1}{2}$$ tiếp');
    expect(out.title).toBe('Phiếu luyện tập');
    expect(out.content).toBe('Ta có, nên\n\n$$x=\\dfrac{5\\pm1}{2}$$\n\ntiếp');
    expect(prepareDocument('T', 'Không tiêu đề').title).toBe('T');
  });
  it('chữ thường vẫn được escape', async () => {
    expect(await documentHtml('<script>x</script>')).not.toContain('<script>');
  });
});

describe('ảnh minh hoạ AI', () => {
  it('nhận yêu cầu tạo ảnh, bỏ qua hình Toán và câu hỏi cách làm', () => {
    expect(requestedAiImage('tạo ảnh minh hoạ lớp học vui vẻ')).toBe(true);
    expect(requestedAiImage('vẽ tranh con mèo đi học')).toBe(true);
    expect(requestedAiImage('vẽ hình tam giác ABC')).toBe(false);
    expect(requestedAiImage('vẽ đồ thị hàm số y=x^2')).toBe(false);
    expect(requestedAiImage('cách tạo ảnh trên điện thoại')).toBe(false);
    expect(requestedAiImage('giải bài này giúp mình')).toBe(false);
  });
  it('mỗi nhóm tối đa N ảnh mỗi ngày; ảnh trả về bytes', async () => {
    vi.stubEnv('GRADING_VILAO_API_KEY', 'k');
    const fake = new FakeDb();
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ data: [{ b64_json: Buffer.from('img').toString('base64') }] })));
    for (let i = 0; i < GROUP_AI_IMAGES_PER_DAY; i++) {
      const result = await generateGroupImage(fake.db as never, 'q1', 'tạo ảnh con mèo', fetchImpl as never);
      expect(result.ok).toBe(true);
    }
    const over = await generateGroupImage(fake.db as never, 'q1', 'tạo ảnh con mèo', fetchImpl as never);
    expect(over).toMatchObject({ ok: false });
    expect(fetchImpl).toHaveBeenCalledTimes(GROUP_AI_IMAGES_PER_DAY);
    vi.unstubAllEnvs();
  });
  it('khoá chưa có quyền model → báo chưa bật, không trừ lượt', async () => {
    vi.stubEnv('GRADING_VILAO_API_KEY', 'k');
    const fake = new FakeDb();
    const denied = vi.fn(async () => new Response('{}', { status: 403 }));
    for (let i = 0; i < GROUP_AI_IMAGES_PER_DAY + 2; i++) {
      const result = await generateGroupImage(fake.db as never, 'q2', 'tạo ảnh', denied as never);
      expect(result).toMatchObject({ ok: false, reply: expect.stringContaining('chưa được bật') });
    }
    expect(denied).toHaveBeenCalledTimes(GROUP_AI_IMAGES_PER_DAY + 2);
    vi.unstubAllEnvs();
  });
});
