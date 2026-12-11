import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('điều kiện phân thức', () => {
  const content = getBanToanV4Contract('12-16-114').sourceContent!;
  expect(content.examples[1].question).toContain('ad - bc');
});
