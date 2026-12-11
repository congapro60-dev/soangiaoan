import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('vectơ không cùng phương', () => {
  const content = getBanToanV4Contract('12-16-116').sourceContent!;
  expect(content.quickChecks[0].solution).toContain('vectơ-không');
});
