import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

const key = '10-14-107';
const source = () => getBanToanV4Contract(key).sourceContent!;

describe('10-14-107 sửa hình chiếu vuông góc', () => {
  it('tính đúng tham số chiếu lên đường thẳng AB', () => {
    const answer = source().exercises[4].answer;
    expect(answer).toContain('k=(AM·AB)/|AB|²=6/5');
    expect(answer).toContain('H=(12/5; 6/5)');
    expect(answer).not.toContain('H(2; 1)');
  });
});
