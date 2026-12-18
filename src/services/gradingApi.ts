import { auth } from '../lib/firebase';
import type { AssignmentCompetencyTag, AssignmentQuestionCatalogItem } from '../lib/classroom/types';
import type { QuestionRubricRow } from '../lib/classroom/competency/questionRubric';
import { moTaLoiHttp } from '../lib/httpErrorText';

export interface GradeBatchResult {
  graded: number;
  failed: number;
  remaining: number;
  /** Số bài vừa được gỡ khỏi khoá "đang chấm" chết. Cũng là tiến độ, dù chưa chấm được bài nào. */
  recovered?: number;
  /**
   * Máy chủ đã nhận bài và đang chấm ngầm; chưa có điểm ngay lúc trả lời. Học sinh tắt máy vẫn
   * ra điểm, chỉ cần quay lại xem sau.
   */
  pending?: boolean;
}

export type HomeworkGradingMode = 'quick' | 'thorough';

const callApi = async <T>(payload: Record<string, unknown>): Promise<T> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Phiên đăng nhập đã hết hạn. Tải lại trang rồi thử lại.');

  const res = await fetch('/api/grade-homework', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, idToken: await user.getIdToken() }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || moTaLoiHttp(res.status));
  return data as T;
};

const call = (payload: Record<string, unknown>): Promise<GradeBatchResult> => callApi<GradeBatchResult>(payload);

/**
 * Chấm cả lớp. Máy chủ chỉ chấm vài bài mỗi lượt (trần thời gian chạy của Vercel), nên ở đây lặp
 * cho tới khi hết và báo tiến độ ra ngoài.
 *
 * Dừng khi: hết bài, người dùng bấm huỷ, hoặc chạy quá số vòng an toàn — vòng lặp gọi mạng không
 * có phanh là cách chắc chắn để đốt sạch hạn mức khi máy chủ trả `remaining` sai.
 */
export const gradeAssignmentAll = async (
  assignmentId: string,
  onProgress?: (done: number, remaining: number) => void,
  shouldStop?: () => boolean,
): Promise<GradeBatchResult> => {
  const total: GradeBatchResult = { graded: 0, failed: 0, remaining: 0 };

  for (let round = 0; round < 60; round += 1) {
    if (shouldStop?.()) break;

    const result = await call({ action: 'gradeAssignment', assignmentId, mode: 'quick' });
    total.graded += result.graded;
    total.failed += result.failed;
    total.remaining = result.remaining;
    onProgress?.(total.graded + total.failed, result.remaining);

    if (result.remaining <= 0) break;
    // Một vòng chỉ gỡ khoá chết mà chưa chấm được bài nào VẪN là tiến thêm — dừng ở đây là bắt
    // giáo viên bấm "Chấm cả lớp" lần thứ hai mới thật sự chấm.
    if (result.graded + result.failed + (result.recovered ?? 0) === 0) break; // đứng yên thì dừng, tránh lặp vô hạn
  }
  return total;
};

/** Chấm một bài — mặc định để server chọn quick; teacher UI có thể yêu cầu thorough. */
export const gradeOneSubmission = (submissionId: string, mode?: HomeworkGradingMode): Promise<GradeBatchResult> =>
  call({ action: 'gradeOne', submissionId, ...(mode ? { mode } : {}) });

/** Máy chưa đọc được mã đề: em chọn mã ghi trên tờ đề của em, máy đọc tiếp bài ngay. */
export const answerExamCode = (submissionId: string, examCode: string): Promise<GradeBatchResult> =>
  call({ action: 'answerExamCode', submissionId, examCode });

export interface ClarifyAnswersResult {
  /** Số câu còn chờ em làm rõ sau lượt gửi này; null nếu bài không còn ở trạng thái chấm. */
  pending: number | null;
  rejected: Array<{ questionNumber: string; reason: string }>;
}

/** Học sinh gửi đáp án gõ tay cho các câu máy hỏi lại, hoặc chọn "để thầy cô xem" (skip). Mỗi lượt được lưu ngay. */
export const submitClarifyAnswers = (
  submissionId: string,
  answers: ReadonlyArray<{ questionNumber: string; answer: string }>,
  skip: readonly string[] = [],
): Promise<ClarifyAnswersResult> =>
  callApi<ClarifyAnswersResult>({ action: 'clarifyAnswers', submissionId, answers, skip });

export interface ClarifyPhotoResult {
  /** Máy đang chấm lại câu ở nền (em chờ hoặc thoát đều được). */
  regrading?: boolean;
  pending?: number;
}

