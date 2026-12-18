import { vnDay } from '../src/lib/classroom/reportPeriod.js';
import { verifyStudentBotLink } from './_assistant-web-handoff.js';
/**
 * Hồ sơ năng lực HS tự điền cùng GV — `competencyPortfolios/{classId}__{studentId}`, chỉ đi qua đây.
 * Học sinh: chỉ hồ sơ của CHÍNH mình (lớp + mã lấy từ `studentLinks`), chỉ sửa ô của HS.
 * Giáo viên thuộc lớp: xem/sửa hồ sơ từng em, hỗ trợ phần kế hoạch, thêm mức chốt + ý kiến.
 */
import type { VercelResponse } from '@vercel/node';
import { getAuth } from 'firebase-admin/auth';
import { buildLoHistory } from '../src/lib/ssm/loHistory.js';
import { loadStudentRecordsForClass, teacherContext } from './_classroom-teacher.js';
import { asCompetencyGrade, type CompetencyGrade } from '../src/lib/classroom/competency/framework.js';
import {
  COMPETENCY_PORTFOLIOS_COL,
  mergePortfolio,
  normalizePortfolio,
  portfolioDocId,
  portfolioScope,
  type PortfolioScope,
  sanitizePortfolioPatch,
  type CompetencyPortfolioDoc,
} from '../src/lib/classroom/competency/studentPortfolio.js';

type Db = FirebaseFirestore.Firestore;
type Body = Record<string, unknown>;

const portfolioRef = (db: Db, classId: string, studentId: string, scope: PortfolioScope) => {
  const root = db.collection(COMPETENCY_PORTFOLIOS_COL).doc(portfolioDocId(classId, studentId));
  return scope.period ? root.collection('periods').doc(`${scope.academicYear}-${scope.period}`) : root;
};

const readPortfolio = async (db: Db, classId: string, studentId: string, scope: PortfolioScope) => {
  const snap = await portfolioRef(db, classId, studentId, scope).get();
  return normalizePortfolio(classId, studentId, snap.data());
};

// Chỉ hai phần công khai của hồ sơ. Không chuyển tiếp metadata nội bộ hoặc thuộc tính nhập cũ.
const studentView = (doc: CompetencyPortfolioDoc, grade: CompetencyGrade | null, scope: PortfolioScope) => ({
  revision: doc.revision ?? 0,
  classId: doc.classId, studentId: doc.studentId,
  entries: grade ? mergePortfolio(
    sanitizePortfolioPatch(doc.entries, grade, 'student', scope.period),
    sanitizePortfolioPatch(doc.entries, grade, 'teacher', scope.period),
  ) : {},
});

const savePatch = async (
  db: Db, classId: string, studentId: string, grade: CompetencyGrade, scope: PortfolioScope,
  body: Body, role: 'student' | 'teacher', uid: string, res: VercelResponse,
): Promise<void> => {
  const patch = sanitizePortfolioPatch(body.entries, grade, role, scope.period);
  if (!Object.keys(patch).length) return void res.status(422).json({ error: 'Không có nội dung hợp lệ để lưu.' });
  const ref = portfolioRef(db, classId, studentId, scope);
  const portfolio = await db.runTransaction(async tx => {
    const current = normalizePortfolio(classId, studentId, (await tx.get(ref)).data());
    const revision = current.revision ?? 0;
    if ((body.revision ?? 0) !== revision) return null;
    const next: CompetencyPortfolioDoc = {
      classId, studentId, entries: mergePortfolio(current.entries, patch), revision: revision + 1,
      updatedAt: new Date().toISOString(), updatedByRole: role,
    };
    tx.set(ref, { ...next, updatedBy: uid }, { merge: true });
    return next;
  });
  if (!portfolio) return void res.status(409).json({ error: 'Hồ sơ đã thay đổi ở phiên khác. Hãy sao chép phần vừa sửa và tải lại trước khi lưu.' });
  res.status(200).json({ portfolio: role === 'student' ? studentView(portfolio, grade, scope) : portfolio });
};

