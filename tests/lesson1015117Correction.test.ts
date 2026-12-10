import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('dữ kiện góc đường chéo 10-15-117', () => {
  it('nêu rõ tọa độ chưa được cho', () => {
    const answer = getBanToanV4Contract('10-15-117').sourceContent!.exercises[5].answer;
    expect(answer).toContain('chưa cho tọa độ');
    expect(answer).toContain('giá trị cụ thể');
  });
});
