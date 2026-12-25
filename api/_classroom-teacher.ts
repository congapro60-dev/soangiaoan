import { withHkiDraft } from './_ssm-hki.js';
import { attachAssignmentSolutions } from './_assignment-solutions.js';
import { notifyHomeworkSheet } from './_assistant-homework-sheet.js';
import { handMarkedProjection } from './_hand-marked-work.js';
import type { VercelResponse } from '@vercel/node';
import { projectPhotoMarks, projectPhotoSteps, projectReadingRegions } from '../src/lib/classroom/photoMarks.js';
import { getAuth } from 'firebase-admin/auth';
import {
  canLeaveClass,
  canRemoveClassMember,
  classMemberId,
  deriveClassAccess,
  memberDoc,
  memberFromData,
  normalizeTeacherEmail,
  readClassAccess,
  type ClassAccess,
} from './_classroom-access.js';
import type {
  AssignmentDoc,
  ActivityExportBundle,
  ClassDoc,
  ClassInvitationDoc,
  ClassInvitationRole,
  ClassMemberDoc,
  StudentDoc,
  SubmissionDoc,
} from '../src/lib/classroom/types.js';
import { buildExamContentSnapshot } from '../src/lib/classroom/activitySnapshot.js';
import { sanitizeClarify } from '../src/lib/classroom/clarification.js';
import { sanitizeExamVariants } from '../src/lib/classroom/examVariants.js';
import { asCompetencyGrade } from '../src/lib/classroom/competency/framework.js';
import { annotatedQuestion, onlineCatalog } from '../src/lib/classroom/competency/questionRubric.js';
import { numberedQuestions } from '../src/lib/classroom/questionCatalog.js';
import type { ActivityPurpose, GradingPolicy } from '../src/lib/classroom/types.js';
import type { Exam, ExamQuestion, QuestionType } from '../src/types.js';
import { isSafeDocId } from '../src/lib/classroom/parentAccess.js';
import type { AdaptiveLesson } from '../src/lib/adaptive/types.js';
import { buildCloseArtifacts, type StudentAttempts } from '../src/lib/adaptive/closeAssignment.js';

type Db = FirebaseFirestore.Firestore;
type Body = Record<string, unknown>;

interface AuthIdentity {
  uid: string;
  email: string;
  displayName?: string;
}

interface TeacherClassContext {
  uid: string;
  classId: string;
  classRef: FirebaseFirestore.DocumentReference;
  classData: FirebaseFirestore.DocumentData;
  access: ClassAccess;
}

const nowIso = (): string => new Date().toISOString();

const normalizeAdaptiveLesson = (raw: unknown, fallbackId: string): AdaptiveLesson | null => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const data = raw as Record<string, unknown> & { lesson?: Record<string, unknown> };
  const lesson = data.lesson && typeof data.lesson === 'object' && !Array.isArray(data.lesson) ? { ...data.lesson } : { ...data };
  if (!lesson.id) lesson.id = typeof data.lessonId === 'string' ? data.lessonId : typeof data.id === 'string' ? data.id : fallbackId;
  if (!lesson.teacherId && typeof data.teacherId === 'string') lesson.teacherId = data.teacherId;
  if (!lesson.title && typeof data.title === 'string') lesson.title = data.title;
  return lesson.id ? lesson as unknown as AdaptiveLesson : null;
};

const compact = <T extends Record<string, unknown>>(value: T): T => Object.fromEntries(
  Object.entries(value).filter(([, item]) => item !== undefined),
) as T;

export const handleAssignAdaptiveLesson = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const classId = typeof body.classId === 'string' ? body.classId.trim() : '';
  const lessonId = typeof body.lessonId === 'string' ? body.lessonId.trim() : '';
  if (!isSafeDocId(classId) || !isSafeDocId(lessonId)) return void res.status(400).json({ error: 'Invalid class or lesson code.' });
  const context = await teacherContext(db, { ...body, classId }, res);
  if (!context) return;
  if (context.classData.teacherId !== context.uid) return void res.status(403).json({ error: 'Class is not owned by the teacher.' });
  const lessonSnapshot = await db.collection('adaptiveLessons').doc(lessonId).get();
  const lesson = normalizeAdaptiveLesson(lessonSnapshot.data(), lessonId);
  if (!lessonSnapshot.exists || !lesson) return void res.status(404).json({ error: 'Lesson not found.' });
  if (lesson.teacherId !== context.uid || lesson.status !== 'published') return void res.status(403).json({ error: 'Lesson is not owned by the teacher or is not published.' });
  const rawTargets = body.targetStudentIds;
  const targetStudentIds = rawTargets === undefined ? undefined : Array.isArray(rawTargets) && rawTargets.every(isSafeDocId) ? [...new Set(rawTargets)] : null;
  if (targetStudentIds === null) return void res.status(400).json({ error: 'Invalid student list.' });
  const id = `${classId}_${lessonId}`;
  const ref = db.collection('adaptiveAssignments').doc(id);
  const current = await ref.get();
  const now = nowIso();
  const assignment = compact({ teacherId: context.uid, classId, lessonId, discoverSeedId: typeof body.discoverSeedId === 'string' ? body.discoverSeedId.trim() : lesson.discoverSeedId, title: typeof body.title === 'string' && body.title.trim() ? body.title.trim() : lesson.title, targetStudentIds: targetStudentIds === undefined ? current.data()?.targetStudentIds : targetStudentIds, isOpen: body.isOpen !== false, createdAt: current.exists ? current.data()?.createdAt : now, updatedAt: now });
  await ref.set({ ...assignment, noticeRevision: current.data()?.isOpen === false && assignment.isOpen ? now : current.data()?.noticeRevision || '' });
  return void res.status(200).json({ assignmentId: id, assignment });
};

export const handleCloseAdaptiveAssignment = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const assignmentId = typeof body.assignmentId === 'string' ? body.assignmentId.trim() : '';
  if (!isSafeDocId(assignmentId)) return void res.status(400).json({ error: 'Invalid assignment code.' });
  const assignmentRef = db.collection('adaptiveAssignments').doc(assignmentId);
  const assignmentSnap = await assignmentRef.get();
  const assignment = assignmentSnap.data() || {};
  if (!assignmentSnap.exists || typeof assignment.classId !== 'string' || !isSafeDocId(assignment.lessonId)) return void res.status(404).json({ error: 'Assignment not found.' });
  const context = await teacherContext(db, { ...body, classId: assignment.classId }, res);
  if (!context) return;
  if (assignment.teacherId !== context.uid) return void res.status(403).json({ error: 'Assignment is not owned by the teacher.' });
  const lesson = normalizeAdaptiveLesson((await db.collection('adaptiveLessons').doc(assignment.lessonId).get()).data(), assignment.lessonId);
  if (!lesson || lesson.teacherId !== context.uid) return void res.status(404).json({ error: 'Lesson not found.' });
  const progress = await db.collection('adaptiveAssignmentProgress').where('assignmentId', '==', assignmentId).get();
  const students: StudentAttempts = {};
  progress.docs.forEach(doc => { const data = doc.data(); if (typeof data.studentId === 'string' && data.attempts && typeof data.attempts === 'object') students[data.studentId] = data.attempts; });
  const artifacts = buildCloseArtifacts(lesson, students, nowIso());
  await assignmentRef.set({ isOpen: false, closeArtifacts: artifacts, updatedAt: artifacts.closedAt }, { merge: true });
  const names: Record<string, string> = {};
  await Promise.all(Object.keys(students).map(async id => { const name = (await context.classRef.collection('students').doc(id).get()).data()?.name; if (typeof name === 'string') names[id] = name; }));
  return void res.status(200).json({ assignmentId, artifacts, names });
};

const safeId = (value: unknown, fallback: string): string => {
  const text = typeof value === 'string' ? value.trim() : '';
  return text && text.length <= 150 && !text.includes('/') ? text : fallback;
};

const identityFromIdToken = async (idToken: unknown): Promise<AuthIdentity | null> => {
  if (typeof idToken !== 'string' || !idToken) return null;
  try {
    const decoded = await getAuth().verifyIdToken(idToken);
    const record = await getAuth().getUser(decoded.uid).catch(() => null);
    return {
      uid: decoded.uid,
      email: normalizeTeacherEmail(decoded.email || record?.email || ''),
      displayName: decoded.name || record?.displayName || undefined,
    };
  } catch {
    return null;
  }
};

export const teacherContext = async (
  db: Db,
  body: Body,
  res: VercelResponse,
  options: { classId?: unknown; manageMembers?: boolean } = {},
): Promise<TeacherClassContext | null> => {
  const identity = await identityFromIdToken(body.idToken);
  if (!identity) {
    res.status(401).json({ error: 'Cần đăng nhập bằng tài khoản giáo viên.' });
    return null;
  }
  const classId = typeof options.classId === 'string'
    ? options.classId.trim()
    : typeof body.classId === 'string' ? body.classId.trim() : '';
  if (!classId || classId.includes('/')) {
    res.status(400).json({ error: 'Thiếu mã lớp hợp lệ.' });
    return null;
  }
  const record = await readClassAccess(db, classId, identity.uid);
  if (!record) {
    res.status(403).json({ error: 'Bạn không thuộc lớp này hoặc lớp không còn tồn tại.' });
    return null;
  }
  if (options.manageMembers && !record.access.canManageMembers) {
    res.status(403).json({ error: 'Chỉ chủ lớp hiện tại hoặc chủ gốc mới quản lý được thành viên.' });
    return null;
  }
  return { uid: identity.uid, classId, classRef: record.ref, classData: record.data, access: record.access };
};

const assignmentFromSnapshot = (id: string, data: FirebaseFirestore.DocumentData): AssignmentDoc => ({
  id,
  ...data,
}) as AssignmentDoc;

const attachTeacherSolutions = async (db: Db, submissions: SubmissionDoc[]): Promise<SubmissionDoc[]> => {
  const ids = [...new Set(submissions.map(submission => submission.assignmentId).filter((value): value is string => typeof value === 'string' && !!value))];
  const assignments = new Map(await Promise.all(ids.map(async id => [id, (await db.collection('assignments').doc(id).get()).data()] as const)));
  return submissions.map(submission => { const assignment = assignments.get(submission.assignmentId || ''); return assignment && assignment.classId === submission.classId && assignment.teacherId === submission.teacherId ? attachAssignmentSolutions(submission, assignment) : submission; });
};

