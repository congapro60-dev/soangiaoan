import { useState } from 'react';
import { saveAs } from 'file-saver';
import { fillCommentWorkbook, readCommentWorkbook, type CommentTemplateOptions } from '../../../lib/ssm/loWorkbook';

interface Props extends CommentTemplateOptions {
  onRead?: (rows: { code: string; average: number | null }[]) => void;
}

export const SsmCommentTemplate = ({ onRead, ...props }: Props) => {
  const [file, setFile] = useState<{ name: string; bytes: ArrayBuffer } | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const approved = props.comments.filter(c => c.approved).length;

  const run = async (input?: File) => {
    setBusy(true);
    setStatus('');
    try {
      if (input) {
        setFile(null);
        onRead?.([]);
        if (!/\.xlsx$/i.test(input.name) || input.size > 10 * 1024 * 1024)
          throw new Error('Chọn mẫu .xlsx từ SSM, tối đa 10 MB.');
        const bytes = await input.arrayBuffer();
        const rows = await readCommentWorkbook(bytes, props);
        setFile({ name: input.name, bytes });
        onRead?.(rows);
        setStatus(`Đọc được điểm trung bình của ${rows.filter(r => r.average !== null).length}/${rows.length} học sinh. Ô trống hoặc sai định dạng không tính là 0.`);
      } else if (file) {
        const result = await fillCommentWorkbook(file.bytes, props);
        if (result.written) {
          saveAs(new Blob([result.bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
            file.name.replace(/\.xlsx$/i, `_Q${props.quarter}_dien.xlsx`));
        }
        setStatus(`Đã điền ${result.written} ô. Giữ nguyên ${result.preserved} ô có nội dung hoặc công thức.`);
      }
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Không đọc được mẫu nhận xét SSM.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2 text-sm">
      <label className="block font-medium">
        Mẫu Excel nhận xét VN Toán Q{props.quarter} từ SSM
        <input type="file" accept=".xlsx" disabled={busy} className="mt-1 block max-w-full text-sm"
          onChange={event => {
            const selected = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (selected) void run(selected);
          }} />
      </label>
      {file && <p className="break-all">{file.name}</p>}
      <p>Đọc điểm trung bình ở cột D. Chỉ điền nhận xét đã duyệt vào ô trống ở cột E theo mã học sinh.</p>
      <button type="button" disabled={busy || !file || !approved} onClick={() => void run()}
        className="rounded bg-indigo-700 px-3 py-2 text-white disabled:opacity-50">
        Tải bản đã điền nhận xét ({approved} đã duyệt)
      </button>
      <p role="status">{busy ? 'Đang đối chiếu mẫu…' : status}</p>
    </div>
  );
};
