import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('12-11-79 tần số suy ra từ phương sai', () => {
  it('không thay nghiệm gần đúng cho nghiệm nguyên', () => {
    const answer = getBanToanV4Contract('12-11-79').sourceContent!.exercises[3].answer;
    expect(answer).toContain('không có số ngày x nguyên');
    expect(answer).toContain('x = (6 ± 40√2)/7');
    expect(answer).toContain('x ≈ 8,94');
    expect(answer).not.toContain('Nghiệm nguyên gần nhất: x = 9');
  });
});