/** Câu tự luận: gửi link ảnh em vừa chụp lại (không kèm ảnh = bấm "thử lại" sau lượt chấm lỗi). Ảnh đã được tải lên Storage trước đó. */
export const submitClarifyPhotos = (
  submissionId: string,
  questionNumber: string,
  photoUrls: readonly string[] = [],
): Promise<ClarifyPhotoResult> =>
  callApi<ClarifyPhotoResult>({ action: 'clarifyPhoto', submissionId, questionNumber, photoUrls });

export interface PracticeQuestion {
  id: string;
  question: string;
  hint: string;
  level?: string;
  basis?: string;
  steps?: string[];
}

export interface PracticeAttemptQuestionResult {
  id: string;
  score: number;
  maxScore: number;
  feedback: string;
  expectedAnswer?: string;
}

export interface PracticeAttemptResult {
  attemptId: string;
  setId: string;
  status: 'grading' | 'graded' | 'error';
  score?: number;
  maxScore?: number;
  feedback?: string;
  questionResults?: PracticeAttemptQuestionResult[];
  evidenceType: 'practice';
  skillIds?: string[];
  errorMessage?: string;
}

export interface PracticeSetResult {
  setId: string;
  questions: PracticeQuestion[];
  topics: string[];
  skillIds?: string[];
  createdAt: string;
  reason?: string;
  attempt?: PracticeAttemptResult;
}

/** Bài luyện thêm sinh từ lỗi BTVN + chủ đề còn yếu của chính học sinh đang đăng nhập; không trùng đề trước. */
export const fetchPractice = async (setId?: string, attemptId?: string): Promise<PracticeSetResult> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Phiên đăng nhập đã hết hạn.');

  const payload = {
    action: 'practice',
    idToken: await user.getIdToken(),
    ...(setId ? { setId } : {}),
    ...(attemptId ? { attemptId } : {}),
  };
  const res = await fetch('/api/grade-homework', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error(data?.error || moTaLoiHttp(res.status)) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return data as PracticeSetResult;
};

/** Nộp câu trả lời bài luyện; đáp án chuẩn chỉ xuất hiện trong kết quả sau khi server chấm. */
export const submitPractice = async (
  setId: string,
  answers: Record<string, string>,
  attemptId?: string,
): Promise<PracticeAttemptResult> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Phiên đăng nhập đã hết hạn.');

  const res = await fetch('/api/grade-homework', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'submitPractice',
      idToken: await user.getIdToken(),
      setId,
      answers,
      ...(attemptId ? { attemptId } : {}),
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error(data?.error || moTaLoiHttp(res.status)) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return data as PracticeAttemptResult;
};

export interface SolvedAnswerKeyResult {
  answerKey: string;
  uncertainties: string[];
}

/**
 * Chờ máy chủ tối đa 8 phút. Lượt giải thường xong trong vài phút; quá mức này coi như lỗi để nút
 * "AI đang giải đề..." không treo mãi, giáo viên biết để thử lại hoặc soạn tay.
 */
const SOLVE_TIMEOUT_MS = 8 * 60 * 1000;
const fetchSolve = (url: string, init: RequestInit): Promise<Response> =>
  fetch(url, { ...init, signal: AbortSignal.timeout(SOLVE_TIMEOUT_MS) }).catch((error: unknown) => {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new Error('AI giải đề quá 8 phút chưa có kết quả. Thử lại sau ít phút, hoặc soạn đáp án tay.');
    }
    throw error;
  });

/**
 * Nhờ AI giải đề để dựng đáp án nháp. Kết quả trả về form cho giáo viên SOÁT rồi mới lưu —
 * cố ý không tự ghi thẳng vào bài giao.
 */
export const solveAnswerKey = async (
  classId: string,
  examText: string,
  examImages: string[],
  maxScore: number,
  gradingInstructions?: string,
  /** Đề kiểm tra định kì: đáp án theo khuôn từng câu một dòng. */
  periodic?: boolean,
): Promise<SolvedAnswerKeyResult> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Phiên đăng nhập đã hết hạn.');

  const res = await fetchSolve('/api/grade-homework', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...(periodic ? { periodic: true } : {}),
      action: 'solveAnswerKey',
      idToken: await user.getIdToken(),
      classId,
      examText,
      examImages,
      maxScore,
      gradingInstructions: gradingInstructions || '',
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error(data?.error || moTaLoiHttp(res.status)) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return data as SolvedAnswerKeyResult;
};

/**
 * Nhờ AI giải LẠI đáp án cho một bài ĐÃ GIAO, dùng đề đã lưu trên máy chủ (không phải tải lại
 * file). `gradingInstructions` truyền bản nháp giáo viên đang gõ để giải đúng phạm vi. Kết quả
 * là nháp để giáo viên soát rồi mới lưu.
 */
