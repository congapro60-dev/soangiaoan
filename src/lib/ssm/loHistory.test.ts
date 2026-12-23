import { describe, expect, it } from 'vitest';
import type { QuestionResult } from '../classroom/types';
import { LO_PERIODS, loPeriodDefinition, type ClassAssignment, type ClassSubmission } from './loClassScores';
import { mathLos, resolveMathLo } from './loCatalog';
import { lessonCriteria, learningSteps } from './learningSteps';
import { lessonProgress } from './lessonProgress';
import { buildLoGrid, buildLoHistory } from './loHistory';

const slope = 'LO_DIS_TO_34383', extrema = 'LO_DIS_TO_34384';
const competencyId = 'g12-khao-sat-ham-so';
const catalog = [slope, slope, extrema, 'LO_DIS_TO_34386'].map((loCode, i) => ({
  questionNumber: 'Câu ' + (i + 1), content: 'Đề thử', competencyLinks: [{ competencyId, loCode }],
}));
const assignment: ClassAssignment = { id: 'a', competencyRubricApproved: true, questionCatalog: catalog };
const result = (n: number, score: number, maxScore: number): QuestionResult => ({
  questionNumber: 'Câu ' + n, score, maxScore, needsTeacherReview: false,
  status: score === maxScore ? 'correct' : score ? 'partially_correct' : 'incorrect',
  expectedAnswer: '', studentAnswer: '', errorType: '', explanation: '', correction: '', nextPractice: '',
});
const paper = (createdAt: string, earned = 1): ClassSubmission => ({
  createdAt, id: createdAt, studentId: 's', assignmentId: 'a', status: 'graded',
  grade: { score: 2 + earned, maxScore: 6, teacherApproved: true,
    questionResults: [result(1, 1, 1), result(2, earned, 3), result(3, 0, 1), result(4, 1, 1)] },
});
const progress = (subs: ClassSubmission[], a = assignment, until?: string) =>
  buildLoHistory(12, subs, [a], 2026, until);
const s = paper('2026-09-20');

