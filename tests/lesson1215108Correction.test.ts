import { expect, it } from 'vitest';
import { getBanToanV4Contract } from '../src/lib/liveLesson/v4/lessonAdapter';

it('Hệ số π của thiết diện elip', () => {
  const content = getBanToanV4Contract('12-15-108').sourceContent!;
  expect(content.quickChecks[0].solution).toContain('πab');
});