const submissionFromSnapshot = (id: string, data: FirebaseFirestore.DocumentData): SubmissionDoc => {
  const rawStatus = String(data.status || 'submitted');
  const rawGrade = data.grade as FirebaseFirestore.DocumentData | undefined;
  const hasValidGrade = rawGrade && typeof rawGrade.score === 'number' && typeof rawGrade.maxScore === 'number';

  // Normalize legacy status='error' with a valid grade to 'graded' at projection time
  const normalizedStatus = (rawStatus === 'error' && hasValidGrade) ? 'graded' : rawStatus;

  // Teacher sees raw error for debugging; student projection sanitizes this
  // Include error fields based on data presence, not status
  const lastGradingError = hasValidGrade && typeof data.lastGradingError === 'string'
    ? data.lastGradingError
    : undefined;
  // Bài chưa từng có điểm mà chấm hỏng (status error) cũng cần lỗi thô: đó là ca duy nhất không có gì khác để lần ra.
  const lastGradingErrorRaw = (hasValidGrade || normalizedStatus === 'error') && typeof data.lastGradingErrorRaw === 'string'
    ? data.lastGradingErrorRaw
    : undefined;
  // For status error without grade, teacher sees the actual error message
  const errorMessage = normalizedStatus === 'error' && !hasValidGrade && typeof data.errorMessage === 'string'
    ? data.errorMessage
    : undefined;

  const gradeObj = rawGrade ? {
      score: Number(rawGrade.score) || 0,
      maxScore: Number(rawGrade.maxScore) || 0,
      feedback: String(rawGrade.feedback || ''),
      strengths: Array.isArray(rawGrade.strengths) ? rawGrade.strengths.map(String) : [],
      weaknesses: Array.isArray(rawGrade.weaknesses) ? rawGrade.weaknesses.map(String) : [],
      questionResults: Array.isArray(rawGrade.questionResults)
        ? rawGrade.questionResults
          .filter((item: unknown): item is FirebaseFirestore.DocumentData => Boolean(item && typeof item === 'object'))
          .map(item => ({
            questionNumber: String(item.questionNumber || ''),
            status: Number.isFinite(item.score) && ['correct', 'partially_correct', 'incorrect', 'unreadable', 'not_attempted'].includes(String(item.status))
              ? item.status
              : 'unreadable',
            score: Number(item.score) || 0,
            maxScore: Number(item.maxScore) || 0,
            studentAnswer: String(item.studentAnswer || ''),
            // Giáo viên phải thấy đáp án + giải thích của máy ĐÚNG LÚC chưa duyệt — đó là lúc soát.
            // (Ẩn trước khi duyệt là luật của bản chiếu HỌC SINH, xem projectStudentSubmission.)
            expectedAnswer: String(item.expectedAnswer || ''),
            errorType: String(item.errorType || ''),
            explanation: String(item.explanation || ''),
            correction: String(item.correction || ''),
            nextPractice: String(item.nextPractice || ''),
            ...(typeof item.workedSolution === 'string' ? { workedSolution: item.workedSolution } : {}),
            ...(typeof item.workedSolutionVersion === 'string' ? { workedSolutionVersion: item.workedSolutionVersion } : {}),
            ...(item.workedSolutionStatus === 'ready' || item.workedSolutionStatus === 'unavailable' ? { workedSolutionStatus: item.workedSolutionStatus } : {}),
            ...(projectReadingRegions(item, [...(Array.isArray(data.fileUrls) ? data.fileUrls : []), ...(sanitizeClarify(item.clarify)?.photoUrls || [])]).length ? { readingRegions: projectReadingRegions(item, [...(Array.isArray(data.fileUrls) ? data.fileUrls : []), ...(sanitizeClarify(item.clarify)?.photoUrls || [])]) } : {}),
            ...(typeof item.confidence === 'number' ? { confidence: item.confidence } : {}),
            ...(typeof item.ignoredByTeacherInstruction === 'boolean' ? { ignoredByTeacherInstruction: item.ignoredByTeacherInstruction } : {}),
            needsTeacherReview: !Number.isFinite(item.score) || Boolean(item.needsTeacherReview),
            ...(item.photoMarksCleared === true ? { photoMarksCleared: true } : {}),
            ...(projectPhotoMarks(item, [...(Array.isArray(data.fileUrls) ? data.fileUrls : []), ...(sanitizeClarify(item.clarify)?.photoUrls || [])]).length
              ? { photoMarks: projectPhotoMarks(item, [...(Array.isArray(data.fileUrls) ? data.fileUrls : []), ...(sanitizeClarify(item.clarify)?.photoUrls || [])]) } : {}),
            ...(projectPhotoSteps(item, [...(Array.isArray(data.fileUrls) ? data.fileUrls : []), ...(sanitizeClarify(item.clarify)?.photoUrls || [])]).length ? { photoSteps: projectPhotoSteps(item, [...(Array.isArray(data.fileUrls) ? data.fileUrls : []), ...(sanitizeClarify(item.clarify)?.photoUrls || [])]) } : {}),
            ...(item.teacherEdited === true ? { teacherEdited: true } : {}),
            ...(sanitizeClarify(item.clarify) ? { clarify: sanitizeClarify(item.clarify) } : {}),
          }))
        : undefined,
      weakTopics: Array.isArray(rawGrade.weakTopics) ? rawGrade.weakTopics.map(String) : [],
      gradedWithoutAnswerKey: rawGrade.gradedWithoutAnswerKey === true,
      gradedAt: String(rawGrade.gradedAt || ''),
      teacherApproved: rawGrade.teacherApproved === true,
      ...(rawGrade.scoreHidden === true ? { scoreHidden: true } : {}),
      ...(rawGrade.awaitingClarification === true ? { awaitingClarification: true } : {}),
      approvalSource: typeof rawGrade.approvalSource === 'string' ? rawGrade.approvalSource as 'student_ai' | 'teacher' : undefined,
      editedByTeacher: rawGrade.editedByTeacher === true,
      noteForTeacher: typeof rawGrade.noteForTeacher === 'string' ? rawGrade.noteForTeacher : undefined,
      gradingRecovery: rawGrade.gradingRecovery,
      // Bài định kì: khớp/lệch điểm giáo viên — thiếu ở đây thì nhãn "Lệch điểm GV" không bao giờ hiện.
      ...(rawGrade.examCheck && typeof rawGrade.examCheck === 'object' ? { examCheck: rawGrade.examCheck } : {}),
      ...(rawGrade.paperScore && typeof rawGrade.paperScore === 'object' ? { paperScore: rawGrade.paperScore } : {}),
    } : undefined;

  return {
    id,
    teacherId: String(data.teacherId || ''),
    classId: String(data.classId || ''),
    studentId: String(data.studentId || ''),
    assignmentId: typeof data.assignmentId === 'string' ? data.assignmentId : null,
    ...(typeof data.supplementOf === 'string' ? { supplementOf: data.supplementOf } : {}),
    ...(data.feedbackSummary ? { feedbackSummary: { pending: Number(data.feedbackSummary.pending) || 0, replies: Number(data.feedbackSummary.replies) || 0, lastReplyAt: data.feedbackSummary.lastReplyAt } } : {}),
    ...(data.submittedBy ? { submittedBy: data.submittedBy } : {}),
    ...handMarkedProjection(data, true),
    fileUrls: Array.isArray(data.fileUrls) ? data.fileUrls.map(String) : [],
    textContent: typeof data.textContent === 'string' ? data.textContent : undefined,
    attachments: Array.isArray(data.attachments) ? data.attachments : undefined,
    note: String(data.note || ''),
    status: normalizedStatus,
    gradingRunId: data.gradingRunId,
    ...(gradeObj ? { grade: gradeObj } : {}),
    ...(lastGradingError ? { lastGradingError } : {}),
    ...(lastGradingErrorRaw ? { lastGradingErrorRaw } : {}),
    ...(errorMessage ? { errorMessage } : {}),
    ...(typeof data.evidenceSyncError === 'string' && data.evidenceSyncError ? { evidenceSyncError: data.evidenceSyncError } : {}),
    ...(typeof data.examCode === 'string' && data.examCode ? { examCode: data.examCode } : {}),
    ...(data.examCodeSource === 'ai' || data.examCodeSource === 'omr' || data.examCodeSource === 'teacher' || data.examCodeSource === 'student' ? { examCodeSource: data.examCodeSource } : {}),
    createdAt: String(data.createdAt || ''),
    updatedAt: String(data.updatedAt || ''),
  } as SubmissionDoc;
};

const onlineSubmissionStatus = (value: unknown): SubmissionDoc['status'] | null => {
  if (value === 'in_progress') return 'grading';
  if (value === 'submitted' || value === 'graded' || value === 'error') return value;
  return null;
};

/**
 * Chuẩn hoá một attempt online về cùng hợp đồng với bài nộp ảnh.
 * Không đưa answers thô vào hồ sơ học sinh; màn hình chấm online vẫn đọc attempt
 * qua endpoint riêng có kiểm quyền theo lớp/đề.
 */
const onlineSubmissionFromSnapshot = (
  id: string,
  data: FirebaseFirestore.DocumentData,
  assignment: AssignmentDoc,
): SubmissionDoc | null => {
  const studentId = typeof data.studentId === 'string' ? data.studentId.trim() : '';
  const assignmentId = typeof data.assignmentId === 'string' ? data.assignmentId.trim() : '';
  const examId = typeof data.examId === 'string' ? data.examId.trim() : '';
  const status = onlineSubmissionStatus(data.status);
  if (!studentId || !assignmentId || assignmentId !== assignment.id || !examId || examId !== assignment.examId || !status) return null;

  const grade = data.grade && typeof data.grade === 'object' && !Array.isArray(data.grade) ? data.grade : undefined;
  const createdAt = [data.submittedAt, data.startedAt, data.updatedAt, data.createdAt]
    .find(value => typeof value === 'string' && value.trim()) || '';
  const updatedAt = [data.updatedAt, data.submittedAt, data.startedAt, data.createdAt]
    .find(value => typeof value === 'string' && value.trim()) || createdAt;

  return compact({
    id,
    teacherId: String(assignment.teacherId || ''),
    classId: String(assignment.classId || ''),
    studentId,
    assignmentId,
    fileUrls: [],
    note: '',
    status,
    grade,
    createdAt,
    updatedAt,
  }) as SubmissionDoc;
};

const studentFromSnapshot = (id: string, data: FirebaseFirestore.DocumentData, classId: string): StudentDoc => ({
  id,
  classId,
  ...data,
}) as StudentDoc;

const classOwnerId = (data: FirebaseFirestore.DocumentData): string =>
  typeof data.ownerId === 'string' && data.ownerId.trim() ? data.ownerId.trim() : String(data.teacherId || '');

const classTeacherIds = (data: FirebaseFirestore.DocumentData): string[] => [...new Set([
  ...(Array.isArray(data.teacherIds) ? data.teacherIds.filter((id: unknown): id is string => typeof id === 'string') : []),
  typeof data.teacherId === 'string' ? data.teacherId : '',
  classOwnerId(data),
].filter(Boolean))];

