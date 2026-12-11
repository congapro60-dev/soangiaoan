import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('nêu đủ hai cấp số nhân thỏa hệ', () => {
  const answer = getBanToanV4Contract('11-16-119').sourceContent!.exercises[3].answer;
  expect(answer).toContain('u1 = 18');
  expect(answer).toContain('q = -2/3');
  expect(18 * (-2 / 3) ** 2).toBeCloseTo(8);
  expect(18 + 18 * (-2 / 3)).toBeCloseTo(6);
});
