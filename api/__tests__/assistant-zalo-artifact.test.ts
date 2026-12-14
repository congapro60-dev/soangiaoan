import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildGroupArtifact, pptxArtifact, sendGroupArtifact } from '../_assistant-zalo-artifact.js';

const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const previousExecutablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
beforeAll(() => {
  const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  if (!previousExecutablePath && process.platform === 'win32' && existsSync(chrome)) process.env.PUPPETEER_EXECUTABLE_PATH = chrome;
});
afterAll(() => {
  if (previousExecutablePath === undefined) delete process.env.PUPPETEER_EXECUTABLE_PATH;
  else process.env.PUPPETEER_EXECUTABLE_PATH = previousExecutablePath;
});

describe('Zalo group artifacts', () => {
  it('builds a readable Word artifact with a bounded safe filename', async () => {
    const artifact = await buildGroupArtifact({ format: 'docx', title: '../Phiếu * Toán', content: 'Câu 1\nGiải phương trình x + 1 = 2' });
    expect(artifact.filename).toBe('Phieu_Toan.docx');
    expect(artifact.mimeType).toContain('wordprocessingml');
    expect(artifact.bytes.subarray(0, 2).toString()).toBe('PK');
    const mammoth = await import('mammoth');
    expect((await mammoth.extractRawText({ buffer: artifact.bytes })).value).toContain('Giải phương trình');
  });

  it('builds Excel rows from a Markdown table', async () => {
    const artifact = await buildGroupArtifact({ format: 'xlsx', title: 'Bảng điểm', content: 'Danh sách\n| Họ tên | Điểm |\n| --- | --- |\n| An | 9 |\nGhi chú' });
    expect(artifact.filename).toBe('Bang_diem.xlsx');
    expect(artifact.bytes.subarray(0, 2).toString()).toBe('PK');
    const XLSX = await import('xlsx');
    const book = XLSX.read(artifact.bytes, { type: 'buffer' });
    expect(XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { header: 1 })).toEqual([
      ['Danh sách'], ['Họ tên', 'Điểm'], ['An', '9'], ['Ghi chú'],
    ]);
  });

  it('builds PDF and geometry PNG artifacts', async () => {
    const pdf = await buildGroupArtifact({ format: 'pdf', title: 'Báo cáo', content: 'Nội dung trả lời\n\n| A | B |\n| --- | --- |\n| Đề | 5 |' });
    expect(pdf.filename).toBe('Bao_cao.pdf');
    expect(pdf.bytes.subarray(0, 5).toString()).toBe('%PDF-');
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const document = await pdfjs.getDocument({ data: new Uint8Array(pdf.bytes) }).promise;
    const page = await document.getPage(1);
    const extracted = (await page.getTextContent()).items.map(item => 'str' in item ? item.str : '').join('');
    expect(extracted).toContain('Nội dung trả lời');
    expect(extracted).toContain('Đề');
    await document.destroy();
    const png = await buildGroupArtifact({ format: 'png', title: 'Hình chóp', content: '{"shape":"pyramid","base":"square"}' });
    expect(png.filename).toBe('Hinh_chop.png');
    expect(png.bytes.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }, 90_000);

  it('does not fetch TikZ or supplied remote images when building Word', async () => {
    const fetchImpl = vi.spyOn(globalThis, 'fetch');
    try {
      const content = '![ảnh](https://kroki.io/tikz/png/test)\n\n\\begin{tikzpicture}\n\\end{tikzpicture}';
      await buildGroupArtifact({ format: 'docx', title: 'Tài liệu', content });
      expect(fetchImpl).not.toHaveBeenCalled();
    } finally {
      fetchImpl.mockRestore();
    }
  });

  it('uses multipart sendFile for documents and reports Zalo response status', async () => {
    const artifact = { format: 'pdf' as const, filename: 'bao-cao.pdf', mimeType: 'application/pdf', bytes: Buffer.from('%PDF-test') };
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(_url).toContain('/sendFile');
      expect(init?.body).toBeInstanceOf(FormData);
      const form = init?.body as FormData;
      expect(form.get('chat_id')).toBe('group-1');
      expect(form.get('file_name')).toBe('bao-cao.pdf');
      expect((form.get('file') as File).name).toBe('bao-cao.pdf');
      return response({ ok: true, result: { message_id: 'm1' } });
    });
    await expect(sendGroupArtifact('token', 'group-1', artifact, 'Báo cáo', fetchImpl as never)).resolves.toBe('sent');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('describes PowerPoint files with the PPTX MIME type', () => {
    const artifact = pptxArtifact('slide.pptx', Buffer.from('pptx'));
    expect(artifact).toMatchObject({
      format: 'pptx',
      filename: 'slide.pptx',
      mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    });
  });

  it('classifies transport failure as unknown without retry', async () => {
    const artifact = { format: 'xlsx' as const, filename: 'x.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', bytes: Buffer.from('x') };
    const fetchImpl = vi.fn(async () => { throw new Error('timeout'); });
    await expect(sendGroupArtifact('token', 'group-1', artifact, '', fetchImpl as never)).resolves.toBe('unknown');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('uses photo field for PNG, and distinguishes rejection from server uncertainty', async () => {
    const artifact = { format: 'png' as const, filename: 'hinh.png', mimeType: 'image/png', bytes: Buffer.from([0x89, 0x50]) };
    const rejected = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toContain('/sendPhoto');
      expect((init?.body as FormData).get('photo')).toBeInstanceOf(Blob);
      return response({ ok: false }, 400);
    });
    await expect(sendGroupArtifact('token', 'group-1', artifact, '', rejected as never)).resolves.toBe('rejected');
    await expect(sendGroupArtifact('token', 'group-1', artifact, '', async () => response({ ok: false }, 503))).resolves.toBe('unknown');
  });

  it('refuses oversized artifacts without a network request', async () => {
    const artifact = { format: 'pdf' as const, filename: 'large.pdf', mimeType: 'application/pdf', bytes: Buffer.alloc(20 * 1024 * 1024 + 1) };
    const fetchImpl = vi.fn();
    await expect(sendGroupArtifact('token', 'group-1', artifact, '', fetchImpl as never)).resolves.toBe('rejected');
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
