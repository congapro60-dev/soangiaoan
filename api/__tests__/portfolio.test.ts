import { beforeEach, describe, expect, it, vi } from 'vitest';

type DocData = Record<string, unknown>;

const h = vi.hoisted(() => ({
  claims: {} as Record<string, unknown>,
  store: {} as Record<string, Record<string, DocData>>,
}));

vi.mock('firebase-admin/auth', () => ({
  getAuth: () => ({
    verifyIdToken: async () => h.claims,
    getUser: async (uid: string) => ({ uid, email: h.claims.email }),
  }),
}));

vi.mock('../_exam-core.js', () => ({ getAdminDb: () => fakeDb(), getAdminStorage: () => ({}) }));

const snapOf = (col: string, id: string) => {
  const data = h.store[col]?.[id];
  return { id, exists: data !== undefined, data: () => (data ? structuredClone(data) : undefined) };
};

const fakeDb = () => {
  const docRef = (col: string, id: string): Record<string, any> => ({
    id,
    get: async () => snapOf(col, id),
    set: async (data: DocData) => { (h.store[col] ||= {})[id] = structuredClone(data); },
    update: async (data: DocData) => { h.store[col][id] = { ...h.store[col][id], ...data }; },
    collection: (sub: string) => ({
      get: async () => ({ docs: Object.keys(h.store[`${col}/${id}/${sub}`] ?? {}).map(subId => snapOf(`${col}/${id}/${sub}`, subId)) }),
      doc: (subId: string) => docRef(`${col}/${id}/${sub}`, subId),
    }),
  });
  return {
    runTransaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({
      get: (ref: ReturnType<typeof docRef>) => ref.get(),
      set: (ref: ReturnType<typeof docRef>, data: DocData) => ref.set(data),
    }),
    collection: (col: string) => ({
      doc: (id: string) => docRef(col, id),
      where: (_key: string, _op: string, _value: string) => ({
        get: async () => ({ docs: Object.keys(h.store[col] ?? {}).map(id => snapOf(col, id)) }),
      }),
    }),
  };
};

import handler from '../classroom';

const call = async (body: DocData) => {
  const res = { statusCode: 0, payload: null as DocData | null, status(c: number) { res.statusCode = c; return res; }, json(p: DocData) { res.payload = p; return res; } };
  await handler({ method: 'POST', body: { idToken: 't', ...body } } as never, res as never);
  return res;
};

const TEACHER = { uid: 'gv-cuong', email: 'congapro60@gmail.com' };
const OTHER_TEACHER = { uid: 'gv-khac', email: 'khac@gmail.com' };
const STUDENT_A = { uid: 'anon-a', firebase: { sign_in_provider: 'anonymous' } };
const DOC = 'lop-1__a';

