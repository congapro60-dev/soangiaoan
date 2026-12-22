/**
 * Dựng báo cáo phụ huynh cho MỘT học sinh theo khoảng thời gian — dùng chung cho xuất từng em và xuất cả lớp,
 * để hai đường luôn ra cùng một nội dung.
 */
import type { AssignmentDoc, StudentProfileDoc, SubmissionDoc } from './types.js';
import type { ExamSubmission } from '../../types.js';
import type { StudentScoreView } from './scoreBook.js';
import { buildParentSafeReport, validScorePair, type ParentSafeReport } from './parentSafeReport.js';
import type { EvidenceQuestion, EvidenceSubmission } from './parentRequirements.js';
import type { ParentCompetencyItem, ParentCompetencySummary, ParentReportPrintInput } from './parentReportTypes.js';
import { buildStudentCompetencyPortfolio } from './competency/portfolioModel.js';
import { asCompetencyGrade } from './competency/framework.js';
import { competencyTerms, inStage, stageForPeriod, type Program, type ReportStage } from './reportStage.js';
import { dmy, filterForPeriod, monthlyAverages, periodComparison, rangeLabel, reportTitle, schoolYearStart, vnDay, type ReportPeriod } from './reportPeriod.js';
import { buildLoHistory, loScoreConflict } from '../ssm/loHistory.js';

export interface ParentReportSource {
  studentId: string;
  studentName: string;
  className: string;
  studentCode?: string;
  classGrade?: string;
  /** Chương trình của lớp (TDS/MOET) — lọc đúng các bài biên mà hai chương trình xếp khác học kì. Chưa chọn = null. */
  program?: Program | null;
  assignments: readonly AssignmentDoc[];
  /** Bài nộp của CHÍNH học sinh này. */
  submissions: readonly SubmissionDoc[];
  /** Bài thi online trắc nghiệm nếu có */
  examSubmissions?: readonly ExamSubmission[];
  profile: StudentProfileDoc | null;
  scoreView: StudentScoreView | null;
}

/** Hồ sơ năng lực rút gọn — chỉ tên năng lực + mức, qua cổng "bài đã duyệt". */
export const parentCompetencyFor = (
  classGrade: string | undefined,
  submissions: readonly SubmissionDoc[],
  assignments: readonly AssignmentDoc[],
  stage?: ReportStage | null,
): ParentCompetencySummary | null => {
  const grade = asCompetencyGrade(classGrade);
  if (!grade) return null;
  const subs = submissions.filter(s => validScorePair(s) && !loScoreConflict(s)).map(s => ({
    id: s.id,
    examCode: s.examCode,
    questionResults: s.grade!.questionResults,
    assignmentId: s.assignmentId ?? '',
    score: s.grade!.score,
    maxScore: s.grade!.maxScore,
    approved: Boolean(s.grade!.teacherApproved),
    submittedAt: s.createdAt,
  }));
  const areas = buildStudentCompetencyPortfolio(grade, subs, assignments);
  // Chỉ năng lực cùng giai đoạn (học kì) với kì báo cáo: không đếm "x/y" cả những năng lực chưa/không học trong giai đoạn này.
  const items: ParentCompetencyItem[] = [];
  let assessed = 0;
  let total = 0;
  for (const area of areas) {
    for (const row of area.rows) {
      if (!inStage(competencyTerms(row.competency.id, stage?.program ?? null), stage)) continue;
      total += 1;
      if (row.result) assessed += 1;
      if (row.result?.level) items.push({ area: area.area, topic: row.competency.topic, level: row.result.level });
    }
  }
  return { grade: String(grade), assessed, total, items };
};

export interface PeriodParentReport {
  report: ParentSafeReport;
  /** Đầu vào bản in (chưa có nhận xét giáo viên). */
  printInput: Omit<ParentReportPrintInput, 'teacherComment'>;
  /** Số liệu an toàn gửi AI soạn nháp nhận xét — không có họ tên hay ghi chú nội bộ. */
  facts: Record<string, unknown>;
  /** Từng câu của các bài đã duyệt trong kì — căn cứ để ghép vào yêu cầu cần đạt. */
  evidence: EvidenceSubmission[];
}

