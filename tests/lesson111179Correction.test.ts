import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('dùng điểm chung S để bác bỏ song song', () => {
  const answer = getBanToanV4Contract('11-11-79').sourceContent!.exercises[3].answer;
  expect(answer).toContain('cùng chứa');
  expect(answer).toContain('S');
});
