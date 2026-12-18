import type { AssignmentDoc, AssignmentQuestionCompetencyLink, QuestionResult, SubmissionDoc } from '../types.js';
import { normalizeQuestionKey } from '../questionCatalog.js';
import type { CompetencyEvidenceInput } from './competencyModel.js';

export interface QuestionCompetencyEvidence extends CompetencyEvidenceInput {
  submissionId: string;
  questionNumber: string;
  loCode?: string;
  sgkLesson?: string;
  yccdId?: string;
}

const finitePositive = (value: unknown): number | null => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
};

type Catalog = readonly { questionNumber: string; content?: string; maxScore?: number; competencyLinks?: readonly AssignmentQuestionCompetencyLink[] }[];
type Submission = Pick<SubmissionDoc, 'id' | 'assignmentId' | 'createdAt' | 'examCode'> & {
  grade?: { teacherApproved: boolean; feedback?: string; questionResults?: readonly QuestionResult[];
    score?: number; maxScore?: number; strengths?: readonly string[]; weaknesses?: readonly string[]; gradedAt?: string };
};

// Đề có thể đồng thời có “Câu 1”, “Bài 1”, “Câu 1a” và “Phần II – Câu 1 a)”.
const label = (number: string) => {
  const text = String(number ?? '').normalize('NFC').trim()
    .replace(/^(Câu|Bài)\s*(\d+[a-z]?)\s*\(Phần\s+(I{1,3})\)$/iu, 'Phần $3 - $1 $2')
    .replace(/^(Câu|Bài)\s*(I{1,3})\.(\d+[a-z]?)$/iu, 'Phần $2 - $1 $3');
  const prefix = /(?:^|\s)(bài|bai|câu|cau|question|q)\s*(?=\d)/iu.exec(text)?.[1];
  const kind = prefix ? (/^b/i.test(prefix) ? 'bai' : 'cau') : '';
  const key = normalizeQuestionKey(text.replace(/(\d)\s*(?:[-–—:]\s*)?(?:ý\s*)?\(?([a-z])\)?[.:]?$/iu, '$1$2'));
  return { key, kind };
};

