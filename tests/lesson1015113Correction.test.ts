import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('sửa trực tâm 10-15-113', () => {
  it('tìm H(0; 1) từ ba đỉnh đã cho', () => {
    const exercise = getBanToanV4Contract('10-15-113').sourceContent!.exercises[3];
    expect(exercise.question).toContain('A(0; 2), B(-1; 0), C(2; 0)');
    expect(exercise.answer).toContain('H(0; 1)');
  });
});
