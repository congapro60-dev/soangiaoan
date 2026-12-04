import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

const key = '10-14-104';
const exercise = () =>
  getBanToanV4Contract(key).sourceContent!.exercises.find((item) => item.question.includes('vuông cân tại B'))!;

describe('10-14-104 sửa dữ kiện tam giác vuông cân', () => {
  it('dữ kiện mới cho tam giác vuông cân tại B và đáp án chứng minh đủ', () => {
    const { question, answer } = exercise();
    expect(question).toContain('A(-1; 4), B(2; 1), C(5; 4)');
    expect(answer).toContain('BA² = 9 + 9 = 18');
    expect(answer).toContain('BA · BC = (-3)·3 + 3·3 = 0');
    expect(answer).not.toContain('AC^2 = 37');
  });

  it('tọa độ trong đề thực sự cho BA = BC và BA vuông góc BC', () => {
    const [A, B, C] = [[-1, 4], [2, 1], [5, 4]];
    const BA = [A[0] - B[0], A[1] - B[1]];
    const BC = [C[0] - B[0], C[1] - B[1]];
    expect(BA[0] ** 2 + BA[1] ** 2).toBe(BC[0] ** 2 + BC[1] ** 2);
    expect(BA[0] * BC[0] + BA[1] * BC[1]).toBe(0);
  });
});
