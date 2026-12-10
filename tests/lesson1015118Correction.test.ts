import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('sửa thử nghiệm trường hợp riêng 10-15-118', () => {
  it('không suy diễn kết luận tổng quát từ một tam giác', () => {
    const content = getBanToanV4Contract('10-15-118').sourceContent!;
    expect(content.exercises[5].answer).toContain('không chứng minh');
    expect(content.quickChecks[0].solution).toContain('không chứng minh');
  });
});
