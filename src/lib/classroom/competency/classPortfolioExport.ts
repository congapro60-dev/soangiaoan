/**
 * Hồ sơ năng lực CẢ LỚP theo mẫu của tổ Toán: mỗi em một file Excel "Mã - Họ tên", gói chung một ZIP.
 *
 * Lấy file mẫu làm khuôn, chỉ thay giá trị của ô nên màu, công thức, danh sách chọn và biểu đồ giữ nguyên.
 * File vừa tải về mở ở chế độ chỉ xem thì Excel chưa tính công thức, nên kết quả được ghi sẵn cạnh công thức.
 *
 * File mẫu và vị trí ô do `scripts/mau-ho-so-nang-luc/dung_mau.py --web` sinh ra; đổi mẫu thì chạy lại lệnh đó.
 */
import JSZip from 'jszip';
import { moTaLoiHttp } from '../../httpErrorText';
import { mathLos } from '../../ssm/loCatalog';
import { loPeriodDefinition, type LoPeriodKey } from '../../ssm/loClassScores';
import type { LoHistoryRow } from '../../ssm/loHistory';
import { examLabelKey, type ExamMark } from '../examScores';
import { COMPETENCY_LEVELS, competenciesByGrade, type CompetencyGrade } from './framework';
import type { PortfolioEntry, PortfolioScope } from './studentPortfolio';
import viTri from './classPortfolioTemplate.json';

export const PORTFOLIO_TEMPLATE_URL = '/mau/ho-so-nang-luc-toan-thpt.xlsx';

interface TemplateRow { ma: string; id: string | null; ten: string; hang: number; cao: number; los: string[]; nganLo: string[] }
interface Template {
  nguong: number[];
  tep: Record<string, string>;
  dot: Record<LoPeriodKey, { cot: string; ten: string }>;
  lop: Record<string, { cuoi: number; dong: TemplateRow[] }>;
  tieuChi: Record<string, number>;
}
export const portfolioTemplate = viTri as unknown as Template;

export interface PortfolioFileInput {
  name: string;
  code: string;
  grade: CompetencyGrade;
  className: string;
  teacherName: string;
  scope: PortfolioScope;
  /** Ngày xuất, dạng yyyy-mm-dd. */
  today: string;
  entries: Record<string, PortfolioEntry>;
  history: readonly LoHistoryRow[];
  /** Điểm định kì thang 10. */
  exams: readonly ExamMark[];
}

/** Công thức kèm kết quả đã tính. Chỉ có `v` thì giữ công thức sẵn có trong mẫu. */
interface FormulaCell { v: string | number; f?: string }
type Cell = string | number | FormulaCell;
type Cells = Record<string, Cell>;

const GRADES: readonly CompetencyGrade[] = [10, 11, 12];
const COLUMN: Record<CompetencyGrade, string> = { 10: 'B', 11: 'C', 12: 'D' };
/** Dòng của từng mốc định kì trong tab Điểm theo dõi. */
const EXAM_ROW: Record<string, number> = { ksdn: 4, ghki: 5, chki: 7, ghkii: 10, chkii: 12 };
const PLAN_WIDTHS = { goal: 27, plan: 27, difficulty: 25, teacherComment: 30 } as const;

const vnNumber = (n: number) => String(n).replace('.', ',');
const levelOf = (average: number): string => {
  const i = portfolioTemplate.nguong.findIndex(min => average >= min);
  return COMPETENCY_LEVELS[i < 0 ? 3 : i];
};

/** "tháng 9/2026" trên web → "Tháng 9" trong danh sách chọn của mẫu; tháng 6, 7 → "Hè". Chữ khác giữ nguyên. */
const monthLabel = (text: string): string => {
  const month = /^tháng (\d{1,2})(?:\/\d{4})?$/i.exec(text.trim())?.[1];
  return !month ? text : month === '6' || month === '7' ? 'Hè' : `Tháng ${month}`;
};

const rowHeight = (row: TemplateRow, entry: PortfolioEntry): number => {
  const lines = (Object.keys(PLAN_WIDTHS) as (keyof typeof PLAN_WIDTHS)[]).map(field => (entry[field] ?? '').split('\n')
    .reduce((n, line) => n + Math.ceil(Math.max(line.length, 1) / (PLAN_WIDTHS[field] * 0.93)), 0));
  return Math.min(409, Math.max(row.cao, Math.max(...lines) * 13.5 + 8));
};

