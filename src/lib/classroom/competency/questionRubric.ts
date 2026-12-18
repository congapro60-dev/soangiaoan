import { mathLos, resolveMathLo } from '../../ssm/loCatalog.js';
import type { AssignmentDoc, AssignmentQuestionCatalogItem, AssignmentQuestionCompetencyLink } from '../types.js';
import type { CompetencyGrade } from './framework.js';

type Catalogs = Pick<AssignmentDoc, 'questionCatalog' | 'rubricQuestions' | 'questionCatalogByExamCode' | 'examVariants'>;
export type QuestionRubricRow = {
  examCode: string;
  questionNumber: string;
  links: Pick<AssignmentQuestionCompetencyLink, 'competencyId' | 'loCode' | 'yccdId'>[];
};

export const loOptions = (grade: CompetencyGrade) => mathLos(grade).flatMap(lo =>
  (lo.competencyIds.length ? lo.competencyIds : [lo.loCode]).map(competencyId => ({ lo, competencyId })));

/** Chỉ suy ra từ mã in trên chính câu này, không từ tiêu đề chung của bài. */
export const annotatedQuestion = (grade: CompetencyGrade, questionNumber: string, content: string): AssignmentQuestionCatalogItem => {
  const codes = [...new Set(content.match(/\bLO_[A-Z0-9_]+\b/g) ?? [])];
  const yccd = [...new Set(content.match(/\bT1[012]\.\d{2,3}\b/g) ?? [])];
  const lo = codes.length <= 1 && yccd.length <= 1
    ? resolveMathLo(grade, { loCode: codes[0], yccdId: yccd[0] }) : undefined;
  if (!lo || lo.competencyIds.length > 1) return { questionNumber, content };
  return { questionNumber, content, competencyLinks: [{
    competencyId: lo.competencyIds[0] || lo.loCode, loCode: lo.loCode, sgkLesson: lo.lessons.join(', '),
    ...(yccd.length ? { yccdId: yccd[0] } : {}),
  }] };
};

export const onlineCatalog = (grade: CompetencyGrade, questions: unknown) => Array.isArray(questions)
  ? questions.flatMap((row, index) => typeof row?.content === 'string' && row.content.trim()
    ? [annotatedQuestion(grade, `Câu ${index + 1}`, row.content)] : []) : [];

export const questionCatalogs = (assignment: Catalogs): Record<string, AssignmentQuestionCatalogItem[]> => {
  if (assignment.examVariants?.length) return Object.fromEntries(assignment.examVariants.map(({ code }) =>
    [code, assignment.questionCatalogByExamCode?.[code] ?? []]));
  return Object.keys(assignment.questionCatalogByExamCode ?? {}).length
    ? { ...assignment.questionCatalogByExamCode } : { '': assignment.rubricQuestions ?? assignment.questionCatalog ?? [] };
};

/** Chỉ nhận mã do GV chọn. Nội dung, thang điểm và đáp án luôn lấy từ đề đã lưu. */
export const reviewedCatalogs = (assignment: Catalogs, grade: CompetencyGrade, input: unknown): Catalogs | null => {
  if (!Array.isArray(input) || !input.length) return null;
  const catalogs = questionCatalogs(assignment);
  let index = 0;
  for (const [code, questions] of Object.entries(catalogs)) {
    if (!questions.length) return null;
    const reviewed: AssignmentQuestionCatalogItem[] = [];
    for (const question of questions) {
      const row = input[index++];
      if (row?.examCode !== code || row.questionNumber !== question.questionNumber || !Array.isArray(row.links)) return null;
      const original = question.competencyLinks ?? [];
      const links: AssignmentQuestionCompetencyLink[] = [];
      const seen = new Set<string>();
      let changed = original.length !== row.links.length;
      for (const choice of row.links) {
        if (typeof choice?.competencyId !== 'string' || !choice.competencyId) return null;
        const old = original.find(link => link.competencyId === choice.competencyId
          && link.loCode === choice.loCode && link.yccdId === choice.yccdId);
        if (!old) changed = true;
        const lo = resolveMathLo(grade, old ?? { loCode: choice.loCode, competencyId: choice.competencyId });
        if (!lo && (!old || choice.loCode)) return null;
        const key = lo?.loCode || old?.yccdId || choice.competencyId;
        if (seen.has(key)) return null;
        seen.add(key);
        links.push(lo ? { ...old, competencyId: choice.competencyId, loCode: lo.loCode, sgkLesson: old?.sgkLesson || lo.lessons.join(', ') } : old!);
      }
      // Khi thay tập tiêu chí, chia đều thay vì giữ trọng số cũ cho một phần các mã.
      if (changed) {
        reviewed.push({ ...question, competencyLinks: links.map(({ weight: _w, maxPoints: _m, ...link }) => link) });
      } else reviewed.push({ ...question, competencyLinks: links });
    }
    catalogs[code] = reviewed;
  }
  if (index !== input.length) return null;
  if (catalogs[''] && assignment.rubricQuestions) return { rubricQuestions: catalogs[''] };
  return catalogs[''] ? { questionCatalog: catalogs[''] } : { questionCatalogByExamCode: catalogs };
};
