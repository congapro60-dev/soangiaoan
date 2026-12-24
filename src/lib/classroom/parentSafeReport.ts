import type { AssignmentDoc, StudentProfileDoc, SubmissionDoc } from './types.js';
import { namesSpecificProblem } from './topicHygiene.js';

export type ParentSafeAssignmentStatus = 'official' | 'pending' | 'grading' | 'error' | 'not_submitted';
export type ParentSafeTrend = 'up' | 'flat' | 'down' | 'not_enough_data';

export interface ParentSafeAssignmentInput {
  id: string;
  title: string;
  maxScore?: number | null;
  dueAt?: string;
}

export interface ParentSafeReportInput {
  studentId: string;
  studentName: string;
  className: string;
  assignments?: readonly ParentSafeAssignmentInput[];
  submissions: readonly SubmissionDoc[];
  profile?: StudentProfileDoc | null;
}

export interface ParentSafeAssignmentResult {
  assignmentId: string;
  title: string;
  status: ParentSafeAssignmentStatus;
  submittedAt?: string;
  /** Hạn nộp của bài (để xếp vào tuần học). */
  dueAt?: string;
  score: number | null;
  maxScore: number | null;
}

export interface ParentSafeReport {
  studentId: string;
  studentName: string;
  className: string;
  results: ParentSafeAssignmentResult[];
  officialCount: number;
  officialAveragePercent: number | null;
  pendingCount: number;
  missingCount: number;
  strengths: string[];
  areasToPractice: string[];
  progress: {
    trend: ParentSafeTrend;
    firstPercent: number | null;
    latestPercent: number | null;
  };
  /** Nhận xét tổng quan bằng ngôn ngữ đời thường — cho phụ huynh KHÔNG rành Toán vẫn hiểu con đang thế nào. */
  overallSummary: string;
  /** Việc phụ huynh có thể làm ở nhà để đồng hành, không cần biết Toán. */
  parentActions: string[];
  /** Việc thầy cô/nhà trường sẽ làm để giúp con khắc phục điểm yếu. */
  teacherActions: string[];
}

const timestamp = (value: unknown): number => {
  const parsed = Date.parse(String(value ?? ''));
  return Number.isFinite(parsed) ? parsed : 0;
};

const newestFirst = (left: SubmissionDoc, right: SubmissionDoc): number => (
  timestamp(right.createdAt) - timestamp(left.createdAt)
  || String(right.createdAt || '').localeCompare(String(left.createdAt || ''))
  || right.id.localeCompare(left.id)
);

const normalizedText = (value: unknown): string => (
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : ''
);

const uniqueText = (values: readonly unknown[]): string[] => {
  const seen = new Set<string>();
  const output: string[] = [];
  for (const value of values) {
    const text = normalizedText(value);
    const key = text.toLocaleLowerCase('vi-VN');
    if (!key || seen.has(key)) continue;
    seen.add(key);
    output.push(text);
  }
  return output;
};

export const validScorePair = (submission: SubmissionDoc): { score: number; maxScore: number } | null => {
  const grade = submission.grade;
  if (submission.status !== 'graded' || grade?.teacherApproved !== true || grade.scoreHidden || grade.awaitingClarification) return null;
  const score = typeof grade.score === 'number' && Number.isFinite(grade.score) ? grade.score : null;
  const maxScore = typeof grade.maxScore === 'number' && Number.isFinite(grade.maxScore) ? grade.maxScore : null;
  if (score === null || maxScore === null || maxScore <= 0 || score < 0 || score > maxScore) return null;
  return { score, maxScore };
};

const safeStatus = (submission: SubmissionDoc | undefined): ParentSafeAssignmentStatus => {
  if (!submission) return 'not_submitted';
  if (validScorePair(submission)) return 'official';
  if (submission.status === 'grading') return 'grading';
  if (submission.status === 'error') return 'error';
  return 'pending';
};

const titleFor = (assignment: ParentSafeAssignmentInput | undefined, submission: SubmissionDoc): string => (
  normalizedText(assignment?.title) || (submission.assignmentId ? `Bài tập ${submission.assignmentId}` : 'Bài tự nộp')
);

