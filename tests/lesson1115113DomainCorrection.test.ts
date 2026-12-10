import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('điều kiện mẫu số 11-15-113', () => {
  it('loại trường hợp a bằng b', () => {
    const exercise = getBanToanV4Contract('11-15-113').sourceContent!.exercises[5];
    expect(exercise.question).toContain('a ≠ b');
    expect(exercise.answer).toContain('a ≠ b');
  });
});
