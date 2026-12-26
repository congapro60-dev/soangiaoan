import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BarChart3, Check, Gamepad2, Loader2, MonitorPlay, QrCode, Square } from 'lucide-react';
import type { Student } from '../../../types';
import { GAME_LESSONS, OPEN_GAME_BANNER_MS, gameLesson, gameSkillName, type GameLessonInfo, type GameRoomView, type GameSkillStatus, type GameStudentResult } from '../../../lib/classroom/gameLessons';
import { createGameRoom, endGameRoom, enterGameRoom, loadGameEntered, loadGameResults, loadGameRooms } from '../../../lib/classroom/teacherService';
import { matchesSearch } from '../../../utils/vietnameseSearch';
import { GameJoinScreen } from './GameJoinScreen';
import { GAME_SKILL_LABEL, GameSkillChip } from './GameSkillChip';

interface Props {
  classId: string;
  classGrade: string;
  students: Student[];
  showToast: (message: string, icon?: string) => void;
}

const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 hover:border-indigo-300 disabled:cursor-not-allowed disabled:opacity-50';
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50';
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

const ENTERED_POLL_MS = 15_000;
const SHORT_LIST = 5;

/** Bài ngắn để bấm chọn: chưa gõ tìm thì bắt đầu từ tiết ngay sau tiết lớp vừa mở. */
export const suggestGameLessons = (lessons: readonly GameLessonInfo[], lastLessonId: string | undefined, search: string) => {
  const found = search.trim() ? lessons.filter(lesson => matchesSearch(lessonLabel(lesson.id), search)) : lessons;
  const last = search.trim() ? -1 : found.findIndex(lesson => lesson.id === lastLessonId);
  // Đã mở tiết cuối cùng của khối thì không còn tiết kế tiếp: quay về đầu danh sách.
  const from = last + 1 < found.length ? last + 1 : 0;
  return { shown: found.slice(from, from + SHORT_LIST), total: found.length, isNext: last >= 0 && from > 0 };
};

const Step = ({ number, title, children }: { number: number; title: string; children: ReactNode }) => <section className="space-y-2">
  <h4 className="flex items-center gap-3 font-black text-slate-900"><span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm text-white">{number}</span>{title}</h4>
  <div className="space-y-2 sm:pl-10">{children}</div>
</section>;

/** Đếm em đã vào phòng, chỉ khi thầy cô đang nhìn trang này. Tên em ghép ngay trên máy thầy cô. */
const useEntered = (classId: string, roomId: string, students: Student[]) => {
  const [entered, setEntered] = useState<Set<string> | null>(null);
  const [error, setError] = useState('');
  const ids = students.map(student => student.id).join();
  const load = useCallback(async () => {
    try { setEntered(new Set(await loadGameEntered(classId, roomId, ids ? ids.split(',') : []))); setError(''); } catch (failure) { setError(errorText(failure)); }
  }, [classId, roomId, ids]);
  useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') void load(); };
    tick();
    const timer = window.setInterval(tick, ENTERED_POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [load]);
  return { entered, error, load };
};

export const EnteredStatus = ({ entered, error, students, onRetry }: { entered: ReadonlySet<string> | null; error: string; students: Student[]; onRetry: () => void }) => {
  const missing = entered ? students.filter(student => !entered.has(student.id)) : [];
  return <div className="space-y-2 text-sm">
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rose-50 p-3 font-semibold text-rose-700"><p className="min-w-0">Chưa đếm được em nào đã vào. {error}</p><button type="button" onClick={onRetry} className={button}>Đếm lại</button></div>}
    {!entered && !error && <p role="status" className="text-slate-500">Đang đếm em đã vào…</p>}
    {entered && <p role="status" className="font-bold text-slate-900">Đã vào {students.length - missing.length}/{students.length} em</p>}
    {entered && (missing.length > 0
      ? <p className="leading-6 text-slate-600">Chưa vào: {missing.map(student => student.name).join(', ')}.</p>
      : students.length > 0 && <p className="flex items-center gap-1 font-semibold text-emerald-700"><Check className="h-4 w-4" />Cả lớp đã vào đủ.</p>)}
  </div>;
};

