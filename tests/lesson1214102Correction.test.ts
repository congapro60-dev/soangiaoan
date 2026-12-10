import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('12-14-102 diện tích hàm chẵn', () => {
  it('giữ trị tuyệt đối khi hàm có thể âm', () => {
    const solution = getBanToanV4Contract('12-14-102').sourceContent!.quickChecks[0].solution;
    expect(solution).toContain('|f(x)|');
    expect(solution).not.toContain('S = 2\\int_0^a f(x)dx');
  });
});