const resultFromSubmission = (
  assignment: ParentSafeAssignmentInput | undefined,
  submission: SubmissionDoc,
): ParentSafeAssignmentResult => {
  // KHÔNG kèm `grade.feedback`: đó là nhận xét cho HỌC SINH đọc, thường nhắc số câu/bài cụ thể
  // ("**Câu 3** sai vì…"), không dành cho bản phụ huynh. Bản phụ huynh chỉ có điểm + trạng thái.
  const pair = validScorePair(submission);
  const official = pair !== null;
  return {
    assignmentId: assignment?.id || submission.assignmentId || `self:${submission.id}`,
    title: titleFor(assignment, submission),
    status: safeStatus(submission),
    submittedAt: submission.createdAt,
    ...(assignment?.dueAt ? { dueAt: assignment.dueAt } : {}),
    score: official ? pair.score : null,
    maxScore: official ? pair.maxScore : null,
  };
};

/**
 * Chủ đề hồ sơ đưa vào bản phụ huynh phải: đúng MỨC, tên là kiến thức CHUNG (không phải "Bài 2"),
 * và có bằng chứng THẬT — ít nhất một submission còn tồn tại, đúng học sinh này và đã `teacherApproved`.
 * Không kiểm bằng chứng thì một chủ đề cũ (bài đã bị xoá/bỏ duyệt) vẫn trơ lại trong hồ sơ phụ huynh.
 */
const profileTopics = (
  profile: StudentProfileDoc | null | undefined,
  level: 'solid' | 'weak' | 'developing',
  approvedSubmissionIds: ReadonlySet<string>,
): string[] => (
  (profile?.topics || [])
    .filter(topic => topic.level === level
      && !namesSpecificProblem(topic.topic)
      && (topic.evidenceSubmissionIds || []).some(id => approvedSubmissionIds.has(id)))
    .map(topic => topic.topic)
);

/** Mốc thời gian của một bài trong báo cáo: hạn bài, giống phần tiêu chí SSM. Bài cũ nộp muộn không thành bài gần nhất. */
export const resultDate = (r: Pick<ParentSafeAssignmentResult, 'dueAt' | 'submittedAt'>) => r.dueAt || r.submittedAt;

// Danh sách bài nộp hiển thị mới nhất trước, đồ thị và so sánh đọc theo chiều thời gian.
export const officialPercents = (results: readonly ParentSafeAssignmentResult[]) => results
  .filter(r => r.status === 'official' && r.score !== null && r.maxScore !== null && r.maxScore > 0)
  .sort((left, right) => timestamp(resultDate(left)) - timestamp(resultDate(right)) || timestamp(left.submittedAt) - timestamp(right.submittedAt))
  .map(r => r.score! / r.maxScore! * 100);

export const MIN_GRADED_FOR_TREND = 3;
export const firstAndLast = (series: readonly number[]) => series.length < MIN_GRADED_FOR_TREND ? 'Cần thêm bài để nhận định'
  : [series[0], series[series.length - 1]].map(n => Number(n.toFixed(1)).toLocaleString('vi-VN') + '%').join(' và ');

export const describeProgress = (series: readonly number[]) => {
  if (series.length < MIN_GRADED_FOR_TREND) return 'Cần thêm bài để nhận định.';
  const last = series[series.length-1];
  const start = last - series[0], recent = last - series[series.length-2];
  const compare = (diff:number) => Math.abs(diff) < 0.01 ? 'ngang bằng' : diff > 0 ? 'cao hơn' : 'thấp hơn';
  if (Math.abs(start) < 0.01 && Math.abs(recent) < 0.01) return 'Bài gần nhất có điểm bằng bài đầu và bài liền trước.';
  return 'Điểm bài gần nhất ' + compare(start) + ' bài đầu kì' +
    (start * recent < 0 ? ' nhưng ' : ' và ') + compare(recent) + ' bài liền trước.';
};

export const trendOf = (percents: readonly number[]): { trend: ParentSafeTrend; firstPercent: number | null; latestPercent: number | null } => {
  if (percents.length < 2) return { trend: 'not_enough_data', firstPercent: percents[0] ?? null, latestPercent: percents.at(-1) ?? null };
  const firstPercent = percents[0];
  const latestPercent = percents[percents.length - 1];
  const difference = latestPercent - firstPercent;
  return {
    trend: difference >= 5 ? 'up' : difference <= -5 ? 'down' : 'flat',
    firstPercent,
    latestPercent,
  };
};

