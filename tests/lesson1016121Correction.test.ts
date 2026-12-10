import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('Miền nghiệm và dữ kiện tối ưu lợi nhuận', () => {
  const content = getBanToanV4Contract('10-16-121').sourceContent!;
  expect(content.exercises[4].question).toContain('dữ kiện');
  expect(content.exercises[4].answer).toContain('lợi nhuận trên mỗi đơn vị');
  expect(content.quickChecks[0].solution).toContain('có thể rỗng');
  expect(content.quickChecks[1].solution).toContain('tổ hợp lồi');
});
