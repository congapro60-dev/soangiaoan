import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('12-13-94 tính tích phân của tích', () => {
  it('nêu đúng rằng đẳng thức có thể đúng trong trường hợp đặc biệt', () => {
    const solution = getBanToanV4Contract('12-13-94').sourceContent!.quickChecks[0].solution;
    expect(solution).toContain('Có thể bằng nhau trong trường hợp đặc biệt');
    expect(solution).toContain('f = g = 1');
    expect(solution).toContain('không phải tính chất tổng quát');
  });
});
