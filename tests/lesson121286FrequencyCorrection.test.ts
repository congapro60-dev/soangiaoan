import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('tính tần số từ điều kiện trung bình của cổ phiếu Z', () => {
  const answer = getBanToanV4Contract('12-12-86').sourceContent!.exercises[2].answer;
  expect(answer).toContain('(8·2 + m·6 + 16·10)/(8 + m + 16) = 6,8');
  expect(answer).toContain('m = 16');
});
