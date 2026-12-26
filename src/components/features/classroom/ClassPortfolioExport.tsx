import { useState } from 'react';
import { saveAs } from 'file-saver';
import { FileArchive, Loader2 } from 'lucide-react';
import { asCompetencyGrade } from '../../../lib/classroom/competency/framework';
import { currentPortfolioYear, type PortfolioScope } from '../../../lib/classroom/competency/studentPortfolio';
import { effectiveBranding } from '../../../lib/classroom/ownerDefaults';
import { schoolYearStart, vnDay } from '../../../lib/classroom/reportPeriod';
import { studentScoreView } from '../../../lib/classroom/scoreBook';
import { listAssignmentsForClass, listSubmissionsForClass } from '../../../lib/classroom/submissionService';
import { loadScoreBook, loadTeacherPortfolio } from '../../../lib/classroom/teacherService';
import { buildLoHistory } from '../../../lib/ssm/loHistory';
import type { Student } from '../../../types';
import { PortfolioPeriodPicker } from './PortfolioEntryEditor';

interface Props {
  classId: string;
  className: string;
  classGrade?: string;
  students: readonly Student[];
  showToast: (msg: string, icon?: any) => void;
}

/** Tải hồ sơ năng lực CẢ LỚP theo mẫu tổ Toán: mỗi em một file Excel "Mã - Họ tên". Chỉ đọc, không ghi gì lên web hay Drive. */
export const ClassPortfolioExport = ({ classId, className, classGrade, students, showToast }: Props) => {
  const [scope, setScope] = useState<PortfolioScope>({ academicYear: currentPortfolioYear() });
  const [tienDo, setTienDo] = useState('');
  const [luuY, setLuuY] = useState<string[]>([]);
  const grade = asCompetencyGrade(classGrade);

  const xuat = async () => {
    if (!grade || tienDo) return;
    setLuuY([]);
    setTienDo('Đang tải dữ liệu lớp…');
    try {
      const { buildClassPortfolioZip, loadPortfolioTemplate } = await import('../../../lib/classroom/competency/classPortfolioExport');
      const [template, assignments, submissions, scoreBook] = await Promise.all([
        loadPortfolioTemplate(),
        listAssignmentsForClass(classId, ''),
        listSubmissionsForClass(classId, ''),
        loadScoreBook(classId).catch(() => null),
      ]);
      const today = vnDay(new Date().toISOString());
      const { bytes, made, notes } = await buildClassPortfolioZip({
        students, template, grade, className, scope, today,
        teacherName: effectiveBranding().teacherName,
        loadEntries: async id => (await loadTeacherPortfolio(classId, id, scope)).entries,
        historyOf: (id, conflicts) => buildLoHistory(grade, submissions.filter(s => s.studentId === id), assignments, scope.academicYear, today, undefined, undefined, conflicts),
        examsOf: id => (scoreBook ? studentScoreView(scoreBook, id).exams.moet : []),
        examYear: !scoreBook ? scope.academicYear : scoreBook.examsSyncedAt ? schoolYearStart(vnDay(scoreBook.examsSyncedAt)) : currentPortfolioYear(),
        classNotes: scoreBook ? [] : ['Chưa đọc được sổ điểm nên tab Điểm theo dõi để trống.'],
        onProgress: (done, total) => setTienDo(`Đang làm ${done}/${total} hồ sơ…`),
      });
      setLuuY(notes);
      if (!made) {
        showToast('Chưa tạo được hồ sơ nào. Xem lí do ở mục Cần xem lại.', 'error');
        return;
      }
      saveAs(new Blob([bytes], { type: 'application/zip' }), `Hồ sơ năng lực - ${className} - ${today}.zip`.replace(/[\\/:*?"<>|]+/g, ' '));
      showToast(`Đã tạo ${made}/${students.length} hồ sơ${notes.length ? '. Có mục cần xem lại' : ''}.`, made < students.length ? 'warning' : 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Không tạo được hồ sơ cả lớp.', 'error');
    } finally {
      setTienDo('');
    }
  };

  return (
    <section className="mt-5 rounded-3xl border border-emerald-100 bg-emerald-50/50 p-4 sm:p-5">
      <p className="flex items-center gap-2 text-sm font-black text-slate-900"><FileArchive className="h-4 w-4 text-emerald-600" /> Hồ sơ năng lực cả lớp</p>
      <p className="mt-1 text-xs font-semibold leading-5 text-slate-600">Mỗi em một file Excel tên “Mã - Họ tên”, xếp trong thư mục của lớp để đưa lên Drive. File chỉ có phần đã lưu trên web của năm học đang chọn. File cũ trên Drive có chữ học sinh tự ghi thì giữ lại, không chép đè.</p>
      {grade ? (
        <>
          <PortfolioPeriodPicker scope={scope} disabled={tienDo !== ''} onChange={setScope} />
          <button type="button" onClick={() => void xuat()} disabled={tienDo !== '' || students.length === 0} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-black text-white hover:bg-emerald-700 max-sm:min-h-11 max-sm:w-full max-sm:justify-center disabled:cursor-not-allowed disabled:opacity-60">
            {tienDo ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileArchive className="h-4 w-4" />} {tienDo || `Tải ${students.length} hồ sơ`}
          </button>
        </>
      ) : <p className="mt-3 text-sm font-semibold text-amber-900">Lớp chưa chọn khối 10, 11 hoặc 12 nên chưa tạo được hồ sơ.</p>}
      {luuY.length > 0 && (
        <div role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-900">
          <p className="font-black">Cần xem lại</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">{luuY.map((text, i) => <li key={i}>{text}</li>)}</ul>
        </div>
      )}
    </section>
  );
};
