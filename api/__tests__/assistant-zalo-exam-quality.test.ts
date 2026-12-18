import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildExamGeneratePrompt } from '../../src/lib/examPrompt.js';
import { applyExamRequest, mergeExamSourceText, parseExamTemplateContract, validateExamOutput } from '../../src/lib/examTemplateContract.js';
import { documentHtml, examLayoutHtml } from '../_assistant-zalo-artifact.js';
import { examPdfContent, extractExamContent, prepareExamFigures } from '../_assistant-zalo-jobs.js';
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

describe('kiểm tra đề: không chặn nhầm đề hợp lệ, vẫn chặn lỗi thật', () => {
  const q = (n: number) => Array.from({ length: n }, (_, i) => `Câu ${i + 1}. Nội dung`).join('\n');
  const exam = (mcq = 12, essay = 3, minutes = 45) => `Thời gian làm bài: ${minutes} phút\nPHẦN I. TRẮC NGHIỆM (3,0 điểm)\n${q(mcq)}\nPHẦN II. TỰ LUẬN (7,0 điểm)\n${q(essay)}`;
  const key = '\n## ĐÁP ÁN\nCâu 1: A\nCâu 2: B';
  const contract = parseExamTemplateContract(exam());
  const check = (text: string) => validateExamOutput(text, contract);

  it('nhận đề đúng mẫu dù ghi "3,0 điểm", in đậm hay đặt heading', () => {
    expect(check(exam() + key)).toEqual({ ok: true, issues: [], warnings: [] });
    expect(check(exam().replace(/(PHẦN [^\n]+)/g, '**$1**') + key).ok).toBe(true);
    expect(check(exam().replace(/PHẦN/g, '## PHẦN') + key).ok).toBe(true);
    expect(check(exam() + key.replace('## ĐÁP ÁN', '**ĐÁP ÁN VÀ HƯỚNG DẪN CHẤM**')).ok).toBe(true);
    expect(check(exam().replace('Câu 12. Nội dung', 'Câu 12. Nội dung\nĐáp án: ..........') + key).ok).toBe(true);
  });

  it('mẫu in đậm "PHẦN" (Google Docs) vẫn đọc được các phần', () => {
    expect(parseExamTemplateContract(exam().replace(/(PHẦN [^\n]+)/g, '**$1**')).sections.map(s => [s.questionCount, s.points])).toEqual([[12, 3], [3, 7]]);
    expect(parseExamTemplateContract('PHẦN I. TỰ LUẬN\nBài 1 (1,0 điểm). X\nBài 2 (2 điểm). Y').sections[0].questionCount).toBe(2);
  });

  it('lời giải tự luận, Đúng/Sai trùng số câu không bị coi là đáp án trắc nghiệm', () => {
    expect(check(`${exam()}${key}\nPHẦN II\nCâu 1. Cho x = 2\nCâu 2. A = {1; 2}\nCâu 1: D`).ok).toBe(true);
    expect(check(`${exam()}${key}\nCâu 1. Bảng biến thiên\nCâu 2 – B. Vì A ∩ B`).ok).toBe(true);
  });

  it('thiếu câu, thiếu phần, đáp án mâu thuẫn thì chặn', () => {
    expect(check(exam(10) + key).issues).toEqual(['PHẦN I có 10/12 câu']);
    expect(check(exam().split('\nPHẦN II')[0] + key).issues).toEqual(['thiếu PHẦN II']);
    expect(check(exam()).issues).toEqual(['thiếu mục ĐÁP ÁN']);
    const table = '\n## ĐÁP ÁN\n| Câu | 8 | 9 |\n| :-: | :-: | :-: |\n| Đáp án | A | B |\n';
    expect(check(`${exam()}${table}Câu 9: A`).issues).toEqual(['Câu 9 có nhiều đáp án khác nhau (A, B)']);
    expect(check(`${exam()}${table}Câu 9. Ta có x = 1. Chọn A.`).ok).toBe(false);
    expect(check(`${exam()}${table}Câu 9. Ta có x = 1. Chọn B.`).ok).toBe(true);
  });

  it('thiếu hình, họ tên, thời gian chỉ nhắc chứ không chặn', () => {
    const full = parseExamTemplateContract(`Họ và tên: ....\n${exam()}\nXem hình vẽ bên`);
    const result = validateExamOutput(exam(12, 3, 60) + key, full);
    expect(result.ok).toBe(true);
    expect(result.warnings).toHaveLength(3);
  });

  it('yêu cầu của giáo viên đứng trên mẫu', () => {
    const short = applyExamRequest(contract, 'soạn đề kiểm tra 15 phút Toán 10 theo mẫu');
    expect(short.durationMinutes).toBe(15);
    expect(validateExamOutput(exam(6, 1, 15) + key, short)).toEqual({ ok: true, issues: [], warnings: [] });
    expect(applyExamRequest(contract, 'soạn đề 45 phút Toán 10 theo mẫu')).toEqual(contract);
    expect(applyExamRequest(contract, 'soạn đề cuối kì 1 Toán 10 theo mẫu')).toEqual(contract);
    expect(applyExamRequest(contract, 'soạn đề 10 câu trắc nghiệm theo mẫu').sections[0].questionCount).toBe(0);
    expect(applyExamRequest(contract, 'soạn đề chỉ trắc nghiệm theo mẫu').sections).toEqual([]);
    const prompt = buildExamGeneratePrompt(null, 'đề 15 phút', { id: 's', name: 'a.md', type: 'md', content: exam(), category: 'sample' } as any);
    expect(prompt).toContain('- Thời gian: 15 phút.');
  });

  it('bộ đề mới gửi sau một cặp đề + hướng dẫn chấm không trộn với bộ cũ', () => {
    const pair = mergeExamSourceText({ title: 'de.pdf', text: exam() }, { title: 'hdc.pdf', text: 'HƯỚNG DẪN CHẤM' });
    expect(mergeExamSourceText(pair, { title: 'de-moi.pdf', text: 'PHẦN I. Đề mới' }).text).toBe('PHẦN I. Đề mới');
  });
});

