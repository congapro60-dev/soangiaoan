import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('Thể tích phao theo quãng đường trọng tâm', () => {
  const content = getBanToanV4Contract('12-15-111').sourceContent!;
  expect(content.exercises[4].answer).toContain('π · (2π · 3)');
});
