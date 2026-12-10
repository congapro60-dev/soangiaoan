import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('Thể tích có thể bằng 0', () => {
  const content = getBanToanV4Contract('12-15-110').sourceContent!;
  expect(content.quickChecks[0].solution).toContain('V = 0');
});
