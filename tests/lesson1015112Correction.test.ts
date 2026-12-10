import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('sửa quỹ tích và góc 10-15-112', () => {
  it('phân biệt các quỹ tích và góc 180 độ', () => {
    const content = getBanToanV4Contract('10-15-112').sourceContent!;
    expect(content.exercises[5].answer).toContain('rỗng');
    expect(content.exercises[5].answer).toContain('một điểm');
    expect(content.quickChecks[1].solution).toContain('ngược hướng');
  });
});
