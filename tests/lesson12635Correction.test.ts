import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

const source = () => getBanToanV4Contract('12-6-35').sourceContent!;

describe('12-6-35 đạo hàm hàm phân thức', () => {
  it('tính đúng hệ số ad - bc của E(x)', () => {
    const lesson = source();
    expect(lesson.formulas.join(' ')).toContain('\\dfrac{-1}');
    expect(lesson.examples[0].solution).toContain('−1/(x−1)²');
    expect(lesson.examples[0].solution).not.toContain('−3/(x−1)²');
    expect(lesson.boardKnowledge).toContain('y′ = −1/(x−1)²');
  });
});