// Trần để một lượt AI xong trong ~50s và dữ liệu gửi đi < 60k kí tự (tháng thực tế ~90 câu mất ~25s).
const MAX_EVIDENCE_SUBMISSIONS = 16;
// Bài kiểm tra định kì luôn được giữ (làm tại lớp — căn cứ đáng tin nhất), tối đa chừng này bài gần nhất.
const MAX_TEST_SUBMISSIONS = 3;
// Không cắt ít câu mỗi bài: phiếu dài (Phần I/II/III) có câu làm ĐÚNG ở cuối — cắt là mất bằng chứng, mức bị thấp oan.
const MAX_QUESTIONS_PER_SUBMISSION = 60;
const MAX_EVIDENCE_QUESTIONS = 120;
const MAX_EVIDENCE_CHARS = 45_000;
const QUESTION_RESULT_LABEL: Record<string, string> = {
  correct: 'đúng', partially_correct: 'đúng một phần', incorrect: 'sai', unreadable: 'không đọc được', not_attempted: 'bỏ trống',
};
/** Lấy `count` phần tử rải đều từ đầu tới cuối (giữ thứ tự) — báo cáo kì/năm không chỉ nhìn mấy bài cuối. */
const spreadEvenly = <T,>(items: readonly T[], count: number): T[] => {
  if (items.length <= count) return [...items];
  if (count <= 1) return items.slice(-1);
  return Array.from({ length: count }, (_, i) => items[Math.round((i * (items.length - 1)) / (count - 1))]);
};

const clip = (value: unknown, max: number): string | undefined => {
  const text = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  return text ? text.slice(0, max) : undefined;
};

/**
 * Lượt ĐÃ DUYỆT gần nhất của mỗi bài trong kì → danh sách câu có điểm. Bài chấm trước khi có chi tiết câu
 * thì cả bài là một "câu". Không có tên học sinh; ghi chú nội bộ của giáo viên không đưa vào.
 */
export const buildRequirementEvidence = (
  submissions: readonly SubmissionDoc[],
  assignments: readonly AssignmentDoc[],
): EvidenceSubmission[] => {
  const titles = new Map(assignments.map(a => [a.id, a.title]));
  const periodic = new Set(assignments.filter(a => a.periodicTest).map(a => a.id));
  const isTest = (s: SubmissionDoc) => Boolean(s.assignmentId && periodic.has(s.assignmentId));
  const latest = new Map<string, SubmissionDoc>();
  for (const submission of [...submissions].sort((l, r) => String(r.createdAt).localeCompare(String(l.createdAt)))) {
    if (!validScorePair(submission)) continue;
    const key = submission.assignmentId || `self:${submission.id}`;
    if (!latest.has(key)) latest.set(key, submission);
  }
  const questionCount = (s: SubmissionDoc) => Math.min(MAX_QUESTIONS_PER_SUBMISSION, Math.max(1, s.grade?.questionResults?.length ?? 1));
  const ordered = [...latest.values()].sort((l, r) => String(l.createdAt).localeCompare(String(r.createdAt)));
  const tests = ordered.filter(isTest).slice(-MAX_TEST_SUBMISSIONS);
  const homework = ordered.filter(s => !isTest(s));
  const pick = (count: number) => [...tests, ...(count > 0 ? spreadEvenly(homework, count) : [])].sort((l, r) => String(l.createdAt).localeCompare(String(r.createdAt)));
  let count = Math.min(homework.length, MAX_EVIDENCE_SUBMISSIONS - tests.length);
  let chosen = pick(count);
  // Quá nhiều câu thì bớt BTVN trước; bài kiểm tra giữ nguyên.
  while (count > 0 && chosen.length > 1 && chosen.reduce((sum, s) => sum + questionCount(s), 0) > MAX_EVIDENCE_QUESTIONS) {
    count -= 1;
    chosen = pick(count);
  }
  // Dữ liệu vẫn quá dài thì cắt ngắn chữ từng câu dần, thay vì để máy chủ từ chối cả lượt.
  for (const scale of [1, 0.6, 0.35]) {
    const built = buildEvidenceRows(chosen, titles, scale, isTest);
    if (JSON.stringify(built).length <= MAX_EVIDENCE_CHARS || scale === 0.35) return built;
  }
  return [];
};