const linksForQuestion = (links: readonly AssignmentQuestionCompetencyLink[]): AssignmentQuestionCompetencyLink[] => {
  const seen = new Set<string>();
  return links.filter(link => {
    const key = link.loCode || link.yccdId || link.competencyId;
    if (!link.competencyId || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/**
 * Tạo minh chứng năng lực từ câu đã chấm. Gộp điểm theo câu, không nhân điểm tổng cho mọi nhãn.
 * Không dùng danh mục chung khi bài có các mã đề riêng.
 */
export const buildQuestionCompetencyEvidence = (
  submission: Submission,
  assignment: { id: string; periodicTest?: AssignmentDoc['periodicTest']; examVariants?: readonly { code: string }[]; competencyTags?: ReadonlyArray<{ competencyId: string }>;
    competencyTagsApproved?: boolean; competencyRubricApproved?: boolean; questionCatalog?: Catalog; rubricQuestions?: Catalog;
    questionCatalogByExamCode?: Record<string, Catalog> },
): QuestionCompetencyEvidence[] => {
  if (!submission.grade?.teacherApproved || submission.assignmentId !== assignment.id) return [];
  const questionResults = submission.grade.questionResults ?? [];
  const byCode = assignment.questionCatalogByExamCode;
  const variants = assignment.examVariants;
  const code = submission.examCode || (variants?.length === 1 ? variants[0].code : undefined);
  if (variants?.length && !variants.some(variant => variant.code === code)) return [];
  const catalog = variants?.length || Object.keys(byCode ?? {}).length
    ? code && byCode?.[code]
    : assignment.rubricQuestions ?? assignment.questionCatalog;
  if (!Array.isArray(catalog) || assignment.competencyRubricApproved === false) return [];
  const hasQuestionLinks = catalog.some(item => (item.competencyLinks?.length ?? 0) > 0);
  if (!hasQuestionLinks || (assignment.competencyRubricApproved !== true && assignment.competencyTagsApproved !== true)) return [];
  const approvedIds = assignment.competencyTagsApproved === true && assignment.competencyRubricApproved !== true && (assignment.competencyTags?.length ?? 0) > 0
    ? new Set((assignment.competencyTags ?? []).map(tag => tag.competencyId))
    : null;

  const result: QuestionCompetencyEvidence[] = [];
  const rows = (catalog as Catalog).map(item => ({ ...label(item.questionNumber), item }));
  const matched = new Map<string, { item: Catalog[number]; question: QuestionResult } | null>();
  for (const question of questionResults) {
    const { key, kind } = label(question.questionNumber);
    const compatible = rows.filter(row => !kind || !row.kind || row.kind === kind);
    let candidates = compatible.filter(row => key && row.key === key);
    // Đề lưu theo bài, đáp án có thể chia thành a, b. Không ghép khi còn nhiều nhãn cùng số.
    if (!candidates.length && /^(?:phan:[ivx0-9]+:)?\d+(?:\.\d+)?[a-z]$/.test(key)) {
      const parent = key.slice(0, -1);
      if (questionResults.some(q => label(q.questionNumber).key === parent)
        || compatible.filter(row => row.key === parent).length !== 1) continue;
      candidates = compatible.filter(row => row.key === parent && row.item.competencyLinks?.length === 1
        && !row.item.competencyLinks[0].maxPoints
        && !compatible.some(other => other.key.slice(0, -1) === parent && /[a-z]$/.test(other.key)));
    }
    if (candidates.length !== 1) continue;
    const row = candidates[0];
    const id = row.kind + ':' + key;
    matched.set(id, matched.has(id) ? null : { item: row.item, question });
  }
  for (const entry of matched.values()) {
    if (!entry) continue;
    const { item, question } = entry;
    if (question.ignoredByTeacherInstruction || question.status === 'unreadable'
      || (question.status === 'not_attempted' && question.score !== 0)
      || (question.needsTeacherReview && !question.teacherEdited)) continue;
    const maxScore = finitePositive(question.maxScore);
    if (!maxScore || !Number.isFinite(question.score) || question.score < 0 || question.score > maxScore) continue;
    const links = linksForQuestion(item.competencyLinks ?? [])
      .filter(link => !approvedIds || approvedIds.has(link.competencyId));
    if (links.length === 0) continue;
    const explicit = links.reduce((sum, link) => sum + (finitePositive(link.maxPoints) ?? 0), 0);
    if (explicit > maxScore + 1e-8) continue;
    const weighted = links.reduce((sum, link) => sum + (finitePositive(link.weight) ?? 0), 0);
    for (const link of links) {
      const max = explicit > 0
        ? (finitePositive(link.maxPoints) ?? 0)
        : weighted > 0
          ? maxScore * (finitePositive(link.weight) ?? 0) / weighted
          : maxScore / links.length;
      if (!(max > 0)) continue;
      const score = question.score * (max / maxScore);
      result.push({
        assignmentId: assignment.id,
        submissionId: submission.id,
        questionNumber: question.questionNumber,
        competencyId: link.competencyId,
        ...(link.loCode ? { loCode: link.loCode } : {}),
        score,
        maxScore: max,
        approved: true,
        submittedAt: submission.createdAt,
        ...(submission.grade.feedback ? { feedback: submission.grade.feedback } : {}),
        ...(link.sgkLesson ? { sgkLesson: link.sgkLesson } : {}),
        ...(link.yccdId ? { yccdId: link.yccdId } : {}),
      });
    }
  }
  return result;
};

export const buildQuestionCompetencyEvidenceInputs = (
  submissions: readonly Submission[],
  assignments: readonly Parameters<typeof buildQuestionCompetencyEvidence>[1][],
): QuestionCompetencyEvidence[] => {
  const byId = new Map(assignments.map(assignment => [assignment.id, assignment]));
  return submissions.flatMap(submission => {
    if (!submission.assignmentId) return [];
    const assignment = byId.get(submission.assignmentId);
    return assignment ? buildQuestionCompetencyEvidence(submission, assignment) : [];
  });
};
