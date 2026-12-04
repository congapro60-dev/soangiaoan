import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

const key = '10-18-136';
const source = () => getBanToanV4Contract(key).sourceContent!;

describe('10-18-136 sửa hệ doanh thu ba sản phẩm', () => {
  it('kiểm đủ tổng số lượng và doanh thu', () => {
    const answer = source().exercises[5].answer;
    expect(answer).toContain('$x = 56$');
    expect(answer).toContain('$y = 28$');
    expect(answer).toContain('$z = 46$');
    expect(answer).toContain('56 \\cdot 100 + 28 \\cdot 200 + 46 \\cdot 300 = 25000');
    expect(answer).not.toContain('$x = 80$');
  });
});