/**
 * Nhận xét tổng quan VĨ MÔ, ngôn ngữ đời thường — không nêu tên chủ đề Toán, để phụ huynh không
 * rành môn vẫn nắm được con đang học thế nào và cần quan tâm ra sao. Suy ra từ điểm chính thức +
 * xu hướng, không nhờ AI (để nhất quán, không lọt nhận xét theo bài).
 */
const buildOverallSummary = (average: number | null, trend: ParentSafeTrend, officialCount: number): string => {
  if (average === null || officialCount === 0) {
    return 'Hiện chưa đủ bài được chấm chính thức để nhận định tổng quan. Thầy cô sẽ cập nhật ngay khi có kết quả để phụ huynh cùng nắm.';
  }
  const base = average >= 80
    ? 'Con đạt kết quả rất tốt ở các bài đã chấm. Gia đình có thể mời con chọn một bài yêu thích và giải thích vì sao con chọn cách giải ấy.'
    : average >= 65
      ? 'Con đã hoàn thành phần lớn yêu cầu trong các bài đã chấm. Bước tiếp theo là tự kiểm tra kết quả và giải thích các bước còn dễ nhầm.'
      : average >= 50
        ? 'Con đã giải quyết được một phần yêu cầu của bài. Gia đình có thể cùng con chọn một bài đã chữa để con thử làm lại, sau đó đối chiếu từng bước.'
        : 'Con cần thêm sự hỗ trợ khi luyện các dạng bài vừa học. Nên bắt đầu với một ví dụ ngắn, để con nói lại yêu cầu trước khi thử giải từng bước.';
  const trendClause = trend === 'up'
    ? ' Điểm bài gần nhất cao hơn điểm bài đầu trong giai đoạn này. Gia đình có thể hỏi con đã thay đổi cách làm ở bước nào.'
    : trend === 'down'
      ? ' Bài gần nhất có kết quả thấp hơn bài đầu. Hãy cùng con xem lại phần khó trước khi nhận định về sức học của con.'
      : trend === 'flat' ? ' Kết quả bài đầu và bài gần nhất khá sát nhau.' : ' Cần thêm bài làm để theo dõi sự thay đổi qua thời gian.';
  return base + trendClause;
};

const buildParentActions = (weakCount: number, missingCount: number, trend: ParentSafeTrend): string[] => {
  const actions = [
    'Để con chọn một bài và kể lại bước con thấy khó nhất. Nếu con vẫn còn vướng, hãy cùng con ghi một câu hỏi để trao đổi với giáo viên.',
  ];
  if (weakCount > 0) actions.push('Dành 15–20 phút mỗi tối cho con tự luyện lại đúng những phần thầy cô ghi ở mục “Cần rèn thêm”. Phụ huynh không cần dạy, chỉ cần nhắc con làm và tự kiểm tra.');
  if (missingCount > 0) actions.push(`Nhắc con hoàn thành ${missingCount} bài còn chưa nộp — nộp đều giúp thầy cô nắm đúng sức học của con.`);
  if (trend === 'down') actions.push('Trong 2–3 tuần tới theo dõi sát hơn, động viên con và báo thầy cô nếu con có dấu hiệu nản.');
  if (trend === 'up') actions.push('Khen con ở một bước cụ thể mà con đã làm tốt hơn so với bài đầu.');
  actions.push('Giữ liên lạc với thầy cô qua nhóm lớp hoặc sổ liên lạc để cùng đồng hành với con.');
  return actions;
};

const buildTeacherActions = (weakCount: number, pendingCount: number): string[] => {
  const actions: string[] = [];
  if (weakCount > 0) actions.push('Chọn một lỗi còn lặp lại, hướng dẫn con sửa và giao một bài cùng dạng để kiểm tra lại.');
  actions.push('Theo dõi tiến độ từng bài của con và cập nhật kết quả chính thức ngay khi chấm xong.');
  if (pendingCount > 0) actions.push(`Hoàn tất chấm và duyệt ${pendingCount} bài đang xử lý của con.`);
  actions.push('Ghi nhận điểm mạnh để khích lệ, xây dựng sự tự tin cho con.');
  actions.push('Chủ động trao đổi với phụ huynh nếu con cần được hỗ trợ thêm.');
  return actions;
};