const buildEvidenceRows = (
  chosen: readonly SubmissionDoc[],
  titles: ReadonlyMap<string, string>,
  scale: number,
  isTest: (submission: SubmissionDoc) => boolean,
): EvidenceSubmission[] => {
  const n = (max: number) => Math.max(40, Math.round(max * scale));
  return chosen
    .map((submission, index) => {
      const ma = `b${index + 1}`;
      const grade = submission.grade!;
      const kt = isTest(submission) ? { kt: true as const } : {};
      const details = (grade.questionResults ?? []).filter(q => Number.isFinite(q.score) && Number.isFinite(q.maxScore) && q.maxScore > 0);
      const cau: EvidenceQuestion[] = details.length > 0
        ? details.slice(0, MAX_QUESTIONS_PER_SUBMISSION).map((q, qi) => ({
          ma: `${ma}q${qi + 1}`,
          diem: q.score,
          toiDa: q.maxScore,
          ketQua: QUESTION_RESULT_LABEL[q.status] ?? q.status,
          loi: clip(q.errorType, 80),
          giaiThich: clip(q.explanation, n(200)),
          dapAn: clip(q.expectedAnswer, n(110)),
          baiLam: scale === 1 ? clip(q.studentAnswer, 110) : undefined,
          ...kt,
        }))
        : [{ ma, diem: grade.score, toiDa: grade.maxScore, ketQua: 'cả bài', giaiThich: clip([...(grade.strengths ?? []), ...(grade.weaknesses ?? [])].join('; '), 300), ...kt }];
      return { ma, ten: (submission.assignmentId && titles.get(submission.assignmentId)) || 'Bài tự nộp', ngay: vnDay(submission.createdAt), cau };
    });
};

const round1 = (value: number | null): number | null => (value === null ? null : Math.round(value * 10) / 10);

export const normalizeExamToSubmissionDoc = (exam: ExamSubmission): SubmissionDoc => ({
  id: exam.id,
  assignmentId: exam.assignmentId ?? null,
  studentId: exam.studentId || '',
  classId: exam.classId || '',
  teacherId: '',
  fileUrls: [],
  note: '',
  status: exam.status === 'graded' ? 'graded' : exam.status === 'in_progress' ? 'grading' : 'submitted',
  grade: exam.grade || (exam.totalScore !== undefined ? {
    score: exam.totalScore,
    maxScore: exam.maxScore,
    feedback: '',
    gradedAt: exam.submittedAt || exam.startedAt || '',
    teacherApproved: Boolean(exam.gradeState === 'official' || exam.teacherApprovedAt || exam.approvalMode === 'automatic_policy'),
    strengths: [],
    weaknesses: [],
    weakTopics: [],
  } : undefined),
  createdAt: exam.submittedAt || exam.startedAt || '',
  updatedAt: exam.submittedAt || exam.startedAt || '',
});

