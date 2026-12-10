import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('dữ kiện quy hoạch 10-15-116', () => {
  it('nêu rõ miền chưa được cho', () => {
    const answer = getBanToanV4Contract('10-15-116').sourceContent!.exercises[5].answer;
    expect(answer).toContain('chưa cho miền');
    expect(answer).toContain('đỉnh');
  });
});
