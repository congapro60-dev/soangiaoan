import { describe, expect, it } from 'vitest';
import { buildQuestionCompetencyEvidence } from './questionEvidence';
import { annotatedQuestion, questionCatalogs, reviewedCatalogs } from './questionRubric';

const assignment = {
  id: 'a1',
  competencyTagsApproved: true,
  questionCatalog: [
    { questionNumber: 'Câu 1', content: 'A', maxScore: 2, competencyLinks: [
      { competencyId: 'c1', maxPoints: 1, sgkLesson: 'Bài 1', yccdId: 'T12.01' },
      { competencyId: 'c2', maxPoints: 1, sgkLesson: 'Bài 2', yccdId: 'T12.04' },
    ] },
    { questionNumber: 'Câu 2', content: 'B', maxScore: 3, competencyLinks: [
      { competencyId: 'c1', maxPoints: 3 },
    ] },
  ],
} as const;

describe('questionEvidence', () => {
  it('tách Câu/Bài cùng số, giữ riêng từng ý và từ chối nhãn trần mơ hồ', () => {
    const labels = ['Câu 1', 'Bài 1', 'Câu 1 a)', 'Câu 1 b)', 'Câu 3a', 'Bài 3 a)', 'Phần II – Câu 1 a)', 'Phần II – Câu 1 b)', 'Phần III – Bài 2'];
    const catalog = labels.map((questionNumber, index) => ({ questionNumber, content: 'Đề thử',
      competencyLinks: [{ competencyId: 'c' + index }] }));
    const evidence = (numbers: string[]) => buildQuestionCompetencyEvidence({
      id: 's', assignmentId: 'a1', createdAt: '2026-12-16', grade: { teacherApproved: true,
        questionResults: numbers.map(questionNumber => ({ questionNumber, status: 'correct', score: 1, maxScore: 1,
          studentAnswer: '', expectedAnswer: '', errorType: '', explanation: '', correction: '', nextPractice: '', needsTeacherReview: false })),
      },
    }, { ...assignment, questionCatalog: catalog }).map(row => row.competencyId);
    expect(evidence(['Câu 1', 'Bài 1', 'Câu 1a', 'Câu 1b', 'Câu 3 a)', 'Bài 3a', 'Phần II - Câu 1a', 'Phần II - Câu 1b']))
      .toEqual(labels.slice(0, 8).map((_, index) => 'c' + index));
    expect(evidence(['Phần III – Bài 2a', 'Phần III – Bài 2b'])).toEqual(['c8', 'c8']);
    expect(evidence(['Phần III – Bài 2', 'Phần III – Bài 2a'])).toEqual(['c8']);
    expect(evidence(['1', '3a', 'Bài 1a'])).toEqual([]);
    expect(evidence(['Câu 1a (Phần II)', 'Câu 1b (Phần II)'])).toEqual(['c6', 'c7']);
    expect(evidence(['Câu 1a', 'Câu 1 a)', 'Bài 1'])).toEqual(['c1']);
    expect(evidence(['Câu 1', 'Câu 1a', 'Câu 1b'])).toEqual(['c0', 'c2', 'c3']);
  });
  it('tách nhãn từ ảnh khỏi nội dung đề, ghép từng ý SGK sau khi duyệt', () => {
    const rubricQuestions = [annotatedQuestion(10, '3.5', 'LO_DIS_TO_34353')];
    const catalog = { rubricQuestions, questionCatalog: [{ questionNumber: 'Câu 1', content: 'Đề gốc' }] };
    expect(questionCatalogs(catalog)['']).toEqual(rubricQuestions);
    const reviewed = reviewedCatalogs(catalog, 10, [{
      examCode: '', questionNumber: '3.5', links: rubricQuestions[0].competencyLinks,
    }]);
    expect(reviewed).toEqual({ rubricQuestions });
    const evidence = (numbers: string[], approved = true) => buildQuestionCompetencyEvidence({
      id: 's', assignmentId: 'a1', createdAt: '2026-12-16', grade: { teacherApproved: true,
        questionResults: numbers.map(questionNumber => ({ questionNumber, status: 'correct', score: 1, maxScore: 1,
          studentAnswer: '', expectedAnswer: '', errorType: '', explanation: '', correction: '', nextPractice: '', needsTeacherReview: false })),
      },
    }, { ...assignment, ...catalog, competencyRubricApproved: approved });
    expect(evidence(['Bài 3.5a', 'Bài 3.5 b)'])).toHaveLength(2);
    expect(evidence(['Câu 3.5', 'Câu 3.5a'])).toHaveLength(1);
    expect(evidence(['Câu 3.5', 'Bài 3.5'])).toHaveLength(0);
    expect(evidence(['3.5'], false)).toHaveLength(0);
  });
  it('nhận đúng YCCĐ ba chữ số', () => {
    expect(annotatedQuestion(11, '1', 'T11.100').competencyLinks?.[0].loCode).toBe('LO_DIS_TO_34758');
    expect(annotatedQuestion(11, '1', 'T11.126').competencyLinks?.[0].loCode).toBe('LO_DIS_TO_34763');
  });
  it('bỏ điểm ngoài miền, câu trùng và câu miễn làm, giữ 0 khi bỏ trống đã xác minh', () => {
    const row = { questionNumber: 'Câu 2', status: 'not_attempted' as 'not_attempted' | 'correct', score: 0, maxScore: 3,
      studentAnswer: '', expectedAnswer: '', errorType: '', explanation: '', correction: '', nextPractice: '', needsTeacherReview: false };
    const score = (questionResults: (typeof row & { ignoredByTeacherInstruction?: boolean })[]) => buildQuestionCompetencyEvidence({
      id: 's', assignmentId: 'a1', createdAt: '2026-12-16', grade: { teacherApproved: true, questionResults },
    }, assignment);
    expect(score([row])).toMatchObject([{ score: 0, maxScore: 3 }]);
    expect(score([{ ...row, ignoredByTeacherInstruction: true }])).toEqual([]);
    expect(score([row, { ...row, questionNumber: '2' }])).toEqual([]);
    expect(score([])).toEqual([]);
    for (const value of [-1, 4, NaN]) expect(score([{ ...row, status: 'correct', score: value }])).toEqual([]);
  });
  it('tách LO cùng nhóm, bỏ sai mã đề, bài chưa duyệt và câu chờ soát', () => {
    const submission = { id: 's', assignmentId: 'a1', createdAt: '2026-12-16', examCode: '101',
      grade: { teacherApproved: true, questionResults: [{ questionNumber: 'Câu 1', status: 'correct' as const,
        score: 2, maxScore: 2, studentAnswer: '', expectedAnswer: '', errorType: '', explanation: '', correction: '', nextPractice: '', needsTeacherReview: false }] } };
    const catalog = [{ questionNumber: 'Câu 1', content: 'A', competencyLinks: ['LO_DIS_TO_34383', 'LO_DIS_TO_34384', 'LO_DIS_TO_34384']
      .map(loCode => ({ competencyId: 'g12-khao-sat-ham-so', loCode })) }];
    const test = { ...assignment, examVariants: [{ code: '101' }, { code: '102' }], questionCatalogByExamCode: { '101': catalog } };
    expect(buildQuestionCompetencyEvidence(submission, test).map(row => [row.loCode, row.score])).toEqual([
      ['LO_DIS_TO_34383', 1], ['LO_DIS_TO_34384', 1],
    ]);
    for (const examCode of [undefined, '102', '999']) {
      expect(buildQuestionCompetencyEvidence({ ...submission, examCode }, test)).toEqual([]);
    }
    expect(buildQuestionCompetencyEvidence({ ...submission, examCode: undefined }, { ...test, examVariants: [{ code: '101' }] })).toHaveLength(2);
    expect(buildQuestionCompetencyEvidence(submission, { ...test, competencyRubricApproved: false })).toEqual([]);
    submission.grade.questionResults[0].needsTeacherReview = true;
    expect(buildQuestionCompetencyEvidence(submission, test)).toEqual([]);
  });
  it('chia điểm câu theo maxPoints, không nhân điểm tổng cho mọi năng lực', () => {
    const evidence = buildQuestionCompetencyEvidence({
      id: 's1', assignmentId: 'a1', createdAt: '2026-12-16T00:00:00Z',
      grade: {
        score: 3, maxScore: 5, feedback: '', strengths: [], weaknesses: [], gradedAt: '2026-12-16T00:00:00Z', teacherApproved: true,
        questionResults: [
          { questionNumber: 'Câu 1', status: 'partially_correct', score: 1, maxScore: 2, studentAnswer: '', expectedAnswer: '', errorType: '', explanation: '', correction: '', nextPractice: '', needsTeacherReview: false },
          { questionNumber: 'Câu 2', status: 'correct', score: 3, maxScore: 3, studentAnswer: '', expectedAnswer: '', errorType: '', explanation: '', correction: '', nextPractice: '', needsTeacherReview: false },
        ],
      },
    }, assignment);
    expect(evidence.map(item => [item.competencyId, item.score, item.maxScore])).toEqual([
      ['c1', 0.5, 1], ['c2', 0.5, 1], ['c1', 3, 3],
    ]);
  });

  it('bỏ câu chưa đọc được và bài chưa duyệt', () => {
    const base = {
      id: 's1', assignmentId: 'a1', createdAt: '2026-12-16T00:00:00Z',
      grade: { score: 0, maxScore: 5, feedback: '', strengths: [], weaknesses: [], gradedAt: '2026-12-16T00:00:00Z', teacherApproved: false,
        questionResults: [{ questionNumber: 'Câu 1', status: 'unreadable', score: 0, maxScore: 2, studentAnswer: '', expectedAnswer: '', errorType: '', explanation: '', correction: '', nextPractice: '', needsTeacherReview: true }] },
    } as const;
    expect(buildQuestionCompetencyEvidence(base, assignment)).toEqual([]);
  });

  it('không dùng link câu ngoài nhãn năng lực đã duyệt', () => {
    const evidence = buildQuestionCompetencyEvidence({
      id: 's2', assignmentId: 'a1', createdAt: '2026-12-16T00:00:00Z',
      grade: {
        score: 1, maxScore: 2, feedback: '', strengths: [], weaknesses: [], gradedAt: '2026-12-16T00:00:00Z', teacherApproved: true,
        questionResults: [{ questionNumber: 'Câu 1', status: 'partially_correct', score: 1, maxScore: 2, studentAnswer: '', expectedAnswer: '', errorType: '', explanation: '', correction: '', nextPractice: '', needsTeacherReview: false }],
      },
    }, { ...assignment, competencyTags: [{ competencyId: 'c1' }] });
    expect(evidence.map(item => item.competencyId)).toEqual(['c1']);
  });

  it('tính cả bài định kì khi điểm đã duyệt và có rubric câu', () => {
    const evidence = buildQuestionCompetencyEvidence({
      id: 'exam-s1', assignmentId: 'a1', examCode: '101', createdAt: '2026-12-16T00:00:00Z',
      grade: {
        score: 1, maxScore: 2, feedback: '', strengths: [], weaknesses: [], gradedAt: '2026-12-16T00:00:00Z', teacherApproved: true,
        questionResults: [{ questionNumber: 'Câu 1', status: 'partially_correct', score: 1, maxScore: 2, studentAnswer: '', expectedAnswer: '', errorType: '', explanation: '', correction: '', nextPractice: '', needsTeacherReview: false }],
      },
    }, { ...assignment, periodicTest: { sheetLabel: 'Cuối HKI' }, questionCatalog: undefined, questionCatalogByExamCode: { '101': assignment.questionCatalog } });
    expect(evidence.map(item => item.competencyId)).toEqual(['c1', 'c2']);
  });
});