export const teacherAssignmentProjection = (id: string, data: FirebaseFirestore.DocumentData): AssignmentDoc => {
  const allowed = compact({
    id,
    teacherId: data.teacherId,
    classId: data.classId,
    title: data.title,
    description: data.description,
    type: data.type,
    examId: data.examId,
    dueAt: data.dueAt,
    maxScore: data.maxScore,
    answerKey: data.answerKey,
    rubric: data.rubric,
    attachments: data.attachments,
    sourceText: data.sourceText,
    // Báo cáo theo câu đọc thẳng danh mục này; thiếu nó là quay lại cảnh OCR trong trình duyệt.
    questionCatalog: data.questionCatalog,
    rubricQuestions: data.rubricQuestions,
    // Nhãn năng lực + cờ đã duyệt — nền cho hồ sơ năng lực; thiếu là hồ sơ luôn trống.
    competencyTags: data.competencyTags,
    competencyTagsApproved: data.competencyTagsApproved,
    competencyRubricApproved: data.competencyRubricApproved,
    competencyRubricVersion: data.competencyRubricVersion,
    sourceImageUrls: data.sourceImageUrls,
    gradingInstructions: data.gradingInstructions,
    answerKeyImageUrls: data.answerKeyImageUrls,
    answerKeyByAi: data.answerKeyByAi,
    teacherNote: data.teacherNote,
    hasAnswerKey: data.hasAnswerKey,
    isOpen: data.isOpen,
    submissionLocked: data.submissionLocked === true,
    lockedAt: data.lockedAt, lockedBy: data.lockedBy,
    workedSolutions: data.workedSolutions, workedSolutionsByExamCode: data.workedSolutionsByExamCode,
    questionCatalogByExamCode: data.questionCatalogByExamCode,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
    createdBy: data.createdBy,
    updatedBy: data.updatedBy,
    purpose: data.purpose,
    deliveryMode: data.deliveryMode,
    skillIds: data.skillIds,
    sourceReportId: data.sourceReportId,
    gradingPolicy: data.gradingPolicy,
    contentVersion: data.contentVersion,
    exportBundle: data.exportBundle,
    targetStudentIds: data.targetStudentIds,
    // Bài kiểm tra định kì: thiếu ở đây thì giáo viên mở lại bài sẽ thấy như BTVN thường, mất các mã đề.
    periodicTest: data.periodicTest,
    examVariants: data.examVariants,
  });
  return allowed as AssignmentDoc;
};

export const handleListAccessibleClasses = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const identity = await identityFromIdToken(body.idToken);
  if (!identity) return void res.status(401).json({ error: 'Cần đăng nhập bằng tài khoản giáo viên.' });

  const owned = await db.collection('classes').where('teacherId', '==', identity.uid).get();
  const memberships = await db.collection('classMembers').where('uid', '==', identity.uid).get();
  const ids = new Set<string>(owned.docs.map(document => document.id));
  for (const document of memberships.docs) {
    const data = document.data() || {};
    if (data.status === 'active' && typeof data.classId === 'string') ids.add(data.classId);
  }

  const classes = (await Promise.all([...ids].map(async classId => {
    const context = await readClassAccess(db, classId, identity.uid);
    if (!context) return null;
    const [students, assignments] = await Promise.all([
      context.ref.collection('students').get(),
      db.collection('assignments').where('classId', '==', classId).get(),
    ]);
    return {
      id: classId,
      ...context.data,
      students: students.docs.map(document => studentFromSnapshot(document.id, document.data() || {}, classId)),
      assignments: assignments.docs.map(document => teacherAssignmentProjection(document.id, document.data() || {})),
      access: {
        role: context.access.role,
        isOwner: context.access.isOwner,
        isOriginalOwner: context.access.isOriginalOwner,
      },
    };
  }))).filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((left, right) => String((left as Record<string, unknown>).name || '')
      .localeCompare(String((right as Record<string, unknown>).name || ''), 'vi'));

  return void res.status(200).json({ classes });
};

export const handleGetAccessibleClass = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const context = await teacherContext(db, body, res);
  if (!context) return;
  return void res.status(200).json({ class: { id: context.classId, ...context.classData } });
};

export const handleTeacherAssignments = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const context = await teacherContext(db, body, res);
  if (!context) return;
  const snapshot = await db.collection('assignments').where('classId', '==', context.classId).get();
  const assignments = snapshot.docs
    .map(document => teacherAssignmentProjection(document.id, document.data() || {}))
    .filter(assignment => assignment.teacherId === context.classData.teacherId)
    .sort((left, right) => String(right.createdAt || '').localeCompare(String(left.createdAt || '')));
  if (body.includeLoDrafts === true) {
    const grade = asCompetencyGrade(context.classData.grade);
    return void res.status(200).json({ assignments: assignments.map(a => withHkiDraft(a, grade)) });
  }
  return void res.status(200).json({ assignments });
};

const examContext = async (db: Db, body: Body, res: VercelResponse): Promise<{
  context: TeacherClassContext;
  examRef: FirebaseFirestore.DocumentReference;
  exam: FirebaseFirestore.DocumentData;
} | null> => {
  const examId = typeof body.examId === 'string' ? body.examId.trim() : '';
  if (!examId || examId.includes('/')) {
    res.status(400).json({ error: 'Thiếu mã đề hợp lệ.' });
    return null;
  }
  const context = await teacherContext(db, body, res);
  if (!context) return null;
  const examRef = db.collection('exams').doc(examId);
  const snapshot = await examRef.get();
  if (!snapshot.exists) {
    res.status(404).json({ error: 'Không tìm thấy đề thi.' });
    return null;
  }
  const exam = snapshot.data() || {};
  if (exam.teacherId !== context.classData.teacherId) {
    res.status(403).json({ error: 'Đề thi không thuộc không gian dữ liệu của lớp này.' });
    return null;
  }
  return { context, examRef, exam };
};

export const handleTeacherExams = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const context = await teacherContext(db, body, res);
  if (!context) return;
  const snapshot = await db.collection('exams').where('teacherId', '==', context.classData.teacherId).get();
  const exams = snapshot.docs
    .map(document => ({ id: document.id, ...(document.data() || {}) }))
    .sort((left, right) => String((right as Record<string, unknown>).createdAt || '')
      .localeCompare(String((left as Record<string, unknown>).createdAt || '')));
  return void res.status(200).json({ exams });
};

export const handleTeacherExam = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const found = await examContext(db, body, res);
  if (!found) return;
  return void res.status(200).json({ exam: { id: found.examRef.id, ...found.exam } });
};

const normalizePersonName = (value: unknown): string => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim()
  .replace(/\s+/g, ' ')
  .toLocaleLowerCase('vi-VN');

export const handleTeacherExamSubmissions = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const found = await examContext(db, body, res);
  if (!found) return;
  const rosterSnapshot = await found.context.classRef.collection('students').get();
  const roster = rosterSnapshot.docs.map(document => ({
    id: document.id,
    name: normalizePersonName(document.data()?.name),
  }));
  const byId = new Map(roster.map(student => [student.id, student]));
  const byName = new Map<string, typeof roster>();
  for (const student of roster) byName.set(student.name, [...(byName.get(student.name) || []), student]);
  const classNames = new Set([
    found.context.classData.name,
    ...(Array.isArray(found.context.classData.previousNames) ? found.context.classData.previousNames : []),
  ].map(normalizePersonName).filter(Boolean));
  const submissionsSnapshot = await db.collection('examSubmissions').where('examId', '==', found.examRef.id).get();
  const submissions = submissionsSnapshot.docs
    .map(document => ({ id: document.id, ...(document.data() || {}) }) as Record<string, unknown>)
    .filter(submission => {
      const studentId = typeof submission.studentId === 'string' ? submission.studentId : '';
      if (studentId) {
        const student = byId.get(studentId);
        return Boolean(student) && (!submission.studentName || normalizePersonName(submission.studentName) === student?.name);
      }
      const matches = byName.get(normalizePersonName(submission.studentName));
      const submittedClass = normalizePersonName(submission.studentClass);
      return matches?.length === 1 && (!submittedClass || classNames.has(submittedClass));
    });
  submissions.sort((left, right) => String(right.submittedAt || right.startedAt || '').localeCompare(String(left.submittedAt || left.startedAt || '')));
  return void res.status(200).json({ submissions });
};

/**
 * Bài giao + bài nộp (cả bài online) của MỘT học sinh trong MỘT lớp, không cần phiên giáo viên.
 * Dùng cho cổng phụ huynh (đã kiểm PIN) dựng báo cáo tự chọn khoảng ngày — cùng quy tắc lọc như nhánh
 * `teacherSubmissions` theo học sinh: chỉ bản ghi đúng lớp và đúng giáo viên chủ lớp.
 */
export const loadStudentRecordsForClass = async (
  db: Db,
  classId: string,
  classData: FirebaseFirestore.DocumentData,
  studentId: string,
): Promise<{ assignments: AssignmentDoc[]; submissions: SubmissionDoc[] }> => {
  const teacherId = String(classData.teacherId || '');
  const assignmentSnapshot = await db.collection('assignments').where('classId', '==', classId).get();
  const assignments = assignmentSnapshot.docs
    .map(document => teacherAssignmentProjection(document.id, document.data() || {}))
    .filter(assignment => assignment.teacherId === teacherId);

  const submissionSnapshot = await db.collection('submissions').where('studentId', '==', studentId).get();
  const submissions = submissionSnapshot.docs
    .map(document => submissionFromSnapshot(document.id, document.data() || {}))
    .filter(submission => submission.classId === classId && submission.teacherId === teacherId);

  const examAssignments = new Map<string, AssignmentDoc>();
  for (const document of assignmentSnapshot.docs) {
    const assignment = assignmentFromSnapshot(document.id, document.data() || {});
    if (assignment.type === 'exam' && assignment.teacherId === teacherId) examAssignments.set(assignment.id, assignment);
  }
  const onlineSnapshot = await db.collection('examSubmissions').where('studentId', '==', studentId).get();
  for (const document of onlineSnapshot.docs) {
    const data = document.data() || {};
    const assignment = examAssignments.get(typeof data.assignmentId === 'string' ? data.assignmentId.trim() : '');
    if (!assignment || assignment.classId !== classId || data.classId !== classId) continue;
    const online = onlineSubmissionFromSnapshot(document.id, data, assignment);
    if (online && online.studentId === studentId) submissions.push(online);
  }
  submissions.sort((left, right) => String(right.createdAt || '').localeCompare(String(left.createdAt || '')));
  return { assignments, submissions };
};