describe('VN Toán · 24 biểu mẫu SSM 2026–2027', () => {
  it('đủ số LO của từng đợt, từng khối và đầy đủ mã phân cấp', () => {
    const counts = { 10: [5,6,4,8,3,6,3,9], 11: [6,6,5,12,8,10,6,13], 12: [7,8,9,11,17,17,17,16] };
    const codes = new Set<string>();
    for (const grade of [10, 11, 12] as const) {
      const items = mathLos(grade);
      expect(LO_PERIODS.map(p => items.filter(lo => lo.periods.includes(p)).length)).toEqual(counts[grade]);
      for (const lo of items) {
        expect(lo.fpCode).toMatch(/^FP_DIS_TO_\d+$/);
        expect(lo.psCode).toMatch(/^PS_DIS_TO_\d+$/);
        expect(lo.lessons.length).toBeGreaterThan(0);
        expect(resolveMathLo(grade, { loCode: lo.loCode, sgkLesson: lo.lessons.join(', ') })).toBe(lo);
        codes.add(lo.loCode);
      }
    }
    expect(codes.size).toBe(56);
  });
  it('không đồng nhất hai yêu cầu trong một bài, không đoán tiêu chí từ nhóm rộng', () => {
    expect(resolveMathLo(12, { yccdId: 'T12.02' })?.loCode).toBe(slope);
    expect(resolveMathLo(12, { yccdId: 'T12.03' })).toBeUndefined();
    expect(resolveMathLo(12, { yccdId: 'T12.03', loCode: extrema })?.lessons).toContain('Bài 1');
    expect(resolveMathLo(12, { loCode: slope, sgkLesson: 'Bài 16' })).toBeUndefined();
    expect(resolveMathLo(12, { loCode: slope, yccdId: 'T12.04' })).toBeUndefined();
    expect(resolveMathLo(12, { competencyId })).toBeUndefined();
    expect(resolveMathLo(11, { yccdId: 'T11.125' })?.lessons).toEqual(['Bài 29']);
    expect(resolveMathLo(11, { yccdId: 'T11.126' })?.lessons).toEqual(['Bài 30']);
    expect(resolveMathLo(10, { loCode: slope })).toBeUndefined();
  });
  it('cộng tử và mẫu theo bài, lấy mức tốt nhất riêng từng đợt, năm và lần chấm lại', () => {
    const better = paper('2026-11-05', 3), later = paper('2026-11-30', 0);
    const rows = progress([s, s, better, later, paper('2027-02-28', 2), paper('2027-04-04', 1)]);
    expect(rows[0]).toMatchObject({ loCode: slope, count: 5, best: 4, periods:
      { F1: 2, IA1: 2, F2: 4, SE1: 4, F3: 3, IA2: 3, F4: 2, SE2: 2 } });
    expect(rows[1]).toMatchObject({ loCode: extrema, best: 0, count: 5 });
    expect(rows[2].periods.SE2).toBeUndefined();
    expect(progress([s, later])[0].best).toBe(2);
    expect(progress([paper('2027-05-02')])[2]).toMatchObject({ best: 4, periods: {} });
  });
  it('giữ lần nộp gần nhất theo giờ thực, tách khỏi điểm cao nhất và các đợt trùng tháng', () => {
    const recent = paper('2026-11-21T17:05:00Z', 1), old = paper('2026-11-22T00:01:00+07:00', 3);
    const hidden = paper('2026-11-23', 0);
    hidden.grade!.scoreHidden = true;
    const rows = progress([recent, hidden, old, old, paper('2026-11-24', 0)], assignment, '2026-11-23');
    expect(rows[0]).toMatchObject({ count: 2, best: 4, periods: { F2: 4, SE1: 4 } });
    expect(rows[0].latest).toEqual({ day: '2026-11-22', mark: 2, questions:2 });
    expect(rows[1].latest).toEqual({ day: '2026-11-22', mark: 0, questions:1 });
    const tied = { ...old, id: 'z', createdAt: recent.createdAt };
    expect(progress([tied, recent])).toEqual(progress([recent, tied]));
  });
  it('xử lý tháng nhuận, ngày giờ VN, bài nộp muộn và ngày chốt', () => {
    expect(loPeriodDefinition('F3', 2027).to).toBe('2028-02-29');
    expect(progress([paper('2026-10-31T17:00:00Z')])[0].periods).toEqual({ F2: 2, SE1: 2 });
    const late = paper('2026-11-01'), due = { ...assignment, dueAt: '2026-10-30' };
    expect(progress([late], due)[0].periods).toEqual({ IA1: 2 });
    // Hạn bài quyết định thứ tự học, ngày nộp vẫn dùng cho Excel của giáo viên.
    expect(progress([late], due)[0].latest).toEqual({ day: '2026-10-30', mark: 2, questions:2 });
    expect(progress([late], due)[0].lastSubmission).toEqual({day:'2026-11-01',mark:2});
    expect(progress([late], due, '2026-10-31')).toEqual([]);
    expect(progress([paper('2026-02-29'), paper('2026-07-01'), paper('2027-08-01')])).toEqual([]);
  });
  it('thiếu điểm câu, sai mã đề, sai học sinh, chưa duyệt và điểm đang đối chiếu đều không suy từ điểm tổng', () => {
    const variants = { ...assignment, questionCatalogByExamCode: { A: catalog } };
    expect(progress([s], variants)).toEqual([]);
    expect(progress([{ ...s, examCode: 'B' }], variants)).toEqual([]);
    expect(progress([{ ...s, examCode: 'A' }], variants)[0].best).toBe(2);
    expect(progress([s], { ...assignment, competencyRubricApproved: false })).toEqual([]);
    expect(progress([s, { ...s, studentId: 't' }])).toEqual([]);
    expect(progress([{ ...s, status: 'grading' }])).toEqual([]);
    for (const extra of [{ teacherApproved: false }, { questionResults: [] }, { scoreHidden: true },
      { awaitingClarification: true }, { examCheck: { mismatch: true, sheetScore: 2, sheetLabel: 'HKI', diff: 1 } }])
      expect(progress([{ ...s, grade: { ...s.grade!, ...extra } }])).toEqual([]);
  });
  it('giữ riêng điểm tổng lệch điểm từng câu và bài giao cho nhóm khác', () => {
    expect(progress([{ ...s, grade: { ...s.grade!, score: 5 } }])).toEqual([]);
    expect(progress([s], { ...assignment, targetStudentIds: ['hs-khac'] })).toEqual([]);
    expect(progress([{ ...s, grade: { ...s.grade!, score: 5, maxScore: 10 } }])[0].best).toBe(2);
  });

  it('khớp đúng mã HS, giữ số 0 khác N, chặn trùng mã', () => {
    const roster = [{ id: 's', code: ' 01' }, { id: 't', code: '02' }];
    const grid = buildLoGrid(12, roster, [s], [assignment], 'F1', 2026);
    expect(grid['01'][slope]).toBe(2);
    expect(grid['01'][extrema]).toBe(0);
    expect(grid['02'][extrema]).toBe('N');
    expect(() => buildLoGrid(12, [...roster, roster[0]], [s], [assignment], 'F1', 2026)).toThrow(/Trùng/);
  });
});

