import { describe, expect, it } from 'vitest';
import ppct from '../../../data/ppct/tds-g10.json';
import { buildBanToanV4AdaptiveLessonDraft } from './adaptiveDraft';
import { getBanToanV4DisplayTitle, getBanToanV4PackageMetadata } from './lessonAdapter';
import { getBanToanV4SourceKeyForLesson } from './lessonRegistry';

const CASES = [
  { key: '10-11-79', period: 81, packageId: 'g10_w11_p79_v4', title: 'Số gần đúng và sai số' },
  { key: '10-11-80', period: 82, packageId: 'g10_w11_p80_v4', title: 'Các số đặc trưng đo xu thế trung tâm' },
];

describe('Số tiết hiển thị của hai bài lớp 10 tuần 11 theo PPCT', () => {
  it.each(CASES)('$key hiện tiết $period, giữ mã và packageId', ({ key, period, packageId, title }) => {
    const metadata = getBanToanV4PackageMetadata().find((item) => item.sourceKey === key);
    expect(metadata).toMatchObject({ period, packageId, title });
    expect(ppct.lessons.find((item) => item.periodNo === period)?.title).toBe(title);
    const draft = buildBanToanV4AdaptiveLessonDraft(key, 'teacher-1');
    expect(draft.curriculumRef).toMatchObject({ period, lessonCode: key });
    expect(getBanToanV4DisplayTitle(key)).toBe(`${title} — Tiết ${period - 80}`);
  });

  it.each(CASES)('$key tìm được cả bằng tiết mới lẫn tiết cũ đã lưu', ({ key, period }) => {
    for (const value of [period, Number(key.split('-')[2])]) {
      expect(getBanToanV4SourceKeyForLesson({ grade: '10', curriculumRef: { week: '11', period: value } } as never)).toBe(key);
    }
  });
});
