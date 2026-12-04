import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

const source = () => getBanToanV4Contract('12-5-27').sourceContent!;

describe('12-5-27 biện luận tiệm cận theo m', () => {
  it('giữ trường hợp đặc biệt m = -1 sau khi triệt tiêu', () => {
    const answer = source().exercises[4].answer;
    expect(answer).toContain('m = −1');
    expect(answer).toContain('chỉ có tiệm cận ngang y = −1');
    expect(answer).toContain('m ≠ −1');
    expect(answer).not.toContain('Với m ≠ 0:');
  });
});
