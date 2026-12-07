import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('11-11-76 trung vị tại biên nhóm', () => {
  it('không gán bạn thứ 21 vào nhóm đã đủ tần số tích lũy', () => {
    const solution = getBanToanV4Contract('11-11-76').sourceContent!.examples[1].solution;
    expect(solution).toContain('bạn thứ 20 nằm ở [2;4)');
    expect(solution).toContain('bạn thứ 21 nằm ở [4;6)');
    expect(solution).not.toContain('bạn thứ 20 và thứ 21 đều nằm ở đây');
  });
});
