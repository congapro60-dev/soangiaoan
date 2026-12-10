import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('sửa lập luận giới hạn dãy 11-14-102', () => {
  it('chứng minh hội tụ và phân biệt điều kiện đủ', () => {
    const content = getBanToanV4Contract('11-14-102').sourceContent!;
    expect(content.exercises[5].answer).toContain('n-1');
    expect(content.quickChecks[0].solution).toContain('đủ');
    expect(content.quickChecks[0].solution).toContain('không cần');
  });
});
