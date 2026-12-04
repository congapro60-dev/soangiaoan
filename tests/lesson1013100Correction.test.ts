import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

const key = '10-13-100';
const source = () => getBanToanV4Contract(key).sourceContent!;

describe('10-13-100 sửa đỉnh cân của tam giác', () => {
  it('đặt đúng đỉnh cân tại A và giữ phép tính diện tích', () => {
    const exercise = source().exercises[5];
    expect(exercise.question).toContain('cân tại A');
    expect(exercise.question).not.toContain('cân tại B');
    expect(exercise.answer).toContain('BA² = AC² = 20');
    expect(exercise.answer).toContain('Diện tích S = (1/2)');
    expect(exercise.answer).toContain('= 6');
  });
});
