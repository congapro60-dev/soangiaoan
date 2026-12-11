import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('tích phân vận tốc là độ dời', () => {
  const content = getBanToanV4Contract('12-16-119').sourceContent!;
  expect(content.quickChecks[1].solution).toContain('độ dời');
});