describe('lỗi gặp khi soạn thử theo mẫu Mã 103 (17/12)', () => {
  afterEach(() => vi.unstubAllGlobals());
  const contract = parseExamTemplateContract('');
  const table = (row1: string) => `| Câu | a | b | c | d |\n| --- | --- | --- | --- | --- |\n| 1 | ${row1} |\n| 2 | Đúng | Sai | Đúng | Sai |\n`;

  it('hai bảng Đúng/Sai trái nhau hoặc lời nháp trong đáp án thì chặn', () => {
    const head = 'Câu 1. Đề\n## ĐÁP ÁN\n';
    expect(validateExamOutput(head + table('Đúng | Sai | Sai | Sai'), contract).ok).toBe(true);
    expect(validateExamOutput(`${head}${table('Đúng | Sai | Sai | Sai')}\nGiải\n\n${table('Đúng | Sai | Sai | Đúng')}`, contract).issues).toEqual(['đáp án Đúng/Sai mâu thuẫn ở ý 1d']);
    for (const draft of ['Câu 1: d đúng, xem bảng chỉnh bên dưới.', 'Câu 1 (chốt): a Đúng', 'c đúng, nên c phải là Đúng']) {
      expect(validateExamOutput(head + draft, contract).issues).toEqual(['phần đáp án còn lời nháp, tự sửa']);
    }
  });

  it('phần nháp <thinking> không lọt vào đề', () => {
    expect(extractExamContent('<thinking>nháp: Câu 1 sai</thinking>\n<exam_content>Câu 1. A</exam_content>')).toBe('Câu 1. A');
    expect(extractExamContent('<thinking>nháp</thinking>\nCâu 1. A')).toBe('Câu 1. A');
  });

  it('hình TikZ: bọc khối thiếu, báo hình lỗi, không để lại mã thô', async () => {
    const tikz = (body: string) => `\\begin{tikzpicture}\n${body}\n\\end{tikzpicture}`;
    const figures = await prepareExamFigures(`Câu 1.\n\`\`\`tikz\n${tikz('\\draw (0,0)--(1,1);')}\n\`\`\`\nCâu 2.\n${tikz('\\saicuphap')}\nHết`, async code => ({ ok: !code.includes('saicuphap'), error: 'Undefined control sequence' }));
    expect(figures.errors).toEqual(['hình 2 không vẽ được (Undefined control sequence)']);
    expect(figures.withoutBroken).toContain('\\usetikzlibrary{patterns');
    expect(figures.withoutBroken).not.toContain('saicuphap');
    expect(figures.withoutBroken).toContain('thầy cô bổ sung');
  });

  it('PDF nhúng hình đã vẽ, phương án không kẻ khung, đầu đề canh giữa', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<svg xmlns="http://www.w3.org/2000/svg"></svg>')));
    const html = examLayoutHtml(await documentHtml('MÔN TOÁN\n\nHọ và tên: ...\n\n```tikz\n\\begin{tikzpicture}\\draw (0,0);\\end{tikzpicture}\n```\n\n| A. $1$ | B. $2$ |\n| --- | --- |\n| C. $3$ | D. $4$ |'));
    expect(html).toContain('src="data:image/svg+xml;base64,');
    expect(html).not.toContain('tikzpicture');
    expect(html).toContain('<table class="options">');
    expect(html).toMatch(/^<div class="exam-head"><p>MÔN TOÁN<\/p>\s*<\/div><p>Họ/);
  });

  it('dòng đầu "ĐỀ KIỂM TRA" thành tiêu đề, không in hai tiêu đề', () => {
    expect(examPdfContent('ĐỀ KIỂM TRA CUỐI HỌC KỲ I\nMÔN TOÁN')).toBe('# ĐỀ KIỂM TRA CUỐI HỌC KỲ I\nMÔN TOÁN');
    expect(examPdfContent('| SỞ | ĐỀ |')).toBe('| SỞ | ĐỀ |');
  });
});

