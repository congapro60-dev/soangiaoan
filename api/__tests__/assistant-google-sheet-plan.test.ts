import { describe, expect, it, vi } from 'vitest';
import { describeSheet, planGoogleEdit } from '../_assistant-google-edit.js';
import { googleEditFailureReply } from '../_assistant-zalo-group.js';
import { requestedAiImage } from '../_assistant-zalo-ai-image.js';

const ID = '12oi1tzRZleFi0g1eFBIerNfwwDUjYt0_aI0CMisALo4';
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe('đọc Sheet trước khi lên kế hoạch sửa', () => {
  it('liệt kê tên trang thật và dữ liệu theo hàng/cột', async () => {
    const fetcher = vi.fn(async (url: string) => url.includes('?fields=')
      ? json({ sheets: [{ properties: { title: 'Trang tính1', index: 0 } }] })
      : json({ values: [['Họ tên', 'Điểm 15 phút'], ['Nguyễn An'], ['Trần Bình']] }));
    const text = await describeSheet(ID, 'tok', fetcher as never);
    expect(text).toContain("Trang tính 'Trang tính1'");
    expect(text).toContain('1: A=Họ tên | B=Điểm 15 phút');
    expect(text).toContain('3: A=Trần Bình');
    expect(decodeURIComponent(String(fetcher.mock.calls[1][0]))).toContain("'Trang tính1'!A1:Z60");
  });
  it('không có quyền → lý do rõ ràng', async () => {
    await expect(describeSheet(ID, 'tok', (async () => json({}, 403)) as never)).rejects.toThrow('chưa có quyền mở Sheet');
  });
  it('AI nhận dữ liệu Sheet làm ngữ cảnh và trả vùng hợp lệ', async () => {
    const call = vi.fn(async () => JSON.stringify({ kind: 'sheetUpdate', range: "'Trang tính1'!B2:B3", values: [['8'], ['9']] }));
    const edit = await planGoogleEdit('điền điểm An 8, Bình 9', `https://docs.google.com/spreadsheets/d/${ID}/edit`, call, "Trang tính 'Trang tính1':\n1: A=Họ tên");
    expect(edit).toMatchObject({ kind: 'sheetUpdate', fileId: ID, range: "'Trang tính1'!B2:B3" });
    const [system, user] = call.mock.calls[0] as unknown as [string, string];
    expect(system).toContain('ĐÚNG tên trang tính');
    expect(user).toContain('DỮ LIỆU SHEET HIỆN TẠI');
  });
});

describe('lý do lỗi sửa Google cho người dùng', () => {
  it('nêu cụ thể từng trường hợp', () => {
    expect(googleEditFailureReply('Teacher link required')).toContain('vai giáo viên');
    expect(googleEditFailureReply('Chưa kết nối Google')).toContain('Cài đặt');
    expect(googleEditFailureReply('Tài khoản Google đã kết nối chưa có quyền mở Sheet này')).toContain('quyền sửa');
    expect(googleEditFailureReply('Giá trị chưa khớp kích thước vùng chọn')).toContain('ô nào');
    expect(googleEditFailureReply('x')).toContain('Mình chưa thể');
  });
});

describe('nhận yêu cầu ảnh nói tự nhiên', () => {
  it('cho tôi 1 bức ảnh / ảnh minh hoạ', () => {
    expect(requestedAiImage('cho tôi 1 bức ảnh cô giáo dạy toán đang giận dữ')).toBe(true);
    expect(requestedAiImage('ảnh minh hoạ cô giáo dạy toán')).toBe(true);
    expect(requestedAiImage('cho tôi đáp án bài 3')).toBe(false);
  });
});
