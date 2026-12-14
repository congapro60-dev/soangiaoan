import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('11-12-82 nhận xét độ lệch tứ phân vị', () => {
  it('nhận diện lệch trái khi nửa trái dài hơn nửa phải', () => {
    const lesson = getBanToanV4Contract('11-12-82').sourceContent!;
    expect(lesson.examples[1].solution).toContain('lệch trái');
    expect(lesson.examples[1].solution).not.toContain('lệch phải');
    expect(lesson.exercises[4].answer).toContain('lệch trái');
  });
});
