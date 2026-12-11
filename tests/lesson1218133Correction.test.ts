import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('kiểm tra đáp án 12-18-133', () => {
  const content = getBanToanV4Contract('12-18-133').sourceContent!;
  expect(content.quickChecks[0].solution).toContain('diện tích');
});
