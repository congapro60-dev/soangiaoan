import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('xác định cận diện tích 12-14-103', () => {
  it('xét các miền giới hạn và cho phép diện tích bằng 0', () => {
    const quick = getBanToanV4Contract('12-14-103').sourceContent!.quickChecks;
    expect(quick[0].solution).toContain('không âm');
    expect(quick[1].solution).toContain('từng miền');
    expect(quick[1].solution).toContain('vô hạn');
  });
});