/** Câu căn cứ, đúng như công thức cột Căn cứ của mẫu. */
const basis = (row: TemplateRow, marks: (number | null)[]): string => {
  const known = marks.filter((m): m is number => m !== null);
  if (!known.length) return 'Chưa có điểm tiêu chí';
  const min = Math.min(...known);
  if (marks.length === 1) return `Điểm tiêu chí: ${vnNumber(min)}`;
  const lowest = `${row.nganLo[marks.indexOf(min)]} (${vnNumber(min)})`;
  const tail = known.length === 1 ? `: ${lowest}`
    : min === Math.max(...known) ? `, cùng mức ${vnNumber(min)}` : `. Thấp nhất: ${lowest}`;
  return `Đã có điểm ${known.length}/${marks.length} tiêu chí${tail}`;
};

/** Toàn bộ ô cần ghi của một học sinh, theo tab. Hàm thuần. */
export const portfolioCells = (input: PortfolioFileInput) => {
  const { grade, scope, entries, history, today } = input;
  const cells: Record<string, Cells> = Object.fromEntries(Object.keys(portfolioTemplate.tep).map(k => [k, {}]));
  const heights: Record<string, Record<number, number>> = {};
  const overview = cells['Tổng quan'], criteria = cells['Tiêu chí SSM'];
  const column = COLUMN[grade];

  overview.B3 = input.name;
  overview.B4 = input.code;
  overview.B5 = scope.period ? `${scope.period} · ${portfolioTemplate.dot[scope.period].ten}`
    : `Ngày ${today.split('-').reverse().join('/')}`;
  overview[`${column}8`] = `${scope.academicYear}–${scope.academicYear + 1}`;
  overview[`${column}9`] = input.className;
  if (input.teacherName) overview[`${column}10`] = input.teacherName;

  // Điểm từng tiêu chí.
  const periods = new Map(mathLos(grade).map(lo => [lo.loCode, lo.periods]));
  const best = new Map<string, number>();
  for (const { los } of portfolioTemplate.lop[grade].dong) for (const code of los) {
    const row = portfolioTemplate.tieuChi[code];
    const evidence = history.find(h => h.loCode === code);
    const marks: number[] = [];
    for (const [key, { cot }] of Object.entries(portfolioTemplate.dot) as [LoPeriodKey, { cot: string }][]) {
      if (!periods.get(code)?.includes(key)) continue;
      const mark = evidence?.periods[key];
      if (typeof mark === 'number') { criteria[`${cot}${row}`] = mark; marks.push(mark); }
      else if (loPeriodDefinition(key, scope.academicYear).from <= today) criteria[`${cot}${row}`] = 'N';
    }
    const inPeriods = marks.length ? Math.max(...marks) : null;
    // Bài làm ngoài các đợt vẫn tính vào điểm cao nhất năm, như trên web.
    if (typeof evidence?.best === 'number' && evidence.best > (inPeriods ?? -1)) {
      criteria[`N${row}`] = { v: evidence.best, f: `MAX(F${row}:M${row},${evidence.best})` };
      best.set(code, evidence.best);
    } else if (inPeriods !== null) {
      criteria[`N${row}`] = { v: inPeriods };
      best.set(code, inPeriods);
    }
    const entry = scope.period ? entries[code] : undefined;
    if (entry?.selfLevel) criteria[`P${row}`] = entry.selfLevel;
    if (entry?.teacherLevel) criteria[`Q${row}`] = entry.teacherLevel;
  }

  // Ba tab lớp: ô công thức của lớp khác cũng cần kết quả sẵn.
  const used = new Set<string>();
  for (const g of GRADES) {
    const sheet = cells[`Lớp ${g}`], col = COLUMN[g], rows = portfolioTemplate.lop[g].dong;
    const own = g === grade;
    sheet.G1 = { v: `Học sinh: ${input.name}   ·   Mã học sinh: ${input.code}   ·   Lớp: ${own ? input.className : ''}` };
    const ranked: { order: number; average: number; ten: string }[] = [];
    const chosen: string[] = [];
    for (const row of rows) {
      const r = row.hang;
      const marks = row.los.map(code => (own ? best.get(code) ?? null : null));
      const known = marks.filter((m): m is number => m !== null);
      const average = known.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
      if (row.los.length) {
        sheet[`H${r}`] = { v: average === null ? 'Chưa đủ dữ liệu' : levelOf(average) };
        sheet[`I${r}`] = { v: basis(row, marks) };
      }
      if (average !== null) {
        const order = average + r / 1_000_000;
        sheet[`R${r}`] = { v: average };
        sheet[`S${r}`] = { v: order };
        ranked.push({ order, average, ten: row.ten });
      }
      const entry = own && row.id ? entries[row.id] : undefined;
      if (!entry) continue;
      used.add(row.id!);
      const values = { G: entry.selfLevel, J: entry.teacherLevel, K: entry.goal, L: entry.plan,
        M: entry.timeframe && monthLabel(entry.timeframe), N: entry.difficulty, O: entry.progress, P: entry.teacherComment };
      for (const [c, v] of Object.entries(values)) if (v) sheet[`${c}${r}`] = v;
      if (entry.teacherLevel) chosen.push(entry.teacherLevel);
      (heights[`Lớp ${g}`] ??= {})[r] = rowHeight(row, entry);
    }
    COMPETENCY_LEVELS.forEach((level, i) => { overview[`${col}${13 + i}`] = { v: chosen.filter(x => x === level).length }; });
    overview[`${col}17`] = { v: rows.length - chosen.length };
    overview[`${col}18`] = { v: rows.length };
    ranked.sort((a, b) => a.order - b.order).slice(0, 3).forEach((x, i) => {
      if (x.order < portfolioTemplate.nguong[1]) overview[`${col}${21 + i}`] = { v: x.ten };
    });
  }

  for (const mark of input.exams) {
    // `examLabelKey` không bỏ dấu của "đ" nên "Khảo sát đầu năm" phải đổi trước.
    const row = EXAM_ROW[examLabelKey(mark.label.replace(/đ/g, 'd').replace(/Đ/g, 'D'))];
    if (row && Number.isFinite(mark.score)) cells['Điểm theo dõi'][`${column}${row}`] = mark.score;
  }

  /** Nội dung có dữ liệu trên web nhưng mẫu mới không còn dòng tương ứng. */
  const unplaced = competenciesByGrade(grade)
    .filter(c => !used.has(c.id) && Object.values(entries[c.id] ?? {}).some(Boolean)).map(c => c.topic);
  return { cells, heights, unplaced };
};