it('chỉ tính mức hiểu bài từ câu xác định đúng một bài, không nhân điểm nhiều bài', () => {
  const a = {...assignment, questionCatalog:catalog.map((q,i) => ({...q,
    competencyLinks:q.competencyLinks.map(l=>({...l,sgkLesson:i<3?'Bài 1':'Bài 3'}))}))};
  expect(progress([s])[0].lessonEvidence).toBeUndefined();
  const rows = progress([s,s],a);
  expect(rows[0].lessonEvidence).toEqual([{lesson:'Bài 1',questions:2,earned:2,possible:4}]);
  expect(rows[1].lessonEvidence).toEqual([{lesson:'Bài 1',questions:1,earned:0,possible:1}]);
  const double = {...a, questionCatalog:a.questionCatalog.map((q,i) => i ? q : {...q,
    competencyLinks:[...q.competencyLinks, {competencyId,loCode:extrema,sgkLesson:'Bài 1'}]})};
  expect(lessonProgress(progress([s],double))[0]).toMatchObject({questions:3,percent:40});
  const lessons = lessonProgress(rows);
  expect(lessons.find(l => l.lesson === 'Bài 1')).toMatchObject({level:'chua',percent:40,questions:3});
  expect(lessons.find(l => l.lesson === 'Bài 5')).toMatchObject({level:null,questions:0});
  expect(lessonProgress(rows,[{id:'T12.01',level:'vung',evidence:5,percent:90,note:''}])[0])
    .toMatchObject({level:'vung',percent:90});
});

it('giữ 79 tên bài theo từng khối và tách hoạt động trải nghiệm khỏi các bài đánh số', () => {
  for (const grade of [10,11,12] as const) {
    const all = lessonProgress([], [], grade, true);
    expect(all).toHaveLength({10:27,11:33,12:19}[grade]);
    expect(all.every((l,i) => l.lesson === 'Bài '+(i+1) && l.title && l.level===null)).toBe(true);
    const codes = all.flatMap(l => l.criteria);
    expect(mathLos(grade).filter(l => !codes.includes(l.loCode)).map(l=>l.loCode))
      .toEqual(grade === 11 ? ['LO_DIS_TO_34764'] : []);
  }
});

const sample = (id:string, due:string, n:number, correct:number, submitted = due) => {
  const questionResults = Array.from({length:n}, (_,i) => result(i+1,Number(i<correct),1));
  const a = { ...assignment, id, dueAt:due, questionCatalog:questionResults.map(r => ({...catalog[0],questionNumber:r.questionNumber})) };
  const s = {...paper(submitted), id, assignmentId:id, grade:{teacherApproved:true,score:correct,maxScore:n,questionResults}};
  return { a, s };
};
const trial = (...cases:ReturnType<typeof sample>[]) => {
  const history = buildLoHistory(12,cases.map(c=>c.s),cases.map(c=>c.a),2026);
  const lessons = lessonProgress(history);
  return lessonCriteria(lessons,history).forLesson(lessons[0])[0];
};

it('QA1.1 một câu không lấn át tám câu, bảng giáo viên giữ 4', () => {
  const a = sample('a','2026-11-20',1,1), b = sample('b','2026-12-15',8,3);
  expect(buildLoGrid(12,[{id:'s',code:'01'}],[a.s,b.s],[a.a,b.a],'SE1',2026)['01'][slope]).toBe(4);
  expect(trial(a,b).score).toContain('1,5/4');
  expect(trial(a).score).toBe('Mới có 1 câu, chưa kết luận');
  expect(trial(a).history).not.toContain('/4');
  expect(trial(b,sample('c','2026-12-17',1,0)).recent).toContain('1 câu');
});
it('QA1.3 bài tháng 9 nộp muộn không thay bài thi tháng 12', () => {
  const row = trial(sample('a','2026-09-10',4,1,'2026-12-20'),sample('b','2026-12-15',4,4));
  expect(row.recent).toContain('Bài gần nhất (15/12/2026) · 4/4');
});
it('QA1.4 ưu tiên cùng một bài ở đầu báo cáo và danh sách, bỏ bài tốt đều', () => {
  const history = [34745,34747].map((n,i)=>({
    ...mathLos(11).find(l=>l.loCode==='LO_DIS_TO_'+n)!, count:2,
    periods:{F1:4 as const,SE1:4 as const},best:4 as const,latest:{day:'2026-12-15',mark:i?4:2,questions:4},
    family:{questions:4,best:4 as const,periods:{F1:4 as const,SE1:4 as const}},
    lessonEvidence:[{lesson:i?'Bài 5':'Bài 1',questions:8,possible:10,earned:i?9:8}],
  }));
  const guide = learningSteps(history);
  expect(guide?.priorities.map(l=>l.lesson)).toEqual(['Bài 1']);
  expect(guide?.code).toBe(history[0].loCode);
  expect(learningSteps(history.slice(1))?.priorities).toEqual([]);
});
