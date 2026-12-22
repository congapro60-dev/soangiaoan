import { MIN_REQUIREMENT_EVIDENCE } from '../classroom/parentRequirements.js';
import type { CompetencyGrade } from '../classroom/competency/framework.js';
import { buildQuestionCompetencyEvidence } from '../classroom/competency/questionEvidence.js';
import { isRealDay, vnDay } from '../classroom/reportPeriod.js';
import { yccdById } from '../curriculum/yccdToan.js';
import { lessonNumbers, mathLos, resolveMathLo } from './loCatalog.js';
import { LO_PERIODS, loPeriodDefinition, type ClassAssignment, type ClassSubmission, type LoPeriodKey, type RosterEntry } from './loClassScores.js';
import { toScale4, type LoMark } from './loScore.js';

export interface LessonEvidence {
  lesson: string;
  questions: number;
  earned: number;
  possible: number;
}

export interface LoHistoryRow {
  lessonEvidence?: LessonEvidence[];
  loCode: string;
  description: string;
  lessons: string[];
  periods: Partial<Record<LoPeriodKey, LoMark>>;
  best: LoMark;
  /** Bảng GV giữ mọi điểm. Bản gia đình dùng riêng những bài đủ số câu. */
  family?: { questions: number; best: LoMark; periods: Partial<Record<LoPeriodKey, LoMark>> };
  bestQuestions?: number;
  lastSubmission?: { day: string; mark: number };
  latest?: { day: string; mark: number; questions?: number };
  count: number;
}

const validDay = (date: string) => typeof date === 'string' && isRealDay(date.slice(0, 10)) ? vnDay(date) : '';

/** Điểm tổng đã duyệt có thể là điểm ghi tay. Không phân bổ chênh lệch vào từng câu. */
export const loScoreConflict = (s: ClassSubmission): boolean => {
  const g = s.grade;
  if (g?.examCheck?.mismatch) return true;
  if (!g?.questionResults?.length || !(g.maxScore > 0)) return false;
  let score = 0, max = 0;
  for (const q of g.questionResults) {
    if (q.ignoredByTeacherInstruction) continue;
    score += q.score;
    max += q.maxScore;
  }
  return !Number.isFinite(score) || !Number.isFinite(max) || max <= 0
    || Math.abs(score / max - g.score / g.maxScore) > 0.00500001;
};