export const buildParentSafeReport = (input: ParentSafeReportInput): ParentSafeReport => {
  const assignments = [...(input.assignments || [])];
  const assignmentById = new Map(assignments.map(assignment => [assignment.id, assignment]));
  const latestByAssignment = new Map<string, SubmissionDoc>();
  // Lượt ĐÃ DUYỆT gần nhất theo từng bài. Nếu lượt mới nhất đang error/grading mà một lượt cũ đã
  // được duyệt, phụ huynh KHÔNG được mất điểm chính thức gần nhất — ưu tiên bản đã duyệt để hiện.
  const latestApprovedByAssignment = new Map<string, SubmissionDoc>();
  const approvedSubmissionIds = new Set<string>();

  for (const submission of [...input.submissions].sort(newestFirst)) {
    if (submission.studentId !== input.studentId) continue;
    const key = submission.assignmentId || `self:${submission.id}`;
    if (!latestByAssignment.has(key)) latestByAssignment.set(key, submission);
    if (validScorePair(submission)) {
      approvedSubmissionIds.add(submission.id);
      if (!latestApprovedByAssignment.has(key)) latestApprovedByAssignment.set(key, submission);
    }
  }
  // Lượt hiện dùng cho từng bài: bản đã duyệt gần nhất nếu có, không thì lượt mới nhất.
  const chosenByAssignment = new Map<string, SubmissionDoc>();
  for (const [key, submission] of latestByAssignment) {
    chosenByAssignment.set(key, latestApprovedByAssignment.get(key) ?? submission);
  }

  const results: ParentSafeAssignmentResult[] = assignments.map(assignment => {
    const submission = chosenByAssignment.get(assignment.id);
    return submission
      ? resultFromSubmission(assignment, submission)
      : {
        assignmentId: assignment.id,
        title: assignment.title,
        status: 'not_submitted' as const,
        ...(assignment.dueAt ? { dueAt: assignment.dueAt } : {}),
        score: null,
        maxScore: null,
      };
  });

  for (const [key, submission] of chosenByAssignment) {
    if (key.startsWith('self:') || !assignmentById.has(key)) results.push(resultFromSubmission(assignmentById.get(key), submission));
  }
  results.sort((left, right) => timestamp(right.submittedAt) - timestamp(left.submittedAt) || left.title.localeCompare(right.title, 'vi'));

  const percents = officialPercents(results);
  // Bản phụ huynh chỉ nói CHUNG theo chủ đề/năng lực Toán (chủ đề tích luỹ trong hồ sơ), KHÔNG
  // bê nhận xét theo từng bài ("Bài 2a thiếu…") vì phụ huynh không cầm đề, đọc vào không hiểu.
  // Nhận xét theo bài của AI (`grade.strengths`/`grade.weaknesses`) chỉ dành cho bản giáo viên.
  const profileStrengths = profileTopics(input.profile, 'solid', approvedSubmissionIds);
  const profileWeaknesses = [
    ...profileTopics(input.profile, 'weak', approvedSubmissionIds),
    ...profileTopics(input.profile, 'developing', approvedSubmissionIds),
  ];
  const strengths = uniqueText(profileStrengths);
  const areasToPractice = uniqueText(profileWeaknesses);
  const pendingCount = results.filter(result => ['pending', 'grading', 'error'].includes(result.status)).length;
  const missingCount = results.filter(result => result.status === 'not_submitted').length;
  const officialAveragePercent = percents.length > 0 ? percents.reduce((sum, value) => sum + value, 0) / percents.length : null;
  const trend = trendOf(percents);
  const narrativeTrend = percents.length < MIN_GRADED_FOR_TREND ? 'not_enough_data' : trend.trend;

  return {
    studentId: input.studentId,
    studentName: normalizedText(input.studentName),
    className: normalizedText(input.className),
    results,
    officialCount: percents.length,
    officialAveragePercent,
    pendingCount,
    missingCount,
    strengths,
    areasToPractice,
    progress: trend,
    overallSummary: buildOverallSummary(officialAveragePercent, narrativeTrend, percents.length),
    parentActions: buildParentActions(areasToPractice.length, missingCount, narrativeTrend),
    teacherActions: buildTeacherActions(areasToPractice.length, pendingCount),
  };
};

export type ParentSafeAssignmentDefinition = Pick<AssignmentDoc, 'id' | 'title' | 'maxScore' | 'dueAt'>;
