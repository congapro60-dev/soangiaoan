import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('sửa lời giải 11-14-105', () => {
  it('chứng minh nghiệm tồn tại với mọi m', () => {
    const content = getBanToanV4Contract('11-14-105').sourceContent!;
    expect(content.exercises[4].answer).toContain('m > 2');
    expect(content.exercises[4].answer).toContain('f(1)');
    expect(content.quickChecks[1].solution).toContain('không có giới hạn chung');
  });
});
