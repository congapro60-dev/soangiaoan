import { teaching } from './learningSteps';
export { teaching } from './learningSteps';
import type { CompetencyGrade } from '../classroom/competency/framework';
import { isRealDay, schoolYearStart, vnDay } from '../classroom/reportPeriod';
import { LO_PERIODS, loPeriodDefinition, type ClassAssignment, type ClassSubmission } from './loClassScores';
import { buildLoHistory, loScoreConflict } from './loHistory';
import { mathLos, type MathLo } from './loCatalog';

export const achievement = (n: number | null) =>
  n === null || !Number.isFinite(n) || n < 0 || n > 4 ? null :
  n >= 3.6 ? 'AD' : n >= 3.1 ? 'PR/AD' : n >= 2.6 ? 'PR' : n >= 2.1 ? 'EM/PR' :
  n >= 1.6 ? 'EM' : n >= 1.1 ? 'NV/EM' : 'NV';

export const classKpi = (values: (number | null)[]) => {
  const valid = values.filter((n): n is number => !!achievement(n));
  return { target: Math.ceil(values.length * 72 / 100), known: valid.length,
    pass: valid.filter(n => n >= 2.6).length, missing: values.length - valid.length };
};

type Source = { title: string; date: string; code?: string; questions: string[]; earned: number; possible: number };
type Skill = MathLo & { mark: number; previous: number | null; sources: Source[] };
const mean = (ns: number[]) => ns.length ? ns.reduce((a,b) => a+b,0) / ns.length : null;
export const formsOf = (q: number) => LO_PERIODS.slice((q - 1) * 2, q * 2);

export const reviewQuarter = (grade: CompetencyGrade, id: string, submissions: readonly ClassSubmission[],
  assignments: readonly ClassAssignment[], quarter: number, today: string) => {
  const year = schoolYearStart(today);
  const forms = formsOf(quarter);
  const from = loPeriodDefinition(forms[0], year).from;
  const to = loPeriodDefinition(forms[1], year).to;
  const own = submissions.filter(s => s.studentId === id);
  const sources = new Map<string, Source[]>();
  const history = buildLoHistory(grade, own, assignments, year, today, undefined, (code, e) => {
    if (!forms.some(key => e.periods.includes(key))) return;
    const list = sources.get(code) ?? [];
    list.push({title:e.assignment.title || 'Bài đã duyệt', date:e.day, code:e.submission.examCode,
      questions:e.questions, earned:e.earned, possible:e.possible});
    sources.set(code, list);
  });
  const skills: Skill[] = [];
  const expected = mathLos(grade).filter(lo => forms.some(key => lo.periods.includes(key)));
  for (const lo of expected) {
    const row = history.find(r => r.loCode === lo.loCode);
    if (!row) continue;
    const best = (q: number) => q < 1 ? null : formsOf(q).reduce<number|null>((v, k) => {
      const n = row.periods[k];
      return typeof n === 'number' ? Math.max(v ?? 0, n) : v;
    }, null);
    const mark = best(quarter);
    if (mark !== null) skills.push({...lo, mark, previous:best(quarter-1), sources:sources.get(lo.loCode) ?? []});
  }
  // Điểm bài làm giữ nguyên tổng GV duyệt, kể cả khi cần rà điểm từng câu.
  const byId = new Map(assignments.map(a => [a.id,a]));
  const scores = new Map<string, number>();
  const pending: Pick<Source, 'title' | 'date' | 'code' | 'questions'>[] = [];
  let conflicts = 0;
  for (const s of own) {
    const a = s.assignmentId && byId.get(s.assignmentId);
    const g = s.grade;
    if (!a || !s.id || scores.has(s.id) || (s.status && s.status !== 'graded') || !g?.teacherApproved ||
      g.scoreHidden || g.awaitingClarification || (a.targetStudentIds?.length && !a.targetStudentIds.includes(id)) ||
      !Number.isFinite(g.score) || !Number.isFinite(g.maxScore) || g.maxScore <= 0 || g.score < 0 || g.score > g.maxScore) continue;
    const date = a.dueAt || a.createdAt || s.createdAt;
    if (!date || !s.createdAt || !isRealDay(date.slice(0,10)) || !isRealDay(s.createdAt.slice(0,10))) continue;
    const day = vnDay(date);
    if (day < from || day > to || day > today || vnDay(s.createdAt) > today) continue;
    scores.set(s.id, g.score * 10 / g.maxScore);
    if (loScoreConflict(s)) { conflicts++; continue; }
    const questions = g.questionResults?.filter(q => !q.ignoredByTeacherInstruction && q.needsTeacherReview && !q.teacherEdited)
      .map(q => q.questionNumber);
    if (questions?.length) pending.push({title:a.title || 'Bài đã duyệt', date:day, code:s.examCode, questions});
  }
  return {skills, expected:expected.length, conflicts, pending, count:scores.size,
    average10:mean([...scores.values()]), average4:mean(skills.map(s => s.mark))};
};

