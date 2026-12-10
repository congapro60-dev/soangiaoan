import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('diện tích theo tham số 12-15-107', () => {
  it('xét hai dấu và cả hai cách gán tỉ số', () => {
    const content = getBanToanV4Contract('12-15-107').sourceContent!;
    expect(content.exercises[3].answer).toContain('±2');
    expect(content.exercises[4].answer).toContain('7^{2/3}');
    expect(content.exercises[4].answer).toContain('m = 3');
  });
});
