import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('nêu dữ kiện còn thiếu và kết luận đúng từ định lý côsin', () => {
  const content = getBanToanV4Contract('10-16-123').sourceContent!;
  expect(content.exercises[4].answer).toContain('chưa đủ dữ kiện');
  expect(content.exercises[5].question).toContain('b = c');
  expect(content.exercises[5].answer).toContain('b^2 = c^2');
  expect(content.exercises[5].answer).not.toContain('vuông tại A');
});
