import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { Student } from '../../../types';
import { GAME_LESSONS } from '../../../lib/classroom/gameLessons';

vi.mock('../../../lib/classroom/teacherService', () => ({}));
import { EnteredStatus, suggestGameLessons } from './GameLessonsPanel';

const lessons = GAME_LESSONS.filter(lesson => lesson.grade === 11 && lesson.ppct).sort((a, b) => a.ppct! - b.ppct!);
const ids = (list: ReturnType<typeof suggestGameLessons>) => list.shown.map(lesson => lesson.id);

describe('chọn tiết game', () => {
  it('gợi ý ngay sau tiết lớp vừa mở; chưa mở tiết nào hoặc đã hết khối thì từ đầu', () => {
    expect(ids(suggestGameLessons(lessons, lessons[3].id, ''))).toEqual(lessons.slice(4, 9).map(lesson => lesson.id));
    expect(suggestGameLessons(lessons, lessons[3].id, '').isNext).toBe(true);
    for (const last of [undefined, lessons.at(-1)!.id, 'bai-da-go']) {
      const first = suggestGameLessons(lessons, last, '');
      expect(ids(first)).toEqual(lessons.slice(0, 5).map(lesson => lesson.id));
      expect(first.isNext).toBe(false);
    }
  });
  it('gõ tìm thì bỏ gợi ý, tìm trong cả khối, không cần dấu', () => {
    const found = suggestGameLessons(lessons, lessons[3].id, 'dao ham');
    expect(found.total).toBeGreaterThan(0);
    expect(found.shown.every(lesson => /đạo hàm/i.test(`${lesson.name} ${lesson.title}`))).toBe(true);
    expect(suggestGameLessons(lessons, undefined, 'khongcobainay').shown).toEqual([]);
  });
});

describe('em đã vào phòng', () => {
  const students = [{ id: 'a', name: 'Em Một' }, { id: 'b', name: 'Em Hai' }] as Student[];
  const render = (entered: Set<string> | null, error = '') => renderToStaticMarkup(<EnteredStatus entered={entered} error={error} students={students} onRetry={() => undefined} />);
  it('đếm và nêu tên em chưa vào; đủ lớp thì nói đủ', () => {
    expect(render(new Set(['a']))).toContain('Đã vào 1/2 em');
    expect(render(new Set(['a']))).toContain('Chưa vào: Em Hai.');
    expect(render(new Set(['a', 'b']))).toContain('Cả lớp đã vào đủ');
  });
  it('máy chủ game hỏng: nêu lí do kèm nút, không báo nhầm là chưa em nào vào', () => {
    const html = render(null, 'Máy chủ game không trả lời.');
    expect(html).toContain('Máy chủ game không trả lời.');
    expect(html).toContain('Đếm lại');
    expect(html).not.toContain('Đã vào');
  });
});
