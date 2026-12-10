import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('sửa hiệu hai đồ thị 12-14-104', () => {
  it('tính đúng hiệu đường thẳng và parabol', () => {
    const exercise = getBanToanV4Contract('12-14-104').sourceContent!.exercises[4];
    expect(exercise.question).toContain('x^2 - 2x');
    expect(exercise.answer).toContain('4 + 3x - x^2');
    expect(exercise.answer).toContain('125/6');
  });
});
