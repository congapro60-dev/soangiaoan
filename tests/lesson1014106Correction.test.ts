import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('bổ sung chứng minh 10-14-106', () => {
  it('dùng tính chất trọng tâm để chứng minh tổng bình phương', () => {
    const exercise = getBanToanV4Contract('10-14-106').sourceContent!.exercises[4];
    expect(exercise.question).toContain('trọng tâm G');
    expect(exercise.answer).toContain('3(');
    expect(exercise.answer).toContain('a^2+b^2+c^2');
  });
});