export const handleTeacherSubmissions = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  let classId = typeof body.classId === 'string' ? body.classId.trim() : '';
  const assignmentId = typeof body.assignmentId === 'string' ? body.assignmentId.trim() : '';
  const studentId = typeof body.studentId === 'string' ? body.studentId.trim() : '';
  if (!classId && assignmentId) {
    const assignmentSnapshot = await db.collection('assignments').doc(assignmentId).get();
    classId = typeof assignmentSnapshot.data()?.classId === 'string' ? assignmentSnapshot.data()?.classId : '';
  }
  if (studentId) {
    const identity = await identityFromIdToken(body.idToken);
    if (!identity) return void res.status(401).json({ error: 'Cần đăng nhập bằng tài khoản giáo viên.' });
    const studentClassId = classId;
    const snapshot = await db.collection('submissions').where('studentId', '==', studentId).get();
    const submissions: SubmissionDoc[] = [];
    const accessByClass = new Map<string, Awaited<ReturnType<typeof readClassAccess>>>();
    const readAccess = async (candidateClassId: string) => {
      if (!candidateClassId) return null;
      if (!accessByClass.has(candidateClassId)) accessByClass.set(candidateClassId, await readClassAccess(db, candidateClassId, identity.uid));
      return accessByClass.get(candidateClassId) || null;
    };
    if (studentClassId) {
      const context = await teacherContext(db, { ...body, classId: studentClassId }, res);
      if (!context) return;
      accessByClass.set(studentClassId, {
        ref: context.classRef,
        data: context.classData,
        access: context.access,
      });
    }
    for (const document of snapshot.docs) {
      const submission = submissionFromSnapshot(document.id, document.data() || {});
      if (studentClassId && submission.classId !== studentClassId) continue;
      if (assignmentId && submission.assignmentId !== assignmentId) continue;
      const context = await readAccess(String(submission.classId || ''));
      if (context && submission.teacherId === context.data.teacherId) submissions.push(submission);
    }

    // Hồ sơ học sinh dùng chung một hợp đồng với bài nộp ảnh. Bài online được
    // ghép qua bài giao đã xác thực; không nhận attempt chỉ vì biết studentId.
    const onlineSnapshot = await db.collection('examSubmissions').where('studentId', '==', studentId).get();
    const onlineClassIds = studentClassId
      ? [studentClassId]
      : [...new Set(onlineSnapshot.docs
        .map(document => document.data() || {})
        .map(data => typeof data.classId === 'string' ? data.classId.trim() : '')
        .filter(Boolean))];
    const assignmentsById = new Map<string, AssignmentDoc>();
    for (const candidateClassId of onlineClassIds) {
      const context = await readAccess(candidateClassId);
      if (!context) continue;
      const assignmentSnapshot = await db.collection('assignments').where('classId', '==', candidateClassId).get();
      for (const document of assignmentSnapshot.docs) {
        const assignment = assignmentFromSnapshot(document.id, document.data() || {});
        if (assignment.type === 'exam' && assignment.teacherId === context.data.teacherId) assignmentsById.set(assignment.id, assignment);
      }
    }
    for (const document of onlineSnapshot.docs) {
      const data = document.data() || {};
      const candidateClassId = typeof data.classId === 'string' ? data.classId.trim() : '';
      const candidateAssignmentId = typeof data.assignmentId === 'string' ? data.assignmentId.trim() : '';
      if (studentClassId && candidateClassId !== studentClassId) continue;
      if (assignmentId && candidateAssignmentId !== assignmentId) continue;
      const assignment = assignmentsById.get(candidateAssignmentId);
      const context = await readAccess(candidateClassId);
      if (!context || !assignment || assignment.classId !== candidateClassId || assignment.teacherId !== context.data.teacherId) continue;
      const onlineSubmission = onlineSubmissionFromSnapshot(document.id, data, assignment);
      if (onlineSubmission && onlineSubmission.studentId === studentId) submissions.push(onlineSubmission);
    }
    submissions.sort((left, right) => String(right.createdAt || '').localeCompare(String(left.createdAt || '')));
    return void res.status(200).json({ submissions: await attachTeacherSolutions(db, submissions) });
  }
  const context = await teacherContext(db, { ...body, classId }, res);
  if (!context) return;
  const [snapshot, onlineSnapshot, assignmentSnapshot] = await Promise.all([
    db.collection('submissions').where('classId', '==', context.classId).get(),
    db.collection('examSubmissions').where('classId', '==', context.classId).get(),
    db.collection('assignments').where('classId', '==', context.classId).get(),
  ]);
  const examAssignments = new Map<string, AssignmentDoc>();
  for (const document of assignmentSnapshot.docs) {
    const assignment = assignmentFromSnapshot(document.id, document.data() || {});
    if (assignment.type === 'exam' && assignment.teacherId === context.classData.teacherId) examAssignments.set(assignment.id, assignment);
  }
  const legacySubmissions = snapshot.docs
    .map(document => submissionFromSnapshot(document.id, document.data() || {}))
    .filter(submission => submission.teacherId === context.classData.teacherId)
    .filter(submission => !assignmentId || submission.assignmentId === assignmentId);
  const onlineSubmissions = onlineSnapshot.docs
    .map(document => {
      const data = document.data() || {};
      const assignment = typeof data.assignmentId === 'string' ? examAssignments.get(data.assignmentId.trim()) : undefined;
      return assignment ? onlineSubmissionFromSnapshot(document.id, data, assignment) : null;
    })
    .filter((submission): submission is SubmissionDoc => submission !== null)
    .filter(submission => !assignmentId || submission.assignmentId === assignmentId);
  if (body.summaryOnly === true) {
    return void res.status(200).json({
      submissions: [...legacySubmissions, ...onlineSubmissions].map(({ assignmentId: id, studentId: student }) => ({ assignmentId: id, studentId: student })),
    });
  }
  const submissions = [...legacySubmissions, ...onlineSubmissions]
    .sort((left, right) => String(right.createdAt || '').localeCompare(String(left.createdAt || '')));
  return void res.status(200).json({ submissions: await attachTeacherSolutions(db, submissions) });
};

export const handleTeacherRoster = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const context = await teacherContext(db, body, res);
  if (!context) return;
  const snapshot = await context.classRef.collection('students').get();
  const students = snapshot.docs
    .map(document => ({ studentId: document.id, name: String(document.data()?.name || '') }))
    .filter(student => student.name)
    .sort((left, right) => left.name.localeCompare(right.name, 'vi'));
  return void res.status(200).json({ students });
};

export const handleCreateAssignment = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const raw = body.assignment;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return void res.status(400).json({ error: 'Thiếu dữ liệu bài giao.' });
  const input = raw as Body;
  const context = await teacherContext(db, { ...body, classId: input.classId }, res);
  if (!context) return;
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (!title) return void res.status(422).json({ error: 'Tên bài giao không được để trống.' });
  const id = safeId(input.id, `asg_${Date.now()}_${Math.random().toString(16).slice(2)}`);
  const now = nowIso();
  // Bài kiểm tra định kì: chỉ nhận mã đề hợp lệ, mã nào cũng phải có đáp án (thiếu là cả lớp mã đó bị chấm mò).
  const periodic = input.periodicTest && typeof input.periodicTest === 'object' && !Array.isArray(input.periodicTest);
  const examVariants = periodic ? sanitizeExamVariants(input.examVariants) : [];
  if (periodic) {
    if (examVariants.length === 0) return void res.status(422).json({ error: 'Bài kiểm tra định kì cần ít nhất một mã đề có đáp án.' });
    const missing = examVariants.filter(variant => !variant.answerKey).map(variant => variant.code);
    if (missing.length > 0) return void res.status(422).json({ error: `Mã ${missing.join(', ')} chưa có đáp án.` });
  }
  const sheetLabel = periodic && typeof (input.periodicTest as Body).sheetLabel === 'string'
    ? String((input.periodicTest as Body).sheetLabel).normalize('NFC').replace(/\s+/gu, ' ').trim().slice(0, 80)
    : '';
  const grade = asCompetencyGrade(context.classData.grade);
  const annotated = (source: unknown) => {
    if (!grade || typeof source !== 'string' || !/\b(?:LO_|T1[012]\.)/.test(source)) return [];
    const rows = numberedQuestions(source).map(row => annotatedQuestion(grade, row.questionNumber, row.content));
    return rows.some(row => row.competencyLinks?.length) ? rows : [];
  };
  const questionCatalog = !periodic ? annotated(input.sourceText) : [];
  const byCode = Object.fromEntries(examVariants.map(variant => [variant.code, annotated(variant.sourceText)] as const)
    .filter(([, rows]) => rows.length));
  const assignment = compact({
    ...input,
    ...(questionCatalog.length ? { questionCatalog, competencyRubricApproved: false } : {}),
    ...(Object.keys(byCode).length ? { questionCatalogByExamCode: byCode, competencyRubricApproved: false } : {}),
    periodicTest: periodic ? (sheetLabel ? { sheetLabel } : {}) : undefined,
    examVariants: periodic ? examVariants : undefined,
    id,
    teacherId: String(context.classData.teacherId || context.uid),
    classId: context.classId,
    title,
    description: typeof input.description === 'string' ? input.description : '',
    type: 'upload',
    isOpen: input.isOpen !== false,
    createdAt: typeof input.createdAt === 'string' ? input.createdAt : now,
    updatedAt: now,
    createdBy: context.uid,
    updatedBy: context.uid,
  });
  await db.collection('assignments').doc(id).set(assignment);
  await notifyHomeworkSheet(db, context.classId);
  return void res.status(200).json({ assignment });
};

