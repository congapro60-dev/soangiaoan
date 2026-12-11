import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('một phép thử đạo hàm không chứng minh nguyên hàm', () => {
  const answer = getBanToanV4Contract('12-17-127').sourceContent!.exercises[4].answer;
  expect(answer).toContain('không chứng minh');
});
