import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('nêu đầy đủ điều kiện và kết luận 10-17-135', () => {
  const content = getBanToanV4Contract('10-17-135').sourceContent!;
  expect(content.exercises[5].answer).toContain('lớn hơn hoặc bằng 120°');
});

