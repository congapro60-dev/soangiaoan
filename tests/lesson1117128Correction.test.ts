import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('kiểm tra nội dung 11-17-128', () => {
  const content = getBanToanV4Contract('11-17-128').sourceContent!;
  expect(content.quickChecks[0].solution).toContain('độ hoặc radian');
});
