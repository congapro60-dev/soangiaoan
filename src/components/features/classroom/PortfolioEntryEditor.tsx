import { Lightbulb } from 'lucide-react';
import { LO_PERIODS, type LoPeriodKey } from '../../../lib/ssm/loClassScores';
import { lessonProgress, lessonLevelText, namedLessons, type LessonProgress } from '../../../lib/ssm/lessonProgress';
import { lessonCriteria, lessonReportTitle, periodNames, scoreNote } from '../../../lib/ssm/learningSteps';
import type { LoHistoryRow } from '../../../lib/ssm/loHistory';
import { COMPETENCY_LEVELS, type CompetencyGrade, type Competency, type CompetencyLevel } from '../../../lib/classroom/competency/framework';
import { levelDescriptions } from '../../../lib/classroom/competency/levelDescriptions';
import { FIELD_GUIDE, suggestEntryText, type PortfolioTextField } from '../../../lib/classroom/competency/portfolioGuide';
import { PORTFOLIO_PROGRESS, currentPortfolioYear, portfolioLoRows, unlinkedTopics, type PortfolioScope, type PortfolioEntry, type PortfolioProgress } from '../../../lib/classroom/competency/studentPortfolio';

interface Props {
  competency: Competency;
  entry: PortfolioEntry;
  role: 'student' | 'teacher';
  /** Mức app tính từ bài đã duyệt (chỉ để tham khảo). */
  suggestedLevel?: CompetencyLevel | null;
  months: readonly string[];
  onChange: (entry: PortfolioEntry) => void;
}

const TEXT_FIELDS: PortfolioTextField[] = ['goal', 'plan', 'difficulty'];
const inputCls = 'w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm';

/**
 * Sửa một dòng hồ sơ năng lực — dùng chung cho HS (chỉ ô của HS) và GV (thêm mức chốt + ý kiến).
 * Mỗi ô có hướng dẫn; bảng mô tả 4 mức lấy nguyên văn file mẫu trường để HS tự đánh giá đúng.
 */
