import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

const key = '12-11-78';
const text = () => JSON.stringify(getBanToanV4Contract(key).sourceContent);

describe('12-11-78 sửa nội suy tứ phân vị', () => {
  it('tính Q3(A) và khoảng tứ phân vị theo đúng công thức', () => {
    const answer = getBanToanV4Contract(key).sourceContent!.exercises[2].answer;
    expect(answer).toContain('Q3(A) = 10 + (75−45)/35 · 2 ≈ 11,71');
    expect(answer).toContain('ΔQ(A) = 11,71 − 8,67 ≈ 3,05');
    expect(answer).toContain('Q3(A) ≈ 11,71 đã nhân h = 2');
  });

  it('không còn số sai 13,43 hoặc 4,76 ở bất kỳ phần nào của bài', () => {
    expect(text()).not.toContain('13,43');
    expect(text()).not.toContain('4,76');
    expect(text()).toContain('ΔQ(A) ≈ 3,05 < ΔQ(B) = 5,20');
    expect(text()).toContain('10 + (75−45)/35 ≈ 10,86');
  });
});
