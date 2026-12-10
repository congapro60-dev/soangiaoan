import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('lũy thừa cơ số âm 11-15-111', () => {
  it('phân biệt số mũ nguyên và quy ước số mũ hữu tỉ', () => {
    const answer = getBanToanV4Contract('11-15-111').sourceContent!.quickChecks[1].solution;
    expect(answer).toMatch(/số mũ nguyên/i);
    expect(answer).toContain('mẫu lẻ');
  });
});
