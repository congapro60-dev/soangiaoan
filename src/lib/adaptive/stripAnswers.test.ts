import { describe, expect, it } from 'vitest';
import { sampleAdaptiveLesson } from './sampleAdaptiveLesson';
import { stripAnswers, toPracticeLesson } from './stripAnswers';

const makeLesson = () => {
  const lesson = structuredClone(sampleAdaptiveLesson) as any;
  lesson.discoverSeedId = 'discover-seed-1';
  lesson.practiceSet = {
    recognition: [{ prompt: 'MCQ prompt', options: ['A'], correctIndex: 0, explanation: 'MCQ explanation', hints: ['MCQ hint'] }],
    comprehension: [{ context: 'TF context', statements: [{ text: 'TF text', correct: true, hint: 'TF hint' }], explanation: 'TF explanation' }],
    application: {
      short: [{ prompt: 'Short prompt', answer: 'Short answer', tolerance: 1, explanation: 'Short explanation', hints: ['Short hint'] }],
      essay: { prompt: 'Essay prompt', parts: [{ prompt: 'Essay part prompt', hint: 'Essay hint', answer: 'Essay answer' }] },
    },
  };
  lesson.bonusChallenge = {
    advancedProblem: { prompt: 'Advanced prompt', solution: 'Advanced solution' },
    applicationProblem: { prompt: 'Application prompt', solution: 'Application solution' },
    readingProblem: 'Reading prompt',
  };
  lesson.objectives[0].commonMisconceptions = [{ id: 'mis-1', title: 'Misconception', description: 'Description', remediationHint: 'Remediation hint' }];
  lesson.fiveStepFlow.steps = [{ id: 'step-1', name: 'Step', purpose: 'Purpose', estimatedMinutes: 1, teacherRole: 'Teacher role', studentAction: 'Student action', systemSupport: 'System support' }];
  lesson.generationWarnings = ['Generation warning'];
  return lesson;
};

const values = (value: unknown): unknown[] => {
  if (Array.isArray(value)) return value.flatMap(values);
  if (!value || typeof value !== 'object') return [value];
  return Object.values(value).flatMap(values);
};

describe('stripAnswers', () => {
  it('removes known secrets by path and value while preserving unknown keys', () => {
    const lesson = makeLesson();
    lesson.unknownExtra = { keepMe: 'unknown-value' };
    const stripped = stripAnswers(lesson);

    for (const secret of [
      lesson.diagnosticTest.questions[0].explanation,
      lesson.diagnosticTest.questions[0].hints?.[0],
      'MCQ explanation', 'MCQ hint', 'Short answer', 'Short explanation', 'Short hint',
      'TF explanation', 'TF hint', 'Essay answer', 'Essay hint', 'Advanced solution',
      'Application solution', 'Remediation hint', 'Teacher role', 'System support',
      'Generation warning',
    ]) expect(values(stripped)).not.toContain(secret);
    expect(stripped.diagnosticTest.questions[0]).not.toHaveProperty('correctAnswer');
    expect(stripped.practiceSet.recognition[0]).not.toHaveProperty('correctIndex');
    expect(stripped.practiceSet.comprehension[0]).not.toHaveProperty('explanation');
    expect(stripped.practiceSet.comprehension[0].statements[0]).not.toHaveProperty('correct');
    expect(stripped.practiceSet.comprehension[0].statements[0]).not.toHaveProperty('hint');
    expect(stripped.bonusChallenge.advancedProblem).toEqual({ prompt: 'Advanced prompt' });
    expect(stripped.bonusChallenge.applicationProblem).toEqual({ prompt: 'Application prompt' });
    expect((stripped as any).unknownExtra).toEqual({ keepMe: 'unknown-value' });
  });

  it('preserves route teaching text, prompts, seed, and render fields', () => {
    const lesson = makeLesson();
    const stripped = stripAnswers(lesson);
    const route = stripped.knowledgeUnits[0].routes[0];

    expect(route.explanation).toBe(lesson.knowledgeUnits[0].routes[0].explanation);
    expect(route.guidingQuestions).toEqual(lesson.knowledgeUnits[0].routes[0].guidingQuestions);
    expect(stripped.bonusChallenge.readingProblem).toBe('Reading prompt');
    expect(stripped.discoverSeedId).toBe('discover-seed-1');
    expect(stripped.diagnosticTest.questions[0]).toMatchObject({
      id: lesson.diagnosticTest.questions[0].id,
      type: lesson.diagnosticTest.questions[0].type,
      prompt: lesson.diagnosticTest.questions[0].prompt,
      options: lesson.diagnosticTest.questions[0].options,
    });
  });

  it('does not mutate the input', () => {
    const lesson = makeLesson();
    const before = structuredClone(lesson);

    stripAnswers(lesson);

    expect(lesson).toEqual(before);
  });
});