export const draftFeedback = (skills: Skill[], seed: string) => {
  if (!skills.length) return '';
  const ordered = [...skills].sort((a,b) => b.mark - a.mark);
  const index = Array.from(seed).reduce((n,c) => (31*n + c.charCodeAt(0)) >>> 0, 0);
  const tied = ordered.filter(s => s.mark === ordered[0].mark);
  const top = tied[index % tied.length];
  const other = ordered.find(s => s !== top && s.mark >= 2.6);
  const revisit = ordered.filter(s => s.mark < 2.6 && s.previous !== null && s.previous >= 2.6)
    .sort((a,b) => (b.previous! - b.mark) - (a.previous! - a.mark))[0];
  const focus = revisit ?? ordered.slice().reverse().find(s => s !== top) ?? top;
  const topic = (s:Skill) => teaching[s.loCode.slice(-5)]?.[0] ?? 'nội dung vừa học';
  const action = teaching[focus.loCode.slice(-5)]?.[1] ?? 'đối chiếu từng bước giải với giả thiết';
  const improving = ordered.find(s => s.previous !== null && s.mark > s.previous);
  const opening = top.mark >= 2.6 ? [
    'Qua các bài đã chấm, con thể hiện khá rõ thế mạnh ở phần ' + topic(top) + '.',
    'Kết quả học tập của con nổi bật ở những bài toán về ' + topic(top) + '.',
    'Trong các nội dung đã học, con vận dụng kiến thức khá vững khi giải bài toán về ' + topic(top) + '.',
  ][index % 3] : top.mark > 0
    ? 'Qua bài làm, con đã thực hiện được một phần yêu cầu về ' + topic(top) + '.'
    : 'Ở phần ' + topic(top) + ', con cần thêm thời gian để làm quen với cách giải từng dạng bài.';
  const second = improving ? (improving === top
    ? 'So với quý trước, kết quả của con ở nội dung này đã tiến bộ.'
    : 'So với quý trước, con cũng có tiến bộ ở phần ' + topic(improving) + '.')
    : other && other !== focus ? 'Con cũng đáp ứng tốt yêu cầu của các bài về ' + topic(other) + '.'
    : top.mark >= 2.6 ? 'Con có thể thử sức với một bài có cách hỏi khác và trình bày lí do chọn cách giải.'
    : 'Con hãy bắt đầu bằng việc nói lại điều đề bài yêu cầu và xác định dữ kiện cần dùng.';
  const target = revisit
    ? 'Ở phần ' + topic(revisit) + ', con từng làm tốt trong quý trước. Khi ôn lại, con hãy '
    : focus === top ? 'Khi luyện tập, con hãy ' : focus.mark >= 2.6
    ? 'Để phát huy kết quả ở phần ' + topic(focus) + ', con có thể '
    : 'Để vững hơn ở phần ' + topic(focus) + ', con nên ';
  const end = [
    'Sau đó, con thử làm lại một bài tương tự mà không nhìn lời giải và tự kiểm tra từng bước.',
    'Khi đối chiếu với bài đã chữa, con hãy đánh dấu bước khiến mình phải cân nhắc và giải thích lại bằng lời của con.',
    'Ở bài tiếp theo, con hãy dành ít phút kiểm tra xem kết luận đã trả lời đúng câu hỏi của đề hay chưa.',
  ][Math.floor(index/3) % 3];
  return [opening, second, target + action + '.', end].join(' ');
};
