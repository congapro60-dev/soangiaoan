import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('sửa giới hạn 11-14-99', () => {
  it('ghi đúng dấu hai phía tại tiệm cận', () => {
    const content = getBanToanV4Contract('11-14-99').sourceContent!;
    expect(content.exercises[4].answer).toContain('bên trái là +');
    expect(content.exercises[4].answer).toContain('bên phải là -');
  });

  it('xét giới hạn một phía khi kết quả hai phía khác nhau', () => {
    const quick = getBanToanV4Contract('11-14-99').sourceContent!.quickChecks;
    expect(quick[0].solution).toContain('không tồn tại');
    expect(quick[1].solution).toContain('giá trị tuyệt đối');
  });
});
