import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('kiểm tra nội dung 11-17-125', () => {
  const content = getBanToanV4Contract('11-17-125').sourceContent!;
  expect(content.examples[1].question).toContain('tứ diện SABC');
});
