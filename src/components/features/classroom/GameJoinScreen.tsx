import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import { X } from 'lucide-react';

interface Props {
  joinCode: string;
  lesson: string;
  total: number;
  /** null: chưa đếm được. */
  entered: number | null;
  onClose: () => void;
}

/** Màn chiếu cho cả lớp nhìn: chỉ có đường vào và số em đã vào. Không bao giờ đưa tên em, mã học sinh hay PIN lên đây. */
export const GameJoinScreen = ({ joinCode, lesson, total, entered, onClose }: Props) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = before; window.removeEventListener('keydown', onKey); };
  }, [onClose]);
  const link = `${window.location.origin}/lop/${joinCode}`;
  return createPortal(<div role="dialog" aria-modal="true" aria-labelledby="game-join-heading" className="fixed inset-0 z-[100] flex flex-col overflow-y-auto bg-white">
    <div className="flex items-start justify-between gap-4 p-4 sm:px-8 sm:pt-6">
      <div className="min-w-0">
        <p className="text-sm font-bold text-indigo-600 sm:text-lg">Cho học sinh vào</p>
        <h2 id="game-join-heading" className="text-xl font-black text-slate-900 sm:text-3xl">{lesson}</h2>
      </div>
      <button ref={closeRef} type="button" onClick={onClose} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-700"><X className="h-4 w-4" />Đóng</button>
    </div>
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center gap-6 px-4 pb-8 lg:flex-row lg:gap-16">
      <QRCodeSVG value={link} size={420} level="M" marginSize={2} title="Mã QR vào trang lớp" className="h-auto w-full max-w-[240px] shrink-0 sm:max-w-[340px] lg:max-w-[420px]" />
      <div className="w-full max-w-xl space-y-5 text-center lg:text-left">
        <div>
          <p className="text-base font-semibold text-slate-500 sm:text-xl">Mã lớp</p>
          <p className="font-mono text-5xl font-black tracking-widest text-indigo-700 sm:text-7xl">{joinCode}</p>
        </div>
        <p className="break-all text-base font-bold text-slate-800 sm:text-xl">{link.replace(/^https?:\/\//, '')}</p>
        <ol className="mx-auto w-fit space-y-1 text-left text-lg font-semibold text-slate-700 sm:text-2xl lg:mx-0">
          <li>1. Quét mã QR hoặc mở địa chỉ trên</li>
          <li>2. Chọn tên em, nhập PIN</li>
          <li>3. Bấm "Vào game" ở đầu trang</li>
        </ol>
        {entered !== null && <p role="status" className="inline-block rounded-2xl bg-emerald-50 px-5 py-3 text-2xl font-black text-emerald-800 sm:text-4xl">Đã vào {entered}/{total}</p>}
      </div>
    </div>
  </div>, document.body);
};
