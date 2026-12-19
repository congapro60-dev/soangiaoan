import { describe, expect, it } from 'vitest';
import { loCsvRows, reportCsv } from './reportCsv';

describe('CSV tiêu chí SSM', () => {
  it('giữ thứ tự lớp, cùng cột theo đợt, phân biệt 0 và N, giữ cả em thiếu minh chứng', () => {
    const row = { loCode: 'LO_DIS_TO_34383', description: 'Đơn điệu', lessons: ['Bài 1', 'Bài 5'], count: 1 };
    const student = { studentName: 'An', studentCode: '01', loHistoryThrough: '2026-12-15',
      loHistory: [{ ...row, periods: { F1: 0 as const }, best: 0 as const }] };
    const [header, a, b, c] = loCsvRows([student, { studentName: 'An', studentCode: '02' },
      { ...student, studentCode: '03', loHistory: [{ ...row, periods: { SE1: 3.5 }, best: 3.5 }] }]);
    expect(header.slice(6, 8)).toEqual(['Q1 · F1', 'Q2 · SE1']);
    expect(a).toEqual(['01', 'An', '2026-12-15', row.loCode, 'Đơn điệu', expect.stringContaining('Bài 1. Tính đơn điệu và cực trị của hàm số · Chưa đủ căn cứ'), '0', 'N', '0', '1']);
    expect(b).toEqual(['02', 'An', '2026-12-15', '', 'Chưa đủ minh chứng', '', 'N', 'N', 'N', '0']);
    expect(c.slice(6)).toEqual(['N', '3.5', '3.5', '1']);
    expect(loCsvRows([student])[1].slice(6)).toEqual(['0', '0', '1']);
  });

  it('bảo toàn dấu phẩy, ngoặc kép, tiếng Việt và vô hiệu công thức', () => {
    expect(reportCsv([['Bài "1", Toán'], [' =1', '+2', '-3', '@SUM(A1)', '\t=1', '\r\n@x']]))
      .toBe(`\uFEFF"Bài ""1"", Toán"\r\n"' =1","'+2","'-3","'@SUM(A1)","'\t=1","'\r\n@x"`);
  });
});