const xmlText = (s: string): string => s.normalize('NFC')
  // eslint-disable-next-line no-control-regex
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Thay giá trị ô trong XML của một tab, giữ định dạng và công thức. Thiếu ô trong mẫu thì báo lỗi, không bỏ qua. */
export const fillSheetXml = (xml: string, cells: Cells, heights: Record<number, number> = {}): string => {
  const left = new Set(Object.keys(cells));
  const filled = xml.replace(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (whole, ref: string, attrs: string, inner = '') => {
    if (!left.delete(ref)) return whole;
    const cell = cells[ref];
    const style = / s="\d+"/.exec(attrs)?.[0] ?? '';
    const value = typeof cell === 'object' ? cell.v : cell;
    const formula = typeof cell !== 'object' ? '' : cell.f ? `<f>${xmlText(cell.f)}</f>` : /<f>[\s\S]*?<\/f>/.exec(inner)?.[0];
    if (formula === undefined) throw new Error(`Ô ${ref} của mẫu hồ sơ không có công thức.`);
    if (typeof value === 'number') return `<c r="${ref}"${style}>${formula}<v>${value}</v></c>`;
    return formula ? `<c r="${ref}"${style} t="str">${formula}<v>${xmlText(value)}</v></c>`
      : `<c r="${ref}"${style} t="inlineStr"><is><t xml:space="preserve">${xmlText(value)}</t></is></c>`;
  });
  if (left.size) throw new Error(`Mẫu hồ sơ thiếu ô ${[...left].join(', ')}.`);
  return filled.replace(/<row r="(\d+)" ht="[^"]*"/g, (whole, r: string) => heights[Number(r)] ? `<row r="${r}" ht="${heights[Number(r)]}"` : whole);
};

export const loadPortfolioTemplate = async (): Promise<ArrayBuffer> => {
  const res = await fetch(PORTFOLIO_TEMPLATE_URL);
  if (!res.ok) throw new Error(`Không tải được mẫu hồ sơ năng lực. ${moTaLoiHttp(res.status)}`);
  return res.arrayBuffer();
};

/** File Excel hoàn chỉnh của một học sinh. */
export const fillPortfolioFile = async (template: ArrayBuffer, input: PortfolioFileInput) => {
  const { cells, heights, unplaced } = portfolioCells(input);
  const zip = await JSZip.loadAsync(template);
  for (const [tab, path] of Object.entries(portfolioTemplate.tep)) {
    if (!Object.keys(cells[tab]).length) continue;
    const xml = await zip.file(path)?.async('string');
    if (!xml) throw new Error(`Mẫu hồ sơ thiếu tab ${tab}.`);
    zip.file(path, fillSheetXml(xml, cells[tab], heights[tab]));
  }
  return { bytes: await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }), unplaced };
};

