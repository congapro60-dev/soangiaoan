import { useMemo, useState } from 'react';
import { Check, ChevronRight, ClipboardCopy, Search } from 'lucide-react';
import type { Student } from '../../../types';
import type { CompetencyGrade } from '../../../lib/classroom/competency/framework';
import type { AssignmentDoc, SubmissionDoc } from '../../../lib/classroom/types';
import { schoolYearStart, vnDay } from '../../../lib/classroom/reportPeriod';
import { namedLessons } from '../../../lib/ssm/lessonProgress';
import { achievement, classKpi, draftFeedback, formsOf, reviewQuarter, teaching } from '../../../lib/ssm/quarterReview';
import { autofillSsmFields, readSsmLink } from '../../../lib/ssm/ssmBridge';
import { SsmCommentTemplate } from './SsmCommentTemplate';
import { matchesSearch } from '../../../utils/vietnameseSearch';

interface Props {
  classId: string;
  grade: CompetencyGrade;
  students: Student[];
  assignments: AssignmentDoc[];
  submissions: SubmissionDoc[];
  showToast: (message: string, icon?: string) => void;
}

const score = (n: number | null) => n === null ? '—' : n.toLocaleString('vi-VN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const button = 'inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-indigo-50 disabled:opacity-50';
const hasScore = (s: string) => /\d|(?:^|[\s(])(?:NV|EM|PR|AD)(?:\b|\/)/u.test(s);

export const SsmOverview = ({classId, grade, students, assignments, submissions, showToast}: Props) => {
  const today = vnDay(new Date().toISOString());
  const year = schoolYearStart(today);
  const month = Number(today.slice(5,7));
  const [q,setQ] = useState(month >= 11 ? 2 : month >= 8 ? 1 : month <= 3 ? 3 : 4);
  const [search,setSearch] = useState('');
  const [filter,setFilter] = useState('all');
  const [selected,setSelected] = useState('');
  const [comments,setComments] = useState<Record<string,{text:string; approved:boolean}>>({});
  const [official,setOfficial] = useState<Record<string,number|null>>({});
  const link = readSsmLink(classId);
  const {rows, valid} = useMemo(() => {
    const codes = students.map(s => s.code.trim());
    const valid = codes.every(Boolean) && new Set(codes).size === students.length;
    const rows = students.map(s => {
      const report = reviewQuarter(grade, s.id, submissions, assignments, q, today);
      const code = s.code.trim();
      return { ...report, name:s.name, id:s.id, code, key:q + '/' + s.id, draft:draftFeedback(report.skills, code || s.id) };
    });
    return {rows, valid};
  }, [grade, students, submissions, assignments, q, today]);

  const data = rows.map(r => ({...r, ...comments[r.key], text:comments[r.key]?.text ?? r.draft,
    approved:!!comments[r.key]?.approved, average: official[r.key] ?? null}));
  const needsReview = (r: typeof data[number]) => r.conflicts > 0 || r.pending.length > 0;
  const pendingCount = data.reduce((sum,r) => sum + r.pending.reduce((n,b) => n + b.questions.length, 0), 0);
  const visible = data.filter(r => matchesSearch(r.name + ' ' + r.code, search)
    && (filter === 'all' || (filter === 'review' && !r.approved) || (filter === 'missing' && r.average === null)
      || (filter === 'below' && r.average !== null && r.average < 2.6) || (filter === 'conflict' && needsReview(r))));
  const kpi = classKpi(data.map(r => r.average));
  const web = classKpi(data.map(r => r.average4));
  const active = visible.find(r => r.id === selected) ?? visible[0];
  const percent = (n:number) => data.length ? (n * 100 / data.length).toLocaleString('vi-VN',{maximumFractionDigits:1}) + '%' : '—';
  const submit = async (fill: boolean) => {
    if (!active?.approved || !valid || hasScore(active.text)) return;
    try {
      if (fill) {
        const result = await autofillSsmFields([{key:active.code, value:active.text}], 'exact', classId);
        if (result?.filled !== 1) throw new Error('Chưa xác nhận được ô khớp mã học sinh. Hãy đối chiếu trực tiếp trên SSM.');
      } else await navigator.clipboard.writeText(active.text);
      showToast(fill ? 'Đã điền ô SSM. Kiểm tra đúng quý và học sinh trước khi lưu.' : 'Đã chép nhận xét.', 'success');
    } catch (e) { showToast(e instanceof Error ? e.message : 'Không thể điền nhận xét.', 'error'); }
  };
  if (!students.length) return <p>Lớp chưa có học sinh.</p>;
  return <section className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-3 text-slate-800 shadow-sm sm:p-5" aria-label="Tổng hợp Toán theo quý">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h3 className="text-lg font-bold">Tiến độ học tập và nhận xét</h3>
        <p className="text-sm text-slate-600">{year}–{year+1} · {formsOf(q).join(' và ')} · {data.length} học sinh</p></div>
      <div className="flex gap-1 rounded-xl bg-slate-100 p-1">{[1,2,3,4].map(n =>
        <button key={n} type="button" aria-pressed={n===q} onClick={() => {setQ(n);setFilter('all');}}
          className={'min-h-9 rounded-lg px-3 text-sm font-bold ' + (n===q ? 'bg-indigo-700 text-white shadow-sm' : 'text-slate-600 hover:bg-white')}>Q{n}</button>)}</div>
    </div>
    <div className="grid gap-2 text-sm sm:grid-cols-3">
      <div className="rounded-xl bg-slate-900 p-4 text-white">
        <p className="text-slate-200">SSM · từ PR trở lên</p>
        <p className="my-1 text-2xl font-bold tabular-nums">{kpi.known ? percent(kpi.pass) : '—'}</p>
        {kpi.known ? kpi.pass + '/' + data.length + ' em đã đạt · ' + kpi.missing + ' thiếu điểm' : 'Chọn mẫu nhận xét để đọc cột D'}
      </div>
      <div className="rounded-xl bg-indigo-50 p-4 text-indigo-950">
        <p>Mục tiêu của lớp · 72%</p><p className="my-1 text-2xl font-bold">{kpi.target} em</p>
        {kpi.pass >= kpi.target ? 'Đã đạt mục tiêu' : kpi.pass + kpi.missing >= kpi.target ? 'Chưa đủ dữ liệu để kết luận' :
          'Chưa đạt · còn thiếu ' + (kpi.target - kpi.pass) + ' em'}
      </div>
      <div className="rounded-xl bg-teal-50 p-4 text-teal-950">
        <p>Web · ước tính từ PR trở lên</p><p className="my-1 text-2xl font-bold">{web.known ? percent(web.pass) : '—'}</p>
        {web.known}/{data.length} em có minh chứng · {data.filter(needsReview).length} em cần đối soát
      </div>
    </div>
    <p className="text-xs leading-5 text-slate-600">Thang 10 là trung bình các lượt làm bài được giao đã duyệt. Thang 4 trên web lấy trung bình mức tốt nhất của từng tiêu chí có minh chứng trong quý. Cột SSM lấy từ tệp của trường. Tỉ lệ PR tính trên cả lớp với ngưỡng 2,60. Dấu gạch ngang là thiếu dữ liệu.</p>
    {pendingCount > 0 && <p className="text-sm text-amber-900">
      Còn {pendingCount} lượt câu chờ giáo viên kiểm tra. Ước tính trên web chưa tính các câu này.
      {' '}<button type="button" className="font-semibold underline" onClick={()=>{setSearch('');setFilter('conflict');}}>Xem các bài cần đối soát</button>
    </p>}
    {!valid && <p role="alert" className="text-sm text-rose-700">Cần bổ sung hoặc sửa mã học sinh trùng trước khi đối chiếu SSM.</p>}
    {valid && <div className="rounded-xl border border-dashed border-indigo-300 bg-indigo-50/40 p-3">
      {[1,2,3,4].map(num => <div key={classId + '/' + num} hidden={num !== q}>
      <SsmCommentTemplate quarter={num} className={link?.name} students={students} comments={num === q ? data : []}
        onRead={values => {
          const scores = new Map(values.map(v => [v.code, v.average]));
          setOfficial(prev => ({...prev, ...Object.fromEntries(rows.map(r => [num + "/" + r.id, scores.get(r.code) ?? null]))}));
        }}/>
      </div>)}
    </div>}
    <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-center">
      <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 px-3">
        <Search className="h-4 w-4 shrink-0 text-slate-500"/><input type="search" aria-label="Tên hoặc mã học sinh" value={search} onChange={e=>setSearch(e.target.value)}
          className="min-w-0 flex-1 bg-transparent text-sm" placeholder="Tên hoặc mã học sinh"/>
      </label>
      <select aria-label="Lọc kết quả" className={button} value={filter} onChange={e=>setFilter(e.target.value)}>
        <option value="all">Cả lớp</option><option value="review">Chưa duyệt nhận xét</option>
        <option value="below">Dưới PR trên SSM</option><option value="missing">Thiếu điểm SSM</option><option value="conflict">Cần đối soát</option>
      </select>
    </div>
    <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,1.3fr)_minmax(320px,1fr)]">
      <div className="max-h-[31rem] overflow-auto rounded-xl border border-slate-200">
        <table className="w-full whitespace-nowrap text-right text-sm tabular-nums">
          <thead className="sticky top-0 z-10 bg-slate-100 text-xs text-slate-600"><tr>
            <th className="p-3 text-left">Học sinh</th><th className="p-2">Bài /10</th><th className="p-2">Web /4</th>
            <th className="p-2">Tiêu chí</th><th className="p-2">SSM /4</th><th className="p-2">Mức SSM</th>
          </tr></thead>
          <tbody className="divide-y divide-slate-100">{visible.map(r => <tr key={r.id}
            className={active?.id===r.id ? 'bg-indigo-50 text-indigo-900' : 'hover:bg-slate-50'}>
            <th className="p-2 text-left font-semibold"><button type="button" onClick={()=>setSelected(r.id)}
              aria-pressed={active?.id===r.id} className="flex min-h-10 w-full items-center gap-1 text-left">
              {r.approved ? <Check aria-label="Đã duyệt" className="h-4 w-4 text-teal-700"/> : <ChevronRight className="h-4 w-4"/>}
              <span>{r.name}<small className="block font-normal text-slate-600">{r.code} · {r.count} lượt{needsReview(r) ? ' · Cần rà' : ''}</small></span>
            </button></th>
            <td className="p-2">{score(r.average10)}</td><td className="p-2">{score(r.average4)}<small className="block">{achievement(r.average4)}</small></td>
            <td className="p-2">{r.skills.length}/{r.expected}</td>
            <td className="p-2 font-bold">{score(r.average)}</td><td className="p-2 font-semibold">{achievement(r.average) ?? '—'}</td>
          </tr>)}</tbody>
        </table>{!active && <p className="p-4 text-sm">Không có học sinh khớp bộ lọc.</p>}
      </div>
      {active && <div className="min-w-0 space-y-3 rounded-xl bg-slate-50 p-3">
        <h4 className="font-bold">{active.name} · Q{q}</h4>
        {active.conflicts > 0 && <p className="text-sm text-amber-900">{active.conflicts} lượt lệch điểm hoặc mã đề đã bị loại khỏi minh chứng. Tổng điểm được giữ nguyên.</p>}
        {active.pending.length > 0 && <details className="rounded-lg bg-amber-50 p-2 text-sm text-amber-950">
          <summary className="cursor-pointer">Câu cần kiểm tra trong {active.pending.length} bài</summary>
          {active.pending.map((b,i)=><p key={i} className="mt-1 break-words">{b.date} · {b.title}{b.code && ' · Đề '+b.code} · {b.questions.join(', ')}</p>)}
        </details>}
        {active.skills.length ? <div className="max-h-44 space-y-2 overflow-y-auto text-sm">
          {active.skills.map(s => <details key={s.loCode} className="rounded-lg border border-slate-200 bg-white p-2">
            <summary className="cursor-pointer"><strong>{score(s.mark)}</strong> · {teaching[s.loCode.slice(-5)]?.[0] || s.description}
              {s.previous !== null && <span className="text-slate-600"> · Q{q-1} đạt {score(s.previous)}</span>}</summary>
            <p className="mt-2 break-words text-xs text-slate-600">{namedLessons(s)} · {s.loCode} · {s.description}</p>
            {s.sources.map((e,i)=><p key={i} className="mt-1 break-words text-xs">{e.date} · {e.title}{e.code && ' · Đề '+e.code} · {e.questions.join(', ')} · {score(e.earned)}/{score(e.possible)}</p>)}
          </details>)}
        </div> : <p className="text-sm text-slate-600">Chưa có câu đã duyệt khớp tiêu chí quý này. Có thể viết tay dựa trên quan sát của giáo viên.</p>}
        <label className="block text-sm font-semibold">Nhận xét môn Toán
          <textarea rows={8} value={active.text} onChange={e=>setComments({...comments,[active.key]:{text:e.target.value,approved:false}})}
            className="mt-1 block w-full rounded-xl border border-slate-300 bg-white p-3 text-sm font-normal leading-6" />
        </label>
        {hasScore(active.text) && <p role="alert" className="text-sm text-rose-700">Bỏ chữ số và mã mức trong nhận xét trước khi duyệt.</p>}
        <label className="flex min-h-9 items-center gap-2 text-sm font-medium"><input type="checkbox"
          disabled={!active.text.trim() || hasScore(active.text)} checked={active.approved}
          onChange={e=>setComments({...comments,[active.key]:{text:active.text,approved:e.target.checked}})}/>Đã soát nội dung và đồng ý sử dụng</label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} disabled={!active.approved || !valid} onClick={()=>void submit(false)}><ClipboardCopy className="h-4 w-4"/>Chép</button>
          {link && <button type="button" className={button} disabled={!active.approved || !valid} onClick={()=>void submit(true)}>Điền ô trên SSM</button>}
        </div>
        <p className="text-xs text-slate-600">Bản sửa chỉ giữ khi đang mở lớp. Tải tệp trước khi rời trang. Thao tác duyệt ở đây chưa gửi lên SSM.</p>
      </div>}
    </div>
  </section>;
};
