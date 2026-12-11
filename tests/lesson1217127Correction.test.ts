import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('một phép thử đạo hàm không chứng minh nguyên hàm', () => {
  const answer = getBanToanV4Contract('12-17-127').sourceContent!.exercises[4].answer;
  expect(answer).toContain('không chứng minh');
});

it('nêu đủ ba tọa độ trọng tâm tứ diện', () => {
  const answer = getBanToanV4Contract('12-17-127').sourceContent!.examples[1].solution;
  expect(answer).toContain('yA+yB+yC+yD');
  expect(answer).toContain('zA+zB+zC+zD');
});
