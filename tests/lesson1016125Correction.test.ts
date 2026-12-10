import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('sửa đáp án 10-16-125', () => {
  it('tính cos B từ tọa độ ba đỉnh', () => {
    const exercise = getBanToanV4Contract('10-16-125').sourceContent!.exercises[4];
    expect(exercise.question).toContain('A(1; 2), B(3; 0), C(0; -3)');
    expect(exercise.answer).toContain('cos B = 0');
  });
});