export const solveAnswerKeyForAssignment = async (
  assignmentId: string,
  gradingInstructions?: string,
): Promise<SolvedAnswerKeyResult> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Phiên đăng nhập đã hết hạn.');

  const res = await fetchSolve('/api/grade-homework', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'solveAnswerKeyForAssignment',
      idToken: await user.getIdToken(),
      assignmentId,
      gradingInstructions: gradingInstructions || '',
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error(data?.error || moTaLoiHttp(res.status)) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return data as SolvedAnswerKeyResult;
};

/**
 * Bài kiểm tra định kì nhiều mã: AI rút đáp án TỪNG mã từ tư liệu đáp án (một lượt cho mọi mã).
 * Kết quả chỉ đổ vào bảng xác nhận — giáo viên soát rồi mới giao.
 */
export const extractExamVariantKeys = async (
  classId: string,
  codes: string[],
  answerMaterial: string,
  hints: Record<string, string>,
): Promise<Record<string, string>> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Phiên đăng nhập đã hết hạn.');

  const res = await fetch('/api/grade-homework', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'extractExamVariantKeys', idToken: await user.getIdToken(), classId, codes, answerMaterial, hints }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || moTaLoiHttp(res.status));
  return data?.keys && typeof data.keys === 'object' ? data.keys as Record<string, string> : {};
};

/**
 * Nhờ MÁY CHỦ đọc đề thành danh mục câu hỏi rồi lưu vào bài giao.
 *
 * Thay cho việc tải đề gốc về trình duyệt rồi OCR tại chỗ mỗi lần mở báo cáo — cách cũ vừa lặp
 * vô ích vừa hỏng ở bước tải file. Máy chủ đọc một lần, lưu lại, các lần sau chỉ đọc ra.
 */
export const buildQuestionCatalog = async (
  assignmentId: string,
  force = false,
  examCode?: string,
): Promise<{ questionCatalog: AssignmentQuestionCatalogItem[]; competencyTags: AssignmentCompetencyTag[]; cached: boolean; updatedAt?: string }> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Phiên đăng nhập đã hết hạn.');

  const res = await fetch('/api/grade-homework', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'buildQuestionCatalog',
      idToken: await user.getIdToken(),
      assignmentId,
      force,
      ...(examCode ? { examCode } : {}),
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || moTaLoiHttp(res.status));
  return {
    questionCatalog: Array.isArray(data?.questionCatalog) ? data.questionCatalog : [],
    competencyTags: Array.isArray(data?.competencyTags) ? data.competencyTags : [],
    updatedAt: data?.updatedAt,
    cached: data?.cached === true,
  };
};

/** Lưu nhãn năng lực do giáo viên DUYỆT/SỬA cho một bài — khoá lại để đọc đề sau không đè. */
export const setAssignmentCompetencyTags = async (
  assignmentId: string,
  tags: AssignmentCompetencyTag[],
  rubric?: QuestionRubricRow[],
  updatedAt?: string,
): Promise<{ competencyTags: AssignmentCompetencyTag[] }> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Phiên đăng nhập đã hết hạn.');

  const res = await fetch('/api/grade-homework', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'setAssignmentCompetencyTags',
      idToken: await user.getIdToken(),
      assignmentId,
      tags,
      rubric,
      updatedAt,
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || moTaLoiHttp(res.status));
  return { competencyTags: Array.isArray(data?.competencyTags) ? data.competencyTags : [] };
};

/** Nhờ AI đề xuất hướng dẫn chấm từ đáp án đã có. */
export const suggestRubric = async (
  classId: string,
  answerKey: string,
  maxScore: number,
  gradingInstructions?: string,
): Promise<string> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Phiên đăng nhập đã hết hạn.');

  const res = await fetch('/api/grade-homework', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'suggestRubric',
      idToken: await user.getIdToken(),
      classId,
      answerKey,
      maxScore,
      gradingInstructions: gradingInstructions || '',
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || moTaLoiHttp(res.status));
  return String((data as { rubric?: string })?.rubric || '');
};

export interface RewriteFeedbackInput {
  classId: string;
  teacherNote: string;
  currentFeedback?: string;
  score: number;
  maxScore: number;
  weakTopics?: string[];
}

/** AI viết lại nhận xét gửi học sinh, bám theo lời giáo viên. Trả về để giáo viên SOÁT rồi mới lưu. */
export const rewriteFeedback = async (input: RewriteFeedbackInput): Promise<string> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Phiên đăng nhập đã hết hạn.');

  const res = await fetch('/api/grade-homework', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'rewriteFeedback', idToken: await user.getIdToken(), ...input }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || moTaLoiHttp(res.status));
  return String((data as { feedback?: string })?.feedback || '');
};
