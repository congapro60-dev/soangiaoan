import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('kiểm tra nội dung 12-17-122', () => {
  const content = getBanToanV4Contract('12-17-122').sourceContent!;
  expect(content.quickChecks[1].solution).toContain('không khả vi');
});

it('khôi phục đúng phân thức từ hai tiệm cận và giao Oy', () => {
  const example = getBanToanV4Contract('12-17-122').sourceContent!.examples[0].solution;
  expect(example).toContain('(2x + 1)/(x - 1)');
  expect(example).toContain('đi xuống');
  expect((2 * 0 + 1) / (0 - 1)).toBe(-1);
});
