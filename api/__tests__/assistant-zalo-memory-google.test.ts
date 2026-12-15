import { describe, expect, it, vi } from 'vitest';
import { FakeDb } from './_fake-db.js';
import { allowGroupDriveFolder, groupDriveFolders, rememberGroupItem, scoreMemory, searchGroupMemory } from '../_assistant-zalo-memory.js';
import { driveFolderId, searchDrive, upcomingEvents } from '../_assistant-google-workspace.js';
import { parseTeacherGoogleCommand } from '../_assistant-zalo-teacher-google.js';
import { parseGroupIntent } from '../_assistant-zalo-intent.js';

describe('trí nhớ dài hạn của nhóm', () => {
  it('nhớ link và ghi chú, tìm lại bằng từ khoá không dấu', async () => {
    const fake = new FakeDb();
    await rememberGroupItem(fake.db as never, 'q1', { kind: 'link', title: 'Đề và đáp án HK1 Toán 10', url: 'https://drive.google.com/drive/folders/abc', by: 'Cường Vũ', at: 1 });
    await rememberGroupItem(fake.db as never, 'q1', { kind: 'note', title: 'Hạn nhập điểm', text: 'Hạn nhập điểm SSM là 20/12', by: 'Cường Vũ', at: 2 });
    await rememberGroupItem(fake.db as never, 'q2', { kind: 'link', title: 'Đề HK1 nhóm khác', url: 'https://x', by: 'A', at: 3 });
    const found = await searchGroupMemory(fake.db as never, 'q1', 'tìm lại link đề HK1 toán');
    expect(found).toHaveLength(1);
    expect(found[0].url).toContain('folders/abc');
    expect((await searchGroupMemory(fake.db as never, 'q1', 'hạn nhập điểm'))[0].text).toContain('20/12');
  });
  it('từ thừa (tìm, lại, link) không tính vào điểm', () => {
    expect(scoreMemory('de hk1 toan', 'tim lai link')).toBe(0);
    expect(scoreMemory('de hk1 toan', 'de hk1')).toBe(1);
  });
  it('thư mục Drive được phép theo từng nhóm, không trùng', async () => {
    const fake = new FakeDb();
    expect(await allowGroupDriveFolder(fake.db as never, 'q1', 'F1')).toBe(1);
    expect(await allowGroupDriveFolder(fake.db as never, 'q1', 'F1')).toBe(1);
    expect(await allowGroupDriveFolder(fake.db as never, 'q1', 'F2')).toBe(2);
    expect(await groupDriveFolders(fake.db as never, 'q2')).toEqual([]);
  });
});

describe('Drive / Lịch', () => {
  it('lấy id thư mục từ link', () => {
    expect(driveFolderId('https://drive.google.com/drive/folders/1DLNOTVlpYzdd6Gx1tNwQ2SAUt48KoM5M?usp=sharing')).toBe('1DLNOTVlpYzdd6Gx1tNwQ2SAUt48KoM5M');
    expect(driveFolderId('https://example.com')).toBeNull();
  });
  it('tìm trong thư mục được phép: duyệt thư mục con rồi giới hạn truy vấn', async () => {
    const urls: string[] = [];
    const fetcher = vi.fn(async (url: string) => {
      urls.push(decodeURIComponent(url.replace(/\+/g, ' ')));
      if (url.includes('folder')) return new Response(JSON.stringify({ files: urls.length === 1 ? [{ id: 'SUB1' }] : [] }));
      return new Response(JSON.stringify({ files: [{ id: 'f', name: 'De HK1.pdf', mimeType: 'application/pdf', webViewLink: 'https://drive/f', parents: ['SUB1'] }] }));
    });
    const files = await searchDrive('tok', "đề HK1 o'reilly", { folderIds: ['ROOT'] }, fetcher as never);
    expect(files[0].name).toBe('De HK1.pdf');
    const last = urls.at(-1)!;
    expect(last).toContain("'ROOT' in parents");
    expect(last).toContain("'SUB1' in parents");
    expect(last).not.toContain("o'reilly");
  });
  it('Google từ chối quyền → lỗi riêng để báo cấp quyền', async () => {
    await expect(upcomingEvents('tok', 7, (async () => new Response('{}', { status: 403 })) as never)).rejects.toThrow('từ chối');
  });
});

