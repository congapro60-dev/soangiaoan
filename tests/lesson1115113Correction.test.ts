import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('11-15-113 rút gọn phân thức căn thức', () => {
  it('hoàn tất phép rút gọn', () => {
    const answer = getBanToanV4Contract('11-15-113').sourceContent!.exercises[5].answer;
    expect(answer).toContain('\\sqrt{ab}');
    expect(answer).toContain('\\sqrt{a}+\\sqrt{b}');
    expect(answer).not.toContain('...');
  });
});
