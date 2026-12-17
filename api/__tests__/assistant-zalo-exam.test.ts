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

import { readGoogleWithToken } from '../_assistant-zalo-attachment.js';
describe('đọc file Google riêng bằng quyền Drive của GV', () => {
  it('Docs xuất chữ, Sheets xuất xlsx, file thường tải nguyên bản', async () => {
    const urls: string[] = [];
    const make = (mime: string) => async (url: string) => { urls.push(url); return url.includes('fields=') ? new Response(JSON.stringify({ name: 'Mau de', mimeType: mime })) : new Response('NOI DUNG', { headers: { 'content-type': 'text/plain' } }); };
    const doc = await readGoogleWithToken('https://docs.google.com/document/d/ABCDEFGHIJKL/edit', 'tok', make('application/vnd.google-apps.document') as never);
    expect(doc?.fileName).toBe('Mau de.md');
    expect(urls.at(-1)).toContain('/export?mimeType=text%2Fmarkdown');
    await readGoogleWithToken('https://docs.google.com/spreadsheets/d/ABCDEFGHIJKL/edit', 'tok', make('application/vnd.google-apps.spreadsheet') as never);
    expect(urls.at(-1)).toContain('spreadsheetml.sheet');
    await readGoogleWithToken('https://drive.google.com/file/d/ABCDEFGHIJKL/view', 'tok', make('application/pdf') as never);
    expect(urls.at(-1)).toContain('alt=media');
  });
  it('không có quyền → null', async () => {
    expect(await readGoogleWithToken('https://docs.google.com/document/d/ABCDEFGHIJKL/edit', 'tok', (async () => new Response('{}', { status: 404 })) as never)).toBeNull();
  });
});

import { readAttachment } from '../_assistant-zalo-attachment.js';
describe('link Google riêng: Google trả 401 → đọc qua Drive', () => {
  it('dùng quyền Drive khi có, không có thì báo chưa công khai', async () => {
    const fetcher = (async (url: string) => {
      if (url.includes('docs.google.com')) return new Response('', { status: 401 });
      if (url.includes('fields=')) return new Response(JSON.stringify({ name: 'Mau de', mimeType: 'application/vnd.google-apps.document' }));
      return new Response('PHẦN I. TRẮC NGHIỆM\nCâu 1. ...', { headers: { 'content-type': 'text/plain' } });
    }) as never;
    const ref = { kind: 'link' as const, url: 'https://docs.google.com/document/d/1HVDbM3uWc8H_1LdkM0T0NDTSeaBf1aHqbqqMXpiF8XQ/edit' };
    const read = await readAttachment(ref, fetcher, async function* () { yield 'tok'; });
    expect(read).toMatchObject({ ok: true, kind: 'text' });
    expect((read as any).text).toContain('PHẦN I');
    expect(await readAttachment(ref, fetcher, async function* () {})).toMatchObject({ ok: false, reason: 'private' });
  });

  it('link file Drive riêng dùng token để tải metadata và nội dung', async () => {
    const urls: string[] = [];
    const auth: string[] = [];
    const fetcher = (async (url: string, init?: RequestInit) => {
      urls.push(url);
      if (url.startsWith('https://www.googleapis.com/')) auth.push(new Headers(init?.headers).get('authorization') || '');
      if (url.includes('drive.google.com/uc?')) return new Response('', { status: 401 });
      if (url.includes('fields=')) return new Response(JSON.stringify({ name: 'Mau de.txt', mimeType: 'text/plain' }));
      return new Response('PHẦN I. TRẮC NGHIỆM\nCâu 1. ...', { headers: { 'content-type': 'text/plain' } });
    }) as never;
    const ref = { kind: 'link' as const, url: 'https://drive.google.com/file/d/1PrivateDriveFile/view' };
    const read = await readAttachment(ref, fetcher, async function* () { yield 'tok'; });
    expect(read).toMatchObject({ ok: true, kind: 'text', title: 'Mau de.txt' });
    expect((read as any).text).toContain('PHẦN I');
    expect(urls.some(url => url.includes('/files/1PrivateDriveFile?fields='))).toBe(true);
    expect(auth).toEqual(['Bearer tok', 'Bearer tok']);
  });
});