/** `period` null = báo cáo chung từ đầu năm như trước. */
/** `today` (yyyy-mm-dd, giờ VN) để biết kì đã kết thúc chưa — mặc định hôm nay. */
export const buildPeriodParentReport = (src: ParentReportSource, period: ReportPeriod | null, today = vnDay(new Date().toISOString())): PeriodParentReport => {
  const own = src.submissions.filter(s => s.studentId === src.studentId);
  const existingIds = new Set(own.map(s => s.id));
  const convertedExams = (src.examSubmissions || [])
    .filter(e => e.studentId === src.studentId && !existingIds.has(e.id))
    .map(normalizeExamToSubmissionDoc);
  const allSubmissions = [...own, ...convertedExams];

  // Bài giao riêng cho nhóm khác (targetStudentIds) không phải của em này — không tính "chưa nộp".
  const assignments = src.assignments.filter(a => !a.targetStudentIds?.length || a.targetStudentIds.includes(src.studentId));
  const base = { studentId: src.studentId, studentName: src.studentName, className: src.className, profile: src.profile };
  const hs1All = src.scoreView?.hs1 ?? [];
  const scoped = period
    ? filterForPeriod(period, { assignments, submissions: allSubmissions, hs1: hs1All })
    : { assignments: [...assignments], submissions: [...allSubmissions], hs1: hs1All };
  // Bài kiểm tra định kì: điểm chính thức đã ở "Điểm thi định kì" (sổ điểm) → không cộng vào số liệu BTVN
  // (điểm TB, xu hướng, từng bài, chưa nộp). Từng câu vẫn làm căn cứ cho bản đồ SGK và tiêu chí SSM.
  const periodicIds = new Set(assignments.filter(a => a.periodicTest).map(a => a.id));
  const homework = <T extends { assignments: readonly AssignmentDoc[]; submissions: readonly SubmissionDoc[] }>(data: T) => ({
    assignments: data.assignments.filter(a => !periodicIds.has(a.id)),
    submissions: data.submissions.filter(s => !s.assignmentId || !periodicIds.has(s.assignmentId)),
  });
  const scopedHomework = homework(scoped);
  const allHomework = homework({ assignments, submissions: allSubmissions });
  const report = buildParentSafeReport({ ...base, ...scopedHomework });

  let comparison = null;
  let monthly = null;
  if (period) {
    const full = buildParentSafeReport({ ...base, ...allHomework });
    comparison = periodComparison(period, full.results);
    monthly = monthlyAverages(report.results);
  }
  // Năng lực là thứ tích luỹ: tính tới hết khoảng báo cáo (không cắt đầu khoảng).
  const upToEnd = period ? allHomework.submissions.filter(s => { const day = vnDay(s.createdAt); return day !== '' && day <= period.to; }) : allHomework.submissions;
  const competency = parentCompetencyFor(src.classGrade, upToEnd, allHomework.assignments, period ? stageForPeriod(period, src.program) : null);
  // Tiến trình LO bao gồm cả bài kiểm tra. Giữ các mốc trước kì để so sánh, dừng tại ngày chốt.
  const grade = asCompetencyGrade(src.classGrade);
  const loHistoryThrough = period && period.to < today ? period.to : today;
  const pendingReview: {title:string; day:string}[] = [];
  const loHistory = grade && (!period || period.from <= today)
    ? buildLoHistory(grade, allSubmissions.filter(s => validScorePair(s)), assignments, schoolYearStart(loHistoryThrough), loHistoryThrough, undefined, undefined, pendingReview)
    : [];
  const exams = src.scoreView?.exams ?? null;
  const title = period ? reportTitle(period) : 'Báo cáo học tập môn Toán';

  const printInput: Omit<ParentReportPrintInput, 'teacherComment'> = {
    report,
    studentName: src.studentName,
    className: src.className,
    studentCode: src.studentCode,
    competency,
    ...(loHistory.length || pendingReview.length ? { loHistory, loHistoryThrough } : {}),
    ...(pendingReview.length ? { pendingReview } : {}),
    exams,
    hs1: scoped.hs1,
    period: period ? { title, range: rangeLabel(period), kind: period.kind } : null,
    comparison,
    monthly,
  };

  const evidence = buildRequirementEvidence(scoped.submissions, scoped.assignments);
  const facts: Record<string, unknown> = {
    loaiBaoCao: title,
    thoiGian: period ? rangeLabel(period) : 'Từ đầu năm học tới nay',
    // Kì chưa hết (vd. báo cáo giữa kì lập giữa chừng) thì AI không được viết như kì đã qua.
    ...(period && period.to > today ? { kiDangDienRa: `Kì báo cáo chưa kết thúc — số liệu mới tính đến ngày ${dmy(today)}` } : {}),
    diemTrungBinhPhanTram: round1(report.officialAveragePercent),
    xuHuong: report.progress.trend,
    soBaiDaCoKetQua: report.officialCount,
    soBaiChuaNop: report.missingCount,
    soBaiDangChoXuLy: report.pendingCount,
    diemManh: report.strengths.slice(0, 6),
    canRenThem: report.areasToPractice.slice(0, 6),
    ...(comparison ? { soSanh: { truoc: { ...comparison.before, avgPercent: round1(comparison.before.avgPercent) }, sau: { ...comparison.after, avgPercent: round1(comparison.after.avgPercent) } } } : {}),
    ...(exams && (exams.moet.length > 0 || exams.tds.length > 0) ? { diemThiDinhKi: [...exams.moet.map(m => `${m.label}: ${m.score}/10`), ...exams.tds.map(m => `${m.label}: ${m.score}${m.letter ? ` (${m.letter})` : ''}`)] } : {}),
    ...(scoped.hs1.length > 0 ? { diemHeSo1: scoped.hs1.map(m => `${m.label} (HS${m.weight ?? 1}): ${m.score}/10`) } : {}),
    ...(competency && competency.items.length > 0 ? { nangLuc: competency.items.slice(0, 12).map(i => `${i.topic}: ${i.level}`) } : {}),
  };

  if (evidence.length > 0) facts.baiDaDuyet = evidence;

  return { report, printInput, facts, evidence };
};
