import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('xét cả trường hợp tần số tích lũy trước bằng không', () => {
  const content = getBanToanV4Contract('11-12-82').sourceContent!;
  expect(content.quickChecks[0].solution).toContain('C = 0');
  expect(content.quickChecks[0].solution).toContain('không đổi');
});

