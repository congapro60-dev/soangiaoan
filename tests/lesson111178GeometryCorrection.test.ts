import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('các đoạn trong thiết diện song song đúng cạnh tương ứng', () => {
  const question = getBanToanV4Contract('11-11-78').sourceContent!.exercises[5].question;
  expect(question).toContain('NP \\parallel CD');
  expect(question).not.toContain('NP \\parallel BD');
});
