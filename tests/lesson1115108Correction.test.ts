import { describe, expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

describe('sửa trung vị 11-15-108', () => {
  it('xét cả hai vị trí giữa và nêu thiếu dữ liệu', () => {
    const content = getBanToanV4Contract('11-15-108').sourceContent!;
    expect(content.exercises[3].answer).toContain('50 và 51');
    expect(content.exercises[5].answer).toContain('chưa có');
  });
});
