import { buildLessonMap, levelOf, MIN_REQUIREMENT_EVIDENCE, requirementLevelLabel, requirementPercent,
  type ParentRequirementLine, type LessonSummary } from '../classroom/parentRequirements.js';
import { sgkChapterOf, sgkTitle } from '../curriculum/sgkToanKntt.js';
import { lessonNumbers, mathLos } from './loCatalog.js';
import type { LoHistoryRow } from './loHistory.js';

const grades = [10, 11, 12] as const;
const byCode = new Map(grades.flatMap(grade => mathLos(grade).map(lo => [lo.loCode, grade] as const)));
const numbers = (labels: readonly string[]) => [...new Set(labels.flatMap(lessonNumbers))].filter(n => n > 0);
type Criterion = Pick<LoHistoryRow, 'loCode' | 'lessons'>;

export const lessonGrade = (code?: string) => code ? byCode.get(code) : undefined;

export const namedLessons = (row: Criterion) => {
  const grade = byCode.get(row.loCode);
  const labels = numbers(row.lessons).map(n => {
    const label = 'Bài ' + n;
    const title = grade && sgkTitle(grade, label);
    return title ? label + '. ' + title : label;
  });
  return labels.length ? labels.join(' · ') : row.lessons.join(', ');
};

export interface LessonProgress extends LessonSummary {
  criteria: string[];
  fromHistory?: boolean;
}

export const lessonLevelText = (lesson: LessonSummary) => lesson.level
  ? requirementLevelLabel(lesson.level) + ' · ' + requirementPercent(lesson.percent)
  : lesson.questions === 0 ? 'Chưa có dữ liệu riêng cho bài này' : 'Chưa đủ số câu để đánh giá';

// Giữ mức trong báo cáo đã duyệt. Chỉ bổ sung bài còn thiếu bằng điểm câu xác định được bài.
export const lessonProgress = (history: readonly LoHistoryRow[], lines: readonly ParentRequirementLine[] = [],
  grade = lessonGrade(history[0]?.loCode), showCatalog = false): LessonProgress[] => {
  const saved = buildLessonMap(lines);
  const g = grades.find(n => lines[0]?.id.startsWith('T' + n + '.')) ?? grade;
  if (!g) return saved.map(l => ({ ...l, criteria:[] }));
  const catalog = mathLos(g);
  const codes = (label: string) => catalog.filter(lo => lo.lessons.includes(label) ||
    numbers(lo.lessons).some(n => lessonNumbers(label).includes(n))).map(lo => lo.loCode);
  const result: LessonProgress[] = saved.map(l => ({ ...l, criteria:codes(l.lesson) }));
  const rows = history.filter(r => byCode.get(r.loCode) === g);
  const related = numbers((showCatalog ? catalog : rows).flatMap(r => r.lessons)
    .concat(saved.filter(l => lessonNumbers(l.lesson).length > 1).map(l => l.lesson)));
  const parts = rows.flatMap(r => {
    const allowed = catalog.find(lo => lo.loCode === r.loCode)?.lessons ?? [];
    return (r.lessonEvidence ?? []).filter(p => numbers(allowed).includes(lessonNumbers(p.lesson)[0]));
  });
  for (const n of related) {
    const lesson = 'Bài ' + n;
    const title = sgkTitle(g, lesson);
    if (!title || saved.some(l => l.lesson === lesson)) continue;
    const evidence = parts.filter(p => p.lesson === lesson);
    const questions = evidence.reduce((sum,p) => sum + p.questions, 0);
    const possible = evidence.reduce((sum,p) => sum + p.possible, 0);
    const earned = evidence.reduce((sum,p) => sum + p.earned, 0);
    const percent = possible ? Math.round(1000 * earned / possible) / 10 : 0;
    result.push({ lesson, title, chapter:sgkChapterOf(g,lesson), criteria:codes(lesson), fromHistory:true,
      level:questions >= MIN_REQUIREMENT_EVIDENCE && possible > 0 ? levelOf(percent) : null,
      percent, questions, testQuestions:null, note:'' });
  }
  const position = (l: LessonSummary) => Math.max(...lessonNumbers(l.lesson),0) || (l.chapter?.from ?? 99) + 0.5;
  return result.sort((a,b) => position(a)-position(b));
};

export const lessonText = (row: Criterion, lessons: readonly LessonProgress[]) => {
  const linked = lessons.filter(l => l.criteria.includes(row.loCode));
  return linked.length ? linked.map(l => l.lesson + '. ' + l.title + ' · ' + lessonLevelText(l)).join('\n') : namedLessons(row);
};