describe('hồ sơ năng lực HS + GV', () => {
  beforeEach(() => {
    h.store = {
      classes: { 'lop-1': { name: '10Olinda', grade: '10', teacherId: 'gv-cuong' } },
      'classes/lop-1/students': { a: { name: 'An', code: 'S1' }, b: { name: 'Bình', code: 'S2' } },
      studentLinks: { 'anon-a': { classId: 'lop-1', studentId: 'a', teacherId: 'gv-cuong' } },
    };
  });

  it('HS lưu phần của mình; ô của GV gửi lên bị bỏ; lớp/mã lấy từ phiên, không theo client', async () => {
    h.claims = STUDENT_A;
    const res = await call({
      action: 'saveStudentPortfolio', classId: 'lop-khac', studentId: 'b',
      entries: { 'g10-ham-so-bac-hai': { selfLevel: 'Tốt', goal: 'Vẽ đúng parabol', teacherLevel: 'Xuất sắc', teacherComment: 'tự khen' } },
    });
    expect(res.statusCode).toBe(200);
    const saved = h.store.competencyPortfolios[DOC] as any;
    expect(saved.entries['g10-ham-so-bac-hai']).toEqual({ selfLevel: 'Tốt', goal: 'Vẽ đúng parabol' });
    expect(saved.updatedByRole).toBe('student');
    expect(h.store.competencyPortfolios['lop-khac__b']).toBeUndefined();

    const read = await call({ action: 'studentPortfolio' });
    expect(read.statusCode).toBe(200);
    expect((read.payload as any).grade).toBe(10);
    expect((read.payload as any).portfolio.entries['g10-ham-so-bac-hai'].goal).toBe('Vẽ đúng parabol');
  });

  it('GV thuộc lớp sửa được cả ô của HS, thêm mức chốt + ý kiến; ô không gửi giữ nguyên', async () => {
    h.store.competencyPortfolios = { [DOC]: { entries: { 'g10-ham-so-bac-hai': { selfLevel: 'Tốt', goal: 'cũ' } } } };
    h.claims = TEACHER;
    const res = await call({
      action: 'saveTeacherPortfolio', classId: 'lop-1', studentId: 'a',
      entries: { 'g10-ham-so-bac-hai': { goal: 'GV sửa', teacherLevel: 'Đạt yêu cầu', teacherComment: 'Cần luyện thêm' } },
    });
    expect(res.statusCode).toBe(200);
    expect((h.store.competencyPortfolios[DOC] as any).entries['g10-ham-so-bac-hai']).toEqual({
      selfLevel: 'Tốt', goal: 'GV sửa', teacherLevel: 'Đạt yêu cầu', teacherComment: 'Cần luyện thêm',
    });
  });

  it('giữ hồ sơ cũ, tách từng đợt và từng năm, chặn phiên cũ, sai khối và sửa mức của người khác', async () => {
    const scope = { academicYear: 2024, period: 'F3' };
    const id = 'LO_DIS_TO_34348';
    const legacy = { entries: { 'g10-ham-so-bac-hai': { goal: 'Giữ nguyên' } } };
    h.store.competencyPortfolios = { [DOC]: legacy };
    h.claims = STUDENT_A;
    const input = { action: 'saveStudentPortfolio', scope, revision: 0, entries: { [id]: { selfLevel: 'Tốt', teacherLevel: 'Tốt', score: 4 } } };
    expect((await call({ ...input, scope: { ...scope, period: 'abc' } })).statusCode).toBe(400);
    expect((await call({ ...input, entries: { LO_DIS_TO_34383: { selfLevel: 'Tốt' } } })).statusCode).toBe(422);
    const saved = await call(input);
    expect(saved.statusCode).toBe(200);
    expect(saved.payload?.portfolio).toMatchObject({ revision: 1, entries: { [id]: { selfLevel: 'Tốt' } } });
    expect((await call(input)).statusCode).toBe(409);
    expect(h.store.competencyPortfolios[DOC]).toEqual(legacy);
    for (const other of [{ ...scope, period: 'SE1' }, { ...scope, academicYear: 2023 }]) {
      const read = await call({ action: 'studentPortfolio', scope: other });
      expect(read.payload?.portfolio).toMatchObject({ entries: {} });
    }
    h.claims = TEACHER;
    const changed = await call({ ...input, classId: 'lop-1', studentId: 'a', action: 'saveTeacherPortfolio', revision: 1,
      entries: { [id]: { selfLevel: 'Xuất sắc', teacherLevel: 'Đạt yêu cầu' } } });
    expect(changed.statusCode).toBe(200);
    h.claims = STUDENT_A;
    const read = await call({ action: 'studentPortfolio', scope, includeHistory: true });
    expect((read.payload?.portfolio as any).entries).toEqual({ [id]: { selfLevel: 'Tốt', teacherLevel: 'Đạt yêu cầu' } });
    expect(read.payload?.history).toEqual([]);
    expect(JSON.stringify(read.payload)).not.toContain(TEACHER.uid);
  });

  it('HS chỉ xem minh chứng của mình đã duyệt, không trả đáp án, mã GV hay ghi chú nội bộ', async () => {
    h.claims = STUDENT_A;
    const createdAt = '2025-01-19';
    const scope = { academicYear: 2024, period: 'F3' };
    const loCode = 'LO_DIS_TO_34348';
    const common = { createdAt, teacherId: TEACHER.uid, classId: 'lop-1' };
    h.store.assignments = { a1: { ...common, competencyRubricApproved: true, teacherNote: 'PRIVATE',
      questionCatalog: [{ questionNumber: 'Câu 1', content: 'PRIVATE', competencyLinks: [{ loCode, competencyId: 'g10-ham-so-bac-hai' }] }] } };
    const correct = { score: 1, maxScore: 1, questionNumber: 'Câu 1', status: 'correct', expectedAnswer: 'PRIVATE' };
    const grade = { score: 1, maxScore: 1, feedback: 'PRIVATE', teacherApproved: true, questionResults: [correct] };
    const work = { ...common, assignmentId: 'a1', studentId: 'a', status: 'graded', grade };
    h.store.submissions = { ok: work, hidden: { ...work, grade: { ...grade, scoreHidden: true } },
      other: { ...work, studentId: 'b' }, pending: { ...work, grade: { ...grade, teacherApproved: false } } };
    const path = `competencyPortfolios/${DOC}/periods`;
    h.store[path] = { '2024-F3': { updatedBy: TEACHER.uid, entries: { [loCode]: { teacherLevel: 'Tốt', privateNote: 'PRIVATE' } } } };
    const response = await call({ action: 'studentPortfolio', scope, includeHistory: true });
    expect(response.statusCode).toBe(200);
    expect(response.payload?.history).toMatchObject([{ loCode, periods: { F3: 4 }, count: 1 }]);
    expect(JSON.stringify(response.payload)).not.toMatch(/PRIVATE|gv-cuong/);
    const saved = await call({ action: 'saveStudentPortfolio', scope, entries: { [loCode]: { selfLevel: 'Tốt' } } });
    expect(saved.statusCode).toBe(200);
    expect(JSON.stringify(saved.payload)).not.toMatch(/PRIVATE|gv-cuong/);
  });

  it('GV ngoài lớp bị chặn; HS lạ trong lớp → 404; HS chưa đăng nhập lớp → 403', async () => {
    h.claims = OTHER_TEACHER;
    expect((await call({ action: 'teacherPortfolio', classId: 'lop-1', studentId: 'a' })).statusCode).toBe(403);
    h.claims = TEACHER;
    expect((await call({ action: 'teacherPortfolio', classId: 'lop-1', studentId: 'z' })).statusCode).toBe(404);
    h.claims = { uid: 'anon-la', firebase: { sign_in_provider: 'anonymous' } };
    expect((await call({ action: 'studentPortfolio' })).statusCode).toBe(403);
  });

  it('bản sửa rỗng/không hợp lệ → 422, không ghi', async () => {
    h.claims = STUDENT_A;
    const res = await call({ action: 'saveStudentPortfolio', entries: { 'g11-gioi-han': { selfLevel: 'Tốt' } } });
    expect(res.statusCode).toBe(422);
    expect(h.store.competencyPortfolios).toBeUndefined();
  });
});
