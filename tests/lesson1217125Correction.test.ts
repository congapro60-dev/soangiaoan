import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('nêu đúng mức ảnh hưởng của ngoại lai đến khoảng tứ phân vị', () => {
  const answer = getBanToanV4Contract('12-17-125').sourceContent!.quickChecks[0].solution;
  expect(answer).toContain('ít bị ảnh hưởng');
});
