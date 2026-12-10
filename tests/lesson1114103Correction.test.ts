import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('11-14-103 chứng minh ba nghiệm phân biệt', () => {
  it('dùng ba khoảng có đổi dấu thật sự', () => {
    const solution = getBanToanV4Contract('11-14-103').sourceContent!.examples[1].solution;
    expect(solution).toContain('[-2; -1]');
    expect(solution).toContain('[-1; 0]');
    expect(solution).toContain('[1; 2]');
    expect(solution).not.toContain('[2; 3]');
  });

  it('chứng minh đổi dấu cho mọi m và hai hành trình', () => {
    const exercises = getBanToanV4Contract('11-14-103').sourceContent!.exercises;
    expect(exercises[4].answer).toContain('1+m^2');
    expect(exercises[5].answer).toContain('liên tục');
    expect(exercises[5].answer).toContain('trái dấu');
  });
});
