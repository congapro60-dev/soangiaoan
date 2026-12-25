import { useCallback, useEffect, useState } from 'react';
import { Gamepad2, Loader2, RefreshCw } from 'lucide-react';
import type { StudentGameRoom } from '../../../../lib/classroom/gameLessons';
import { fetchStudentGameRooms, studentEnterGame } from '../../../../services/studentPortalApi';
import { GameSkillChip } from '../GameSkillChip';

const errorText = (error: unknown) => error instanceof Error ? error.message : 'Chưa vào được. Em tải lại trang rồi thử lại.';

/** Tiết game đang mở và kết quả các tiết đã học. Lớp chưa dùng game thì không hiện gì. */
export const StudentGameLessons = () => {
  const [rooms, setRooms] = useState<StudentGameRoom[]>([]);
  const [entering, setEntering] = useState('');
  const [error, setError] = useState('');
  const load = useCallback(() => fetchStudentGameRooms().then(list => { setRooms(list); setError(''); }, failure => setError(errorText(failure))), []);
  useEffect(() => {
    void load();
    // Thầy cô mở tiết khi các em đang để sẵn trang: quay lại trang là thấy nút, không phải tải lại.
    const onVisible = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onVisible);
    return () => { document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('pageshow', onVisible); };
  }, [load]);
  const enter = async (roomId: string) => {
    setEntering(roomId);
    try { window.location.assign(await studentEnterGame(roomId)); } catch (failure) { await load(); setError(errorText(failure)); } finally { setEntering(''); }
  };
  if (rooms.length === 0 && !error) return null;
  const open = rooms.filter(room => room.status === 'open');
  const done = rooms.filter(room => room.result);
  return <section aria-labelledby="student-game-heading" className="mb-4 space-y-3 rounded-2xl border border-indigo-200 bg-white p-4">
    <div className="flex items-center justify-between gap-2">
      <h2 id="student-game-heading" className="flex items-center gap-2 font-black text-slate-900"><Gamepad2 className="h-5 w-5 text-indigo-600" />Học qua game</h2>
      <button type="button" onClick={() => void load()} aria-label="Tải lại tiết game" className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500"><RefreshCw className="h-4 w-4" /></button>
    </div>
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{error}</p>}
    {open.map(room => <div key={room.id} className="flex flex-wrap items-center justify-between gap-3">
      <p className="min-w-0 text-sm"><span className="block font-bold text-slate-900">{room.title}</span><span className="text-slate-500">{room.name} · đang mở</span></p>
      <button type="button" disabled={Boolean(entering)} onClick={() => void enter(room.id)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-black text-white disabled:opacity-60">{entering === room.id && <Loader2 className="h-4 w-4 animate-spin" />}Vào game</button>
    </div>)}
    {done.length > 0 && <details><summary className="min-h-11 cursor-pointer py-2 text-sm font-bold text-slate-700">Kết quả {done.length} tiết đã học</summary>
      <ul className="divide-y divide-slate-100">{done.map(room => <li key={room.id} className="py-2">
        <p className="text-sm font-semibold text-slate-800">{room.title} <span className="font-normal text-slate-500">· đúng {room.result!.right}/{room.result!.answered} lượt</span></p>
        <div className="mt-1 flex flex-wrap gap-1">{room.result!.skills.map((skill, index) => <GameSkillChip key={index} {...skill} />)}</div>
      </li>)}</ul>
    </details>}
  </section>;
};
