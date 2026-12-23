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

it('chưa có gì để khen thì nói đúng lí do, không đổ cho thiếu bài', () => {
  const drop = { ...shared, latest: { ...shared.latest!, mark: 1 }, lessonEvidence: [evidence('Bài 1', 7)] };
  expect(learningSteps([drop])).toMatchObject({ strength: '', noStrength: 'Có bài con từng làm tốt, nhưng gần đây chưa giữ được mức đó.' });
  const low = { ...drop, best: 2 as const, periods: { SE1: 2 as const }, family: { best: 2 as const, questions: 4, periods: { SE1: 2 as const } } };
  expect(learningSteps([low])?.noStrength).toBe('');
  const enough = { ...low, latest: { ...shared.latest!, mark: 2 },
    lessonEvidence: [evidence('Bài 1', 7), evidence('Bài 5', 6)] };
  const other = { ...enough, loCode: 'LO_DIS_TO_34386', lessons: ['Bài 3'], lessonEvidence: [evidence('Bài 3', 6)] };
  expect(learningSteps([enough])?.noStrength).toBe('');
  expect(learningSteps([enough, other])?.noStrength).toBe('Hiện chưa có nội dung nào nổi bật hơn hẳn.');
});
