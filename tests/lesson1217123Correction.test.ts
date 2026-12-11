import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('kiểm tra nội dung 12-17-123', () => {
  const content = getBanToanV4Contract('12-17-123').sourceContent!;
  expect(content.quickChecks[1].solution).toContain('không đạt');
});

it('tính đủ ba kích thước bể cá', () => {
  const solution = getBanToanV4Contract('12-17-123').sourceContent!.examples[0].solution;
  expect(solution).toContain('dài 2');
  expect(solution).toContain('cao 2/');
});
