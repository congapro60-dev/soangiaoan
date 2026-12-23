import { namedLessons } from '../../../lib/ssm/lessonProgress';
import { useMemo, useState } from 'react';
import { Award, Loader2, Save, Sparkles, X } from 'lucide-react';
import type { AssignmentCompetencyTag, AssignmentDoc } from '../../../lib/classroom/types';
import { buildQuestionCatalog, setAssignmentCompetencyTags } from '../../../services/gradingApi';
import { competenciesByGrade, competencyById, type CompetencyGrade } from '../../../lib/classroom/competency/framework';
import { matchLessonByTitle } from '../../../lib/classroom/competency/lessonMap';
import { loOptions, questionCatalogs } from '../../../lib/classroom/competency/questionRubric';
import { resolveMathLo } from '../../../lib/ssm/loCatalog';

interface Props {
  assignment: AssignmentDoc;
  grade: CompetencyGrade;
  showToast: (msg: string, icon?: unknown) => void;
  /** Gọi lại sau khi lưu để danh sách bài nạp lại nhãn mới. */
  onSaved: () => void;
}

const toTag = (tag: AssignmentCompetencyTag): AssignmentCompetencyTag => ({
  competencyId: tag.competencyId,
  confidence: typeof tag.confidence === 'number' ? tag.confidence : 1,
  reason: tag.reason || '',
});

/**
 * Gắn + DUYỆT nhãn năng lực cho một bài BTVN (GĐ3b).
 *
 * Hai đường vào cùng một danh sách nhãn: "Gắn bằng AI" đọc đề rồi đề xuất (giáo viên soát), và
 * giáo viên tự thêm/bỏ. Bấm "Lưu nhãn" mới chốt — chốt rồi thì lần đọc đề sau không đè nhãn tay.
 * Chỉ những nhãn đã lưu mới được tính vào hồ sơ năng lực của học sinh.
 */
