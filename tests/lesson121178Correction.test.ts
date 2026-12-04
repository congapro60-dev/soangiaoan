import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

const key = '12-11-78';
const source = () => getBanToanV4Contract(key).sourceContent!;

describe('12-11-78 sửa nội suy tứ phân vị', () => {
  it('tính Q3(A) và khoảng tứ phân vị theo đúng công thức', () => {
    const answer = source().exercises[2].answer;
    expect(answer).toContain('Q3(A) = 10 + (75−45)/35 · 2 ≈ 11,71');
    expect(answer).toContain('ΔQ(A) = 11,71 − 8,67 ≈ 3,05');
    expect(answer).not.toContain('Q3(A) = 10 + (75−45)/35 · 2 = 13,43');
    expect(answer).not.toContain('ΔQ(A) = 13,43 − 8,67 = 4,76');
  });
});
