import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('sửa tọa độ trực tâm', () => {
  it('10-14-108 có trực tâm tại đỉnh A', () => {
    const exercise = getBanToanV4Contract('10-14-108').sourceContent!.exercises[2];
    expect(exercise.question).toContain('A(1; 3), B(-1; 1), C(3; 1)');
    expect(exercise.answer).toContain('H(1; 3)');
  });

  it('kết luận góc và phân biệt các trường hợp biên', () => {
    const content = getBanToanV4Contract('10-14-108').sourceContent!;
    expect(content.examples[1].solution).toContain('arccos');
    expect(content.quickChecks[0].solution).toContain('0°');
    expect(content.quickChecks[0].solution).toContain('cùng hướng');
    expect(content.quickChecks[1].solution).toContain('180°');
    expect(content.quickChecks[1].solution).toContain('ngược hướng');
  });

});