/** Tạo projection bài giao cho đề online, không sao chép đáp án vào assignment. */
export const handleCreateExamAssignment = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const context = await teacherContext(db, body, res);
  if (!context) return;
  const examId = typeof body.examId === 'string' ? body.examId.trim() : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (!examId || examId.includes('/') || !title) return void res.status(422).json({ error: 'Thiếu mã đề hoặc tên bài giao.' });
  const examRef = db.collection('exams').doc(examId);
  const examSnapshot = await examRef.get();
  if (!examSnapshot.exists) return void res.status(404).json({ error: 'Không tìm thấy đề thi.' });
  const exam = examSnapshot.data() || {};
  if (exam.teacherId !== context.classData.teacherId) return void res.status(403).json({ error: 'Đề thi không thuộc lớp này.' });

  const existing = await db.collection('assignments').where('classId', '==', context.classId).get();
  const current = existing.docs.find(document => document.data()?.type === 'exam' && document.data()?.examId === examId);
  const now = nowIso();
  const id = current?.id || `exam_${encodeURIComponent(context.classId)}_${encodeURIComponent(examId)}`;
  const grade = asCompetencyGrade(context.classData.grade);
  const rows = grade ? onlineCatalog(grade, exam.questions) : [];
  const previous = current?.data();
  const sameQuestions = rows.length === previous?.questionCatalog?.length
    && rows.every((row, index) => row.content === previous?.questionCatalog[index].content
      && row.questionNumber === previous?.questionCatalog[index].questionNumber);
  const assignment = compact({
    id,
    ...(rows.length ? {
      questionCatalog: sameQuestions ? previous?.questionCatalog : rows,
      competencyRubricApproved: sameQuestions && previous?.competencyRubricApproved === true,
      competencyRubricVersion: sameQuestions ? previous?.competencyRubricVersion : undefined,
      competencyTags: previous?.competencyTags, competencyTagsApproved: previous?.competencyTagsApproved,
    } : {}),
    teacherId: String(context.classData.teacherId || context.uid),
    classId: context.classId,
    title,
    description: '',
    type: 'exam',
    examId,
    dueAt: typeof body.dueAt === 'string' ? body.dueAt : undefined,
    maxScore: typeof body.maxScore === 'number' && Number.isFinite(body.maxScore) ? body.maxScore : exam.maxScore,
    isOpen: body.isOpen !== false,
    createdAt: current?.data()?.createdAt || now,
    updatedAt: now,
    createdBy: current?.data()?.createdBy || context.uid,
    updatedBy: context.uid,
  });
  await db.collection('assignments').doc(id).set(assignment);
  await notifyHomeworkSheet(db, context.classId);
  return void res.status(200).json({ assignment });
};

const SUPPORT_PURPOSES = new Set<ActivityPurpose>(['practice', 'remediation', 'assignment', 'assessment']);
const SUPPORT_QUESTION_TYPES = new Set<QuestionType>(['multiple_choice', 'true_false', 'short_answer', 'essay']);

const supportText = (value: unknown, maxLength: number): string => {
  const text = typeof value === 'string' ? value.trim() : '';
  return text.length <= maxLength ? text : text.slice(0, maxLength).trim();
};

const supportQuestion = (value: unknown, index: number): ExamQuestion | null => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const input = value as Body;
  const type = input.type;
  if (typeof type !== 'string' || !SUPPORT_QUESTION_TYPES.has(type as QuestionType)) return null;
  const content = supportText(input.content, 12_000);
  const points = typeof input.points === 'number' && Number.isFinite(input.points) ? input.points : NaN;
  if (!content || !Number.isFinite(points) || points <= 0 || points > 100) return null;
  const id = safeId(input.id, `support-q-${index + 1}`);
  const options = Array.isArray(input.options)
    ? input.options.map(option => supportText(option, 2_000)).slice(0, 8)
    : undefined;
  const correctAnswer = supportText(input.correctAnswer, 2_000);
  const explanation = supportText(input.explanation, 4_000);
  return {
    id,
    type: type as QuestionType,
    content,
    ...(options && options.length > 0 ? { options } : {}),
    ...(correctAnswer ? { correctAnswer } : {}),
    ...(explanation ? { explanation } : {}),
    points,
  };
};

const normalizeSupportPurpose = (value: unknown): ActivityPurpose =>
  typeof value === 'string' && SUPPORT_PURPOSES.has(value as ActivityPurpose)
    ? value as ActivityPurpose
    : 'remediation';

