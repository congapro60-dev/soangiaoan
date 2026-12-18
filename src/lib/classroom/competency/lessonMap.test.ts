import { describe, expect, it } from 'vitest';
import { competencyIdsForLesson, lessonCompetencyMap, mapYccdToCompetencies, matchLessonByLabel } from './lessonMap';
import { yccdForGrade } from '../../curriculum/yccdToan';

describe('lessonMap · SGK Kết nối → năng lực ổn định', () => {
  it('lập bản đồ đủ ba khối, giữ YCCĐ và competencyId', () => {
    for (const grade of [10, 11, 12] as const) {
      const map = lessonCompetencyMap(grade);
      expect(map.length).toBeGreaterThan(0);
      expect(map.every(row => row.yccdIds.length > 0 && row.competencyIds.length > 0)).toBe(true);
      expect(yccdForGrade(grade).every(item => mapYccdToCompetencies(grade, item).length > 0)).toBe(true);
    }
  });

  it('không nhầm tên bài mơ hồ', () => {
    expect(matchLessonByLabel(12, 'Bài 1 · Tính đơn điệu và cực trị')).toMatchObject({ lesson: 'Bài 1' });
    expect(matchLessonByLabel(12, 'Bài 10')).toMatchObject({ lesson: 'Bài 9–10' });
    expect(matchLessonByLabel(12, 'Bài 11')).toMatchObject({ lesson: 'Bài 11' });
    expect(matchLessonByLabel(12, 'Bài 1 và Bài 11')).toBeNull();
    expect(matchLessonByLabel(12, 'Ôn tập học kì I')).toBeNull();
  });

  it('các bài đã dùng ở 12 F2 có đúng năng lực nền', () => {
    expect(competencyIdsForLesson(12, 'Bài 1')).toEqual(['g12-khao-sat-ham-so']);
    expect(competencyIdsForLesson(12, 'Bài 6')).toEqual(['g12-toa-do-khong-gian']);
    expect(competencyIdsForLesson(12, 'Bài 9–10')).toEqual(['g12-phan-tich-du-lieu']);
  });
});
