import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('sửa tứ phân vị và mốt 11-15-109', () => {
  it('xét hai vị trí tứ phân vị và thiếu dữ liệu', () => {
    const content = getBanToanV4Contract('11-15-109').sourceContent!;
    expect(content.examples[0].solution).toContain('15 và 16');
    expect(content.examples[0].solution).toContain('45 và 46');
    expect(content.exercises[4].answer).toContain('chưa có');
    expect(content.exercises[5].answer).toContain('chưa có');
    expect(content.quickChecks[0].solution).toContain('ước lượng');
  });
});
