import { learningSteps } from '../../../lib/ssm/learningSteps';
import type { AppData } from '../../../types';
import { useEffect, useMemo, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { Award, CalendarRange, ClipboardList, Download, GraduationCap, HeartHandshake, Lightbulb, Loader2, PenLine, Printer, Save, Sparkles, Target, TrendingUp } from 'lucide-react';
import { auth, db } from '../../../lib/firebase';
import { STUDENT_PROFILES_COL, type AssignmentDoc, type StudentProfileDoc, type SubmissionDoc } from '../../../lib/classroom/types';
import { draftParentReportComment, loadParentReportNote, loadScoreBook, saveParentReportNote } from '../../../lib/classroom/teacherService';
import { hs1Average, studentScoreView, type StudentScoreView } from '../../../lib/classroom/scoreBook';
import { listAssignmentsForClass, listSubmissionsForStudent } from '../../../lib/classroom/submissionService';
import { NhanXetMarkdown } from './NhanXetMarkdown';
import { formatScore } from '../../../lib/classroom/scoreFormat';
import { QuestionResultsList } from './QuestionResultsList';
import { CompetencyPortfolio } from './CompetencyPortfolio';
import { buildStudentReportModel } from '../../../lib/classroom/reportModel';
import type { ParentSafeAssignmentStatus } from '../../../lib/classroom/parentSafeReport';
import { exportParentReportToPdf, loReportColumns, loReportNote } from '../../../lib/classroom/parentReportPrintDoc';
import { downloadCsv, loCsvRows } from '../../../lib/classroom/reportCsv';
import { brandingForReport } from '../../../lib/classroom/parentBranding';
import { asCompetencyGrade, COMPETENCY_LEVELS, type CompetencyLevel } from '../../../lib/classroom/competency/framework';
import { buildPeriodParentReport } from '../../../lib/classroom/parentReportBuilder';
import { TEACHER_REPORT_KINDS, defaultPeriod, periodError, rangeLabel, vnDay, type ReportKind, type ReportPeriod } from '../../../lib/classroom/reportPeriod';
import { parentActionsForRequirements, requirementsInStage, type ParentRequirementLine } from '../../../lib/classroom/parentRequirements';
import { stageForPeriod } from '../../../lib/classroom/reportStage';
import { effectiveBranding, effectiveClassProgram } from '../../../lib/classroom/ownerDefaults';
import { LessonOverview } from './PortfolioEntryEditor';
import { lessonProgress, namedLessons } from '../../../lib/ssm/lessonProgress';
import { RequirementLinesEditor } from './RequirementLinesEditor';
import { ReportOverridesEditor } from './ReportOverridesEditor';
import { groupResultsByWeek, weekTitle, type WeekGroup } from '../../../lib/classroom/reportWeeks';
import { weekPlanFor } from '../../../lib/schedule/reportWeekPlan';
import { applyReportOverrides, overriddenKeys, type ReportOverrides } from '../../../lib/classroom/reportOverrides';

interface Props {
  classId: string;
  studentId: string;
  teacherId: string;
  studentName: string;
  className: string;
  studentCode: string;
  /** Khối lớp ("10"/"11"/"12") để dựng hồ sơ năng lực; vắng thì ẩn phần đó. */
  classGrade?: string;
  /** true = bản cho người lớn đọc (giáo viên, phụ huynh). false = bản học sinh tự đọc. */
  forAdult?: boolean;
  /** Cài đặt AI của GV — bật nút "AI soạn nháp" hồ sơ năng lực. */
  settings?: AppData['settings'];
}

const ngay = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('vi-VN') : '');

const parentStatusLabel: Record<ParentSafeAssignmentStatus, string> = {
  official: 'Đã có kết quả chính thức',
  pending: 'Chờ thầy cô duyệt',
  grading: 'Đang được chấm',
  error: 'Cần được xử lý lại',
  not_submitted: 'Chưa nộp',
};

const parentLevelBadge: Record<CompetencyLevel, string> = {
  'Xuất sắc': 'bg-emerald-100 text-emerald-800',
  'Tốt': 'bg-blue-100 text-blue-800',
  'Đạt yêu cầu': 'bg-amber-100 text-amber-800',
  'Chưa đạt yêu cầu': 'bg-rose-100 text-rose-800',
};

const parentScore = (score: number | null, maxScore: number | null): string => (
  score === null || maxScore === null ? '—' : `${score}/${maxScore}`
);

/** Tiêu đề một tuần học: "Tuần 5 · 28/9 – 4/10" + số bài đã có kết quả. Mỗi cụm là một khối, không ngắt giữa chừng. */
const WeekHeading = ({ group }: { group: WeekGroup }) => (
  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b-2 border-slate-200 pb-1 pt-2">
    <p className="whitespace-nowrap text-xs font-black text-indigo-700">{weekTitle(group)}</p>
    <p className="whitespace-nowrap text-[11px] font-bold text-slate-500">{group.officialCount}/{group.results.length} bài đã có kết quả</p>
  </div>
);

