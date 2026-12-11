import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('nêu đầy đủ điều kiện và kết luận 10-17-132', () => {
  const content = getBanToanV4Contract('10-17-132').sourceContent!;
  expect(content.exercises[5].question).toContain('trung điểm BC');
});
