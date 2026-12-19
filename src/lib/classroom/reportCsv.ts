import { saveAs } from 'file-saver';
import { lessonProgress, lessonText } from '../ssm/lessonProgress';
import { loReportColumns, type ParentReportPrintInput } from './parentReportPrintDoc';

const csvCell = (text: string): string => {
  const value = String(text ?? '');
  const prefix = /^\s*[=+@\-＝＋－＠]|^[\t\r\n]/.test(value) ? "'" : '';
  return `"${prefix}${value.replace(/"/g, '""')}"`;
};

export const reportCsv = (rows: string[][]) =>
  '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');

export const downloadCsv = (rows: string[][], filename: string) =>
  saveAs(new Blob([reportCsv(rows)], { type: 'text/csv;charset=utf-8' }), filename.replace(/[\\/:*?"<>|]+/g, ' '));

type StudentLoReport = Pick<ParentReportPrintInput, 'studentCode' | 'studentName' | 'loHistoryThrough' | 'loHistory' | 'requirements'>;

/** Cả lớp dùng chung ngày chốt và cùng thứ tự các đợt có điểm. */
export const loCsvRows = (reports: readonly StudentLoReport[]): string[][] => {
  const columns = loReportColumns(reports.flatMap(r => r.loHistory ?? []));
  const through = reports.find(r => r.loHistoryThrough)?.loHistoryThrough ?? '';
  const rows = [['Mã học sinh', 'Họ và tên', 'Ngày chốt', 'Mã LO', 'Tiêu chí SSM', 'Bài SGK Kết nối',
    ...columns.map(c => c.label), 'Cao nhất năm (thang 4)', 'Số lượt làm bài']];
  for (const report of reports) {
    const student = [report.studentCode ?? '', report.studentName, through];
    if (!report.loHistory?.length) {
      rows.push([...student, '', 'Chưa đủ minh chứng', '', ...columns.map(() => 'N'), 'N', '0']);
      continue;
    }
    const lessons = lessonProgress(report.loHistory, report.requirements ?? []);
    for (const row of report.loHistory) {
      rows.push([...student, row.loCode, row.description, lessonText(row, lessons),
        ...columns.map(c => String(row.periods[c.key] ?? 'N')), String(row.best), String(row.count)]);
    }
  }
  return rows;
};