const KpiGrid = ({ items }: { items: { label: string; value: string }[] }) => (
  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
    {items.map(item => <div key={item.label} className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-bold text-slate-500">{item.label}</p><p className="mt-1 text-2xl font-black text-slate-900">{item.value}</p></div>)}
  </div>
);

/**
 * Báo cáo học tập của một học sinh.
 *
 * CÙNG một dữ liệu, HAI cách viết: bản cho người lớn nêu mức độ và ghi chú của máy chấm,
 * bản cho học sinh chỉ nói việc cần làm tiếp. Đưa nguyên văn bản người lớn cho trẻ đọc là
 * biến một nhận xét kỹ thuật thành lời phán về chính nó.
 */
export const StudentReport = ({ classId, studentId, teacherId, studentName, className, studentCode, classGrade, forAdult = true, settings }: Props) => {
  const [submissions, setSubmissions] = useState<SubmissionDoc[]>([]);
  const [assignments, setAssignments] = useState<AssignmentDoc[]>([]);
  const [profile, setProfile] = useState<StudentProfileDoc | null>(null);
  const [dangTai, setDangTai] = useState(true);
  const [viewMode, setViewMode] = useState<'teacher' | 'parent'>('parent');
  const [dangXuatPdf, setDangXuatPdf] = useState(false);
  // Điểm thi định kì + hệ số 1 lấy từ Sổ điểm của lớp (một nguồn cho giáo viên, học sinh, phụ huynh).
  const [soDiem, setSoDiem] = useState<StudentScoreView | null>(null);
  // Báo cáo theo tháng/kì/năm: mặc định tháng hiện tại.
  const [kyBaoCao, setKyBaoCao] = useState<ReportPeriod | null>(() => defaultPeriod('month', vnDay(new Date().toISOString())));
  const [nhanXet, setNhanXet] = useState('');
  const [nhanXetDaLuu, setNhanXetDaLuu] = useState('');
  // Kết quả theo yêu cầu cần đạt (AI ghép, giáo viên soát) — lưu cùng nhận xét, theo đúng kì.
  const [yccd, setYccd] = useState<ParentRequirementLine[]>([]);
  const [yccdDaLuu, setYccdDaLuu] = useState<ParentRequirementLine[]>([]);
  // Chỗ thầy cô chỉnh tay trên báo cáo (chữ, số…); cổng phụ huynh áp cùng bản này nên sửa xong là phụ huynh thấy ngay.
  const [chinhTay, setChinhTay] = useState<ReportOverrides>({});
  const [chinhTayDaLuu, setChinhTayDaLuu] = useState<ReportOverrides>({});
  const [dangSoan, setDangSoan] = useState(false);
  const [dangLuuNX, setDangLuuNX] = useState(false);
  const [loiNX, setLoiNX] = useState('');
  const [canhBaoNX, setCanhBaoNX] = useState<string[]>([]);

  useEffect(() => {
    let huy = false;
    const tai = async () => {
      setDangTai(true);
      const [nop, hoSo, baiGiao, soDiemLop] = await Promise.all([
        listSubmissionsForStudent(studentId, teacherId, classId).catch(() => null),
        getDoc(doc(db, STUDENT_PROFILES_COL, studentId)).catch(() => null),
        listAssignmentsForClass(classId, teacherId).catch(() => []),
        loadScoreBook(classId).catch(() => null),
      ]);
      if (huy) return;
      setSubmissions(nop || []);
      setAssignments(baiGiao || []);
      setProfile(hoSo?.exists() ? (hoSo.data() as StudentProfileDoc) : null);
      setSoDiem(soDiemLop ? studentScoreView(soDiemLop, studentId) : null);
      setDangTai(false);
    };
    void tai();
    return () => { huy = true; };
  }, [classId, className, studentId, teacherId]);

  const model = buildStudentReportModel(submissions);
  const loiKy = kyBaoCao ? periodError(kyBaoCao) : null;
  const kyHopLe = kyBaoCao && !loiKy ? kyBaoCao : null;
  const baoCaoPH = useMemo(() => buildPeriodParentReport({
    studentId, studentName, className, studentCode, classGrade, program: effectiveClassProgram(classId, className), assignments, submissions, profile, scoreView: soDiem,
  }, forAdult ? kyHopLe : null), [classId, studentId, studentName, className, studentCode, classGrade, assignments, submissions, profile, soDiem, forAdult, kyHopLe]);
  // Mọi nơi bên dưới (màn hình, PDF) đọc bản đã áp chỉnh tay; `baoCaoPH.printInput` là bản tự động để so và "về bản tự động".
  // Tuần học đánh số theo Lịch dạy của giáo viên (lưu trên trình duyệt này); chưa có thì chỉ ghi khoảng ngày của tuần.
  const weekPlan = useMemo(() => weekPlanFor(teacherId, className, auth.currentUser?.email), [teacherId, className]);
  const inputHienThi = useMemo(() => ({ ...applyReportOverrides(baoCaoPH.printInput, chinhTay), weekPlan }), [baoCaoPH, chinhTay, weekPlan]);
  const parentReport = inputHienThi.report;
  const parentCompetency = inputHienThi.competency ?? null;
  const loHistory = inputHienThi.loHistory ?? [];
  const columns = loReportColumns(loHistory);
  const guide = learningSteps(loHistory);
  const hs1HienThi = inputHienThi.hs1 ?? [];
  const examsHienThi = inputHienThi.exams ?? { moet: [], tds: [] };
  const khoaNhanXet = kyHopLe ? { classId, studentId, kind: kyHopLe.kind, from: kyHopLe.from, to: kyHopLe.to } : null;
  // Báo cáo "tổng hợp từ đầu năm" không có kì: dùng khoá giả để vẫn lưu được chỗ chỉnh tay (loại này không công bố lên cổng).
  const khoaChinh = khoaNhanXet ?? { classId, studentId, kind: 'all', from: '2000-01-01', to: '2099-12-31' };
  const khoaNhanXetStr = JSON.stringify(khoaChinh);

  // Đổi kì → nạp nhận xét đã lưu của đúng kì đó.
  useEffect(() => {
    let huy = false;
    setLoiNX('');
    setCanhBaoNX([]);
    const datLai = (text: string, lines: ParentRequirementLine[], chinh: ReportOverrides) => {
      setNhanXet(text); setNhanXetDaLuu(text); setYccd(lines); setYccdDaLuu(lines); setChinhTay(chinh); setChinhTayDaLuu(chinh);
    };
    if (!forAdult) { datLai('', [], {}); return; }
    const khoa = JSON.parse(khoaNhanXetStr) as typeof khoaChinh;
    const coKy = khoa.kind !== 'all';
    loadParentReportNote(khoa)
      .then(r => { if (!huy) datLai(coKy ? r.text : '', coKy ? requirementsInStage(r.requirements ?? [], classGrade, stageForPeriod(khoa, effectiveClassProgram(classId, className))) : [], r.overrides ?? {}); })
      .catch(() => { if (!huy) datLai('', [], {}); });
    return () => { huy = true; };
  }, [khoaNhanXetStr, forAdult]);

  const chonLoai = (value: string) => {
    const today = vnDay(new Date().toISOString());
    setKyBaoCao(value === 'all' ? null : defaultPeriod(value as ReportKind, today));
  };
  const soanNhapAI = async () => {
    if (!khoaNhanXet) return;
    setDangSoan(true);
    setLoiNX('');
    try {
      const nhap = await draftParentReportComment(khoaNhanXet, baoCaoPH.facts, effectiveClassProgram(classId, className));
      setCanhBaoNX(nhap.warnings ?? []);
      setNhanXet(nhap.text);
      setYccd(requirementsInStage(nhap.requirements ?? [], classGrade, stageForPeriod(khoaNhanXet, effectiveClassProgram(classId, className))));
    } catch (error) {
      setLoiNX(error instanceof Error ? error.message : 'AI chưa soạn được, thử lại.');
    } finally {
      setDangSoan(false);
    }
  };
  const luuNhanXet = async () => {
    setDangLuuNX(true);
    setLoiNX('');
    try {
      const r = await saveParentReportNote(khoaChinh, { text: nhanXet, requirements: yccd, overrides: chinhTay });
      setNhanXet(r.text);
      setNhanXetDaLuu(r.text);
      setYccd(r.requirements);
      setYccdDaLuu(r.requirements);
      setChinhTay(r.overrides ?? {});
      setChinhTayDaLuu(r.overrides ?? {});
    } catch (error) {
      setLoiNX(error instanceof Error ? error.message : 'Chưa lưu được nhận xét.');
    } finally {
      setDangLuuNX(false);
    }
  };
  const chuaLuu = nhanXet !== nhanXetDaLuu || JSON.stringify(yccd) !== JSON.stringify(yccdDaLuu) || JSON.stringify(chinhTay) !== JSON.stringify(chinhTayDaLuu);
  // Cùng một bộ số cho bản giáo viên và bản phụ huynh — hai màn hình không được lệch nhau.
  const chiSoChung = [
    { label: 'Bài đã có kết quả', value: String(parentReport.officialCount) },
    { label: 'Điểm trung bình', value: parentReport.officialAveragePercent === null ? '—' : `${parentReport.officialAveragePercent.toFixed(1)}%` },
    { label: 'Chờ xử lý', value: String(parentReport.pendingCount) },
    { label: 'Chưa nộp', value: String(parentReport.missingCount) },
  ];
  // "Bài đã chấm" chia theo tuần học: theo hạn nộp của bài giao, bài tự nộp (không có hạn) theo ngày nộp.
  const hanBai = new Map(assignments.map(a => [a.id, a.dueAt]));
  const daChamTheoId = new Map(model.gradedSubmissions.map(s => [s.id, s]));
  const nhomDaCham = groupResultsByWeek(model.gradedSubmissions.map(s => ({
    // Tiêu đề tuần đếm "bài đã có kết quả" = bài đã duyệt; bài máy chấm nhưng chưa duyệt không tính.
    assignmentId: s.id, title: '', status: s.grade?.teacherApproved ? 'official' as const : 'pending' as const, score: s.grade?.score ?? null, maxScore: s.grade?.maxScore ?? null,
    submittedAt: s.createdAt, ...(s.assignmentId && hanBai.get(s.assignmentId) ? { dueAt: hanBai.get(s.assignmentId) } : {}),
  })), weekPlan);
  const yeu = (profile?.topics || []).filter(t => t.level === 'weak');
  const dangLen = (profile?.topics || []).filter(t => t.level === 'developing');
  const competencyGrade = asCompetencyGrade(classGrade);
  const taiCsv = () => {
    const rows: string[][] = [[
      'Học sinh', 'Mã học sinh', 'Submission ID', 'Bài giao', 'Ngày nộp', 'Điểm', 'Thang điểm',
      'Đã duyệt', 'Trạng thái câu', 'Câu', 'Bài làm của học sinh', 'Đáp án / mốc cần đạt',
      'Loại lỗi', 'Giải thích', 'Cách sửa', 'Luyện tiếp theo', 'Cần GV xem lại',
    ]];
    for (const submission of model.currentSubmissions) {
      const grade = submission.grade;
      const details = grade?.questionResults || [];
      const base: string[] = [studentName, studentCode, submission.id, submission.assignmentId || 'Bài tự nộp', ngay(submission.createdAt),
        formatScore(grade?.score), formatScore(grade?.maxScore), grade?.teacherApproved ? 'Có' : 'Chưa', submission.status].map(value => String(value));
      if (details.length === 0) {
        rows.push([...base, '', '', '', '', '', '', '', '', '']);
      } else {
        for (const detail of details) {
          rows.push([...base, detail.status, detail.questionNumber, detail.studentAnswer, detail.expectedAnswer,
            detail.errorType, detail.explanation, detail.correction, detail.nextPractice, detail.needsTeacherReview ? 'Có' : 'Không']);
        }
      }
    }
    downloadCsv(rows, `bao-cao-${studentCode || studentName}.csv`);
  };

  const taiCsvTieuChi = () => downloadCsv(loCsvRows([{...inputHienThi, requirements:yccd}]), `tieu-chi-SSM-${studentCode || studentName}.csv`);

  const inBaoCaoPhuHuynh = async () => {
    if (dangXuatPdf) return;
    setDangXuatPdf(true);
    try {
      await exportParentReportToPdf({
        ...inputHienThi,
        teacherComment: nhanXet.trim() ? nhanXet : undefined,
        requirements: yccd.length > 0 ? yccd : null,
        branding: brandingForReport(effectiveBranding()),
      });
    } catch (error) {
      console.error('Xuất PDF bản phụ huynh thất bại:', error);
      alert('Không tạo được PDF. Vui lòng thử lại.');
    } finally {
      setDangXuatPdf(false);
    }
  };

  // Các khối giống hệt nhau ở bản giáo viên và bản phụ huynh.
  const khoiChung = (
    <>
    <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
      <p className="mb-1 flex items-center gap-2 text-sm font-black text-indigo-950"><Lightbulb className="h-4 w-4" /> Nhận xét chung về con</p>
      <p className="text-sm font-semibold leading-6 text-indigo-950">{parentReport.overallSummary}</p>
    </div>

    {forAdult && (
      <div className="rounded-2xl border border-violet-100 bg-violet-50/40 p-4">
        <p className="flex items-center gap-2 text-sm font-black text-violet-950"><ClipboardList className="h-4 w-4" /> Điểm kiểm tra &amp; thi định kì</p>
        {(examsHienThi.moet.length > 0 || examsHienThi.tds.length > 0 || hs1HienThi.length > 0) ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {examsHienThi.moet.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-black uppercase tracking-wide text-slate-500">Đánh giá định kì (thang 10)</p>
                <ul className="space-y-1 text-sm font-semibold text-slate-700">
                  {examsHienThi.moet.map(mark => <li key={mark.label} className="flex justify-between gap-3"><span>{mark.label}</span><span className="font-black text-slate-900">{mark.score}/10</span></li>)}
                </ul>
              </div>
            )}
            {examsHienThi.tds.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-black uppercase tracking-wide text-slate-500">Điểm theo quý (TDS)</p>
                <ul className="space-y-1 text-sm font-semibold text-slate-700">
                  {examsHienThi.tds.map(mark => <li key={mark.label} className="flex justify-between gap-3"><span>{mark.label}</span><span className="font-black text-slate-900">{mark.score}{mark.letter ? ` · ${mark.letter}` : ''}</span></li>)}
                </ul>
              </div>
            )}
            {hs1HienThi.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-black uppercase tracking-wide text-slate-500">Điểm có hệ số (thang 10) · TB {hs1Average(hs1HienThi)}</p>
                <ul className="space-y-1 text-sm font-semibold text-slate-700">
                  {hs1HienThi.map((mark, index) => <li key={`${mark.label}-${index}`} className="flex justify-between gap-3"><span>{mark.label} <span className="text-[11px] font-semibold text-slate-400">HS{mark.weight ?? 1}</span></span><span className="font-black text-slate-900">{mark.score}/10</span></li>)}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <p className="mt-2 text-sm font-semibold text-slate-500">Chưa có điểm của em trong Sổ điểm lớp.</p>
        )}
        <p className="mt-2 text-[11px] font-semibold text-slate-400">
          Lấy từ tab <span className="font-black text-violet-700">Sổ điểm</span> của lớp{soDiem?.examsSyncedAt ? ` (điểm thi đồng bộ ${new Date(soDiem.examsSyncedAt).toLocaleString('vi-VN')})` : ''}. Đồng bộ điểm thi hoặc nhập điểm hệ số 1 ở tab đó — bản PDF gửi phụ huynh tự dùng số mới nhất.
        </p>
      </div>
    )}

    {yccd.length === 0 && (<>
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4">
        <p className="mb-2 flex items-center gap-2 text-sm font-black text-emerald-800"><TrendingUp className="h-4 w-4" /> Điểm mạnh</p>
        {parentReport.strengths.length === 0 ? <p className="text-sm font-semibold text-slate-500">Chưa đủ bằng chứng chính thức.</p> : <ul className="list-disc space-y-1 pl-5 text-sm font-semibold text-slate-700">{parentReport.strengths.slice(0, 6).map(item => <li key={item}>{item}</li>)}</ul>}
      </div>
      <div className="rounded-2xl border border-amber-100 bg-amber-50/60 p-4">
        <p className="mb-2 flex items-center gap-2 text-sm font-black text-amber-800"><Target className="h-4 w-4" /> Cần rèn thêm</p>
        {parentReport.areasToPractice.length === 0 ? <p className="text-sm font-semibold text-slate-500">Chưa có nội dung cần rèn được xác nhận.</p> : <ul className="list-disc space-y-1 pl-5 text-sm font-semibold text-slate-700">{parentReport.areasToPractice.slice(0, 6).map(item => <li key={item}>{item}</li>)}</ul>}
      </div>
    </div>
    {(parentReport.strengths.length > 0 || parentReport.areasToPractice.length > 0) && (
      <p className="text-xs font-semibold leading-5 text-slate-500">Hai mục trên là tên các phần trong môn Toán. Phụ huynh không cần hiểu sâu — chỉ cần phối hợp nhắc con luyện đúng những phần thầy cô đánh dấu ở “Cần rèn thêm”.</p>
    )}
    </>)}

    {forAdult && competencyGrade && !loiKy && loHistory.length === 0 && (
      <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
        Chưa đủ dữ liệu để tính điểm theo tiêu chí SSM. Thầy cô kiểm tra mã đề, mã LO của từng câu và trạng thái duyệt bài trong năm học đã chọn.
      </p>
    )}
    <LessonOverview lessons={lessonProgress(loHistory, yccd, competencyGrade ?? undefined)} />
    {loHistory.length > 0 && (
      <section className="rounded-2xl border border-slate-200 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black text-slate-900">Tiến bộ theo tiêu chí SSM</h3>
          {forAdult && <button type="button" onClick={taiCsvTieuChi} className="rounded-xl border border-indigo-200 px-3 py-2 text-xs font-bold text-indigo-800 hover:bg-indigo-50">Tải CSV tiêu chí</button>}
        </div>
        {guide && <div className="my-3 space-y-2 rounded-xl bg-teal-50 p-3 text-sm text-teal-950">
          <b>{guide.title}</b>
          <div className="grid grid-cols-4 gap-2">{guide.quarters.map((n,i) => <div key={i} className="break-words">
            Q{i+1} · {n ?? '—'}{n !== null && <meter className="block w-full" min={0} max={4} value={n} aria-label={'Mức tốt nhất Q'+(i+1)}/>}
          </div>)}</div>
          <p>{guide.progress} {guide.strength}</p><p>{guide.student}</p>
        </div>}
        <p className="my-2 text-xs text-slate-600">{loReportNote(inputHienThi.loHistoryThrough)}</p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-700">
            <caption className="sr-only">Điểm theo từng tiêu chí SSM và đợt đánh giá</caption>
            <thead className="whitespace-nowrap bg-slate-50"><tr>
              <th scope="col" className="p-2">Tiêu chí và bài học</th>
              {columns.map(c => <th scope="col" key={c.key} className="p-2 text-center">{c.label}</th>)}
              <th scope="col" className="p-2 text-center">Cao nhất</th>
            </tr></thead>
            <tbody>{loHistory.map(row => (
              <tr key={row.loCode} className="border-t border-slate-100">
                <th scope="row" className="min-w-52 p-2 font-semibold">{row.description}
                  <span className="block text-xs font-normal text-slate-600">{row.loCode + ' · ' + namedLessons(row)} · {row.count} lượt làm bài</span>
                </th>
                {columns.map(c => <td key={c.key} className="p-2 text-center tabular-nums">{row.periods[c.key] ?? 'N'}</td>)}
                <td className="p-2 text-center font-bold text-indigo-800">{row.best}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>
    )}
    {parentCompetency && parentCompetency.total > 0 && (
      <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="flex items-center gap-2 text-sm font-black text-indigo-950"><Award className="h-4 w-4" /> Năng lực Toán học</p>
          <span className="text-xs font-bold text-indigo-700">Đã đánh giá {parentCompetency.assessed}/{parentCompetency.total} năng lực</span>
        </div>
        {parentCompetency.items.length === 0 ? (
          <p className="mt-2 text-sm font-semibold text-slate-500">Chưa có năng lực nào đủ bài đã duyệt để kết luận.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {COMPETENCY_LEVELS.filter(level => parentCompetency.items.some(item => item.level === level)).map(level => (
              <div key={level} className="flex items-start gap-2">
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-black ${parentLevelBadge[level]}`}>{level}</span>
                <p className="text-sm font-semibold leading-6 text-slate-700">{parentCompetency.items.filter(item => item.level === level).map(item => item.topic).join(' · ')}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    )}
    </>
  );

  if (dangTai) {
    return <p className="py-8 text-center text-sm font-semibold text-slate-400">Đang tải dữ liệu học tập...</p>;
  }

  if (viewMode === 'parent') {
    return (
      <div className="space-y-4" data-report-view="parent-safe">
        {forAdult && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-3">
            <div>
              <p className="text-sm font-black text-indigo-950">Báo cáo học tập định kì (chuẩn đồng bộ Phụ huynh &amp; Học sinh)</p>
              <p className="text-xs font-semibold text-indigo-700">Đầy đủ nhận xét giáo viên, yêu cầu cần đạt, điểm kiểm tra định kì và năng lực.</p>
            </div>
            <button type="button" onClick={() => setViewMode('teacher')} className="rounded-xl bg-white px-3 py-2 text-xs font-black text-indigo-700 shadow-sm hover:bg-indigo-100">Xem chi tiết từng bài &amp; câu hỏi</button>
          </div>
        )}
        {forAdult && (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <p className="flex items-center gap-2 text-sm font-black text-slate-900"><CalendarRange className="h-4 w-4 text-indigo-600" /> Loại báo cáo &amp; thời gian</p>
            <div className="flex flex-wrap items-end gap-2">
              <select value={kyBaoCao?.kind ?? 'all'} onChange={event => chonLoai(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold">
                <option value="all">Tổng hợp từ đầu năm tới nay</option>
                {TEACHER_REPORT_KINDS.map(item => <option key={item.kind} value={item.kind}>{item.label}</option>)}
              </select>
              {kyBaoCao?.kind === 'month' && (
                <input type="month" value={kyBaoCao.from.slice(0, 7)} onChange={event => event.target.value && setKyBaoCao(defaultPeriod('month', kyBaoCao.from, event.target.value))} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold" />
              )}
              {kyBaoCao && kyBaoCao.kind !== 'month' && (
                <>
                  <label className="text-xs font-bold text-slate-500">Từ<input type="date" value={kyBaoCao.from} onChange={event => setKyBaoCao({ ...kyBaoCao, from: event.target.value })} className="ml-1 rounded-xl border border-slate-200 px-2 py-2 text-sm font-bold text-slate-800" /></label>
                  <label className="text-xs font-bold text-slate-500">đến<input type="date" value={kyBaoCao.to} onChange={event => setKyBaoCao({ ...kyBaoCao, to: event.target.value })} className="ml-1 rounded-xl border border-slate-200 px-2 py-2 text-sm font-bold text-slate-800" /></label>
                  {kyBaoCao.kind === 'year' && (
                    <label className="text-xs font-bold text-slate-500">HK2 bắt đầu<input type="date" value={kyBaoCao.hk2From ?? ''} onChange={event => setKyBaoCao({ ...kyBaoCao, hk2From: event.target.value })} className="ml-1 rounded-xl border border-slate-200 px-2 py-2 text-sm font-bold text-slate-800" /></label>
                  )}
                </>
              )}
            </div>
            {loiKy ? <p className="text-xs font-bold text-rose-600">{loiKy}</p> : kyHopLe && <p className="text-xs font-semibold text-slate-500">{rangeLabel(kyHopLe)} — chỉ tính các bài có hạn nộp trong khoảng này. Sửa ngày cho khớp lịch trường mình.</p>}
            {kyHopLe && (
              <div className="rounded-xl border border-violet-100 bg-violet-50/50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-sm font-black text-violet-950"><PenLine className="h-4 w-4" /> Nhận xét của giáo viên (in vào báo cáo)</p>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => void soanNhapAI()} disabled={dangSoan} className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-black text-white hover:bg-violet-700 disabled:opacity-60">
                      {dangSoan ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />} {nhanXet ? 'AI soạn lại' : 'AI soạn nháp'}
                    </button>
                    <button type="button" onClick={() => void luuNhanXet()} disabled={dangLuuNX || !chuaLuu} className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-white px-3 py-1.5 text-xs font-black text-violet-800 hover:bg-violet-100 disabled:opacity-50">
                      {dangLuuNX ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Lưu
                    </button>
                  </div>
                </div>
                <textarea value={nhanXet} onChange={event => setNhanXet(event.target.value)} rows={4} placeholder="Bấm “AI soạn nháp” để AI viết dựa trên số liệu của kì này, rồi sửa lại cho đúng ý thầy cô. Để trống thì báo cáo không có mục này." className="mt-2 w-full rounded-xl border border-violet-100 bg-white px-3 py-2 text-sm font-semibold leading-6 text-slate-800 outline-none focus:border-violet-300" />
                {canhBaoNX.length > 0 && <div role="status" className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-900">{canhBaoNX.map((message, index) => <p key={index}>{message}</p>)}</div>}
                <p className="text-[11px] font-semibold text-slate-500">{loiNX ? <span className="text-rose-600">{loiNX}</span> : chuaLuu ? 'Chưa lưu — bản PDF vẫn dùng nội dung đang gõ.' : nhanXetDaLuu || yccdDaLuu.length > 0 ? 'Đã lưu cho đúng học sinh và kì này.' : 'AI chỉ dùng số liệu đã duyệt trong kì, không dùng họ tên của em.'}</p>
                {yccd.length > 0 && (
                  <div className="mt-3 rounded-xl border border-violet-100 bg-white p-3">
                    <p className="mb-2 text-xs font-black text-violet-950">Kết quả theo yêu cầu cần đạt ({yccd.length} yêu cầu) — soát mức và ghi chú, bỏ dòng AI ghép sai</p>
                    <RequirementLinesEditor lines={yccd} onChange={setYccd} />
                  </div>
                )}
              </div>
            )}
            <details className="rounded-xl border border-violet-100 bg-white p-3" open={overriddenKeys(chinhTay).size > 0 || undefined}>
              <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 text-sm font-black text-violet-950">
                <PenLine className="h-4 w-4" /> Chỉnh sửa nội dung báo cáo
                {overriddenKeys(chinhTay).size > 0 && <span className="whitespace-nowrap rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-black text-violet-800">{overriddenKeys(chinhTay).size} chỗ đã chỉnh tay</span>}
              </summary>
              <div className="mt-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-slate-500">{loiNX ? <span className="text-rose-600">{loiNX}</span> : chuaLuu ? 'Chưa lưu — bản PDF vẫn dùng nội dung đang sửa.' : 'Đã lưu. Báo cáo đã gửi phụ huynh đã cập nhật theo.'}</p>
                  <button type="button" onClick={() => void luuNhanXet()} disabled={dangLuuNX || !chuaLuu} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-black text-white hover:bg-violet-700 disabled:opacity-50">
                    {dangLuuNX ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Lưu
                  </button>
                </div>
                <ReportOverridesEditor base={baoCaoPH.printInput} value={chinhTay} onChange={setChinhTay} />
              </div>
            </details>
          </div>
        )}
        <KpiGrid items={chiSoChung} />

        {khoiChung}

        <div className="rounded-2xl border border-slate-100 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="text-sm font-black text-slate-900">Kết quả theo bài</p><span className="text-xs font-semibold text-slate-500">Xu hướng: {parentReport.progress.trend === 'up' ? 'Tiến bộ' : parentReport.progress.trend === 'down' ? 'Cần theo dõi' : parentReport.progress.trend === 'flat' ? 'Ổn định' : 'Chưa đủ dữ liệu'}</span></div>
          <div className="mt-3 space-y-2">
            {parentReport.results.length === 0 ? <p className="text-sm font-semibold text-slate-500">Chưa có bài được ghi nhận.</p> : groupResultsByWeek(parentReport.results, weekPlan).map(group => (
              <div key={group.monday || 'khong-ngay'} className="space-y-2">
                {(group.monday !== '' || parentReport.results.length !== group.results.length) && <WeekHeading group={group} />}
                {group.results.map(result => (
                  <div key={result.assignmentId} className="flex flex-col gap-1 rounded-xl bg-slate-50 px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div><p className="text-sm font-black text-slate-800">{result.title}</p><p className="text-xs font-semibold text-slate-500">{parentStatusLabel[result.status]}</p></div>
                    <span className="text-sm font-black text-slate-800">{parentScore(result.score, result.maxScore)}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-sky-100 bg-sky-50/60 p-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-black text-sky-900"><HeartHandshake className="h-4 w-4" /> Phụ huynh có thể đồng hành cùng con</p>
            <ul className="list-disc space-y-1.5 pl-5 text-sm font-semibold leading-6 text-slate-700">{parentActionsForRequirements(parentReport.parentActions, yccd).map(step => <li key={step}>{step}</li>)}</ul>
          </div>
          <div className="rounded-2xl border border-violet-100 bg-violet-50/60 p-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-black text-violet-900"><GraduationCap className="h-4 w-4" /> Thầy cô sẽ hỗ trợ con</p>
            <ul className="list-disc space-y-1.5 pl-5 text-sm font-semibold leading-6 text-slate-700">{parentReport.teacherActions.map(step => <li key={step}>{step}</li>)}</ul>
          </div>
        </div>
        <p className="rounded-2xl bg-slate-50 px-4 py-3 text-xs font-semibold leading-5 text-slate-500">Bản này chỉ sử dụng kết quả đã được thầy cô xem và duyệt. Bài đang chờ xử lý không hiển thị điểm, đáp án hoặc ghi chú nội bộ.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={inBaoCaoPhuHuynh} disabled={dangXuatPdf} className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-4 py-2.5 text-sm font-black text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"><Printer className="h-4 w-4" /> {dangXuatPdf ? 'Đang tạo PDF…' : 'Tải / In PDF báo cáo đầy đủ'}</button>
          {forAdult && (
            <button type="button" onClick={taiCsv} className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-black text-slate-700 transition hover:bg-slate-50"><Download className="h-4 w-4" /> Tải CSV chi tiết</button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <KpiGrid items={chiSoChung} />
      {kyHopLe && <p className="text-xs font-semibold text-slate-500">Số liệu trên tính theo {rangeLabel(kyHopLe)} — giống bản phụ huynh.</p>}

      {forAdult && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-3">
          <div>
            <p className="text-sm font-black text-slate-700">Đang xem chi tiết kỹ thuật từng bài nộp &amp; câu hỏi.</p>
            <p className="text-xs font-semibold text-slate-500">Dành cho giáo viên rà soát chi tiết bài làm của học sinh.</p>
          </div>
          <button type="button" onClick={() => setViewMode('parent')} className="rounded-xl bg-indigo-600 px-3 py-2 text-xs font-black text-white shadow-sm hover:bg-indigo-700">Quay lại Báo cáo định kì (chuẩn)</button>
        </div>
      )}

      {forAdult && <div className="space-y-4">{khoiChung}</div>}

      <div>
        <p className="text-xs font-black uppercase tracking-wide text-slate-400">Bài đã chấm</p>
        <div className="mt-2 space-y-2">
          {model.gradedSubmissions.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm font-semibold text-slate-400">
              Chưa có bài nào được chấm.
            </p>
          ) : nhomDaCham.map(group => (
            <div key={group.monday || 'khong-ngay'} className="space-y-2">
              <WeekHeading group={group} />
              {group.results.map(item => {
                const s = daChamTheoId.get(item.assignmentId);
                if (!s) return null;
                return (
            <div key={s.id} className="rounded-2xl border border-slate-100 px-4 py-3">
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-black text-slate-900">{formatScore(s.grade?.score)} / {formatScore(s.grade?.maxScore)}</span>
                <span className="text-xs font-semibold text-slate-400">{ngay(s.createdAt)}</span>
                {!s.grade?.teacherApproved && (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">chưa duyệt</span>
                )}
                {s.grade?.gradedWithoutAnswerKey && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">không có đáp án chuẩn</span>
                )}
              </div>
              <NhanXetMarkdown>{s.grade?.feedback || ''}</NhanXetMarkdown>
              <QuestionResultsList results={s.grade?.questionResults} />
              {forAdult && s.grade?.noteForTeacher && (
                <p className="mt-1 text-xs font-semibold italic leading-5 text-slate-500">Ghi chú: {s.grade.noteForTeacher}</p>
              )}
            </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {forAdult && competencyGrade && (
        <CompetencyPortfolio classId={classId} studentId={studentId} grade={competencyGrade} submissions={submissions} assignments={assignments} studentName={studentName} studentCode={studentCode} settings={settings} />
      )}

      {!forAdult && <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-100 p-4">
          <p className="mb-2 flex items-center gap-2 text-sm font-black text-amber-700">
            <Target className="h-4 w-4" /> {forAdult ? 'Chủ đề còn yếu' : 'Nên luyện thêm'}
          </p>
          {yeu.length === 0 ? (
            <p className="text-sm font-semibold text-slate-400">Chưa có chủ đề nào lặp lại đủ để kết luận.</p>
          ) : (
            <ul className="space-y-1 text-sm font-semibold text-slate-700">
              {yeu.map(t => (
                <li key={t.topic}>
                  {t.topic}
                  {forAdult && <span className="text-xs font-normal text-slate-400"> — {t.evidenceSubmissionIds.length} bài làm chứng</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-2xl border border-slate-100 p-4">
          <p className="mb-2 flex items-center gap-2 text-sm font-black text-blue-700">
            <TrendingUp className="h-4 w-4" /> Đang tiến bộ
          </p>
          {dangLen.length === 0 ? (
            <p className="text-sm font-semibold text-slate-400">Chưa đủ dữ liệu.</p>
          ) : (
            <p className="text-sm font-semibold leading-6 text-slate-700">{dangLen.map(t => t.topic).join(' · ')}</p>
          )}
        </div>
      </div>}

      {forAdult && (
        <>
          <p className="rounded-2xl bg-slate-50 px-4 py-3 text-xs font-semibold leading-5 text-slate-500">
            Mọi kết luận trong báo cáo đều dựa trên bài làm cụ thể của em, và chỉ tính những bài thầy cô
            đã duyệt. Bài chưa duyệt hiện ở trên nhưng không vào phần chủ đề còn yếu.
          </p>
          <button
            onClick={() => {
              inBaoCaoPhuHuynh();
            }}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-2 text-sm font-black text-slate-700 transition hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" /> In / lưu PDF báo cáo đầy đủ
          </button>
          <button
            onClick={taiCsv}
            className="ml-2 inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-2 text-sm font-black text-slate-700 transition hover:bg-slate-50"
          >
            <Download className="h-4 w-4" /> Tải CSV chi tiết
          </button>
          <p className="mt-2 text-[11px] font-semibold text-slate-400">CSV gồm từng câu; điểm trung bình chỉ tính bài đã duyệt.</p>
          <p className="text-[11px] font-semibold text-slate-400">Mã học sinh: {studentCode}</p>
        </>
      )}
    </div>
  );
};
