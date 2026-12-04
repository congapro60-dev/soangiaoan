import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

const key = '12-14-100';
const source = () => getBanToanV4Contract(key).sourceContent!;

describe('12-14-100 sửa tổng diện tích hình phẳng', () => {
  it('cộng đúng ba miền có diện tích 4/3', () => {
    const answer = source().exercises[4].answer;
    expect(answer).toContain('4/3 + 4/3 + 4/3 = 4.');
    expect(answer).not.toContain('4/3 + 4/3 + 4/3 = 8/3');
  });
});
