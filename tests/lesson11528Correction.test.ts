import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

const key = '11-5-28';
const source = () => getBanToanV4Contract(key).sourceContent!;

describe('11-5-28 giao của đường AD′ với mặt đáy', () => {
  it('đặt giao điểm tại A, không phải D', () => {
    const exercise = source().exercises[2];
    expect(exercise.question).toContain('đường AD′');
    expect(exercise.answer).toContain('tại A');
    expect(exercise.answer).toContain('D′ không thuộc (ABCD)');
    expect(exercise.answer).not.toContain('tại D');
  });
});
