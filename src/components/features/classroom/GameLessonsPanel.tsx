import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Gamepad2, Loader2, MonitorPlay, Square } from 'lucide-react';
import type { Student } from '../../../types';
import { GAME_LESSONS, gameLesson, gameSkillName, type GameRoomView, type GameSkillStatus, type GameStudentResult } from '../../../lib/classroom/gameLessons';
import { createGameRoom, endGameRoom, enterGameRoom, loadGameResults, loadGameRooms } from '../../../lib/classroom/teacherService';
import { matchesSearch } from '../../../utils/vietnameseSearch';
import { GAME_SKILL_LABEL, GameSkillChip } from './GameSkillChip';

interface Props {
  classId: string;
  classGrade: string;
  students: Student[];
  showToast: (message: string, icon?: string) => void;
}

const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 hover:border-indigo-300 disabled:cursor-not-allowed disabled:opacity-50';
const timeLabel = (iso: string) => new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Chưa làm được. Tải lại trang rồi thử lại.';
const lessonLabel = (lessonId: string): string => {
  const lesson = gameLesson(lessonId);
  return lesson ? `${lesson.ppct ? `Tiết ${lesson.ppct} · ` : ''}${lesson.name}: ${lesson.title}` : 'Bài game đã gỡ khỏi danh mục';
};

/** Cả lớp theo từng dạng bài: dạng nhiều em chưa làm được đứng đầu để thầy cô chữa trước. */
export const gameSkillOverview = (lessonId: string, results: Record<string, GameStudentResult>) => {
  const rows = new Map<string, Record<GameSkillStatus, number>>();
  for (const { skills } of Object.values(results)) for (const { code, status } of skills) {
    const name = gameSkillName(lessonId, code);
    const row = rows.get(name) ?? { alone: 0, helped: 0, not_yet: 0 };
    row[status] += 1;
    rows.set(name, row);
  }
  return [...rows].map(([name, counts]) => ({ name, ...counts })).sort((a, b) => b.not_yet - a.not_yet || b.helped - a.helped);
};

export const GameResults = ({ lessonId, results, students }: { lessonId: string; results: Record<string, GameStudentResult>; students: Student[] }) => {
  const joined = students.filter(student => results[student.id]);
  const absent = students.filter(student => !results[student.id]);
  if (joined.length === 0) return <p className="text-sm text-slate-500">Chưa em nào làm câu nào trong tiết này.</p>;
  return <div className="space-y-4">
    <div>
      <h4 className="text-sm font-black text-slate-900">Cả lớp theo dạng bài</h4>
      <ul className="mt-2 divide-y divide-slate-100">{gameSkillOverview(lessonId, results).map(row => (
        <li key={row.name} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
          <span className="font-semibold text-slate-800">{row.name}</span>
          <span className="flex flex-wrap gap-1">{(['not_yet', 'helped', 'alone'] as const).filter(status => row[status] > 0).map(status => (
            <span key={status} className={`rounded-lg px-2 py-1 text-xs font-bold ${GAME_SKILL_LABEL[status].className}`}>{row[status]} em {GAME_SKILL_LABEL[status].label.toLocaleLowerCase('vi')}</span>
          ))}</span>
        </li>
      ))}</ul>
    </div>
    <div>
      <h4 className="text-sm font-black text-slate-900">Từng em ({joined.length}/{students.length})</h4>
      <ul className="mt-2 divide-y divide-slate-100">{joined.map(student => {
        const own = results[student.id];
        const weak = own.skills.filter(skill => skill.status !== 'alone');
        return <li key={student.id} className="py-2">
          <p className="flex justify-between gap-3 text-sm"><span className="font-bold text-slate-900">{student.name}</span><span className="shrink-0 text-slate-500">đúng {own.right}/{own.answered} lượt</span></p>
          <div className="mt-1 flex flex-wrap gap-1">{weak.length > 0
            ? weak.map(skill => <GameSkillChip key={skill.code} name={gameSkillName(lessonId, skill.code)} status={skill.status} />)
            : <span className="text-xs font-semibold text-emerald-700">Tự làm đúng cả {own.skills.length} dạng đã làm.</span>}</div>
        </li>;
      })}</ul>
      {absent.length > 0 && <p className="mt-2 text-sm text-slate-500">Chưa có bài làm: {absent.map(student => student.name).join(', ')}.</p>}
    </div>
  </div>;
};

