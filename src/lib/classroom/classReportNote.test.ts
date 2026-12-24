import { describe, expect, it, vi } from 'vitest';
import { classReportNote, uniqueName } from './classReportNote';

describe('nhận xét khi xuất cả lớp', () => {
  const draft = { text: 'AI soạn', requirements: [] };

  it('không đọc được nhận xét đã lưu thì dừng em đó, không soạn và không lưu đè', async () => {
    const soan = vi.fn(async () => draft), luu = vi.fn(async () => undefined);
    await expect(classReportNote(async () => { throw new Error('Mất mạng.'); }, soan, luu)).rejects.toThrow(/Chưa đọc được nhận xét đã lưu[\s\S]*Mất mạng\./);
    expect(soan).not.toHaveBeenCalled();
    expect(luu).not.toHaveBeenCalled();
  });

  it('đã có nhận xét thì giữ nguyên; chưa có thì soạn rồi lưu; không bật AI thì để trống', async () => {
    const soan = vi.fn(async () => draft), luu = vi.fn(async () => undefined);
    const saved = { text: 'Của giáo viên', requirements: [] }, empty = { text: '', requirements: [] };
    expect(await classReportNote(async () => saved, soan, luu)).toBe(saved);
    expect(luu).not.toHaveBeenCalled();
    expect(await classReportNote(async () => empty, null, luu)).toBe(empty);
    expect(await classReportNote(async () => empty, soan, luu)).toBe(draft);
    expect(luu).toHaveBeenCalledWith(draft);
  });

  it('bản nháp thiếu nội dung thì báo lỗi, không lưu', async () => {
    const luu = vi.fn(async () => undefined);
    await expect(classReportNote(async () => ({ text: '', requirements: [] }), async () => ({ ...draft, warnings: ['Thiếu ý.'] }), luu)).rejects.toThrow('Thiếu ý.');
    expect(luu).not.toHaveBeenCalled();
  });
});

it('hai em trùng cả tên lẫn mã vẫn có hai tệp', () => {
  const taken = new Set<string>();
  expect(['An.pdf', 'an.pdf', 'An.pdf'].map(name => uniqueName(name, taken))).toEqual(['An.pdf', 'an (2).pdf', 'An (3).pdf']);
});
