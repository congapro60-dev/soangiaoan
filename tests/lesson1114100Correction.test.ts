import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('điều kiện thế trực tiếp 11-14-100', () => {
  it('yêu cầu tính liên tục tại điểm xét', () => {
    const quick = getBanToanV4Contract('11-14-100').sourceContent!.quickChecks[0];
    expect(quick.solution).toContain('liên tục');
    expect(quick.solution).toContain('chưa đủ');
  });
});