/** Phiên học sinh → lớp, mã HS, khối. */
const studentSession = async (db: Db, body: Body, res: VercelResponse) => {
  const idToken = typeof body.idToken === 'string' ? body.idToken : '';
  const uid = idToken ? await getAuth().verifyIdToken(idToken).then(d => d.uid).catch(() => null) : null;
  if (!uid) { res.status(401).json({ error: 'Phiên đăng nhập học sinh không hợp lệ.' }); return null; }
  const link = (await db.collection('studentLinks').doc(uid).get()).data() as { classId?: unknown; studentId?: unknown } | undefined;
  const classId = typeof link?.classId === 'string' ? link.classId : '';
  const studentId = typeof link?.studentId === 'string' ? link.studentId : '';
  if (!classId || !studentId || !await verifyStudentBotLink(db, uid, link)) { res.status(403).json({ error: 'Chỉ học sinh đã đăng nhập lớp mới dùng được hồ sơ năng lực.' }); return null; }
  const classData = (await db.collection('classes').doc(classId).get()).data() ?? {};
  return { uid, classId, studentId, classData, grade: asCompetencyGrade(classData.grade) };
};

const handleStudentPortfolio = async (db: Db, body: Body, res: VercelResponse, scope: PortfolioScope): Promise<void> => {
  const session = await studentSession(db, body, res);
  if (!session) return;
  const { classId, studentId, classData, grade } = session;
  const portfolio = await readPortfolio(db, classId, studentId, scope);
  // Không gửi đề, đáp án, nhận xét bài chấm hoặc định danh người cập nhật cho HS.
  let history: ReturnType<typeof buildLoHistory> = [];
  if (grade && body.includeHistory === true) {
    const records = await loadStudentRecordsForClass(db, classId, classData, studentId);
    history = buildLoHistory(grade, records.submissions.filter(s => s.studentId === studentId), records.assignments, scope.academicYear, vnDay(new Date().toISOString()));
  }
  res.status(200).json({ grade, portfolio: studentView(portfolio, grade, scope), history });
};

const handleSaveStudentPortfolio = async (db: Db, body: Body, res: VercelResponse, scope: PortfolioScope): Promise<void> => {
  const session = await studentSession(db, body, res);
  if (!session) return;
  if (!session.grade) return void res.status(400).json({ error: 'Lớp chưa rõ khối 10/11/12 nên chưa dùng được hồ sơ năng lực.' });
  return savePatch(db, session.classId, session.studentId, session.grade, scope, body, 'student', session.uid, res);
};

/** GV: mã HS phải có trong danh sách lớp. */
const teacherStudent = async (db: Db, body: Body, res: VercelResponse) => {
  const context = await teacherContext(db, body, res);
  if (!context) return null;
  const studentId = typeof body.studentId === 'string' ? body.studentId.trim() : '';
  if (!studentId || studentId.includes('/') || !(await context.classRef.collection('students').doc(studentId).get()).exists) {
    res.status(404).json({ error: 'Không tìm thấy học sinh trong lớp.' });
    return null;
  }
  return { ...context, studentId, grade: asCompetencyGrade(context.classData?.grade) };
};

const handleTeacherPortfolio = async (db: Db, body: Body, res: VercelResponse, scope: PortfolioScope): Promise<void> => {
  const ctx = await teacherStudent(db, body, res);
  if (!ctx) return;
  res.status(200).json({ portfolio: await readPortfolio(db, ctx.classId, ctx.studentId, scope) });
};

const handleSaveTeacherPortfolio = async (db: Db, body: Body, res: VercelResponse, scope: PortfolioScope): Promise<void> => {
  const ctx = await teacherStudent(db, body, res);
  if (!ctx) return;
  if (!ctx.grade) return void res.status(400).json({ error: 'Lớp chưa rõ khối 10/11/12 nên chưa dùng được hồ sơ năng lực.' });
  return savePatch(db, ctx.classId, ctx.studentId, ctx.grade, scope, body, 'teacher', ctx.uid, res);
};

export const handlePortfolioAction = async (db: Db, body: Body, res: VercelResponse): Promise<boolean> => {
  const action = String(body.action || '');
  if (!['studentPortfolio', 'saveStudentPortfolio', 'teacherPortfolio', 'saveTeacherPortfolio'].includes(action)) return false;
  const scope = portfolioScope(body.scope);
  if (!scope) {
    res.status(400).json({ error: 'Năm học hoặc đợt đánh giá không hợp lệ.' });
    return true;
  }
  if (action === 'studentPortfolio') { await handleStudentPortfolio(db, body, res, scope); return true; }
  if (action === 'saveStudentPortfolio') { await handleSaveStudentPortfolio(db, body, res, scope); return true; }
  if (action === 'teacherPortfolio') { await handleTeacherPortfolio(db, body, res, scope); return true; }
  if (action === 'saveTeacherPortfolio') { await handleSaveTeacherPortfolio(db, body, res, scope); return true; }
  return false;
};
