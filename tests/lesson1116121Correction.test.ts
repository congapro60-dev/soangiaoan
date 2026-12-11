import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('tiền trả góp', () => {
  const content = getBanToanV4Contract('11-16-121').sourceContent!;
  expect(content.exercises[5].answer).toContain('10,53');
});