describe('lệnh riêng của giáo viên', () => {
  it('đọc lệnh lịch / mail / drive', () => {
    expect(parseTeacherGoogleCommand('lịch')).toEqual({ kind: 'calendar', days: 7 });
    expect(parseTeacherGoogleCommand('Lịch 3 ngày')).toEqual({ kind: 'calendar', days: 3 });
    expect(parseTeacherGoogleCommand('mail')).toEqual({ kind: 'gmail', query: 'newer_than:3d' });
    expect(parseTeacherGoogleCommand('mail Sở GD')).toEqual({ kind: 'gmail', query: 'Sở GD' });
    expect(parseTeacherGoogleCommand('tìm file đề HK1')).toEqual({ kind: 'drive', query: 'đề HK1' });
    expect(parseTeacherGoogleCommand('lịch học của con')).toBeNull();
    expect(parseTeacherGoogleCommand('drive')).toBeNull();
  });
  it('bộ phân loại nhận ý tìm lại, ghi nhớ, lịch, mail', () => {
    expect(parseGroupIntent('{"kind":"find","query":"đề HK1"}')).toEqual({ kind: 'find', query: 'đề HK1' });
    expect(parseGroupIntent('{"kind":"remember","text":"hạn nộp 20/12"}')).toEqual({ kind: 'remember', text: 'hạn nộp 20/12' });
    expect(parseGroupIntent('{"kind":"calendar"}')).toEqual({ kind: 'calendar' });
    expect(parseGroupIntent('{"kind":"gmail"}')).toEqual({ kind: 'gmail', query: 'newer_than:3d' });
  });
});

describe('findQuery (tìm lại link trong nhóm)', () => {
  it('bỏ nhãn, câu lệnh tìm và chữ link/drive/folder, giữ từ khoá', async () => {
    const { findQuery, scoreMemory } = await import('../_assistant-zalo-memory.js');
    const q = findQuery('[QA] tìm lại link drive folder đề và đáp án HK1 môn Toán anh Cường gửi ở trên');
    expect(q).toBe('đề và đáp án HK1 môn Toán anh Cường');
    expect(scoreMemory('de thi va dap an hk1 toan 12 cuong vu', q)).toBeGreaterThanOrEqual(0.5);
    expect(scoreMemory('[qa] mau de giua ki toan 10.txt https://docs.google.com/document/d/x', q, 'Cường Vũ')).toBeLessThan(0.5);
    expect(scoreMemory('de va dap an hk1 toan 12 https://drive.google.com/drive/folders/x', q, 'Cường Vũ')).toBe(1);
  });
});

describe('searchSharedDrive (tìm lại link trong nhóm qua Drive đã chia sẻ)', () => {
  it('chỉ hỏi file chia sẻ bằng link và xếp theo từ khoá khớp tên', async () => {
    const { searchSharedDrive } = await import('../_assistant-google-workspace.js');
    const { findKeywords, findQuery } = await import('../_assistant-zalo-memory.js');
    let url = '';
    const fetcher = async (u: string) => { url = u; return new Response(JSON.stringify({ files: [
      { id: 'a', name: 'Mẫu đề giữa kì Toán 10', webViewLink: 'https://x/a', modifiedTime: '2026-12-01' },
      { id: 'b', name: 'Đề và đáp án HK1 Toán 12 (26-27)', webViewLink: 'https://x/b', modifiedTime: '2026-11-01' },
    ] }), { status: 200 }); };
    const words = findKeywords(findQuery('[QA] tìm lại link drive folder đề và đáp án HK1 môn Toán anh Cường gửi ở trên'));
    const files = await searchSharedDrive('t', words, 5, fetcher as any);
    const q = new URL(url).searchParams.get('q') || '';
    expect(q).toContain("visibility = 'anyoneWithLink'");
    expect(q).not.toContain('limited');
    expect(files.map(f => f.id)).toEqual(['b']);
  });
});

describe('searchSharedDrive ưu tiên đúng cụm và thư mục', () => {
  it('"thư mục phiếu cuối tuần 26-27" ra đúng thư mục dù cũ hơn', async () => {
    const { searchSharedDrive } = await import('../_assistant-google-workspace.js');
    const { findKeywords, findQuery } = await import('../_assistant-zalo-memory.js');
    const fetcher = async () => new Response(JSON.stringify({ files: [
      { id: 'f1', name: 'Phiếu cuối tuần 12Q3.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', modifiedTime: '2026-12-10' },
      { id: 'dir', name: 'Phiếu cuối tuần 26-27', mimeType: 'application/vnd.google-apps.folder', modifiedTime: '2026-08-18' },
    ] }), { status: 200 });
    const words = findKeywords(findQuery('[QA] tìm lại link thư mục phiếu cuối tuần 26-27'));
    expect(words).toEqual(['phiếu', 'cuối', 'tuần', '26', '27']);
    const files = await searchSharedDrive('t', words, 5, fetcher as any, { preferFolder: true });
    expect(files[0].id).toBe('dir');
  });
});
