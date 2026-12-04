import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

const key = '10-13-102';
const source = () => getBanToanV4Contract(key).sourceContent!;

describe('10-13-102 sửa dữ kiện hình vuông', () => {
  it('dùng AM=a/2 để tích vô hướng bằng 0', () => {
    const exercise = source().exercises[4];
    expect(exercise.question).toContain('AM = a/2');
    expect(exercise.question).not.toContain('AM = a/4');
    expect(exercise.answer).toContain('a²/2 - a²/2 = 0');
    expect(exercise.answer).toContain('DM ⟂ AN');
    expect(exercise.answer).not.toContain('Sửa đề');
  });
});