/** Bước 2 của tiết mới mở nhất. */
const LetStudentsIn = ({ classId, room, joinCode, students }: { classId: string; room: GameRoomView; joinCode: string; students: Student[] }) => {
  const { entered, error, load } = useEntered(classId, room.id, students);
  const [projecting, setProjecting] = useState(false);
  const close = useCallback(() => setProjecting(false), []);
  const lesson = gameLesson(room.lessonId);
  return <Step number={2} title="Cho học sinh vào">
    {joinCode
      ? <button type="button" onClick={() => setProjecting(true)} className={`${button} max-sm:w-full`}><QrCode className="h-4 w-4" />Chiếu mã vào lớp</button>
      : <p className="text-sm font-semibold text-amber-800">Lớp này chưa có mã vào lớp. Bấm "Mã lớp & PIN" ở đầu trang để tạo.</p>}
    <p className="text-sm text-slate-500">Em nào đang mở sẵn trang lớp thì nút "Vào game" tự hiện trong khoảng nửa phút.</p>
    <EnteredStatus entered={entered} error={error} students={students} onRetry={() => void load()} />
    {projecting && <GameJoinScreen joinCode={joinCode} lesson={lesson?.title ?? 'Tiết học qua game'} total={students.length} entered={entered ? students.filter(student => entered.has(student.id)).length : null} onClose={close} />}
  </Step>;
};

