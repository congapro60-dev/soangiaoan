import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('làm rõ dữ kiện chiều cao tháp 10-15-115', () => {
  it('không coi chiều cao là duy nhất khi thiếu vị trí hai điểm', () => {
    const exercise = getBanToanV4Contract('10-15-115').sourceContent!.exercises[4];
    expect(exercise.answer).toContain('chưa đủ');
    expect(exercise.answer).toContain('cùng phía');
    expect(exercise.answer).toContain('khác phía');
  });
});
