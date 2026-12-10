import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('12-14-101 sửa diện tích có trị tuyệt đối', () => {
  it('cộng ba miền được tổng diện tích 4', () => {
    const answer = getBanToanV4Contract('12-14-101').sourceContent!.exercises[4].answer;
    expect(answer).toContain('4/3 + 4/3 + 4/3 = 4');
    expect(answer).not.toContain('= 8/3');
  });
});