const cleanName = (s: string) => s.normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001F]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/\.+$/, '');

/** "Mã - Họ tên.xlsx", đúng cách đặt tên trên Drive của tổ. Trùng tên thì thêm số, không ghi đè nhau. */
export const portfolioFileName = (student: { name: string; code: string }, taken: Set<string>): string => {
  const base = `${cleanName(student.code) || 'Thiếu mã'} - ${cleanName(student.name) || 'Chưa rõ tên'}`;
  let name = base;
  for (let i = 2; taken.has(name.toLowerCase()); i += 1) name = `${base} (${i})`;
  taken.add(name.toLowerCase());
  return `${name}.xlsx`;
};

export interface ClassPortfolioInput extends Pick<PortfolioFileInput, 'grade' | 'className' | 'teacherName' | 'scope' | 'today'> {
  students: readonly { id: string; name: string; code: string }[];
  template: ArrayBuffer;
  loadEntries: (studentId: string) => Promise<Record<string, PortfolioEntry>>;
  /** Bài lệch điểm trong năm học đang xuất được thêm vào `conflicts`. */
  historyOf: (studentId: string, conflicts: { title: string; day: string }[]) => readonly LoHistoryRow[];
  examsOf: (studentId: string) => readonly ExamMark[];
  /** Năm học của sổ điểm (sổ chỉ giữ một năm). Khác năm đang xuất thì để trống điểm theo dõi. */
  examYear: number;
  /** Lưu ý chung của cả lớp, vd chưa đọc được sổ điểm. */
  classNotes?: readonly string[];
  onProgress?: (done: number, total: number) => void;
}

/** Số hồ sơ tải cùng lúc: đủ nhanh cho lớp 30 em, không dồn dập máy chủ. */
const PARALLEL = 4;

/** ZIP cả lớp. Em nào không đọc được hồ sơ thì không tạo file trống thay thế mà ghi vào `notes`. */
export const buildClassPortfolioZip = async (input: ClassPortfolioInput) => {
  const { students, template, className, onProgress } = input;
  const codes = students.map(s => s.code.trim());
  const files: (Uint8Array | null)[] = students.map(() => null);
  const perStudent: string[][] = students.map(() => []);
  const sameYear = input.examYear === input.scope.academicYear;
  let next = 0, done = 0;
  const worker = async () => {
    while (next < students.length) {
      const i = next++;
      const s = students[i], note = (text: string) => perStudent[i].push(`${s.name}: ${text}`);
      try {
        const entries = await input.loadEntries(s.id);
        const conflicts: { title: string; day: string }[] = [];
        const file = await fillPortfolioFile(template, { ...input, name: s.name, code: codes[i], entries,
          history: input.historyOf(s.id, conflicts), exams: sameYear ? input.examsOf(s.id) : [] });
        files[i] = file.bytes;
        if (!codes[i]) note('chưa có mã học sinh. Cần bổ sung mã để đưa đúng file trên Drive.');
        else if (codes.indexOf(codes[i]) !== codes.lastIndexOf(codes[i])) note(`mã ${codes[i]} trùng với học sinh khác trong lớp.`);
        if (file.unplaced.length) note(`có nội dung trên web chưa có dòng trong mẫu: ${file.unplaced.join(', ')}.`);
        if (conflicts.length) note(`${conflicts.length} bài có điểm từng câu không khớp điểm tổng nên chưa tính vào tiêu chí.`);
      } catch (error) {
        note(`CHƯA CÓ FILE. ${error instanceof Error ? error.message : 'Không đọc được hồ sơ.'}`);
      }
      onProgress?.(++done, students.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, students.length) }, worker));

  const zip = new JSZip();
  const taken = new Set<string>();
  const folder = zip.folder(cleanName(className) || 'Lớp')!;
  students.forEach((s, i) => { const file = files[i]; if (file) folder.file(portfolioFileName(s, taken), file); });
  const notes = [...(input.classNotes ?? []),
    ...(sameYear ? [] : [`Sổ điểm trên web là của năm học ${input.examYear}–${input.examYear + 1} nên tab Điểm theo dõi để trống.`]), ...perStudent.flat()];
  // Nằm ngoài thư mục lớp để không bị đưa lên Drive cùng hồ sơ học sinh.
  if (notes.length) zip.file('Cần xem lại.txt', `\uFEFF${notes.join('\r\n')}\r\n`);
  return { bytes: await zip.generateAsync({ type: 'uint8array' }), made: files.filter(Boolean).length, notes };
};
