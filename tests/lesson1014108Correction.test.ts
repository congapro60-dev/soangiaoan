import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('sửa tọa độ trực tâm', () => {
  it('10-14-108 có trực tâm tại đỉnh A', () => {
    const exercise = getBanToanV4Contract('10-14-108').sourceContent!.exercises[2];
    expect(exercise.question).toContain('A(1; 3), B(-1; 1), C(3; 1)');
    expect(exercise.answer).toContain('H(1; 3)');
  });

});
