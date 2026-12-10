import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('làm rõ dữ kiện ứng dụng 10-15-119', () => {
  it('nhận diện dữ liệu và yêu cầu còn thiếu', () => {
    const content = getBanToanV4Contract('10-15-119').sourceContent!;
    expect(content.examples[1].solution).toContain('chưa đủ');
    expect(content.exercises[3].answer).toContain('chưa nêu yêu cầu');
    expect(content.quickChecks[1].solution).toContain('không phải mọi');
  });
});
