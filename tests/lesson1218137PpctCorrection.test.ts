import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

const source = () => getBanToanV4Contract('12-18-137').sourceContent!;

describe('12-18-137 đối chiếu PPCT học kỳ 1 và 2', () => {
  it('ghi đúng bốn chương HK1 và không khẳng định sai trọng số đề thi', () => {
    const lesson = source();
    expect(lesson.examples[0].question).toContain('PPCT 26-27');
    expect(lesson.examples[0].solution).toContain('Chương 4 Nguyên hàm');
    expect(lesson.examples[0].solution).not.toContain('là chuyên đề trọng tâm nhất');
    expect(lesson.exercises[2].answer).toContain('Chương 1 Hàm số');
    expect(lesson.exercises[2].answer).toContain('Chương 4 Nguyên hàm');
  });

  it('xác định HK2 theo PPCT là phương trình mặt phẳng và xác suất có điều kiện', () => {
    const lesson = source();
    expect(lesson.boardKnowledge).toContain('HK2 gồm Chương 5 Phương trình mặt phẳng');
    expect(lesson.boardKnowledge).not.toContain('Ứng dụng tích phân nâng cao');
    expect(lesson.examples[1].solution).toContain('không phân bổ một chuyên đề Nguyên hàm - Tích phân mới');
    expect(lesson.exercises[3].answer).toContain('Xác suất có điều kiện');
  });
});
