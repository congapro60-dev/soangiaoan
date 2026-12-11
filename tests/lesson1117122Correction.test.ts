import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('nêu đầy đủ điều kiện và kết luận 11-17-122', () => {
  const content = getBanToanV4Contract('11-17-122').sourceContent!;
  expect(content.quickChecks[1].solution).toContain('không chứng minh');
});