/** Một học sinh, một năm học. Tính lại từ bản chấm hiện hành để việc sửa/hủy duyệt có hiệu lực ngay. */
export const buildLoHistory = (
  grade: CompetencyGrade, submissions: readonly ClassSubmission[], assignments: readonly ClassAssignment[],
  academicYear: number, cutoff?: string, scale?: readonly number[],
  onEvidence?: (loCode: string, source: { assignment: ClassAssignment; submission: ClassSubmission;
    questions: string[]; day: string; mark: number; earned: number; possible: number; periods: LoPeriodKey[] }) => void,
  pendingReview?: { title:string; day:string }[],
): LoHistoryRow[] => {
  if (!Number.isInteger(academicYear) || academicYear < 2000 || academicYear > 9998
    || (cutoff !== undefined && !isRealDay(cutoff)) || new Set(submissions.map(s => s.studentId)).size !== 1) return [];
  const periods = LO_PERIODS.map(key => loPeriodDefinition(key, academicYear));
  const byId = new Map(assignments.map(a => [a.id, a]));
  const rows = new Map<string, LoHistoryRow>();
  const submittedByCode = new Map<string, { time: number; id: string }>();
  const latestByCode = new Map<string, { time: number; id: string }>();
  const seen = new Set<string>();
  const byLesson = new Map<string, LessonEvidence[]>();
  for (const s of submissions) {
    const a = s.assignmentId && byId.get(s.assignmentId);
    const g = s.grade;
    if (!s.studentId || !s.id || !a || seen.has(s.id) || (s.status && s.status !== 'graded')
      || (a.targetStudentIds?.length && !a.targetStudentIds.includes(s.studentId))
      || !g?.teacherApproved || g.scoreHidden || g.awaitingClarification
      || !Number.isFinite(g.score) || !Number.isFinite(g.maxScore) || g.maxScore <= 0
      || g.score < 0 || g.score > g.maxScore || !g.questionResults?.length) continue;
    const submitted = validDay(s.createdAt);
    const day = validDay(a.dueAt || a.createdAt || s.createdAt);
    if (!submitted || day < periods[0].from || day > periods[periods.length - 1].to
      || (cutoff && (submitted > cutoff || day > cutoff))) continue;
    if (loScoreConflict(s)) {
      const title = a.title?.trim() || 'chưa đặt tên';
      if (pendingReview && !pendingReview.some(p => p.day === day && p.title === title)) pendingReview.push({title, day});
      continue;
    }
    seen.add(s.id);
    const time = Date.parse(s.createdAt);
    const evidence = buildQuestionCompetencyEvidence({
      id: s.id, assignmentId: a.id, examCode: s.examCode, createdAt: s.createdAt,
      grade: { questionResults: g.questionResults, teacherApproved: true },
    }, a);
    const totals = new Map<string, { earned: number; possible: number; questions: string[] }>();
    const counted = new Set<string>();
    for (const item of evidence) {
      const lo = resolveMathLo(grade, item);
      if (!lo) continue;
      // Chỉ cộng câu xác định được đúng một bài. Nhiều tiêu chí cùng bài vẫn chỉ là một câu.
      const allowed = lo.lessons.flatMap(lessonNumbers);
      const declared = item.sgkLesson ? lessonNumbers(item.sgkLesson) : allowed;
      const yccd = item.yccdId && yccdById(item.yccdId);
      const candidates = new Set((yccd ? lessonNumbers(yccd.sgk) : declared)
        .filter(n => n > 0 && allowed.includes(n) && declared.includes(n)));
      if (candidates.size === 1) {
        const lesson = 'Bài ' + [...candidates][0];
        const list = byLesson.get(lo.loCode) ?? [];
        let part = list.find(p => p.lesson === lesson);
        if (!part) {
          part = { lesson, questions:0, earned:0, possible:0 };
          list.push(part);
          byLesson.set(lo.loCode, list);
        }
        const key = lesson + ':' + item.questionNumber;
        if (!counted.has(key)) part.questions++;
        counted.add(key);
        part.earned += item.score;
        part.possible += item.maxScore;
      }
      const total = totals.get(lo.loCode) ?? { earned: 0, possible: 0, questions: [] };
      total.questions.push(item.questionNumber);
      total.earned += item.score;
      total.possible += item.maxScore;
      totals.set(lo.loCode, total);
    }
    for (const { loCode, description, lessons, periods: forms } of mathLos(grade)) {
      const total = totals.get(loCode);
      if (!total) continue;
      const mark = toScale4(total.earned / total.possible * 10, scale);
      if (mark === 'N') continue;
      const row: LoHistoryRow = rows.get(loCode) ?? { loCode, description, lessons, periods: {}, best: mark, count: 0 };
      if (byLesson.has(loCode)) row.lessonEvidence = byLesson.get(loCode);
      row.count++;
      const questions = new Set(total.questions).size;
      const family: NonNullable<LoHistoryRow['family']> = row.family ??= { questions:0, best:'N', periods:{} };
      family.questions = Math.max(family.questions, questions);
      const enough = questions >= MIN_REQUIREMENT_EVIDENCE;
      if (enough && (family.best === 'N' || mark > family.best)) family.best = mark;
      const newer = (previous?: {time:number; id:string}) => !previous || time > previous.time
        || (time === previous.time && s.id! > previous.id);
      if (newer(submittedByCode.get(loCode))) {
        submittedByCode.set(loCode, {time, id:s.id});
        row.lastSubmission = {day:submitted, mark};
      }
      if (!row.latest || day > row.latest.day || (day === row.latest.day && newer(latestByCode.get(loCode)))) {
        latestByCode.set(loCode, {time, id:s.id});
        row.latest = {day, mark, questions};
      }
      if (row.best === 'N' || mark > row.best) {
        row.best = mark;
        row.bestQuestions = questions;
      } else if (row.best === mark) row.bestQuestions = Math.max(row.bestQuestions ?? 0, questions);
      for (const { key, from, to } of periods) {
        if (!forms.includes(key) || day < from || day > to) continue;
        const peak = family.periods[key];
        if (enough && (peak == null || peak === 'N' || mark > peak)) family.periods[key] = mark;
        const old = row.periods[key];
        if (old == null || old === 'N' || mark > old) row.periods[key] = mark;
      }
      onEvidence?.(loCode, { assignment: a, submission: s, day, mark, ...total,
        periods: periods.filter(p => forms.includes(p.key) && day >= p.from && day <= p.to).map(p => p.key) });
      rows.set(loCode, row);
    }
  }
  return [...rows.values()].sort((a, b) => a.loCode.localeCompare(b.loCode));
};

export const buildLoGrid = (
  grade: CompetencyGrade, roster: readonly RosterEntry[], submissions: readonly ClassSubmission[],
  assignments: readonly ClassAssignment[], period: LoPeriodKey, academicYear: number,
  scale?: readonly number[], cutoff?: string,
): Record<string, Record<string, LoMark>> => {
  const columns = mathLos(grade).filter(lo => lo.periods.includes(period));
  const entries = roster.filter(r => r.id && r.code.trim());
  if (new Set(entries.map(r => r.code.trim())).size !== entries.length || new Set(entries.map(r => r.id)).size !== entries.length)
    throw new Error('Trùng mã học sinh trong lớp. Cần kiểm tra danh sách trước khi tính điểm.');
  return Object.fromEntries(entries.map(r => {
    const rows = buildLoHistory(grade, submissions.filter(s => s.studentId === r.id), assignments, academicYear, cutoff, scale);
    return [r.code.trim(), Object.fromEntries(columns.map(lo =>
      [lo.loCode, rows.find(row => row.loCode === lo.loCode)?.periods[period] ?? 'N']))];
  }));
};