describe('toPracticeLesson', () => {
  it('giữ đáp án luyện tập, giấu bài đầu, bài cuối và ghi chú của giáo viên', () => {
    const lesson = makeLesson();
    const practice = toPracticeLesson(lesson);
    expect(practice.practiceSet).toEqual(lesson.practiceSet);
    expect(practice.knowledgeUnits.map(unit => unit.quickCheck)).toEqual(lesson.knowledgeUnits.map((unit: any) => unit.quickCheck));
    expect(practice.bonusChallenge).toEqual(lesson.bonusChallenge);
    for (const question of [...practice.diagnosticTest.questions, ...practice.exitTicket.questions]) {
      for (const key of ['correctAnswer', 'explanation', 'hints', 'rubric']) expect(question).not.toHaveProperty(key);
    }
    for (const secret of ['Remediation hint', 'Teacher role', 'System support', 'Generation warning']) expect(values(practice)).not.toContain(secret);
  });

  it('không làm lộ câu kiểm tra cuối khi câu đó có trong phần luyện tập', () => {
    const lesson = makeLesson();
    const exit = lesson.exitTicket.questions[0];
    Object.assign(exit, { prompt: 'Tính $x$: câu cuối.', correctAnswer: 'EXIT_SECRET', explanation: 'EXIT_SECRET' });
    const prompt = 'Tính $x$: câu  cuối';
    const unit = lesson.knowledgeUnits[0];
    unit.quickCheck.questions.push({ ...exit, id: 'dup', prompt });
    unit.teacherGradedQuestions = [{ ...exit, id: 'dup-open', prompt }];
    Object.assign(unit.routes[0].practiceTasks[0], { prompt, expectedAnswer: 'EXIT_SECRET', hints: ['EXIT_SECRET'] });
    Object.assign(unit.routes[0].workedExamples[0], { problem: prompt, solution: 'EXIT_SECRET', explanation: 'EXIT_SECRET', hints: ['EXIT_SECRET'] });
    Object.assign(lesson.practiceSet.recognition[0], { prompt, explanation: 'EXIT_SECRET' });
    Object.assign(lesson.practiceSet.application.short[0], { prompt, answer: 'EXIT_SECRET' });
    lesson.practiceSet.application.essay = { prompt, parts: [{ prompt: 'a', hint: 'EXIT_SECRET', answer: 'EXIT_SECRET' }] };
    lesson.bonusChallenge.advancedProblem = { prompt, solution: 'EXIT_SECRET' };
    const before = structuredClone(lesson);

    const practice = toPracticeLesson(lesson);
    expect(JSON.stringify(practice)).not.toContain('EXIT_SECRET');
    expect(practice.knowledgeUnits[0].quickCheck.questions.some(question => question.id === 'dup')).toBe(false);
    expect(practice.knowledgeUnits[0].routes[0].practiceTasks[0]).toMatchObject({ prompt, expectedAnswer: expect.stringContaining('bài kiểm tra cuối') });
    expect(lesson).toEqual(before);
  });
});
