import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('kiểm tra nội dung 12-17-122', () => {
  const content = getBanToanV4Contract('12-17-122').sourceContent!;
  expect(content.quickChecks[1].solution).toContain('không khả vi');
});
