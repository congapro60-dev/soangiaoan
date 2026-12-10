import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('điều kiện công bằng không 10-14-111', () => {
  it('bao gồm độ dời bằng không', () => {
    const exercise = getBanToanV4Contract('10-14-111').sourceContent!.exercises[1];
    expect(exercise.answer).toContain('độ dời bằng 0');
  });
});
