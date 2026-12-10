import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('11-14-104 giới hạn căn bậc hai và căn bậc ba', () => {
  it('nêu kết quả 1/2 bằng khai triển hoặc liên hợp', () => {
    const answer = getBanToanV4Contract('11-14-104').sourceContent!.exercises[5].answer;
    expect(answer).toContain('\\frac{1}{2}');
    expect(answer).not.toContain('Thêm bớt (1 + x) rồi nhân liên hợp.');
  });

  it('không coi nhân liên hợp là phương pháp bắt buộc', () => {
    const answer = getBanToanV4Contract('11-14-104').sourceContent!.quickChecks[1].solution;
    expect(answer).toContain('không bắt buộc');
  });
});
