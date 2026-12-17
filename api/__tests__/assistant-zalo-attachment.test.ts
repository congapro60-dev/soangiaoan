import { describe, expect, it, vi } from 'vitest';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';

vi.mock('node:dns/promises', () => ({
  default: { lookup: vi.fn(async (host: string) => (host === 'evil.example' ? [{ address: '10.0.0.5', family: 4 }] : [{ address: '93.184.216.34', family: 4 }])) },
}));

const { httpsRequest } = vi.hoisted(() => ({ httpsRequest: vi.fn() }));
vi.mock('node:https', async importOriginal => ({ ...(await importOriginal<typeof import('node:https')>()), request: httpsRequest }));

import { attachmentFailureReply, extractContent, googleExportUrl, htmlToText, isPrivateAddress, readAttachment } from '../_assistant-zalo-attachment.js';

const downloaded = (buffer: Buffer, contentType = '', fileName = '') => ({ buffer, contentType, finalUrl: 'https://files.example/x', fileName });
const okResponse = (body: Buffer | string, headers: Record<string, string> = {}) => new Response(typeof body === 'string' ? body : new Uint8Array(body), { status: 200, headers });

describe('địa chỉ an toàn', () => {
  it.each(['127.0.0.1', '10.1.2.3', '172.16.0.9', '192.168.1.1', '169.254.169.254', '100.64.1.1', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '0:0:0:0:0:ffff:a00:5', '0:0:0:0:0:0:0:1'])('chặn %s', ip => {
    expect(isPrivateAddress(ip)).toBe(true);
  });
  it('cho phép địa chỉ công khai', () => {
    expect(isPrivateAddress('93.184.216.34')).toBe(false);
    expect(isPrivateAddress('2606:4700::1111')).toBe(false);
  });
  it('ghim địa chỉ đã kiểm tra, giữ hostname để xác minh TLS', async () => {
    let options: any;
    let requestUrl: URL;
    httpsRequest.mockImplementationOnce((url, given) => {
      requestUrl = url;
      options = given;
      const req = Object.assign(new EventEmitter(), {
        setTimeout: () => req,
        destroy: () => req,
        end: () => {
          const response = Object.assign(new PassThrough(), { statusCode: 200, headers: { 'content-type': 'text/plain' } });
          req.emit('response', response);
          response.end('ok');
        },
      });
      return req;
    });
    const response = await readAttachment({ kind: 'link', url: 'https://ok.example/path' });
    expect(requestUrl!.hostname).toBe('ok.example');
    expect(options.agent).toBe(false);
    const lookup = vi.fn();
    options.lookup('ok.example', { all: true }, lookup);
    expect(lookup).toHaveBeenCalledWith(null, [{ address: '93.184.216.34', family: 4 }]);
    expect(response).toMatchObject({ ok: true, text: 'ok' });
  });
  it('chặn link trỏ vào máy chủ nội bộ, kể cả qua tên miền hoặc chuyển hướng', async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest/meta-data' } }));
    expect(await readAttachment({ kind: 'link', url: 'http://127.0.0.1:80/admin' }, fetchImpl as any)).toMatchObject({ ok: false, reason: 'blocked' });
    expect(await readAttachment({ kind: 'link', url: 'https://evil.example/a' }, fetchImpl as any)).toMatchObject({ ok: false, reason: 'blocked' });
    expect(await readAttachment({ kind: 'link', url: 'https://ok.example/a' }, fetchImpl as any)).toMatchObject({ ok: false, reason: 'blocked' });
    expect(await readAttachment({ kind: 'link', url: 'file:///etc/passwd' }, fetchImpl as any)).toMatchObject({ ok: false, reason: 'blocked' });
  });
});

describe('link Google', () => {
  it('đổi link xem thành link tải', () => {
    expect(googleExportUrl('https://docs.google.com/document/d/1AbCdEfGhIjK/edit?usp=sharing')).toBe('https://docs.google.com/document/d/1AbCdEfGhIjK/export?format=txt');
    expect(googleExportUrl('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjK/edit#gid=0')).toBe('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjK/export?format=xlsx');
    expect(googleExportUrl('https://docs.google.com/presentation/d/1AbCdEfGhIjK/edit')).toBe('https://docs.google.com/presentation/d/1AbCdEfGhIjK/export/txt');
    expect(googleExportUrl('https://drive.google.com/file/d/1AbCdEfGhIjK/view')).toBe('https://drive.google.com/uc?export=download&id=1AbCdEfGhIjK');
    expect(googleExportUrl('https://example.com/d/1AbCdEfGhIjK')).toBeNull();
  });
  it('file Google chưa mở quyền (chuyển sang trang đăng nhập) → báo cần kết nối quyền Drive', async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 302, headers: { location: 'https://accounts.google.com/ServiceLogin?continue=x' } }));
    const read = await readAttachment({ kind: 'link', url: 'https://docs.google.com/document/d/1AbCdEfGhIjK/edit', name: 'Đề cương' }, fetchImpl as any);
    expect(read).toMatchObject({ ok: false, reason: 'private' });
    expect(attachmentFailureReply(read as any)).toContain('tài khoản Google đã liên kết');
  });
  it('tài khoản Google đầu không thấy file thì đọc bằng tài khoản kế tiếp', async () => {
    const used: string[] = [];
    const fetchImpl = vi.fn(async (url: string, init?: any) => {
      if (!String(url).startsWith('https://www.googleapis.com/')) return new Response(null, { status: 302, headers: { location: 'https://accounts.google.com/ServiceLogin' } });
      const token = init.headers.Authorization; used.push(token);
      if (token !== 'Bearer owner') return new Response('{}', { status: 404 });
      return String(url).includes('/export') ? new Response('PHẦN I. Trắc nghiệm') : Response.json({ name: 'Mẫu', mimeType: 'application/vnd.google-apps.document' });
    });
    const tokens = async function* () { yield 'teacher'; yield 'owner'; };
    const read = await readAttachment({ kind: 'link', url: 'https://docs.google.com/document/d/1AbCdEfGhIjK/edit' }, fetchImpl as any, tokens);
    expect(read).toMatchObject({ ok: true, kind: 'text', text: 'PHẦN I. Trắc nghiệm' });
    expect(used).toEqual(['Bearer teacher', 'Bearer owner', 'Bearer owner']);
  });
  it('Google Docs công khai → đọc chữ', async () => {
    const fetchImpl = vi.fn(async () => okResponse('Đề cương ôn tập\nCâu 1: Giải phương trình', { 'content-type': 'text/plain; charset=utf-8' }));
    const read = await readAttachment({ kind: 'link', url: 'https://docs.google.com/document/d/1AbCdEfGhIjK/edit', name: 'Đề cương' }, fetchImpl as any);
    expect(read).toMatchObject({ ok: true, kind: 'text' });
    expect((read as any).text).toContain('Câu 1');
    expect(String(fetchImpl.mock.calls[0][0])).toContain('/export?format=txt');
  });
});

