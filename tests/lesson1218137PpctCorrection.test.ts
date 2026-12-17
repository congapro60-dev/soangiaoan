import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

const source = () => getBanToanV4Contract('12-18-137').sourceContent!;

describe('12-18-137 đối chiếu PPCT học kỳ 1 và 2', () => {
  it('ghi đúng bốn chương HK1 và không khẳng định sai trọng số đề thi', () => {
    const lesson = source();
    expect(lesson.examples[0].solution).toContain('Chương 4 Nguyên hàm');
    expect(lesson.examples[0].solution).not.toContain('là chuyên đề trọng tâm nhất');
    expect(lesson.exercises[2].answer).toContain('Chương 1 Hàm số');
    expect(lesson.exercises[2].answer).toContain('Chương 4 Nguyên hàm');
  });

  it('ghi đủ nội dung HK2: mặt phẳng, đường thẳng, mặt cầu, góc và xác suất có điều kiện', () => {
    const lesson = source();
    for (const text of [lesson.boardKnowledge, lesson.examples[1].solution, lesson.exercises[3].answer]) {
      for (const topic of ['mặt phẳng', 'đường thẳng', 'mặt cầu', 'góc', 'Xác suất có điều kiện']) {
        expect(text).toContain(topic);
      }
    }
    expect(lesson.boardKnowledge).not.toContain('Ứng dụng tích phân nâng cao');
  });
});