const createSupportExamCode = (): string => `SP${Date.now().toString(36).toUpperCase().slice(-6)}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

/** Tạo đề hỗ trợ và bản ghi bài giao từ đúng payload giáo viên đã duyệt. */
export const handleCreateSupportActivity = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const context = await teacherContext(db, body, res);
  if (!context) return;

  const sourceReportId = supportText(body.sourceReportId, 150);
  const title = supportText(body.title, 200);
  const objective = supportText(body.objective, 12_000);
  const questions = Array.isArray(body.questions)
    ? body.questions.map(supportQuestion).filter((question): question is ExamQuestion => question !== null)
    : [];
  if (!sourceReportId || !title || !objective || questions.length === 0 || questions.length > 40) {
    return void res.status(422).json({ error: 'Hoạt động hỗ trợ thiếu nguồn báo cáo, mục tiêu hoặc câu hỏi hợp lệ.' });
  }
  if (new Set(questions.map(question => question.id)).size !== questions.length) {
    return void res.status(422).json({ error: 'Các câu hỏi hỗ trợ không được trùng mã.' });
  }

  const rosterSnapshot = await context.classRef.collection('students').get();
  const rosterIds = new Set(rosterSnapshot.docs.map(document => document.id));
  const requestedTargets = Array.isArray(body.targetStudentIds)
    ? [...new Set(body.targetStudentIds.filter((value): value is string => typeof value === 'string').map(value => value.trim()).filter(Boolean))]
    : [];
  if (requestedTargets.some(studentId => !rosterIds.has(studentId))) {
    return void res.status(422).json({ error: 'Nhóm học sinh hỗ trợ có em không thuộc lớp này.' });
  }

  const purpose = normalizeSupportPurpose(body.purpose);
  const durationMinutes = typeof body.durationMinutes === 'number' && Number.isFinite(body.durationMinutes)
    ? Math.min(180, Math.max(5, Math.round(body.durationMinutes)))
    : 20;
  const skillIds = Array.isArray(body.skillIds)
    ? [...new Set(body.skillIds.filter((value): value is string => typeof value === 'string').map(value => supportText(value, 120)).filter(Boolean))].slice(0, 30)
    : [];
  const gradingPolicy: GradingPolicy = questions.some(question => question.type === 'essay') ? 'teacher_review' : 'automatic';
  const now = nowIso();
  const examId = safeId(body.examId, `support_exam_${Date.now()}_${Math.random().toString(16).slice(2)}`);
  const assignmentId = safeId(body.assignmentId, `support_assignment_${Date.now()}_${Math.random().toString(16).slice(2)}`);
  const teacherName = identityFromIdToken(body.idToken).then(identity => identity?.displayName || identity?.email || context.uid);
  const resolvedTeacherName = await teacherName;
  const examBase: Exam = {
    id: examId,
    code: createSupportExamCode(),
    title,
    subjectId: supportText(context.classData.track, 100) || 'support',
    subjectName: supportText(context.classData.track, 100) || undefined,
    grade: supportText(context.classData.grade, 20) || undefined,
    teacherId: String(context.classData.teacherId || context.uid),
    teacherName: resolvedTeacherName,
    questions,
    durationMinutes,
    maxScore: questions.reduce((sum, question) => sum + question.points, 0),
    isActive: true,
    allowReview: true,
    shuffleQuestions: false,
    createdAt: now,
    updatedAt: now,
    purpose,
    sourceReportId,
    ...(skillIds.length > 0 ? { skillIds } : {}),
    isImmutableAfterPublish: true,
  };
  const snapshot = buildExamContentSnapshot(examBase);
  const exam: Exam = {
    ...examBase,
    contentVersion: snapshot.contentVersion,
    exportBundle: {
      status: 'pending',
      contentVersion: snapshot.contentVersion,
      contentHash: snapshot.contentHash,
    },
  };
  const assignment = compact({
    id: assignmentId,
    teacherId: String(context.classData.teacherId || context.uid),
    classId: context.classId,
    title,
    description: objective,
    type: 'exam',
    examId,
    dueAt: typeof body.dueAt === 'string' ? body.dueAt : undefined,
    maxScore: exam.maxScore,
    isOpen: body.isOpen !== false,
    createdAt: now,
    updatedAt: now,
    createdBy: context.uid,
    updatedBy: context.uid,
    purpose,
    deliveryMode: 'online',
    sourceReportId,
    gradingPolicy,
    contentVersion: snapshot.contentVersion,
    exportBundle: exam.exportBundle,
    ...(skillIds.length > 0 ? { skillIds } : {}),
    ...(requestedTargets.length > 0 ? { targetStudentIds: requestedTargets } : {}),
  });

  await db.runTransaction(async transaction => {
    transaction.set(db.collection('exams').doc(examId), exam);
    transaction.set(db.collection('assignments').doc(assignmentId), assignment);
  });
  await notifyHomeworkSheet(db, context.classId);
  return void res.status(200).json({ exam, assignment });
};

const assignmentContext = async (db: Db, body: Body, res: VercelResponse): Promise<{
  context: TeacherClassContext;
  assignmentRef: FirebaseFirestore.DocumentReference;
  assignment: FirebaseFirestore.DocumentData;
} | null> => {
  const assignmentId = typeof body.assignmentId === 'string' ? body.assignmentId.trim() : '';
  if (!assignmentId || assignmentId.includes('/')) {
    res.status(400).json({ error: 'Thiếu mã bài giao hợp lệ.' });
    return null;
  }
  const assignmentRef = db.collection('assignments').doc(assignmentId);
  const snapshot = await assignmentRef.get();
  if (!snapshot.exists) {
    res.status(404).json({ error: 'Bài giao không còn tồn tại.' });
    return null;
  }
  const assignment = snapshot.data() || {};
  const context = await teacherContext(db, { ...body, classId: assignment.classId }, res);
  if (!context) return null;
  if (assignment.teacherId !== context.classData.teacherId || assignment.classId !== context.classId) {
    res.status(403).json({ error: 'Bài giao không thuộc lớp được cấp quyền.' });
    return null;
  }
  return { context, assignmentRef, assignment };
};

export const handleUpdateAssignment = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const found = await assignmentContext(db, body, res);
  if (!found) return;
  const action = String(body.action || '');
  const patch: Body = { updatedAt: nowIso(), updatedBy: found.context.uid };
  if (action === 'renameAssignment') {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) return void res.status(422).json({ error: 'Tên bài giao không được để trống.' });
    patch.title = title;
  } else if (action === 'updateAssignmentContent') {
    const raw = body.patch;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return void res.status(422).json({ error: 'Nội dung cập nhật không hợp lệ.' });
    for (const key of ['answerKey', 'rubric', 'gradingInstructions', 'sourceText', 'teacherNote']) {
      if (typeof (raw as Body)[key] === 'string') patch[key] = (raw as Body)[key];
    }
    if (typeof patch.sourceText === 'string' && patch.sourceText.trim() !== String(found.assignment.sourceText || '').trim()
      && (found.assignment.questionCatalog?.length || found.assignment.rubricQuestions?.length)) {
      patch.competencyRubricApproved = false;
      patch.competencyRubricVersion = 'review-source';
    }
    // Sửa/thêm MÃ ĐỀ + ĐÁP ÁN của bài kiểm tra định kì (thầy cô sửa sau khi đã giao).
    if (Array.isArray((raw as Body).examVariants)) {
      if (!found.assignment.periodicTest) return void res.status(422).json({ error: 'Chỉ bài kiểm tra định kì mới có mã đề.' });
      const variants = sanitizeExamVariants((raw as Body).examVariants);
      if (variants.length === 0) return void res.status(422).json({ error: 'Bài kiểm tra định kì cần ít nhất một mã đề có đáp án.' });
      const thieuDapAn = variants.filter(variant => !variant.answerKey.trim()).map(variant => variant.code);
      if (thieuDapAn.length) return void res.status(422).json({ error: `Mã đề ${thieuDapAn.join(', ')} chưa có đáp án.` });
      patch.examVariants = variants;
      // Sửa riêng đáp án không làm mất nhãn. Đổi đề cần soát lại trước khi tính điểm LO.
      const previous = sanitizeExamVariants(found.assignment.examVariants);
      if (variants.some(variant => found.assignment.questionCatalogByExamCode?.[variant.code]?.length
        && !previous.some(old => old.code === variant.code && old.sourceText === variant.sourceText))) {
        patch.competencyRubricApproved = false;
        patch.competencyRubricVersion = 'review-source';
      }
    }
  } else if (action === 'updateAssignmentDeadline') {
    if (body.dueAt !== null && typeof body.dueAt !== 'string') return void res.status(422).json({ error: 'Hạn nộp không hợp lệ.' });
    patch.dueAt = body.dueAt || null;
  } else if (action === 'setAssignmentOpen') {
    if (typeof body.isOpen !== 'boolean') return void res.status(422).json({ error: 'Trạng thái bài giao không hợp lệ.' });
    patch.isOpen = body.isOpen;
    if (found.assignment.isOpen === false && body.isOpen) patch.noticeRevision = patch.updatedAt;
  } else {
    return void res.status(400).json({ error: 'Thao tác bài giao không hợp lệ.' });
  }
  await found.assignmentRef.update(patch);
  await notifyHomeworkSheet(db, found.context.classId);
  return void res.status(200).json({ updated: true, assignmentId: found.assignmentRef.id });
};

const exportUrl = (value: unknown): string => {
  const url = typeof value === 'string' ? value.trim() : '';
  return /^https:\/\//iu.test(url) && url.length <= 2_000 ? url : '';
};

export const handleUpdateActivityExportBundle = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const found = await assignmentContext(db, body, res);
  if (!found) return;
  const examId = typeof body.examId === 'string' ? body.examId.trim() : '';
  const rawBundle = body.bundle;
  if (!examId || examId.includes('/') || !rawBundle || typeof rawBundle !== 'object' || Array.isArray(rawBundle)) {
    return void res.status(422).json({ error: 'Thiếu mã đề hoặc gói backup hợp lệ.' });
  }
  if (found.assignment.examId !== examId) return void res.status(409).json({ error: 'Bài giao không còn trỏ tới đề này.' });
  const examRef = db.collection('exams').doc(examId);
  const examSnapshot = await examRef.get();
  if (!examSnapshot.exists) return void res.status(404).json({ error: 'Không tìm thấy đề của hoạt động.' });
  const exam = { id: examId, ...(examSnapshot.data() || {}) } as Exam;
  if (exam.teacherId !== found.context.classData.teacherId) return void res.status(403).json({ error: 'Đề không thuộc không gian lớp này.' });
  const snapshot = buildExamContentSnapshot(exam);
  const input = rawBundle as Body;
  const status = input.status === 'ready' || input.status === 'error' || input.status === 'pending' ? input.status : '';
  const contentVersion = typeof input.contentVersion === 'string' ? input.contentVersion.trim() : '';
  const contentHash = typeof input.contentHash === 'string' ? input.contentHash.trim() : '';
  if (!status || contentVersion !== snapshot.contentVersion || contentHash !== snapshot.contentHash) {
    return void res.status(409).json({ error: 'Gói backup không cùng phiên nội dung với đề hiện tại. Hãy tạo lại từ đề mới nhất.' });
  }
  const bundle: ActivityExportBundle = {
    status,
    contentVersion,
    contentHash,
    ...(exportUrl(input.studentPdfUrl) ? { studentPdfUrl: exportUrl(input.studentPdfUrl) } : {}),
    ...(exportUrl(input.studentDocxUrl) ? { studentDocxUrl: exportUrl(input.studentDocxUrl) } : {}),
    ...(exportUrl(input.teacherKeyPdfUrl) ? { teacherKeyPdfUrl: exportUrl(input.teacherKeyPdfUrl) } : {}),
    ...(exportUrl(input.teacherKeyDocxUrl) ? { teacherKeyDocxUrl: exportUrl(input.teacherKeyDocxUrl) } : {}),
    ...(typeof input.generatedAt === 'string' ? { generatedAt: input.generatedAt.slice(0, 80) } : {}),
    ...(typeof input.errorMessage === 'string' ? { errorMessage: input.errorMessage.slice(0, 1_000) } : {}),
  };
  const requiredUrls = [bundle.studentPdfUrl, bundle.studentDocxUrl, bundle.teacherKeyPdfUrl, bundle.teacherKeyDocxUrl];
  if (status === 'ready' && requiredUrls.some(url => !url)) {
    return void res.status(422).json({ error: 'Không thể đánh dấu sẵn sàng khi thiếu một trong bốn file backup.' });
  }
  const nextDeliveryMode = status === 'ready' ? 'both' : found.assignment.deliveryMode;
  await Promise.all([
    found.assignmentRef.update({ exportBundle: bundle, contentVersion, ...(nextDeliveryMode ? { deliveryMode: nextDeliveryMode } : {}), updatedAt: nowIso(), updatedBy: found.context.uid }),
    examRef.update({ exportBundle: bundle, contentVersion, updatedAt: nowIso() }),
  ]);
  return void res.status(200).json({ updated: true, assignmentId: found.assignmentRef.id, examId, exportBundle: bundle });
};

export const handleRenameClass = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const context = await teacherContext(db, body, res);
  if (!context) return;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) return void res.status(422).json({ error: 'Tên lớp không được để trống.' });
  const currentName = typeof context.classData.name === 'string' ? context.classData.name.trim() : '';
  const previousNames = Array.isArray(context.classData.previousNames)
    ? context.classData.previousNames.filter((value: unknown): value is string => typeof value === 'string' && value.trim().length > 0)
    : [];
  const patch = compact({
    name,
    ...(typeof body.track === 'string' ? { track: body.track.trim() } : {}),
    updatedAt: nowIso(),
    updatedBy: context.uid,
    ...(currentName && currentName !== name
      ? { previousNames: [...new Set([...previousNames, currentName])].slice(-20) }
      : {}),
  });
  await context.classRef.update(patch);
  return void res.status(200).json({ updated: true, classId: context.classId, ...patch });
};

/**
 * Nối hoặc bỏ nối tab Google Sheet theo dõi BTVN cho lớp.
 *
 * Máy chủ chỉ LƯU cấu hình. Đọc và ghi sheet chạy trong trình duyệt bằng quyền Google của chính
 * giáo viên, nên ở đây không có token hay khoá Google nào, và app không chạm được sheet của người
 * khác chỉ vì biết mã file.
 */
export const handleSetClassSheetSync = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const context = await teacherContext(db, body, res);
  if (!context) return;
  const now = nowIso();
  if (body.sheetSync === null) {
    await context.classRef.update({ sheetSync: null, updatedAt: now, updatedBy: context.uid });
    return void res.status(200).json({ updated: true, classId: context.classId, sheetSync: null });
  }

  const raw = (body.sheetSync && typeof body.sheetSync === 'object' ? body.sheetSync : {}) as Record<string, unknown>;
  const spreadsheetId = typeof raw.spreadsheetId === 'string' ? raw.spreadsheetId.trim() : '';
  const sheetTitle = typeof raw.sheetTitle === 'string' ? raw.sheetTitle.trim() : '';
  const spreadsheetTitle = typeof raw.spreadsheetTitle === 'string' ? raw.spreadsheetTitle.trim().slice(0, 200) : '';
  const sheetId = Number(raw.sheetId);
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(spreadsheetId) || !sheetTitle || sheetTitle.length > 100
    || !Number.isInteger(sheetId) || sheetId < 0) {
    return void res.status(422).json({ error: 'Thông tin Google Sheet không hợp lệ.' });
  }

  const sheetSync = { spreadsheetId, spreadsheetTitle, sheetId, sheetTitle, linkedAt: now, linkedBy: context.uid };
  await context.classRef.update({ sheetSync, updatedAt: now, updatedBy: context.uid });
  return void res.status(200).json({ updated: true, classId: context.classId, sheetSync });
};

/**
 * Nối hoặc bỏ nối FILE ĐIỂM THI của lớp (Google Sheet có tab MOET/TDS), tách khỏi file đồng bộ BTVN.
 * Chỉ lưu mã file; việc đọc điểm chạy trong trình duyệt bằng quyền Google của giáo viên.
 */
export const handleSetClassExamSheet = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const context = await teacherContext(db, body, res);
  if (!context) return;
  const now = nowIso();
  if (body.examSheet === null) {
    await context.classRef.update({ examSheet: null, updatedAt: now, updatedBy: context.uid });
    return void res.status(200).json({ updated: true, classId: context.classId, examSheet: null });
  }

  const raw = (body.examSheet && typeof body.examSheet === 'object' ? body.examSheet : {}) as Record<string, unknown>;
  const spreadsheetId = typeof raw.spreadsheetId === 'string' ? raw.spreadsheetId.trim() : '';
  const spreadsheetTitle = typeof raw.spreadsheetTitle === 'string' ? raw.spreadsheetTitle.trim().slice(0, 200) : '';
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(spreadsheetId)) {
    return void res.status(422).json({ error: 'Link file điểm không hợp lệ.' });
  }

  const examSheet = { spreadsheetId, spreadsheetTitle, linkedAt: now, linkedBy: context.uid };
  await context.classRef.update({ examSheet, updatedAt: now, updatedBy: context.uid });
  return void res.status(200).json({ updated: true, classId: context.classId, examSheet });
};

export const handleRenameStudent = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const studentId = typeof body.studentId === 'string' ? body.studentId.trim() : '';
  const context = await teacherContext(db, body, res);
  if (!context) return;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!studentId || !name) return void res.status(422).json({ error: 'Tên học sinh không được để trống.' });
  const studentRef = context.classRef.collection('students').doc(studentId);
  const snapshot = await studentRef.get();
  if (!snapshot.exists) return void res.status(404).json({ error: 'Không tìm thấy học sinh trong lớp.' });
  await studentRef.update({ name, updatedAt: nowIso(), updatedBy: context.uid });
  return void res.status(200).json({ updated: true, classId: context.classId, studentId, name });
};

/**
 * Sửa MÃ HỌC SINH của một em đã có. `code` cũng là tên đăng nhập nên phải là DUY NHẤT trong lớp;
 * đổi mã không đụng PIN (PIN gắn theo studentId ở studentSecrets), em đăng nhập bằng mã mới + PIN cũ.
 */
export const handleSetStudentCode = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const studentId = typeof body.studentId === 'string' ? body.studentId.trim() : '';
  const context = await teacherContext(db, body, res);
  if (!context) return;
  const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
  if (!studentId || !code) return void res.status(422).json({ error: 'Mã học sinh không được để trống.' });
  const studentsRef = context.classRef.collection('students');
  const studentRef = studentsRef.doc(studentId);
  const snapshot = await studentRef.get();
  if (!snapshot.exists) return void res.status(404).json({ error: 'Không tìm thấy học sinh trong lớp.' });
  const existing = snapshot.data() || {};
  const oldCode = typeof existing.code === 'string' ? existing.code : '';
  if (oldCode === code) return void res.status(200).json({ updated: false, classId: context.classId, studentId, code });
  const clash = await studentsRef.where('code', '==', code).get();
  if (clash.docs.some(doc => doc.id !== studentId)) {
    return void res.status(409).json({ error: 'Mã học sinh này đã có em khác dùng trong lớp.' });
  }
  // BACKUP: giữ lại mã cũ để giáo viên xem/khôi phục sau này (đổi mã cũng là đổi tên đăng nhập).
  const priorCodes = Array.isArray(existing.previousCodes) ? existing.previousCodes.filter((item: unknown): item is string => typeof item === 'string' && !!item) : [];
  const previousCodes = oldCode && !priorCodes.includes(oldCode) ? [...priorCodes, oldCode].slice(-20) : priorCodes;
  await studentRef.update({ code, previousCodes, updatedAt: nowIso(), updatedBy: context.uid });
  return void res.status(200).json({ updated: true, classId: context.classId, studentId, code, previousCodes });
};

const handleSyncSsmRosterMissing = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const context = await teacherContext(db, body, res); if (!context) return;
  if (!Array.isArray(body.students) || !body.students.length || body.students.length > 400) return void res.status(422).json({error:'Danh sách SSM cần từ 1 đến 400 học sinh.'});
  const incoming = body.students.map(raw => { const value = raw && typeof raw === 'object' ? raw as Body : {}; return {id: typeof value.id === 'string' ? value.id.trim() : '',name: typeof value.name === 'string' ? value.name.trim() : '',code: typeof value.code === 'string' ? value.code.trim().toUpperCase() : ''}; });
  if (incoming.some(student => !student.id || student.id.length > 150 || student.id.includes('/') || !student.name || student.name.length > 200 || !student.code || student.code.length > 100)) return void res.status(422).json({error:'Mã hoặc tên học sinh SSM chưa hợp lệ. Chưa thêm em nào.'});
  try {
    const result = await db.runTransaction(async tx => {
      const classSnap = await tx.get(context.classRef), memberSnap = await tx.get(db.collection('classMembers').doc(classMemberId(context.classId,context.uid)));
      const classData = classSnap.data();
      if (!classData || !deriveClassAccess(classData,memberFromData(memberSnap.data()),context.uid)) throw new Error('Quyền giáo viên với lớp đã bị thu hồi.');
      const snapshot = await tx.get(context.classRef.collection('students'));
      const existing = snapshot.docs.map(document => ({id:document.id,...document.data()}));
      const codes = new Set(existing.map(student => String((student as Body).code || '').trim().toUpperCase()).filter(Boolean));
      const ids = new Set(existing.map(student => student.id));
      const fresh = [];
      for (const student of incoming) { if (codes.has(student.code)) continue; if (ids.has(student.id)) throw new Error('ID học sinh đã tồn tại với mã khác. Không ghi đè danh sách.'); codes.add(student.code);ids.add(student.id);fresh.push({...student,status:'active',progress:0,classId:context.classId,teacherId:classData.teacherId,createdAt:nowIso(),updatedBy:context.uid}); }
      for (const student of fresh) tx.create(context.classRef.collection('students').doc(student.id),student);
      if (fresh.length) tx.update(context.classRef,{studentCount:existing.length+fresh.length,updatedAt:nowIso(),updatedBy:context.uid});
      return {added:fresh.length,students:[...existing,...fresh].map(student=>({id:student.id,name:String((student as Body).name||''),code:String((student as Body).code||''),status:(student as Body).status||'active',progress:Number((student as Body).progress)||0}))};
    });
    res.status(200).json(result);
  } catch(reason) { res.status(409).json({error:reason instanceof Error?reason.message:'Danh sách vừa đổi. Tải lại rồi thử đồng bộ SSM.'}); }
};

export const handleAddStudent = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const context = await teacherContext(db, body, res);
  if (!context) return;
  const studentId = safeId(body.studentId, `student_${Date.now()}_${Math.random().toString(16).slice(2)}`);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
  if (!name || !code) return void res.status(422).json({ error: 'Thiếu tên hoặc mã học sinh.' });
  const studentRef = context.classRef.collection('students').doc(studentId);
  if ((await studentRef.get()).exists) return void res.status(409).json({ error: 'Mã học sinh đã tồn tại.' });
  const student = compact({ id: studentId, classId: context.classId, teacherId: context.classData.teacherId, name, code, status: 'active', progress: 0, createdAt: nowIso(), updatedBy: context.uid });
  await studentRef.set(student);
  await context.classRef.update({ studentCount: Number(context.classData.studentCount || 0) + 1, updatedAt: nowIso(), updatedBy: context.uid });
  return void res.status(200).json({ student });
};

const memberRows = async (db: Db, classId: string): Promise<ClassMemberDoc[]> => {
  const snapshot = await db.collection('classMembers').where('classId', '==', classId).get();
  return snapshot.docs.map(document => ({ id: document.id, ...(document.data() || {}) } as ClassMemberDoc));
};

export const handleTeacherMembers = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const context = await teacherContext(db, body, res);
  if (!context) return;
  const members = (await memberRows(db, context.classId)).filter(member => member.status === 'active');
  const ownerId = classOwnerId(context.classData);
  if (!members.some(member => member.uid === ownerId && member.status === 'active')) {
    const ownerRecord = await getAuth().getUser(ownerId).catch(() => null);
    members.unshift(memberDoc(context.classId, ownerId, {
      classId: context.classId,
      uid: ownerId,
      email: normalizeTeacherEmail(ownerRecord?.email || context.classData.ownerEmail || ''),
      displayName: ownerRecord?.displayName,
      role: 'owner',
      status: 'active',
      createdAt: String(context.classData.createdAt || nowIso()),
      updatedAt: String(context.classData.updatedAt || nowIso()),
    }));
  }
  const invitations = await db.collection('classInvitations').where('classId', '==', context.classId).get();
  return void res.status(200).json({
    members,
    invitations: invitations.docs
      .map(document => ({ id: document.id, ...(document.data() || {}) } as ClassInvitationDoc))
      .filter(invitation => invitation.status === 'pending'),
    access: {
      role: context.access.role,
      isOwner: context.access.isOwner,
      isOriginalOwner: context.access.isOriginalOwner,
      originalOwnerId: context.access.originalOwnerId,
      canManageMembers: context.access.canManageMembers,
    },
  });
};

export const handleTeacherInvitations = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const identity = await identityFromIdToken(body.idToken);
  if (!identity) return void res.status(401).json({ error: 'Cần đăng nhập bằng tài khoản giáo viên.' });
  const snapshot = await db.collection('classInvitations').where('inviteeEmail', '==', identity.email).get();
  const invitations = await Promise.all(snapshot.docs
    .filter(document => document.data()?.status === 'pending')
    .filter(document => !document.data()?.inviteeUid || document.data()?.inviteeUid === identity.uid)
    .map(async document => {
      const invitation = { id: document.id, ...(document.data() || {}) } as ClassInvitationDoc;
      const classSnapshot = await db.collection('classes').doc(invitation.classId).get();
      return { ...invitation, className: String(classSnapshot.data()?.name || invitation.classId) };
    }));
  return void res.status(200).json({ invitations });
};

export const handleInviteTeacher = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const context = await teacherContext(db, body, res, { manageMembers: true });
  if (!context) return;
  const email = normalizeTeacherEmail(body.email);
  if (!email || !email.includes('@') || email.length > 320) return void res.status(422).json({ error: 'Email giáo viên không hợp lệ.' });
  const role = body.role === 'transfer_owner' ? 'transfer_owner' : body.role === 'co_owner' ? 'co_owner' : '';
  if (!role) return void res.status(422).json({ error: 'Vai trò lời mời không hợp lệ.' });
  const inviter = await identityFromIdToken(body.idToken);
  if (!inviter) return void res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn.' });
  if (email === inviter.email) return void res.status(409).json({ error: 'Không thể tự mời chính mình.' });

  const user = await getAuth().getUserByEmail(email).catch(() => null);
  if (user?.uid === classOwnerId(context.classData)) return void res.status(409).json({ error: 'Giáo viên này đã là chủ lớp.' });
  const existing = await memberRows(db, context.classId);
  if (user?.uid && existing.some(member => member.uid === user.uid && member.status === 'active')) {
    return void res.status(409).json({ error: 'Giáo viên này đã ở trong lớp.' });
  }
  const pending = await db.collection('classInvitations').where('classId', '==', context.classId).get();
  if (pending.docs.some(document => document.data()?.inviteeEmail === email && document.data()?.status === 'pending')) {
    return void res.status(409).json({ error: 'Email này đã có lời mời đang chờ.' });
  }
  const id = `inv_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const invitation: ClassInvitationDoc = {
    id,
    classId: context.classId,
    inviterUid: inviter.uid,
    inviterEmail: inviter.email,
    inviteeEmail: email,
    ...(user?.uid ? { inviteeUid: user.uid } : {}),
    role: role as ClassInvitationRole,
    status: 'pending',
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  await db.collection('classInvitations').doc(id).set(invitation);
  return void res.status(200).json({ invitation, delivery: 'in_app' });
};

