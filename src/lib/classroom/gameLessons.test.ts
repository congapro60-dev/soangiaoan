import { describe, expect, it } from 'vitest';
import { GAME_LESSONS, gameAlias, gameSkillName, summarizeGameEvents, type GameEvent } from './gameLessons';
import { loadPpct } from '../../data/ppct';

const answer = (id: string, t: number, code: string, correct: boolean, level = 'ind'): GameEvent => ({ id, pid: 'p', t, kind: 'answer', code, correct, level });

describe('tiết học qua game', () => {
  it('tên gọi ngắn không lộ họ', () => {
    expect(gameAlias('Nguyễn Anh Minh')).toBe('Minh A.');
    expect(gameAlias('  Trần   đức ')).toBe('đức T.');
    expect(gameAlias('An')).toBe('An');
    expect(gameAlias('')).toBe('Học sinh');
    expect(gameAlias('Lê Thị ánh Tuyết')).toBe('Tuyết Á.');
  });
  it('danh mục: mã không trùng, bài nào cũng có tên và khối', () => {
    expect(new Set(GAME_LESSONS.map(lesson => lesson.id)).size).toBe(GAME_LESSONS.length);
    for (const lesson of GAME_LESSONS) {
      expect(lesson.id).toMatch(/^1[0-2]-c\d+-(b\d+(-t\d+)?|on\d+)$/);
      expect([10, 11, 12]).toContain(lesson.grade);
      expect(lesson.name && lesson.title).toBeTruthy();
    }
    expect(gameSkillName('11-c9-b31-t1', 'P1_RATE')).toBe('Tốc độ thay đổi trung bình');
    expect(gameSkillName('11-c9-b31-t1', 'LA')).toBe('Dạng bài khác');
  });
  it('số tiết có trong phân phối TDS và không rơi vào tiết tự chọn', async () => {
    for (const grade of [10, 11, 12]) {
      const periods = new Map((await loadPpct('TDS', grade))!.lessons.map(lesson => [lesson.periodNo, lesson]));
      for (const lesson of GAME_LESSONS.filter(item => item.grade === grade && item.ppct)) {
        expect(periods.get(lesson.ppct!), lesson.id).toBeDefined();
        expect(periods.get(lesson.ppct!)!.isElective, lesson.id).toBe(false);
      }
    }
  });
  it('lần làm mới nhất quyết định mức, thứ tự nhận và bản trùng không đổi số', () => {
    const events = [answer('3', 30, 'A', true, 'hint'), answer('1', 10, 'A', false, 'miss'), answer('2', 20, 'B', true, 'retry'), answer('4', 40, 'C', true), answer('5', 50, 'C', false, 'miss')];
    const result = summarizeGameEvents([...events, ...events, { id: 'x', pid: 'p', t: 60, kind: 'help', code: 'A' }]);
    expect(result).toMatchObject({ answered: 5, right: 3, lastAt: new Date(50).toISOString() });
    expect(Object.fromEntries(result!.skills.map(skill => [skill.code, [skill.status, skill.right, skill.total]]))).toEqual({ A: ['helped', 1, 2], B: ['alone', 1, 1], C: ['not_yet', 1, 2] });
    expect(summarizeGameEvents([])).toBeNull();
  });
});
