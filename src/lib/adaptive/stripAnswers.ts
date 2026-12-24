import type {
  AdaptiveAssessment,
  AdaptiveLesson,
  AdaptiveQuestion,
  CommonMisconception,
  FiveStepItem,
  LearningRouteContent,
  PracticeEssay,
  PracticeEssayPart,
  PracticeMCQ,
  PracticeSet,
  PracticeShort,
  PracticeTask,
  PracticeTFGroup,
  PracticeTFStatement,
  WorkedExample,
} from './types.js';

export type StudentWorkedExample = Omit<WorkedExample, 'solution' | 'explanation' | 'hints' | 'aiRubric'>;
export type StudentPracticeTask = Omit<PracticeTask, 'expectedAnswer' | 'hints'>;
export type StudentLearningRouteContent = Omit<LearningRouteContent, 'guidingAnswers' | 'aiTutorPrompt' | 'workedExamples' | 'practiceTasks'> & {
  workedExamples: StudentWorkedExample[];
  practiceTasks: StudentPracticeTask[];
};
export type StudentAdaptiveQuestion = Omit<AdaptiveQuestion, 'correctAnswer' | 'explanation' | 'hints'>;
export type StudentAdaptiveAssessment = Omit<AdaptiveAssessment, 'questions'> & {
  questions: StudentAdaptiveQuestion[];
};
export type StudentPracticeMCQ = Omit<PracticeMCQ, 'correctIndex' | 'explanation' | 'hints'>;
export type StudentPracticeTFStatement = Omit<PracticeTFStatement, 'correct' | 'hint'>;
export type StudentPracticeTFGroup = Omit<PracticeTFGroup, 'explanation' | 'statements'> & {
  statements: StudentPracticeTFStatement[];
};
export type StudentPracticeShort = Omit<PracticeShort, 'answer' | 'explanation' | 'hints' | 'tolerance'>;
export type StudentPracticeEssayPart = Omit<PracticeEssayPart, 'answer' | 'hint'>;
export type StudentPracticeEssay = Omit<PracticeEssay, 'parts'> & {
  parts: StudentPracticeEssayPart[];
};
export type StudentPracticeSet = Omit<PracticeSet, 'recognition' | 'comprehension' | 'application'> & {
  recognition: StudentPracticeMCQ[];
  comprehension: StudentPracticeTFGroup[];
  application: {
    short: StudentPracticeShort[];
    essay: StudentPracticeEssay | null;
  };
};
export type StudentFiveStepItem = Omit<FiveStepItem, 'teacherRole' | 'systemSupport'>;
export type StudentCommonMisconception = Omit<CommonMisconception, 'remediationHint'>;
export type StudentKnowledgeUnit = Omit<AdaptiveLesson['knowledgeUnits'][number], 'routes' | 'quickCheck' | 'supportTasks' | 'enrichmentTasks'> & {
  routes: StudentLearningRouteContent[];
  quickCheck: StudentAdaptiveAssessment;
  supportTasks?: StudentPracticeTask[];
  enrichmentTasks?: StudentPracticeTask[];
};
export type StudentAdaptiveLesson = Omit<AdaptiveLesson, 'fiveStepFlow' | 'objectives' | 'knowledgeUnits' | 'diagnosticTest' | 'exitTicket' | 'practiceSet' | 'bonusChallenge' | 'generationWarnings'> & {
  fiveStepFlow: { steps: StudentFiveStepItem[] };
  objectives: Array<Omit<AdaptiveLesson['objectives'][number], 'commonMisconceptions'> & { commonMisconceptions: StudentCommonMisconception[] }>;
  knowledgeUnits: StudentKnowledgeUnit[];
  diagnosticTest: StudentAdaptiveAssessment;
  exitTicket: StudentAdaptiveAssessment;
  practiceSet?: StudentPracticeSet;
  bonusChallenge?: Omit<NonNullable<AdaptiveLesson['bonusChallenge']>, 'advancedProblem' | 'applicationProblem'> & {
    advancedProblem?: { prompt: string };
    applicationProblem?: { prompt: string };
  };
};

const clone = <T>(value: T): T => {
  if (Array.isArray(value)) return value.map(clone) as T;
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, nested]) => [key, clone(nested)])) as T;
};

const remove = (value: object, keys: readonly string[]) => {
  keys.forEach(key => delete (value as Record<string, unknown>)[key]);
};

const stripQuestion = (question: object) => remove(question, ['correctAnswer', 'explanation', 'hints']);
const stripAssessment = (assessment: { questions: object[] }) => assessment.questions.forEach(stripQuestion);
const stripWorkedExample = (example: WorkedExample) => remove(example, ['solution', 'explanation', 'hints', 'aiRubric']);
const stripPracticeTask = (task: PracticeTask) => remove(task, ['expectedAnswer', 'hints']);

const stripTeacherNotes = (lesson: AdaptiveLesson) => {
  lesson.objectives.forEach(objective => objective.commonMisconceptions.forEach(misconception => remove(misconception, ['remediationHint'])));
  lesson.fiveStepFlow.steps.forEach(step => remove(step, ['teacherRole', 'systemSupport']));
  delete lesson.generationWarnings;
};