export const handleAcceptTeacherInvitation = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const identity = await identityFromIdToken(body.idToken);
  if (!identity) return void res.status(401).json({ error: 'Cần đăng nhập bằng tài khoản giáo viên.' });
  const invitationId = typeof body.invitationId === 'string' ? body.invitationId.trim() : '';
  if (!invitationId || invitationId.includes('/')) return void res.status(400).json({ error: 'Thiếu mã lời mời.' });
  const invitationRef = db.collection('classInvitations').doc(invitationId);
  const invitationSnap = await invitationRef.get();
  if (!invitationSnap.exists) return void res.status(404).json({ error: 'Lời mời không còn tồn tại.' });
  const invitation = invitationSnap.data() || {};
  if (invitation.status !== 'pending') return void res.status(409).json({ error: 'Lời mời này đã được xử lý.' });
  if (invitation.inviteeEmail !== identity.email || (invitation.inviteeUid && invitation.inviteeUid !== identity.uid)) {
    return void res.status(403).json({ error: 'Lời mời không dành cho tài khoản đang đăng nhập.' });
  }
  const classRef = db.collection('classes').doc(String(invitation.classId || ''));
  const classSnap = await classRef.get();
  if (!classSnap.exists) return void res.status(404).json({ error: 'Lớp không còn tồn tại.' });
  if (typeof db.runTransaction !== 'function') return void res.status(503).json({ error: 'Máy chủ chưa hỗ trợ giao dịch chuyển quyền an toàn.' });

  const now = nowIso();
  await db.runTransaction(async transaction => {
    const [latestInvitation, latestClass] = await Promise.all([transaction.get(invitationRef), transaction.get(classRef)]);
    if (!latestInvitation.exists || latestInvitation.data()?.status !== 'pending' || !latestClass.exists) throw new Error('INVITATION_CONFLICT');
    const classData = latestClass.data() || {};
    const ownerId = classOwnerId(classData);
    const teacherIds = classTeacherIds(classData);
    const targetMemberRef = db.collection('classMembers').doc(classMemberId(String(invitation.classId), identity.uid));
    const targetMember = memberDoc(String(invitation.classId), identity.uid, {
      classId: String(invitation.classId),
      uid: identity.uid,
      email: identity.email,
      displayName: identity.displayName,
      role: invitation.role === 'transfer_owner' ? 'owner' : 'co_owner',
      status: 'active',
      invitedBy: String(invitation.inviterUid || ''),
      createdAt: now,
      updatedAt: now,
    });
    const nextTeacherIds = [...new Set([...teacherIds, identity.uid, ownerId])];
    const classPatch: Record<string, unknown> = { teacherIds: nextTeacherIds, updatedAt: now };
    if (invitation.role === 'transfer_owner') {
      classPatch.ownerId = identity.uid;
      const oldOwnerRef = db.collection('classMembers').doc(classMemberId(String(invitation.classId), ownerId));
      transaction.set(oldOwnerRef, memberDoc(String(invitation.classId), ownerId, {
        classId: String(invitation.classId), uid: ownerId, email: normalizeTeacherEmail(String(classData.ownerEmail || '')),
        role: 'co_owner', status: 'active', createdAt: String(classData.createdAt || now), updatedAt: now,
      }));
    }
    transaction.set(targetMemberRef, targetMember);
    transaction.update(classRef, classPatch as FirebaseFirestore.UpdateData<FirebaseFirestore.DocumentData>);
    transaction.update(invitationRef, { status: 'accepted', acceptedAt: now, updatedAt: now });
  }).catch(error => {
    if (error instanceof Error && error.message === 'INVITATION_CONFLICT') throw new Error('Lời mời vừa được xử lý bởi phiên khác.');
    throw error;
  });
  return void res.status(200).json({ accepted: true, classId: invitation.classId, role: invitation.role === 'transfer_owner' ? 'owner' : 'co_owner' });
};

