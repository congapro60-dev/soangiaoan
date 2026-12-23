import { expect, it } from 'vitest';
import { learningSteps } from './learningSteps';
import type { LoHistoryRow } from './loHistory';

const shared: LoHistoryRow = {
  loCode: 'LO_DIS_TO_34383', lessons: ['Bài 1', 'Bài 5'], description: 'Đơn điệu', count: 2,
  periods: { SE1: 3 }, best: 3, family: { best: 3, questions: 4, periods: { SE1: 3 } },
  latest: { day: '2026-12-14', mark: 3, questions: 4 },
};
const evidence = (lesson: string, earned: number) => ({ lesson, earned, possible: 10, questions: 4 });

it('không khen cả tiêu chí khi một bài cần luyện, chỉ khen bài đã nắm chắc', () => {
  const weak = evidence('Bài 5', 7);
  expect(learningSteps([{ ...shared, lessonEvidence: [weak] }])?.strength).toBe('');
  const good = evidence('Bài 1', 9);
  expect(learningSteps([{ ...shared, lessonEvidence: [weak, good] }])?.strength).toContain('Bài 1');
  expect(learningSteps([{ ...shared, lessonEvidence: [good] }])?.strength).toContain('Con làm tốt phần');
});

it('không khen bài đang ưu tiên ôn do một tiêu chí khác giảm', () => {
  const drop = { ...shared, loCode: 'LO_DIS_TO_34384', lessons: ['Bài 1'],
    latest: { ...shared.latest!, mark: 2 }, lessonEvidence: [evidence('Bài 1', 9)] };
  const guide = learningSteps([shared, drop]);
  expect(guide?.priorities[0].lesson).toBe('Bài 1');
  expect(guide?.strength).toBe('');
});

it('vẫn ghi nhận một bài tốt khi không có điểm tiêu chí đủ căn cứ', () => {
  const row = { ...shared, family: undefined, latest: undefined, lessonEvidence: [evidence('Bài 1', 9)] };
  expect(learningSteps([row])?.strength).toContain('Bài 1');
});
