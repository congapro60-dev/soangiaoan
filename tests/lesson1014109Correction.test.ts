import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('sửa quỹ tích 10-14-109', () => {
  it('phân biệt ba trường hợp theo giá trị k', () => {
    const example = getBanToanV4Contract('10-14-109').sourceContent!.examples[1];
    expect(example.question).toContain('2MA^2 + MB^2 = k');
    expect(example.solution).toContain('2AB^2/3');
    expect(example.solution).toContain('rỗng');
    expect(example.solution).toContain('một điểm');
    expect(example.solution).toContain('đường tròn');
  });
});
