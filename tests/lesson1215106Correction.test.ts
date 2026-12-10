import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('giao đường tròn và parabol 12-15-106', () => {
  it('tính đúng giao điểm và làm rõ hai miền', () => {
    const answer = getBanToanV4Contract('12-15-106').sourceContent!.exercises[5].answer;
    expect(answer).toContain('sqrt{57}');
    expect(answer).toContain('hai miền');
    expect(answer).not.toContain('x = \\pm \\sqrt{3}');
  });
});