export const handleDeclineTeacherInvitation = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const identity = await identityFromIdToken(body.idToken);
  if (!identity) return void res.status(401).json({ error: 'Cần đăng nhập bằng tài khoản giáo viên.' });
  const invitationId = typeof body.invitationId === 'string' ? body.invitationId.trim() : '';
  const ref = db.collection('classInvitations').doc(invitationId);
  const snapshot = await ref.get();
  if (!snapshot.exists) return void res.status(404).json({ error: 'Lời mời không còn tồn tại.' });
  const invitation = snapshot.data() || {};
  if (invitation.inviteeEmail !== identity.email || invitation.inviteeUid && invitation.inviteeUid !== identity.uid) return void res.status(403).json({ error: 'Bạn không có quyền xử lý lời mời này.' });
  if (invitation.status !== 'pending') return void res.status(409).json({ error: 'Lời mời này đã được xử lý.' });
  await ref.update({ status: 'declined', updatedAt: nowIso() });
  return void res.status(200).json({ declined: true });
};

export const handleLeaveClass = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const context = await teacherContext(db, body, res);
  if (!context) return;
  const members = await memberRows(db, context.classId);
  const hasAnotherOwner = members.some(member => member.status === 'active' && member.role === 'owner' && member.uid !== context.uid)
    || context.access.ownerId !== context.uid;
  if (!canLeaveClass(context.access, hasAnotherOwner)) return void res.status(409).json({ error: 'Chủ lớp hiện tại phải chuyển quyền trước khi rời lớp.' });
  await db.collection('classMembers').doc(classMemberId(context.classId, context.uid)).delete();
  await context.classRef.update({ teacherIds: classTeacherIds(context.classData).filter(id => id !== context.uid), updatedAt: nowIso() });
  return void res.status(200).json({ left: true, classId: context.classId });
};

export const handleRemoveTeacher = async (db: Db, body: Body, res: VercelResponse): Promise<void> => {
  const targetUid = typeof body.targetUid === 'string' ? body.targetUid.trim() : '';
  const context = await teacherContext(db, body, res, { manageMembers: true });
  if (!context) return;
  if (!canRemoveClassMember(context.access, targetUid)) return void res.status(403).json({ error: 'Không thể xóa chủ lớp hiện tại hoặc tài khoản này.' });
  const memberRef = db.collection('classMembers').doc(classMemberId(context.classId, targetUid));
  const memberSnap = await memberRef.get();
  if (!memberSnap.exists) return void res.status(404).json({ error: 'Không tìm thấy giáo viên trong lớp.' });
  await memberRef.update({ status: 'removed', updatedAt: nowIso(), removedBy: context.uid });
  await context.classRef.update({ teacherIds: classTeacherIds(context.classData).filter(id => id !== targetUid), updatedAt: nowIso() });
  return void res.status(200).json({ removed: true, classId: context.classId, uid: targetUid });
};

export const handleTeacherAction = async (db: Db, body: Body, res: VercelResponse): Promise<boolean> => {
  const action = String(body.action || '');
  if (action === 'getClassSheetSyncStatus') {
    const context = await teacherContext(db, body, res);
    if (!context) return true;
    const [configSnap, stateSnap, sourceSnap] = await Promise.all([
      db.collection('assistantHomeworkSheets').doc(context.classId).get(),
      db.collection('assistantHomeworkSyncState').doc(context.classId).get(),
      db.collection('assistantHomeworkSources').doc(context.classId).get(),
    ]);
    const config = configSnap.data(), source = sourceSnap.data(), owner = context.classData.ownerId || context.classData.teacherId;
    const enabled = config?.enabled === true && config.writeApproved === true && ['02. BTVN', '10. OLINDA', '12. TOÁN LT1'].includes(config.sheetTitle)
      && typeof owner === 'string' && !!owner && config.teacherId === owner
      && config.spreadsheetId === context.classData.sheetSync?.spreadsheetId && config.sheetId === context.classData.sheetSync?.sheetId
      && source?.active === true && source.teacherId === owner && source.spreadsheetId === config.spreadsheetId
      && source.sheetId === config.sheetId && source.sheetTitle === config.sheetTitle;
    const state = enabled ? stateSnap.data() || {} : {};
    const count = (value: unknown): number => Number.isSafeInteger(value) && Number(value) >= 0 ? Number(value) : 0;
    res.status(200).json({
      enabled, syncedAt: count(state.syncedAt) || null, failed: state.failed === true,
      pending: count(state.revision) > count(state.syncedRevision), nextAt: count(state.nextAt) || null,
      counts: Object.fromEntries(['created', 'statusWrites', 'keptHuman', 'skipped', 'unmatched'].map(key => [key, count(state.counts?.[key])])),
    });
    return true;
  }
  if (action === 'listAccessibleClasses') { await handleListAccessibleClasses(db, body, res); return true; }
  if (action === 'getAccessibleClass') { await handleGetAccessibleClass(db, body, res); return true; }
  if (action === 'teacherAssignments') { await handleTeacherAssignments(db, body, res); return true; }
  if (action === 'teacherSubmissions') { await handleTeacherSubmissions(db, body, res); return true; }
  if (action === 'teacherExams') { await handleTeacherExams(db, body, res); return true; }
  if (action === 'teacherExam') { await handleTeacherExam(db, body, res); return true; }
  if (action === 'teacherExamSubmissions') { await handleTeacherExamSubmissions(db, body, res); return true; }
  if (action === 'teacherRoster') { await handleTeacherRoster(db, body, res); return true; }
  if (action === 'createAssignment') { await handleCreateAssignment(db, body, res); return true; }
  if (action === 'teacherAssignAdaptiveLesson') { await handleAssignAdaptiveLesson(db, body, res); return true; }
  if (action === 'teacherCloseAdaptiveAssignment') { await handleCloseAdaptiveAssignment(db, body, res); return true; }
  if (action === 'createExamAssignment') { await handleCreateExamAssignment(db, body, res); return true; }
  if (action === 'createSupportActivity') { await handleCreateSupportActivity(db, body, res); return true; }
  if (['renameAssignment', 'updateAssignmentContent', 'updateAssignmentDeadline', 'setAssignmentOpen'].includes(action)) { await handleUpdateAssignment(db, body, res); return true; }
  if (action === 'updateActivityExportBundle') { await handleUpdateActivityExportBundle(db, body, res); return true; }
  if (action === 'renameClass') { await handleRenameClass(db, body, res); return true; }
  if (action === 'setClassSheetSync') { await handleSetClassSheetSync(db, body, res); return true; }
  if (action === 'setClassExamSheet') { await handleSetClassExamSheet(db, body, res); return true; }
  if (action === 'renameStudent') { await handleRenameStudent(db, body, res); return true; }
  if (action === 'setStudentCode') { await handleSetStudentCode(db, body, res); return true; }
  if (action === 'syncSsmRosterMissing') { await handleSyncSsmRosterMissing(db, body, res); return true; }
  if (action === 'addStudent') { await handleAddStudent(db, body, res); return true; }
  if (action === 'teacherMembers') { await handleTeacherMembers(db, body, res); return true; }
  if (action === 'teacherInvitations') { await handleTeacherInvitations(db, body, res); return true; }
  if (action === 'inviteTeacher') { await handleInviteTeacher(db, body, res); return true; }
  if (action === 'acceptTeacherInvitation') { await handleAcceptTeacherInvitation(db, body, res); return true; }
  if (action === 'declineTeacherInvitation') { await handleDeclineTeacherInvitation(db, body, res); return true; }
  if (action === 'leaveClass') { await handleLeaveClass(db, body, res); return true; }
  if (action === 'removeTeacher') { await handleRemoveTeacher(db, body, res); return true; }
  return false;
};