export const PortfolioEntryEditor = ({ competency, entry, role, suggestedLevel = null, months, onChange }: Props) => {
  const descriptions = levelDescriptions(competency);
  const set = (patch: Partial<PortfolioEntry>) => onChange({ ...entry, ...patch });
  const teacherLevel = entry.teacherLevel ?? suggestedLevel;

  const fillSuggestions = () => {
    const text = suggestEntryText(competency, entry, entry.timeframe || '');
    const patch: Partial<PortfolioEntry> = {};
    for (const field of TEXT_FIELDS) if (!entry[field]?.trim()) patch[field] = text[field];
    set(patch);
  };

  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs font-black text-slate-700">{FIELD_GUIDE.selfLevel.label}{role === 'teacher' ? ' / mức GV chốt' : ''}</p>
        <p className="text-[11px] font-semibold leading-5 text-slate-500">{FIELD_GUIDE.selfLevel.hint}</p>
        <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
          {COMPETENCY_LEVELS.map((level, index) => {
            const self = entry.selfLevel === level;
            const gv = teacherLevel === level;
            return (
              <div key={level} className={`rounded-lg border p-2 text-left ${self ? 'border-amber-400 bg-amber-100' : 'border-slate-200 bg-white'} ${gv ? 'ring-2 ring-emerald-500' : ''}`}>
                <button type="button" className="w-full text-left" disabled={role !== 'student'} onClick={() => set({ selfLevel: self ? null : level })}
                  title={role === 'student' ? 'Bấm để chọn mức em tự đánh giá' : 'Mức do học sinh tự chọn'}>
                  <span className="text-xs font-black text-slate-800">{level}</span>
                  {descriptions && <span className="mt-0.5 block text-[11px] font-medium leading-4 text-slate-600">{descriptions[index]}</span>}
                </button>
                <div className="mt-1 flex flex-wrap gap-1 text-[10px] font-black">
                  {self && <span className="rounded bg-amber-300 px-1.5 text-amber-900">HS tự đánh giá</span>}
                  {gv && <span className="rounded bg-emerald-200 px-1.5 text-emerald-900">{entry.teacherLevel ? 'GV chốt' : 'Đề xuất từ bài đã chấm'}</span>}
                </div>
                {role === 'teacher' && (
                  <button type="button" onClick={() => set({ teacherLevel: entry.teacherLevel === level ? null : level })}
                    className={`mt-1 w-full rounded px-1.5 py-0.5 text-[10px] font-black ${entry.teacherLevel === level ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-emerald-50'}`}>
                    {entry.teacherLevel === level ? '✓ GV chốt mức này' : 'GV chốt mức này'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-black text-slate-700">Kế hoạch học tập</p>
        <button type="button" onClick={fillSuggestions} className="inline-flex min-h-11 items-center sm:min-h-0 gap-1 rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-black text-amber-800 hover:bg-amber-100"
          title="Điền câu mẫu vào các ô còn trống, dựa trên mức đã chọn">
          <Lightbulb className="h-3.5 w-3.5" /> Gợi ý
        </button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {TEXT_FIELDS.map(field => (
          <label key={field} className={field === 'goal' ? 'sm:col-span-2' : ''}>
            <span className="text-[11px] font-black text-slate-600">{FIELD_GUIDE[field].label}</span>
            <textarea rows={2} className={inputCls} value={entry[field] ?? ''} placeholder={FIELD_GUIDE[field].placeholder}
              onChange={e => set({ [field]: e.target.value })} />
            <span className="block text-[10px] font-semibold leading-4 text-slate-400">{FIELD_GUIDE[field].hint}</span>
          </label>
        ))}
        <label>
          <span className="text-[11px] font-black text-slate-600">{FIELD_GUIDE.timeframe.label}</span>
          <select className={`${inputCls} min-h-11 sm:min-h-0`} value={entry.timeframe ?? ''} onChange={e => set({ timeframe: e.target.value })}>
            <option value="">— Chọn tháng —</option>
            {months.map(m => <option key={m} value={m}>{m}</option>)}
            {entry.timeframe && !months.includes(entry.timeframe) && <option value={entry.timeframe}>{entry.timeframe}</option>}
          </select>
          <span className="block text-[10px] font-semibold text-slate-400">{FIELD_GUIDE.timeframe.hint}</span>
        </label>
        <label>
          <span className="text-[11px] font-black text-slate-600">{FIELD_GUIDE.progress.label}</span>
          <select className={`${inputCls} min-h-11 sm:min-h-0`} value={entry.progress ?? 'Chưa thực hiện'} onChange={e => set({ progress: e.target.value as PortfolioProgress })}>
            {PORTFOLIO_PROGRESS.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
          <span className="block text-[10px] font-semibold text-slate-400">{FIELD_GUIDE.progress.hint}</span>
        </label>
      </div>

      {role === 'teacher' ? (
        <label className="block">
          <span className="text-[11px] font-black text-emerald-700">Ý kiến của giáo viên hướng dẫn</span>
          <textarea rows={2} className={inputCls} value={entry.teacherComment ?? ''} placeholder="Nhận xét ngắn, cụ thể, việc em cần làm tiếp"
            onChange={e => set({ teacherComment: e.target.value })} />
        </label>
      ) : entry.teacherComment ? (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900"><b>Ý kiến thầy cô:</b> {entry.teacherComment}</p>
      ) : null}
    </div>
  );
};

export const PortfolioPeriodPicker = ({ scope, disabled, onChange }: {
  scope: PortfolioScope; disabled: boolean; onChange: (value: PortfolioScope) => void;
}) => {
  const year = currentPortfolioYear();
  return (
    <div className="my-3 grid gap-2 text-xs font-semibold text-indigo-950 sm:flex sm:flex-wrap sm:items-center">
      <label className="flex items-center justify-between gap-2">Hồ sơ
        <select className="min-h-11 min-w-0 rounded-xl border border-slate-200 bg-white px-3 max-sm:w-3/4 sm:min-h-0 sm:py-2" value={scope.period ?? ''} disabled={disabled}
          onChange={e => onChange(e.target.value ? { ...scope, period: e.target.value as LoPeriodKey } : { academicYear: year })}>
          <option value="">Hồ sơ chung (không chia đợt)</option>
          {LO_PERIODS.map(period => <option key={period} value={period}>Đợt {period}</option>)}
        </select>
      </label>
      <label className="flex items-center justify-between gap-2">Năm học
        <select className="min-h-11 min-w-0 rounded-xl border border-slate-200 bg-white px-3 max-sm:w-3/4 sm:min-h-0 sm:py-2" value={scope.academicYear} disabled={disabled || !scope.period}
          onChange={e => onChange({ ...scope, academicYear: Number(e.target.value) })}>
          {Array.from({ length: year - 1999 }, (_, i) => year - i).map(y => <option key={y} value={y}>{y}–{y + 1}</option>)}
        </select>
      </label>
      {disabled && <span>Hoàn tất lưu trước khi chuyển đợt.</span>}
    </div>
  );
};

export const LessonOverview = ({ lessons, history, period, through, student = false }: {
  lessons: readonly LessonProgress[]; history: readonly LoHistoryRow[]; period?: LoPeriodKey; through?: string; student?:boolean;
}) => {
  if (!lessons.length && !history.length) return null;
  const criteria = lessonCriteria(lessons, history, period, student);
  const list = (rows: typeof criteria.other) => <ul className="mt-2 divide-y divide-slate-200 text-sm leading-5">
    {rows.map(r => <li key={r.code} className="py-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 break-words">{r.name}</span>
        <b className="max-w-[50%] shrink-0 text-right text-teal-800 tabular-nums">{r.score}</b>
      </div>
      {r.shared && <p className="text-xs font-medium leading-5 text-indigo-800">{r.shared}</p>}
      {!!r.chart.length && <div role="group" aria-label="Điểm cao nhất từng quý" className="my-1 flex flex-wrap gap-2 text-xs tabular-nums">
        {r.chart.map(q => <span key={q.label} className="flex-1 whitespace-nowrap">{q.label} <b>{q.text}</b>
          <span className={q.mark === null ? 'block border-b border-dashed border-slate-400' : 'block h-1 rounded bg-slate-200'}>
            <span className="block h-1 rounded bg-teal-700" style={{width: (q.mark ?? 0) * 25 + '%'}} />
          </span>
        </span>)}
      </div>}
      {(r.change || r.reference) && <p className="text-xs leading-5 text-slate-600">{r.change || r.reference}</p>}
      {r.recent && <p className={`text-xs leading-5 ${r.lower ? 'font-semibold text-amber-800' : 'text-slate-600'}`}>{r.recent}</p>}
      {r.primary && <details className="break-words text-xs leading-5 text-slate-600">
        <summary className="cursor-pointer py-3 text-indigo-800 sm:py-0">{r.history ? 'Xem điểm từng đợt' : 'Chi tiết tiêu chí'}</summary>
        {r.history && <p>{r.history}</p>}{r.description} <span>{r.code}</span>
      </details>}
    </li>)}
  </ul>;
  return <details className="my-3 rounded-xl border border-teal-200 bg-white p-3 text-sm text-slate-800" open={!student || history.length > 0 || lessons.some(l => l.level)}>
    <summary className="cursor-pointer font-bold text-teal-900">{lessonReportTitle} · SGK Toán Kết nối tri thức</summary>
    {through && <p className="mt-1 text-xs text-slate-600">Cập nhật đến {through}</p>}
    <p className="mt-1 text-xs leading-5 text-slate-600">
      {period ? `Điểm SSM trên thẻ bài (đợt ${student ? periodNames[period] : period}, thang 4) là mức cao nhất từ bài đã duyệt có ít nhất 3 câu cùng tiêu chí.` : scoreNote}
      {period && !student && ' Bảng giáo viên bên dưới lấy mức cao nhất từ tất cả bài đã duyệt, kể cả bài có ít hơn 3 câu.'}
      {' '}Mức hiểu bài tính riêng khi có ít nhất ba câu thuộc bài đó.
    </p>
    <div className="mt-2 grid max-h-96 items-start gap-2 overflow-y-auto pr-1 lg:grid-cols-2" tabIndex={0} role="region" aria-label="Danh sách bài học">
      {lessons.map(l => <details key={l.lesson} open={!!l.level || l.criteria.some(code => history.some(r => r.loCode === code))}
        className="min-w-0 rounded-lg border border-slate-200 p-3">
        <summary className="cursor-pointer font-semibold">
          {l.lesson}. {l.title}
          <span className={`mt-1 block text-xs font-bold ${l.level === 'vung' ? 'text-teal-800' : l.level ? 'text-amber-800' : 'text-slate-500'}`}>
            {lessonLevelText(l)}{l.questions !== null && l.questions > 0 ? ` · ${l.questions} câu` : ''}{l.fromHistory && !!l.questions && ' · Từ đầu năm'}
          </span>
        </summary>
        {l.criteria.length ? list(criteria.forLesson(l)) : <p className="text-xs">Chưa có tiêu chí SSM tương ứng.</p>}
      </details>)}
      {!!criteria.other.length && <div className="rounded-lg border p-3"><b>Hoạt động và nội dung khác</b>{list(criteria.other)}</div>}
    </div>
  </details>;
};

export const PortfolioLoPanel = ({ grade, scope, history, entries, role, onChange }: {
  grade: CompetencyGrade; scope: PortfolioScope; history: readonly LoHistoryRow[];
  entries: Record<string, PortfolioEntry>; role: Props['role'];
  onChange: (id: string, value: PortfolioEntry) => void;
}) => {
  const rows = portfolioLoRows(grade, history);
  const field = role === 'student' ? 'selfLevel' : 'teacherLevel';
  const label = role === 'student' ? 'Em tự đánh giá' : 'Giáo viên chốt';
  const missing = unlinkedTopics(grade);
  return (<>
    <LessonOverview lessons={lessonProgress(history, [], grade, true)} history={history} period={scope.period} student={role==='student'} />
    <details className="my-3 rounded-xl border border-indigo-200 bg-white p-3 text-xs leading-5 text-slate-700">
      <summary className="cursor-pointer font-bold text-indigo-900">{role === 'student' ? 'Em tự đánh giá' : 'Giáo viên đánh giá'} · {rows.length} tiêu chí lớp {grade} · {scope.academicYear}–{scope.academicYear + 1}</summary>
      <p className="my-2">Điểm do hệ thống ước tính theo thang 4 từ câu đã duyệt. Mỗi đợt lấy mức cao nhất. N là chưa đủ minh chứng. Điểm chính thức xem trên SSM.</p>
      {!scope.period && <p>Chọn đợt ở trên để ghi mức theo từng tiêu chí. Hồ sơ chung vẫn được giữ riêng.</p>}
      {missing.map(c => <p key={c.id}>Ôn tập · {c.topic} — chưa có tiêu chí SSM tương ứng cùng khối.</p>)}
      {rows.map(({ lo, topic, evidence }) => {
        const entry = entries[lo.loCode] ?? {};
        const displayed = role === 'student' ? evidence?.family : evidence;
        const active = scope.period && lo.periods.includes(scope.period);
        return (
          <section key={lo.loCode} className="mt-2 border-t pt-2">
            <p className="font-semibold text-indigo-700">{namedLessons(lo)} · {topic}</p>
            <p className="font-bold">{lo.description}</p>
            <p className="break-words text-slate-500">{lo.fpCode} / {lo.psCode} / {lo.loCode}</p>
            <p>Ước tính · {lo.periods.map(k => `${role==='student' ? periodNames[k] : k} ${String(displayed?.periods[k] ?? 'N').replace('.', ',')}`).join(' · ')}</p>
            <p>Cả năm · {evidence?.count ?? 0} lượt nộp · Cao nhất {String(displayed?.best ?? 'N').replace('.', ',')}</p>
            {active ? (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <label>{label} · {scope.period}
                  <select aria-label={`${label} ${lo.loCode} ${scope.period}`} className="min-h-11 min-w-0 rounded-xl border border-slate-200 bg-white px-3 max-sm:w-3/4 sm:min-h-0 sm:py-2"
                    value={entry[field] ?? ''} onChange={e => onChange(lo.loCode, { ...entry, [field]: e.target.value || null })}>
                    <option value="">Chưa chọn</option>
                    {COMPETENCY_LEVELS.map(level => <option key={level}>{level}</option>)}
                  </select>
                </label>
                <span>{role === 'student' ? `Giáo viên chốt · ${entry.teacherLevel ?? 'Chưa chốt'}` : `HS tự đánh giá · ${entry.selfLevel ?? 'Chưa chọn'}`}</span>
              </div>
            ) : scope.period && <p>Không thuộc đợt {scope.period}.</p>}
          </section>
        );
      })}
    </details>
  </>);
};
