import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('nêu đầy đủ điều kiện và kết luận 10-17-134', () => {
  const content = getBanToanV4Contract('10-17-134').sourceContent!;
  expect(content.exercises[3].answer).toContain('không chứng minh');
});
