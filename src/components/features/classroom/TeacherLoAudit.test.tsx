import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { TeacherLoAudit, teacherLoWorkbook } from './TeacherLoAudit';

const report = {
  studentName: '=1+1', studentCode: '00120', className: '12A', loHistoryThrough: '2026-12-20',
  loHistory: [{
    loCode: 'LO_DIS_TO_34383', description: 'Đồng biến và nghịch biến', lessons: ['Bài 1', 'Bài 5'],
    periods: { F1: 0 as const, F2: 4 as const, SE1: 2.5 as const }, best: 4 as const, count: 3,
    latest: { day: '2026-12-10', mark: 2.5 },
  }],
};

describe('Đối chiếu SSM của giáo viên', () => {
  it('chỉ giáo viên thấy bảng thu gọn và nút tải', () => {
    expect(renderToStaticMarkup(<TeacherLoAudit report={report} canView={false} />)).toBe('');
    expect(renderToStaticMarkup(<TeacherLoAudit report={{ ...report, loHistory: [] }} canView />)).toBe('');
    const html = renderToStaticMarkup(<TeacherLoAudit report={report} canView />);
    expect(html).toContain('Tải Excel đối chiếu');
    expect(html).not.toContain('<details open');
    expect(html).toContain('10/12/2026');
    expect(html).toContain('2,5');
    expect(html).toContain('Bài 5.');
  });

  it('đọc lại tệp Excel, tách điểm 0, N, điểm cao nhất và lần nộp gần nhất', () => {
    const bytes = XLSX.write(teacherLoWorkbook(report), { type: 'array', bookType: 'xlsx' });
    const sheet = XLSX.read(bytes, { type: 'array' }).Sheets['Đối chiếu SSM'];
    expect(sheet.B2.f).toBeUndefined();
    const [headers, values] = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as unknown[][];
    expect(headers.slice(-8)).toEqual(['F1', 'IA1', 'F2', 'SE1', 'F3', 'IA2', 'F4', 'SE2']);
    expect(values).toEqual(['00120', '=1+1', '12A', '20/12/2026', 'LO_DIS_TO_34383', 'Đồng biến và nghịch biến',
      expect.stringMatching(/Bài 1\. .+Bài 5\. .+/), 4, 2.5, '10/12/2026', 3, 0, 'N', 4, 2.5, 'N', 'N', 'N', 'N']);
  });

  it('bản gia đình không thay điểm trên Excel kể cả bài nộp muộn', () => {
    const old = report.loHistory[0];
    const updated = {...old,lastSubmission:old.latest, bestQuestions:1, latest:{day:'2026-12-08',mark:2,questions:4},
      family:{questions:4,best:2 as const,periods:{SE1:2 as const}}};
    const read = (r: typeof report) => XLSX.utils.sheet_to_json(teacherLoWorkbook(r).Sheets['Đối chiếu SSM']);
    expect(read({...report,loHistory:[updated]})).toEqual(read(report));
  });

  it('bản cũ không suy đoán lần gần nhất và phân biệt đợt ngoài lịch', () => {
    const old = { ...report.loHistory[0], loCode: 'LO_DIS_TO_34344', latest: undefined };
    const sheet = teacherLoWorkbook({ ...report, loHistory: [old] }).Sheets['Đối chiếu SSM'];
    expect([sheet.I2.v, sheet.J2.v, sheet.M2.v, sheet.N2.v]).toEqual(['…', '…', 'N', '—']);
  });
});
