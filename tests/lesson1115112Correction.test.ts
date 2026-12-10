import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('điều kiện vận tốc trung bình 11-15-112', () => {
  it('yêu cầu tính khả vi và áp dụng định lý giá trị trung bình', () => {
    const example = getBanToanV4Contract('11-15-112').sourceContent!.examples[1];
    expect(example.question).toContain('khả vi');
    expect(example.solution).toContain('định lý giá trị trung bình');
  });
});
