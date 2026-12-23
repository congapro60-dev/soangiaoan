import { useState } from 'react';
import * as XLSX from 'xlsx';
import type { ParentReportPrintInput } from '../../../lib/classroom/parentReportTypes';
import { dmy } from '../../../lib/classroom/reportPeriod';
import { lessonGrade, namedLessons } from '../../../lib/ssm/lessonProgress';
import { mathLos } from '../../../lib/ssm/loCatalog';
import { LO_PERIODS } from '../../../lib/ssm/loClassScores';

type AuditReport = Pick<ParentReportPrintInput, 'studentCode' | 'studentName' | 'className' | 'loHistoryThrough' | 'loHistory'>;

const columns = ['Cao nhất năm', 'Lần nộp cuối', 'Ngày nộp', 'Số lượt', ...LO_PERIODS];
const auditRows = (report: AuditReport) => (report.loHistory ?? []).map(row => {
  const grade = lessonGrade(row.loCode);
  const forms = grade && mathLos(grade).find(lo => lo.loCode === row.loCode)?.periods;
  const last = row.lastSubmission ?? row.latest;
  return [row.loCode, row.description, namedLessons(row), row.best, last?.mark ?? '…',
    last ? dmy(last.day) : '…', row.count,
    ...LO_PERIODS.map(key => forms && !forms.includes(key) ? '—' : row.periods[key] ?? 'N')];
});

export const teacherLoWorkbook = (report: AuditReport) => {
  const identity = [report.studentCode ?? '', report.studentName, report.className, dmy(report.loHistoryThrough ?? '')];
  // Ghi chuỗi nguyên văn để giữ số 0 đầu mã HS và không biến tên bắt đầu bằng dấu "=" thành công thức.
  const sheet = XLSX.utils.aoa_to_sheet([
    ['Mã HS', 'Họ và tên', 'Lớp', 'Ngày chốt', 'Mã LO', 'Tiêu chí SSM', 'Bài SGK Kết nối', ...columns],
    ...auditRows(report).map(row => [...identity, ...row]),
  ]);
  sheet['!cols'] = [16, 28, 18, 14, 19, 66, 56, 16, 11, 14, 10, ...LO_PERIODS.map(() => 7)].map(wch => ({ wch }));
  sheet['!autofilter'] = { ref: sheet['!ref']! };
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Đối chiếu SSM');
  return book;
};

export const TeacherLoAudit = ({ report, canView }: { report: AuditReport; canView: boolean }) => {
  const [failed, setFailed] = useState(false);
  if (!canView || !report.loHistory?.length) return null;
  const download = () => {
    try {
      const name = ['Doi chieu SSM', report.studentCode || report.studentName, report.loHistoryThrough].filter(Boolean).join(' - ');
      XLSX.writeFile(teacherLoWorkbook(report), name.replace(/[\\/:*?"<>|]+/g, ' ') + '.xlsx');
      setFailed(false);
    } catch { setFailed(true); }
  };
  return (
    <details className="min-w-0 rounded-2xl border border-indigo-200 bg-white p-3 text-xs text-slate-700 print:hidden">
      <summary className="cursor-pointer text-sm font-bold text-indigo-900">
        Đối chiếu điểm SSM · {report.loHistory.length} tiêu chí
        {report.loHistoryThrough && ' đến ' + dmy(report.loHistoryThrough)}
      </summary>
      <p className="my-2 leading-5">Điểm đề xuất theo thang 4. Mỗi đợt ghi điểm cao nhất. Một lượt nộp có thể thuộc hai đợt nhưng chỉ được đếm một lần.</p>
      <button type="button" onClick={download} className="mb-2 rounded-lg bg-indigo-700 px-3 py-2 font-bold text-white hover:bg-indigo-800">Tải Excel đối chiếu</button>
      {failed && <p role="alert" className="text-red-800">Chưa xuất được tệp Excel. Thầy cô vui lòng thử lại.</p>}
      <div role="region" aria-label="Điểm từng tiêu chí theo đợt" tabIndex={0} className="max-h-96 overflow-auto rounded-lg border border-slate-200">
        <table className="w-full text-center tabular-nums">
          <thead className="sticky top-0 z-10 bg-indigo-50 text-indigo-950">
            <tr><th scope="col" className="sticky left-0 bg-indigo-50 p-2 text-left">Tiêu chí và bài học</th>
              {columns.map(label => <th scope="col" key={label} className="px-2 py-3">{label}</th>)}
            </tr>
          </thead>
          <tbody>
            {auditRows(report).map(([code, description, lessons, ...cells], index) => (
              <tr key={code} className="border-t border-slate-200 even:bg-slate-50">
                <th scope="row" className="sticky left-0 w-56 min-w-36 bg-white p-2 text-left font-normal">
                  <strong className="break-all text-indigo-900">{code}</strong>
                  {report.loHistory?.[index].bestQuestions && <span className="block text-indigo-800">Mức cao nhất năm dựa trên {report.loHistory[index].bestQuestions} câu.</span>}
                  <span className="my-1 block font-semibold">{description}</span>{lessons}
                </th>
                {cells.map((value, i) => <td key={columns[i]} className="px-2 py-3 font-semibold">
                  {typeof value === 'number' ? String(value).replace('.', ',') : value}
                </td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 leading-5">N = chưa có điểm. Dấu gạch ngang = tiêu chí không thuộc đợt đó. Dấu ba chấm = chưa lưu thông tin lần nộp gần nhất.</p>
    </details>
  );
};
