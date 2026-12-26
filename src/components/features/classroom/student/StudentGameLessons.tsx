import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, Gamepad2, Loader2, RefreshCw, X } from 'lucide-react';
import type { OpenGameLesson, StudentGameRoom } from '../../../../lib/classroom/gameLessons';
import { fetchStudentGameRooms, studentEnterGame } from '../../../../services/studentPortalApi';
import { GameSkillChip } from '../GameSkillChip';

const errorText = (error: unknown) => error instanceof Error ? error.message : 'Chưa vào được. Em tải lại trang rồi thử lại.';

/**
 * Dải mỏng ngay dưới tên em, có mặt ở mọi mục kể cả khi đang mở một bài tập. Không tự chuyển trang: em có thể đang có ảnh chưa nộp.
 */
export const OpenGameBar = ({ game, onStale }: { game?: OpenGameLesson; onStale: () => void }) => {
  const [entering, setEntering] = useState(false);
  const [failed, setFailed] = useState<{ roomId: string; text: string } | null>(null);
  const enter = async (roomId: string) => {
    setEntering(true); setFailed(null);
    // Hỏng thường vì thầy cô vừa kết thúc tiết: tải lại để dải biến mất, còn lí do thì giữ cho em đọc.
    try { window.location.assign(await studentEnterGame(roomId)); } catch (failure) { setFailed({ roomId, text: errorText(failure) }); onStale(); } finally { setEntering(false); }
  };
  if (!game && !failed) return null;
  return <div role="status">
    {game && <div className="bg-indigo-600 text-white"><div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2 sm:px-6">
      <Gamepad2 className="h-5 w-5 shrink-0" aria-hidden />
      <p className="min-w-0 flex-1"><span className="block text-xs font-semibold text-indigo-100">Thầy cô đang mở tiết game</span><span className="block truncate text-sm font-bold">{game.title}</span></p>
      <button type="button" disabled={entering} onClick={() => void enter(game.id)} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-white px-4 text-sm font-black text-indigo-700 disabled:opacity-70">{entering && <Loader2 className="h-4 w-4 animate-spin" />}{failed?.roomId === game.id ? 'Thử lại' : 'Vào game'}</button>
    </div></div>}
    {failed && <div className="bg-rose-50"><div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-1 sm:px-6">
      <p role="alert" className="min-w-0 flex-1 text-sm font-semibold text-rose-700">{failed.text}</p>
      <button type="button" onClick={() => setFailed(null)} aria-label="Đóng thông báo" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-rose-500"><X className="h-4 w-4" /></button>
    </div></div>}
  </div>;
};

/** Kết quả các tiết đã học, và tiết đang mở mà dải đầu trang chưa hiện. Lớp chưa dùng game thì không hiện gì. */
export const StudentGameLessons = ({ openGames = [] }: { openGames?: readonly OpenGameLesson[] }) => {
  const [rooms, setRooms] = useState<StudentGameRoom[]>([]);
  const [entering, setEntering] = useState('');
  const [error, setError] = useState('');
  const load = useCallback(() => fetchStudentGameRooms().then(list => { setRooms(list); setError(''); }, failure => setError(errorText(failure))), []);
  // Thầy cô mở hoặc kết thúc tiết thì danh sách này đọc lại theo.
  const openKey = openGames.map(game => game.id).join();
  useEffect(() => {
    void load();
    // Thầy cô mở tiết khi các em đang để sẵn trang: quay lại trang là thấy nút, không phải tải lại.
    const onVisible = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onVisible);
    return () => { document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('pageshow', onVisible); };
  }, [load, openKey]);
  const enter = async (roomId: string) => {
    setEntering(roomId);
    try { window.location.assign(await studentEnterGame(roomId)); } catch (failure) { await load(); setError(errorText(failure)); } finally { setEntering(''); }
  };
  const open = rooms.filter(room => room.status === 'open' && room.id !== openGames[0]?.id);
  const done = rooms.filter(room => room.result);
  if (open.length === 0 && done.length === 0 && !error) return null;
  const results = (
      <ul className="divide-y divide-slate-100">{done.map(room => <li key={room.id} className="py-2">
        <p className="text-sm font-semibold text-slate-800">{room.title} <span className="font-normal text-slate-500">· đúng {room.result!.right}/{room.result!.answered} lượt</span></p>
        <div className="mt-1 flex flex-wrap gap-1">{room.result!.skills.map((skill, index) => <GameSkillChip key={index} {...skill} />)}</div>
      </li>)}</ul>
  );
  // Không có gì cần bấm thì chỉ chiếm một dòng, nhường chỗ cho bài tập.
  if (open.length === 0 && !error) return <details className="mb-4 rounded-2xl border border-slate-200 bg-white px-4 text-sm">
    <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-bold text-slate-700"><Gamepad2 className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden />Kết quả {done.length} tiết game đã học<ChevronDown className="ml-auto h-4 w-4 shrink-0 text-slate-400" aria-hidden /></summary>
    <div className="pb-3">
      {openGames.length === 0 && <p className="text-slate-500">Chưa có tiết nào đang mở. Khi thầy cô mở, nút "Vào game" tự hiện ở đầu trang.</p>}
      {results}
    </div>
  </details>;
  return <section aria-labelledby="student-game-heading" className="mb-4 space-y-3 rounded-2xl border border-indigo-200 bg-white p-4">
    <h2 id="student-game-heading" className="flex items-center gap-2 font-black text-slate-900"><Gamepad2 className="h-5 w-5 text-indigo-600" />Học qua game</h2>
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">
      <p className="min-w-0">{error}</p>
      <button type="button" onClick={() => void load()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-rose-200 bg-white px-3 font-bold"><RefreshCw className="h-4 w-4" />Tải lại</button>
    </div>}
    {open.map(room => <div key={room.id} className="flex flex-wrap items-center justify-between gap-3">
      <p className="min-w-0 text-sm"><span className="block font-bold text-slate-900">{room.title}</span><span className="text-slate-500">{room.name} · đang mở</span></p>
      <button type="button" disabled={Boolean(entering)} onClick={() => void enter(room.id)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-black text-white disabled:opacity-60">{entering === room.id && <Loader2 className="h-4 w-4 animate-spin" />}Vào game</button>
    </div>)}
    {done.length > 0 && <details><summary className="min-h-11 cursor-pointer py-2 text-sm font-bold text-slate-700">Kết quả {done.length} tiết đã học</summary>{results}</details>}
  </section>;
};
