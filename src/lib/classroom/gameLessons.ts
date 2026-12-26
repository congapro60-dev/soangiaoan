/**
 * Tiết học qua game MathVerse. Web giữ lớp, học sinh và hồ sơ; máy chủ game giữ diễn biến giờ học.
 * `gameRooms/{id}` chỉ máy chủ đọc/ghi (rules mặc định chặn client).
 */
import catalog from '../../data/gameLessons.json' with { type: 'json' };

export const GAME_ROOMS_COL = 'gameRooms';

export interface GameLessonInfo {
  id: string;
  grade: number;
  /** "Bài 32 · Tiết 1" hoặc "Ôn tập chương VI · Tiết 1" */
  name: string;
  title: string;
  /** Số tiết theo phân phối chương trình TDS, nếu có. */
  ppct?: number;
  skills: Record<string, string>;
}

/** alone: tự làm đúng; helped: đúng khi có gợi ý hoặc người giúp; not_yet: lần làm mới nhất còn sai. */
export type GameSkillStatus = 'alone' | 'helped' | 'not_yet';

export interface GameSkillResult {
  code: string;
  status: GameSkillStatus;
  right: number;
  total: number;
}

export interface GameStudentResult {
  answered: number;
  right: number;
  lastAt: string;
  skills: GameSkillResult[];
}

export interface GameRoomView {
  id: string;
  lessonId: string;
  status: 'open' | 'ended';
  createdAt: string;
  endedAt?: string;
  /** Lúc lấy kết quả từ máy chủ game gần nhất. */
  syncedAt?: string;
}

/** Bản cho cổng học sinh: máy chủ gắn sẵn tên bài, tên dạng nên trang học sinh không phải tải cả danh mục. */
export interface StudentGameRoom extends GameRoomView {
  name: string;
  title: string;
  result: { answered: number; right: number; skills: Array<{ name: string; status: GameSkillStatus }> } | null;
}

/** Tiết đang mở, đi kèm dữ liệu trang học sinh để nút "Vào game" tự hiện. */
export interface OpenGameLesson {
  id: string;
  name: string;
  title: string;
}

/** Quá mốc này coi như thầy cô quên kết thúc tiết: thôi nhắc ở đầu trang, vẫn vào được từ mục Bài tập. */
export const OPEN_GAME_BANNER_MS = 24 * 3_600_000;

export interface GameEvent {
  id: string;
  pid: string;
  t: number;
  kind: string;
  code?: string;
  level?: string;
  correct?: boolean;
}

export const GAME_LESSONS = catalog as unknown as GameLessonInfo[];
const byId = new Map(GAME_LESSONS.map(lesson => [lesson.id, lesson]));
export const gameLesson = (id: unknown): GameLessonInfo | undefined => typeof id === 'string' ? byId.get(id) : undefined;
export const gameSkillName = (lessonId: string, code: string): string => gameLesson(lessonId)?.skills[code] || 'Dạng bài khác';

/** Tên hiện trong phòng game: tên gọi + chữ cái đầu của tên đệm ("Nguyễn Anh Minh" → "Minh A."). Họ tên đầy đủ không rời web. */
export const gameAlias = (fullName: string): string => {
  const words = fullName.normalize('NFC').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'Học sinh';
  const given = words[words.length - 1].slice(0, 20);
  return words.length === 1 ? given : `${given} ${words[words.length - 2].charAt(0).toLocaleUpperCase('vi')}.`;
};

/** Tính lại từ đầu mỗi lần lấy, nên lấy bao nhiêu lần số liệu cũng không cộng dồn. */
export const summarizeGameEvents = (events: readonly GameEvent[]): GameStudentResult | null => {
  const answers = [...new Map(events.filter(event => event.kind === 'answer' && event.code && typeof event.correct === 'boolean')
    .map(event => [event.id, event])).values()].sort((a, b) => a.t - b.t);
  if (answers.length === 0) return null;
  const skills = new Map<string, GameSkillResult>();
  for (const { code = '', correct, level = '' } of answers) {
    const before = skills.get(code);
    skills.set(code, {
      code,
      status: !correct ? 'not_yet' : level === 'ind' || level === 'retry' ? 'alone' : 'helped',
      right: (before?.right ?? 0) + (correct ? 1 : 0),
      total: (before?.total ?? 0) + 1,
    });
  }
  return {
    answered: answers.length,
    right: answers.filter(event => event.correct).length,
    lastAt: new Date(answers[answers.length - 1].t).toISOString(),
    skills: [...skills.values()],
  };
};