export const GameLessonsPanel = ({ classId, classGrade, students, showToast }: Props) => {
  const grade = Number(/\d+/.exec(classGrade)?.[0]);
  const lessons = useMemo(() => GAME_LESSONS.filter(lesson => lesson.grade === grade).sort((a, b) => (a.ppct ?? 999) - (b.ppct ?? 999)), [grade]);
  const [rooms, setRooms] = useState<GameRoomView[] | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [search, setSearch] = useState('');
  const [lessonId, setLessonId] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [opened, setOpened] = useState<{ roomId: string; results: Record<string, GameStudentResult>; warning?: string } | null>(null);

  const reload = useCallback(async () => {
    try { const loaded = await loadGameRooms(classId); setRooms(loaded.rooms); setJoinCode(loaded.joinCode); setError(''); } catch (failure) { setError(errorText(failure)); }
  }, [classId]);
  useEffect(() => { setRooms(null); setOpened(null); void reload(); }, [reload]);

  const run = async (key: string, work: () => Promise<void>) => {
    setBusy(key);
    try { await work(); } catch (failure) { showToast(errorText(failure), '⚠️'); } finally { setBusy(''); }
  };
  const create = () => run('create', async () => {
    await createGameRoom(classId, lessonId);
    await reload();
    setLessonId(''); setSearch('');
    showToast('Đã mở tiết. Chiếu mã vào lớp để các em vào.', '🎮');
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
  const { shown, total, isNext } = suggestGameLessons(lessons, rooms?.[0]?.lessonId, search);
  const running = rooms?.filter(room => room.status === 'open') ?? [];
  // Tiết đang dạy là tiết mở gần nhất trong ngày; tiết cũ quên kết thúc nằm ở danh sách dưới.
  const current = running.find(room => Date.now() - Date.parse(room.createdAt) < OPEN_GAME_BANNER_MS);
  const others = rooms?.filter(room => room.id !== current?.id) ?? [];
  const results = (room: GameRoomView) => opened?.roomId === room.id && <div className="mt-4 border-t border-slate-100 pt-4">
    {opened.warning && <p role="alert" className="mb-3 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-800">{opened.warning}</p>}
    {room.syncedAt && <p className="mb-3 text-xs text-slate-500">Lấy từ máy chủ game lúc {timeLabel(room.syncedAt)}. Bấm "Xem kết quả" để lấy bản mới.</p>}
    <GameResults lessonId={room.lessonId} results={opened.results} students={students} />
  </div>;
  const actions = (room: GameRoomView) => <div className="grid grid-cols-2 gap-2 max-sm:[&>button]:px-2 max-sm:[&>button:only-child]:col-span-2 sm:flex sm:flex-wrap">
    {room.status === 'open' && <>
      <button type="button" disabled={Boolean(busy)} onClick={() => enter(room.id, 'teacher')} className={room.id === current?.id ? primary : button}>{spin(`teacher:${room.id}`, Gamepad2)}Vào điều khiển</button>
      <button type="button" disabled={Boolean(busy)} onClick={() => enter(room.id, 'screen')} className={button}>{spin(`screen:${room.id}`, MonitorPlay)}Mở màn chiếu</button>
    </>}
    <button type="button" disabled={Boolean(busy)} onClick={() => void show(room.id)} className={button}>{spin(`results:${room.id}`, BarChart3)}Xem kết quả</button>
    {room.status === 'open' && <button type="button" disabled={Boolean(busy)} onClick={() => {
      if (window.confirm('Kết thúc tiết này? Em chưa vào sẽ không vào được nữa. Em đang ở trong phòng vẫn làm nốt được.')) void show(room.id, true);
    }} className={button}>{spin(`end:${room.id}`, Square)}Kết thúc tiết</button>}
  </div>;
  const picker = lessons.length === 0 ? <p className="text-sm text-slate-500">Chưa có bài game cho khối {classGrade}.</p> : <>
    <input type="search" value={search} onChange={event => { setSearch(event.target.value); setLessonId(''); }} aria-label="Tìm bài game" placeholder="Tìm số tiết, tên bài" className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" />
    {isNext && <p className="text-sm text-slate-500">Các tiết ngay sau tiết lớp vừa mở:</p>}
    {shown.length === 0 && <p className="text-sm text-slate-500">Không có bài nào khớp. Thử gõ số tiết hoặc một từ trong tên bài.</p>}
    <div role="group" aria-label="Chọn bài game" className="space-y-2">{shown.map(lesson => (
      <button key={lesson.id} type="button" aria-pressed={lessonId === lesson.id} onClick={() => setLessonId(lesson.id)} className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm font-semibold ${lessonId === lesson.id ? 'border-indigo-600 bg-indigo-50 text-indigo-900' : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'}`}>
        {lessonLabel(lesson.id)}{lessonId === lesson.id && <Check className="h-4 w-4 shrink-0" />}
      </button>
    ))}</div>
    {total > shown.length && <p className="text-xs text-slate-500">Khối này có {lessons.length} tiết. Gõ số tiết hoặc tên bài để tìm tiết khác.</p>}
    <button type="button" onClick={() => void create()} disabled={!lessonId || Boolean(busy)} className={`${primary} max-sm:w-full`}>{spin('create', Gamepad2)}Mở tiết</button>
  </>;

  return <div className="space-y-5">
    <div>
      <h3 className="flex items-center gap-2 text-lg font-black text-slate-900"><Gamepad2 className="h-5 w-5 text-indigo-600" />Học qua game</h3>
      <p className="mt-1 text-sm leading-6 text-slate-500">Kết quả từng em về lại đây, không tính vào sổ điểm.</p>
    </div>
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700"><p className="min-w-0">{error}</p><button type="button" onClick={() => void reload()} className={button}>Tải lại</button></div>}
    {rooms === null && !error && <p role="status" className="text-sm text-slate-500">Đang tải các tiết đã mở…</p>}
    {rooms !== null && (current ? <>
      <div className="space-y-5 rounded-2xl border border-indigo-200 p-4">
        <Step number={1} title="Đã mở tiết">
          <p className="text-sm font-semibold text-slate-800">{lessonLabel(current.lessonId)}</p>
          <p className="text-xs text-slate-500">Mở lúc {timeLabel(current.createdAt)}</p>
        </Step>
        <LetStudentsIn key={current.id} classId={classId} room={current} joinCode={joinCode} students={students} />
        <Step number={3} title="Bắt đầu dạy">
          {actions(current)}
          <p className="text-xs font-semibold text-amber-800">Học xong bấm "Kết thúc tiết" để lưu kết quả về web. Máy chủ game xoá phòng sau 30 ngày kể từ lúc mở.</p>
          {results(current)}
        </Step>
      </div>
      <details><summary className="min-h-11 cursor-pointer py-2 text-sm font-bold text-slate-700">Mở tiết khác</summary><div className="space-y-2">{picker}</div></details>
    </> : <div className="space-y-5 rounded-2xl border border-slate-200 p-4">
      <Step number={1} title="Chọn tiết">{picker}</Step>
      <Step number={2} title="Cho học sinh vào"><p className="text-sm text-slate-500">Mở tiết xong, chiếu mã QR lên bảng. Các em vào trang lớp, nhập PIN rồi bấm "Vào game".</p></Step>
      <Step number={3} title="Bắt đầu dạy"><p className="text-sm text-slate-500">Vào điều khiển trên máy của thầy cô, mở màn chiếu cho cả lớp.</p></Step>
    </div>)}
    {others.length > 0 && <div>
      <h4 className="text-sm font-black text-slate-900">Các tiết đã mở trước đây</h4>
      <ul className="mt-2 space-y-3">{others.map(room => (
        <li key={room.id} className="rounded-2xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="min-w-0 font-bold text-slate-900">{lessonLabel(room.lessonId)}</p>
            <span className={`rounded-lg px-2 py-1 text-xs font-bold ${room.status === 'open' ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>{room.status === 'open' ? 'Chưa kết thúc' : 'Đã kết thúc'}</span>
          </div>
          <p className="mb-3 mt-1 text-xs text-slate-500">Mở lúc {timeLabel(room.createdAt)}{room.endedAt ? `, kết thúc lúc ${timeLabel(room.endedAt)}` : ''}</p>
          {actions(room)}
          {results(room)}
        </li>
      ))}</ul>
    </div>}
  </div>;
};