describe('trích nội dung', () => {
  it('trang web: bỏ script/style, giữ tiêu đề và chữ', () => {
    const page = htmlToText('<html><head><title>Bài &amp; tập</title><style>p{}</style></head><body><script>alert(1)</script><h1>Hàm số</h1><p>Đạo hàm của x<sup>2</sup></p><ul><li>Ý 1</li></ul></body></html>');
    expect(page.title).toBe('Bài & tập');
    expect(page.text).toContain('Hàm số');
    expect(page.text).toContain('• Ý 1');
    expect(page.text).not.toContain('alert');
  });

  it('Word .docx', async () => {
    const { Document, Packer, Paragraph } = await import('docx');
    const buffer = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Phiếu bài tập tích phân')] }] }));
    const read = await extractContent(downloaded(buffer, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'), 'phieu.docx');
    expect(read).toMatchObject({ ok: true, kind: 'text' });
    expect((read as any).text).toContain('Phiếu bài tập tích phân');
  });

  it('Excel nhiều trang tính', async () => {
    const XLSX = await import('xlsx');
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['Họ tên', 'Điểm'], ['An', 9]]), 'Lớp 11');
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['Ghi chú']]), 'Khác');
    const buffer = XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    const read = await extractContent(downloaded(buffer, '', 'diem.xlsx'), 'diem.xlsx');
    expect((read as any).text).toContain('Trang tính: Lớp 11');
    expect((read as any).text).toContain('An,9');
    expect((read as any).text).toContain('Trang tính: Khác');
  });

  it('PowerPoint .pptx theo đúng thứ tự slide', async () => {
    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    zip.file('ppt/slides/slide2.xml', '<p:sld><a:t>Slide hai</a:t></p:sld>');
    zip.file('ppt/slides/slide10.xml', '<p:sld><a:t>Slide mười</a:t></p:sld>');
    zip.file('ppt/slides/slide1.xml', '<p:sld><a:t>Mở đầu</a:t><a:t>&amp; mục tiêu</a:t></p:sld>');
    const buffer = await zip.generateAsync({ type: 'nodebuffer' });
    const read = await extractContent(downloaded(buffer, 'application/vnd.openxmlformats-officedocument.presentationml.presentation'), 'bai.pptx');
    const text = (read as any).text as string;
    expect(text.indexOf('Mở đầu & mục tiêu')).toBeLessThan(text.indexOf('Slide hai'));
    expect(text.indexOf('Slide hai')).toBeLessThan(text.indexOf('Slide mười'));
  });

  it('PDF có chữ', async () => {
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF();
    pdf.text('Bai tap so 1: tinh dao ham cua ham so y = x^3 tai x = 2', 10, 10);
    const buffer = Buffer.from(pdf.output('arraybuffer'));
    const read = await extractContent(downloaded(buffer, 'application/pdf'), 'bai.pdf');
    expect(read).toMatchObject({ ok: true, kind: 'text' });
    expect((read as any).text).toContain('tinh dao ham');
  });

  it('ảnh gửi dạng file → chuyển sang đường đọc ảnh', async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    expect(await extractContent(downloaded(png, 'application/octet-stream'), 'de.png')).toMatchObject({ ok: true, kind: 'image', mimeType: 'image/png' });
  });

  it('định dạng lạ → báo rõ định dạng đọc được', async () => {
    const read = await extractContent(downloaded(Buffer.from('MZ\x90\x00'), 'application/octet-stream'), 'setup.exe');
    expect(read).toMatchObject({ ok: false, reason: 'unsupported' });
    expect(attachmentFailureReply(read as any)).toContain('PDF, Word');
  });

  it('file quá 20 MB bị dừng tải sớm', async () => {
    const fetchImpl = vi.fn(async () => okResponse('x', { 'content-length': String(25 * 1024 * 1024) }));
    expect(await readAttachment({ kind: 'file', url: 'https://files.example/big.pdf', name: 'big.pdf' }, fetchImpl as any)).toMatchObject({ ok: false, reason: 'too_large' });
  });
});