export const stripAnswers = (lesson: AdaptiveLesson): StudentAdaptiveLesson => {
  const studentLesson = clone(lesson);

  stripAssessment(studentLesson.diagnosticTest);
  stripAssessment(studentLesson.exitTicket);
  studentLesson.knowledgeUnits.forEach(unit => {
    stripAssessment(unit.quickCheck);
    unit.routes.forEach(route => {
      remove(route, ['guidingAnswers', 'aiTutorPrompt']);
      route.workedExamples.forEach(stripWorkedExample);
      route.practiceTasks.forEach(stripPracticeTask);
    });
    unit.supportTasks?.forEach(stripPracticeTask);
    unit.enrichmentTasks?.forEach(stripPracticeTask);
  });
  stripTeacherNotes(studentLesson);

  studentLesson.practiceSet?.recognition.forEach(item => remove(item, ['correctIndex', 'explanation', 'hints']));
  studentLesson.practiceSet?.comprehension.forEach(group => {
    remove(group, ['explanation']);
    group.statements.forEach(statement => remove(statement, ['correct', 'hint']));
  });
  studentLesson.practiceSet?.application.short.forEach(item => remove(item, ['answer', 'explanation', 'hints', 'tolerance']));
  studentLesson.practiceSet?.application.essay?.parts.forEach(part => remove(part, ['answer', 'hint']));

  if (studentLesson.bonusChallenge) {
    delete (studentLesson.bonusChallenge.advancedProblem as Record<string, unknown> | undefined)?.solution;
    delete (studentLesson.bonusChallenge.applicationProblem as Record<string, unknown> | undefined)?.solution;
  }

  return studentLesson as unknown as StudentAdaptiveLesson;
};

const EXIT_QUESTION_NOTE = 'Câu này nằm trong bài kiểm tra cuối. Em tự làm rồi nộp ở bước cuối để máy chấm.';
const samePromptKey = (prompt: string) => prompt.toLowerCase().replace(/[\s$.,;:!?]+/g, '');

/**
 * Bản dùng để LUYỆN TẬP, chỉ trả sau khi học sinh đã nộp bài đầu. Phần luyện tập do trình duyệt chấm
 * nên phải có đáp án; bài đầu và bài cuối do máy chủ chấm nên vẫn giấu.
 * Câu luyện tập trùng câu kiểm tra cuối: câu máy chấm thì bỏ, câu tự luận thì giữ đề, thay lời giải bằng lời nhắc.
 */
export const toPracticeLesson = (lesson: AdaptiveLesson): AdaptiveLesson => {
  const practice = clone(lesson);
  const exitPrompts = new Set(lesson.exitTicket.questions.map(question => samePromptKey(question.prompt)));
  const inExit = (prompt: string) => exitPrompts.has(samePromptKey(prompt));
  const hideTask = (task: PracticeTask) => { if (inExit(task.prompt)) Object.assign(task, { expectedAnswer: EXIT_QUESTION_NOTE, hints: [] }); };
  const hideProblem = (problem?: { prompt: string; solution: string }) => { if (problem && inExit(problem.prompt)) problem.solution = EXIT_QUESTION_NOTE; };

  stripAssessment(practice.diagnosticTest);
  stripAssessment(practice.exitTicket);
  stripTeacherNotes(practice);
  practice.knowledgeUnits.forEach(unit => {
    unit.quickCheck.questions = unit.quickCheck.questions.filter(question => !inExit(question.prompt));
    unit.teacherGradedQuestions?.forEach(question => {
      remove(question, ['rubric']);
      if (inExit(question.prompt)) Object.assign(question, { correctAnswer: undefined, explanation: EXIT_QUESTION_NOTE, hints: [] });
    });
    unit.routes.forEach(route => {
      remove(route, ['aiTutorPrompt']);
      route.workedExamples.forEach(example => {
        if (inExit(example.problem)) Object.assign(example, { solution: EXIT_QUESTION_NOTE, explanation: EXIT_QUESTION_NOTE, hints: [], aiRubric: '' });
      });
      route.practiceTasks.forEach(hideTask);
    });
    unit.supportTasks?.forEach(hideTask);
    unit.enrichmentTasks?.forEach(hideTask);
  });
  if (practice.practiceSet) {
    const { practiceSet } = practice;
    practiceSet.recognition = practiceSet.recognition.filter(item => !inExit(item.prompt));
    practiceSet.application.short = practiceSet.application.short.filter(item => !inExit(item.prompt));
    const { essay } = practiceSet.application;
    if (essay && inExit(essay.prompt)) essay.parts.forEach(part => Object.assign(part, { answer: EXIT_QUESTION_NOTE, hint: '' }));
  }
  hideProblem(practice.bonusChallenge?.advancedProblem);
  hideProblem(practice.bonusChallenge?.applicationProblem);
  return practice;
};
