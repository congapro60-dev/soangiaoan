import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('kiểm tra nội dung 11-17-126', () => {
  const content = getBanToanV4Contract('11-17-126').sourceContent!;
  expect(content.exercises[3].question).toContain('đường thẳng');
});