export const GameLessonsPanel = ({ classId, classGrade, students, showToast }: Props) => {
  const grade = Number(/\d+/.exec(classGrade)?.[0]);
  const lessons = useMemo(() => GAME_LESSONS.filter(lesson => lesson.grade === grade).sort((a, b) => (a.ppct ?? 999) - (b.ppct ?? 999)), [grade]);
  const [rooms, setRooms] = useState<GameRoomView[] | null>(null);
  const [search, setSearch] = useState('');
  const [lessonId, setLessonId] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [opened, setOpened] = useState<{ roomId: string; results: Record<string, GameStudentResult>; warning?: string } | null>(null);

  const reload = useCallback(async () => {
    try { setRooms(await loadGameRooms(classId)); setError(''); } catch (failure) { setError(errorText(failure)); }
  }, [classId]);
  useEffect(() => { setRooms(null); setOpened(null); void reload(); }, [reload]);

  const run = async (key: string, work: () => Promise<void>) => {
    setBusy(key);
    try { await work(); } catch (failure) { showToast(errorText(failure), '⚠️'); } finally { setBusy(''); }
  };
  const create = () => run('create', async () => {
    await createGameRoom(classId, lessonId);
    await reload();
    showToast('Đã mở tiết. Học sinh thấy nút "Vào game" ở mục Bài tập.', '🎮');
  });
  const enter = (roomId: string, role: 'teacher' | 'screen') => {
    // Mở cửa sổ ngay trong cú bấm: chờ máy chủ xong mới mở thì trình duyệt chặn.
    const tab = window.open('', '_blank');
    void run(`${role}:${roomId}`, async () => {
      try {
        const url = await enterGameRoom(classId, roomId, role);
        if (tab) tab.location.href = url; else window.location.assign(url);
      } catch (failure) { tab?.close(); throw failure; }
    });
  };
  const show = (roomId: string, end = false) => run(`${end ? 'end' : 'results'}:${roomId}`, async () => {
    const { room, results, warning } = await (end ? endGameRoom : loadGameResults)(classId, roomId);
    setRooms(current => current?.map(item => item.id === roomId ? room : item) ?? null);
    setOpened({ roomId, results, warning });
  });
  const spin = (key: string, Icon: typeof BarChart3) => busy === key ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />;
  const choices = lessons.filter(lesson => matchesSearch(lessonLabel(lesson.id), search));

  return <div className="space-y-5">
    <div>
      <h3 className="flex items-center gap-2 text-lg font-black text-slate-900"><Gamepad2 className="h-5 w-5 text-indigo-600" />Học qua game</h3>
      <p className="mt-1 text-sm leading-6 text-slate-500">Mở một tiết, học sinh đã đăng nhập bằng PIN bấm "Vào game" là vào đúng phòng. Kết quả từng em về lại đây, không tính vào sổ điểm.</p>
    </div>
    {lessons.length === 0 ? <p className="text-sm text-slate-500">Chưa có bài game cho khối {classGrade}.</p> : (
      <div className="grid gap-2 sm:grid-cols-[12rem_minmax(0,1fr)_auto]">
        <input type="search" value={search} onChange={event => setSearch(event.target.value)} aria-label="Tìm bài game" placeholder="Tìm số tiết, tên bài" className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm" />
        <select value={lessonId} onChange={event => setLessonId(event.target.value)} aria-label="Chọn bài game" className="min-h-11 min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold">
          <option value="">Chọn trong {choices.length} bài</option>
          {choices.map(lesson => <option key={lesson.id} value={lesson.id}>{lessonLabel(lesson.id)}</option>)}
        </select>
        <button type="button" onClick={() => void create()} disabled={!lessonId || Boolean(busy)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50">{spin('create', Gamepad2)}Mở tiết</button>
      </div>
    )}
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{error} <button type="button" onClick={() => void reload()} className="underline">Tải lại</button></p>}
    {rooms === null && !error && <p role="status" className="text-sm text-slate-500">Đang tải các tiết đã mở…</p>}
    {rooms?.length === 0 && <p className="text-sm text-slate-500">Lớp chưa có tiết nào học qua game.</p>}
    <ul className="space-y-3">{rooms?.map(room => (
      <li key={room.id} className="rounded-2xl border border-slate-200 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="min-w-0 font-bold text-slate-900">{lessonLabel(room.lessonId)}</p>
          <span className={`rounded-lg px-2 py-1 text-xs font-bold ${room.status === 'open' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{room.status === 'open' ? 'Đang mở' : 'Đã kết thúc'}</span>
        </div>
        <p className="mt-1 text-xs text-slate-500">Mở lúc {timeLabel(room.createdAt)}{room.endedAt ? `, kết thúc lúc ${timeLabel(room.endedAt)}` : ''}</p>
        {room.status === 'open' && <p className="mt-1 text-xs font-semibold text-amber-800">Học xong bấm "Kết thúc tiết" để lưu kết quả về web. Máy chủ game xoá phòng sau 30 ngày kể từ lúc mở.</p>}
        <div className="mt-3 grid grid-cols-2 gap-2 max-sm:[&>button]:px-2 max-sm:[&>button:only-child]:col-span-2 sm:flex sm:flex-wrap">
          {room.status === 'open' && <>
            <button type="button" disabled={Boolean(busy)} onClick={() => enter(room.id, 'teacher')} className={button}>{spin(`teacher:${room.id}`, Gamepad2)}Vào điều khiển</button>
            <button type="button" disabled={Boolean(busy)} onClick={() => enter(room.id, 'screen')} className={button}>{spin(`screen:${room.id}`, MonitorPlay)}Mở màn chiếu</button>
          </>}
          <button type="button" disabled={Boolean(busy)} onClick={() => void show(room.id)} className={button}>{spin(`results:${room.id}`, BarChart3)}Xem kết quả</button>
          {room.status === 'open' && <button type="button" disabled={Boolean(busy)} onClick={() => {
            if (window.confirm('Kết thúc tiết này? Em chưa vào sẽ không vào được nữa. Em đang ở trong phòng vẫn làm nốt được.')) void show(room.id, true);
          }} className={button}>{spin(`end:${room.id}`, Square)}Kết thúc tiết</button>}
        </div>
        {opened?.roomId === room.id && <div className="mt-4 border-t border-slate-100 pt-4">
          {opened.warning && <p role="alert" className="mb-3 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-800">{opened.warning}</p>}
          {room.syncedAt && <p className="mb-3 text-xs text-slate-500">Lấy từ máy chủ game lúc {timeLabel(room.syncedAt)}. Bấm "Xem kết quả" để lấy bản mới.</p>}
          <GameResults lessonId={room.lessonId} results={opened.results} students={students} />
        </div>}
      </li>
    ))}</ul>
  </div>;
};