describe('gọi AI soạn đề/giáo án: lỗi tạm thì thử lại', () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });
  const sse = (text: string) => new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: text }, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`);
  it('503 rồi thành công: trả kết quả; 400 thì không thử lại', async () => {
    vi.stubEnv('GRADING_VILAO_API_KEY', 'k');
    const { lessonInvoke } = await import('../_assistant-zalo-lesson.js');
    vi.useFakeTimers();
    const statuses = [503, 200];
    const fetcher = vi.fn(async () => { const status = statuses.shift()!; return status === 200 ? sse('Đề xong') : new Response('busy', { status }); });
    const pending = lessonInvoke(fetcher as any)!('soạn đề');
    await vi.runAllTimersAsync();
    await expect(pending).resolves.toBe('Đề xong');
    expect(fetcher).toHaveBeenCalledTimes(2);
    const bad = vi.fn(async () => new Response('bad', { status: 400 }));
    await expect(lessonInvoke(bad as any)!('x')).rejects.toThrow('AI HTTP 400');
    expect(bad).toHaveBeenCalledTimes(1);
  });

  it('người bán mặc định quá tải 3 lần thì chuyển sang Opus dự phòng; trả rỗng cũng chuyển', async () => {
    vi.stubEnv('GRADING_VILAO_API_KEY', 'k');
    const { lessonInvoke } = await import('../_assistant-zalo-lesson.js');
    vi.useFakeTimers();
    const models: string[] = [];
    const fetcher = vi.fn(async (_url: string, init: any) => {
      const model = JSON.parse(init.body).model; models.push(model);
      return model === 'occ/claude-opus-5-5' ? sse('Đề xong') : new Response('overloaded', { status: 429 });
    });
    const pending = lessonInvoke(fetcher as any)!('soạn đề');
    await vi.runAllTimersAsync();
    await expect(pending).resolves.toBe('Đề xong');
    expect(models).toEqual(['occ/claude-sonnet-5-5', 'occ/claude-sonnet-5-5', 'occ/claude-sonnet-5-5', 'occ/claude-opus-5-5']);
    const empty: string[] = [];
    const emptyFetcher = vi.fn(async (_url: string, init: any) => { const model = JSON.parse(init.body).model; empty.push(model); return sse(model === 'occ/claude-opus-5-5' ? 'Đề xong' : ' '); });
    await expect(lessonInvoke(emptyFetcher as any)!('soạn đề')).resolves.toBe('Đề xong');
    expect(empty).toEqual(['occ/claude-sonnet-5-5', 'occ/claude-opus-5-5']);
  });
  it('đọc được bài khi cổng Claude đẩy chữ sang reasoning_content hoặc trả mảng phần', async () => {
    const { readSseText } = await import('../_assistant-zalo-lesson.js');
    const stream = (...chunks: object[]) => new Response(chunks.map(c => `data: ${JSON.stringify(c)}\n\n`).join('') + 'data: [DONE]\n\n').body!;
    const a = await readSseText(stream({ choices: [{ delta: { reasoning_content: '<thinking>x</thinking><exam_content>Đề</exam_content>' } }] }));
    expect(a.text).toBe(''); expect(a.reasoning).toContain('<exam_content>Đề');
    const b = await readSseText(stream({ choices: [{ delta: { content: [{ type: 'text', text: 'Câu 1.' }] } }] }, { choices: [{ delta: {}, finish_reason: 'stop' }] }));
    expect(b.text).toBe('Câu 1.'); expect(b.shape).toContain('finish=stop');
    const c = await readSseText(stream({ error: { message: 'upstream died' } }));
    expect(c.error).toBe('upstream died');
  });
  it('hết trần token khi suy luận (finish=length, không chữ) thì không đổi sang Opus', async () => {
    vi.stubEnv('GRADING_VILAO_API_KEY', 'k');
    const { lessonInvoke } = await import('../_assistant-zalo-lesson.js');
    const models: string[] = [];
    const fetcher = vi.fn(async (_url: string, init: any) => { models.push(JSON.parse(init.body).model); return new Response(`data: ${JSON.stringify({ choices: [{ delta: { role: 'assistant' } }] })}\n\ndata: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'length' }] })}\n\n`); });
    await expect(lessonInvoke(fetcher as any)!('soạn đề')).rejects.toThrow('hết trần token');
    expect(models).toEqual(['occ/claude-sonnet-5-5']);
  });
});