export const CompetencyTagEditor = ({ assignment, grade, showToast, onSaved }: Props) => {
  const [tags, setTags] = useState<AssignmentCompetencyTag[]>((assignment.competencyTags || []).map(toTag));
  const [catalogs, setCatalogs] = useState(() => questionCatalogs(assignment));
  const [updatedAt, setUpdatedAt] = useState(assignment.updatedAt);
  const [approved, setApproved] = useState(assignment.competencyTagsApproved === true && assignment.competencyRubricApproved !== false);
  const [dirty, setDirty] = useState(false);
  const [dangGanAI, setDangGanAI] = useState(false);
  const [dangLuu, setDangLuu] = useState(false);
  const [addValue, setAddValue] = useState('');

  const options = useMemo(() => competenciesByGrade(grade), [grade]);
  const choices = useMemo(() => loOptions(grade), [grade]);
  const complete = Object.values(catalogs).every(rows => rows.length > 0);
  const rubric = Object.entries(catalogs).flatMap(([examCode, rows]) => rows.map(({ questionNumber, competencyLinks }) =>
    ({ examCode, questionNumber, links: (competencyLinks ?? []).map(({ competencyId, loCode, yccdId }) => ({ competencyId, loCode, yccdId })) })));
  const mapped = rubric.filter(row => row.links.some(link => resolveMathLo(grade, link))).length;
  const changeLo = (code: string, index: number, linkIndex: number, newValue: string) => {
    const rows = [...catalogs[code]];
    const question = rows[index];
    const links = [...(question.competencyLinks ?? [])];
    const choice = choices.find(({ lo, competencyId }) => lo.loCode + '/' + competencyId === newValue);
    if (choice) links[linkIndex] = { loCode: choice.lo.loCode, competencyId: choice.competencyId };
    else links.splice(linkIndex, 1);
    rows[index] = { ...question, competencyLinks: links };
    setCatalogs({ ...catalogs, [code]: rows });
    setDirty(true);
  };
  const taggedIds = useMemo(() => new Set(tags.map(t => t.competencyId)), [tags]);
  const remaining = options.filter(item => !taggedIds.has(item.id));
  const lessonMap = useMemo(() => matchLessonByTitle(grade, assignment.title), [grade, assignment.title]);

  const ganBangAI = async () => {
    setDangGanAI(true);
    try {
      const codes = Object.keys(catalogs);
      const results: Awaited<ReturnType<typeof buildQuestionCatalog>>[] = [];
      for (const code of codes) {
        const result = await buildQuestionCatalog(assignment.id, true, code || undefined);
        setCatalogs(previous => ({ ...previous, [code]: result.questionCatalog }));
        if (result.updatedAt) setUpdatedAt(result.updatedAt);
        results.push(result);
      }
      if (results.every(result => result.cached)) {
        showToast('Đã giữ các mã LO đã duyệt. Có thể sửa trực tiếp ở mục Tiêu chí SSM theo câu.', 'info');
        return;
      }
      const competencyTags = [...new Map(results.flatMap(result => result.competencyTags).map(tag => [tag.competencyId, tag])).values()];
      setTags(competencyTags.map(toTag));
      setApproved(false);
      setDirty(true);
      showToast('Đã đọc đề. Mở Tiêu chí SSM theo câu để đối chiếu trước khi lưu nhãn.', 'info');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Không gắn được nhãn.', 'error');
    } finally {
      setDangGanAI(false);
    }
  };

  const themNhan = (competencyId: string) => {
    if (!competencyId || taggedIds.has(competencyId)) return;
    setTags(previous => [...previous, { competencyId, confidence: 1, reason: '' }]);
    setDirty(true);
    setAddValue('');
  };

  const boNhan = (competencyId: string) => {
    setTags(previous => previous.filter(t => t.competencyId !== competencyId));
    setDirty(true);
  };

  const luuNhan = async () => {
    setDangLuu(true);
    try {
      const { competencyTags } = await setAssignmentCompetencyTags(assignment.id, tags, complete ? rubric : undefined, updatedAt);
      setTags(competencyTags.map(toTag));
      setApproved(true);
      setDirty(false);
      showToast('Đã lưu nhãn năng lực.', 'success');
      onSaved();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Không lưu được nhãn.', 'error');
    } finally {
      setDangLuu(false);
    }
  };

  const ganTheoSgk = () => {
    if (!lessonMap) return;
    setTags(lessonMap.competencyIds.map(competencyId => ({ competencyId, confidence: 1, reason: `SGK Kết nối · ${lessonMap.lesson}` })));
    setApproved(false);
    setDirty(true);
    showToast(`Đã gắn ${lessonMap.lesson}: ${lessonMap.competencyIds.length} năng lực. Bấm Lưu nhãn để duyệt.`, 'info');
  };

  return (
    <div className="mb-5 rounded-2xl bg-indigo-50/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wide text-indigo-600"><Award className="h-4 w-4" /> Nhãn năng lực</p>
        {approved && !dirty
          ? <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-black text-emerald-800">Đã duyệt</span>
          : (tags.length > 0 || rubric.length > 0) && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-black text-amber-800">Cần duyệt</span>}
      </div>
      <p className="mt-1 text-[11px] font-semibold leading-5 text-indigo-900/70">
        Bài này đo năng lực nào (theo khung Lớp {grade})? AI gợi ý, thầy cô chốt. Chỉ nhãn đã lưu mới vào hồ sơ năng lực của học sinh.
      </p>

      {assignment.competencyRubricVersion === 'hki-draft' && (
        <p className="mt-2 text-xs font-bold text-indigo-800">Đã ghép thử {mapped}/{rubric.length} câu học kì I. Mở “Tiêu chí SSM theo câu” để soát từng mã đề rồi chọn “Lưu nhãn”. Các câu để trống sẽ chưa tính điểm.</p>
      )}
      {assignment.competencyRubricVersion === 'review-source' && !approved && <p role="alert" className="mt-2 text-xs font-bold text-amber-800">
        Nội dung đề đã thay đổi. Đối chiếu lại từng câu với đề mới trước khi duyệt.
      </p>}
      {tags.length === 0 ? (
        <p className="mt-3 text-sm font-semibold text-slate-400">Chưa gắn năng lực nào.</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {tags.map(tag => {
            const competency = competencyById(tag.competencyId);
            return (
              <span key={tag.competencyId} className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700">
                <span>{competency ? competency.topic : tag.competencyId}</span>
                {!approved && tag.confidence < 1 && <span className="text-[10px] font-black text-indigo-400">{Math.round(tag.confidence * 100)}%</span>}
                <button type="button" onClick={() => boNhan(tag.competencyId)} aria-label={`Bỏ ${competency?.topic || tag.competencyId}`} className="rounded-full p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-rose-600"><X className="h-3.5 w-3.5" /></button>
              </span>
            );
          })}
        </div>
      )}

      <details className="mt-3 text-xs">
        <summary className="cursor-pointer font-bold text-indigo-800">Tiêu chí SSM theo câu · {mapped}/{rubric.length} câu đã gắn mã LO</summary>
        <p className="my-2">Câu chưa gắn mã LO sẽ chưa tính điểm SSM. Khi đổi nhóm tiêu chí, điểm câu được chia đều cho các mã đã chọn.</p>
        {!!assignment.rubricQuestions?.length && <p className="mb-2">Danh sách dưới đây ghi chủ đề từng câu. Thầy cô đối chiếu với tệp đề đính kèm trước khi lưu.</p>}
        {Object.entries(catalogs).map(([code, rows]) => <fieldset disabled={dangLuu || dangGanAI} key={code} className="min-w-0 space-y-2">
          {code && <legend className="mt-3 font-bold">Mã đề {code}</legend>}
          {!rows.length && <p>Chưa có danh sách câu. Dùng nút đọc đề bên dưới để bổ sung.</p>}
          {rows.map((row, index) => {
            const links = row.competencyLinks ?? [];
            return <div key={index} className="space-y-1 rounded-lg bg-white p-2">
              <p className="whitespace-pre-wrap break-words"><b>{row.questionNumber}</b> · {row.content}</p>
              {[...links, undefined].map((link, i) => {
                const selected = link && resolveMathLo(grade, link);
                return <select key={i} className="w-full rounded border p-1" aria-label={`${code} ${row.questionNumber} · Tiêu chí ${i + 1}`}
                  value={selected ? selected.loCode + '/' + link?.competencyId : link ? 'unmatched' : ''}
                  onChange={event => changeLo(code, index, i, event.target.value)}>
                  {link && !selected && <option value="unmatched" disabled>{link.yccdId || link.competencyId} · Cần đối chiếu LO</option>}
                  <option value="">{link ? 'Bỏ tiêu chí này' : '+ Chọn tiêu chí SSM'}</option>
                  {choices.map(({ lo, competencyId }) => <option key={lo.loCode + competencyId} value={lo.loCode + '/' + competencyId}
                    disabled={links.some((other, j) => j !== i && resolveMathLo(grade, other)?.loCode === lo.loCode)}>
                    {lo.loCode} · {namedLessons(lo)} · {lo.description}{lo.competencyIds.length > 1 ? ' · ' + competencyById(competencyId)?.topic : ''}
                  </option>)}
                </select>;
              })}
            </div>;
          })}
        </fieldset>)}
      </details>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={ganBangAI} disabled={dangGanAI || dangLuu || (dirty && complete) || !!assignment.rubricQuestions?.length || assignment.competencyRubricVersion === 'hki-draft'}
          className="inline-flex items-center gap-1.5 rounded-2xl border border-indigo-200 bg-white px-3 py-2 text-xs font-black text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-40">
          {dangGanAI ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
          {dangGanAI ? 'Đang đọc đề...' : assignment.type === 'exam' ? 'Đọc đề online' : 'Đọc đề và gắn nhãn bằng AI'}
        </button>

        {lessonMap && (
          <button type="button" onClick={ganTheoSgk} disabled={dangGanAI || dangLuu}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-emerald-200 bg-white px-3 py-2 text-xs font-black text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-40">
            SGK Kết nối · {lessonMap.lesson}
          </button>
        )}

        {remaining.length > 0 && (
          <select value={addValue} onChange={e => themNhan(e.target.value)}
            className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none transition focus:border-indigo-400">
            <option value="">+ Thêm năng lực…</option>
            {remaining.map(item => <option key={item.id} value={item.id}>{item.area} › {item.topic}</option>)}
          </select>
        )}

        <span className="flex-1" />
        <button type="button" onClick={luuNhan} disabled={(!dirty && (approved || !complete)) || (!!assignment.periodicTest && !complete) || dangLuu || dangGanAI}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-indigo-600 px-4 py-2 text-xs font-black text-white transition hover:bg-indigo-700 disabled:opacity-40">
          {dangLuu ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          {dangLuu ? 'Đang lưu...' : 'Lưu nhãn'}
        </button>
      </div>
    </div>
  );
};
