/** Sửa trực tiếp XML trong bản sao mẫu SSM. Không dựng lại bảng, quy tắc nhập và công thức. */
import JSZip from 'jszip';
import { schoolYearStart, vnDay } from '../classroom/reportPeriod';
import { SSM_SCALE_4, type LoMark } from './loScore';
import type { LoPeriodKey } from './loClassScores';
import {
  readSharedStrings, parseLoColumns, parseStudents, eachCell, cellValue, fillSheet,
  isBlankCell, setCellString, type FillResult,
} from './loTemplate';

interface TemplateClass {
  students: readonly { code: string }[];
  className?: string;
  academicYear?: number;
}

export interface ScoreTemplateOptions extends TemplateClass {
  period: LoPeriodKey;
  loCodes: readonly string[];
}

export interface CommentTemplateOptions extends TemplateClass {
  quarter: number;
  comments: readonly { code: string; text: string; approved: boolean }[];
}

export interface FillWorkbookResult extends FillResult {
  bytes: Uint8Array;
  loCodes: string[];
}

type Bytes = ArrayBuffer | Uint8Array;

const unique = (codes: readonly string[]) => {
  if (!codes.length || codes.some(c => !c || c.trim() !== c) || new Set(codes).size !== codes.length)
    throw new Error('Danh sách có mã học sinh hoặc mã LO trùng, thiếu hoặc sai định dạng.');
  return new Set(codes);
};

const requireSameCodes = (expected: readonly string[], actual: readonly string[], name: string) => {
  const codes = unique(expected);
  if (codes.size !== unique(actual).size || actual.some(c => !codes.has(c)))
    throw new Error(`Mẫu SSM không khớp danh sách ${name}. Kiểm tra lớp, đợt và mã trước khi nhập.`);
};

const openTemplate = async (input: Bytes, comments: boolean, options?: TemplateClass) => {
  if (input.byteLength > 10 * 1024 * 1024) throw new Error('Mẫu SSM vượt quá 10 MB.');
  const zip = await JSZip.loadAsync(input).catch(() => {
    throw new Error('Không đọc được file. Hãy chọn đúng file Excel tải từ SSM.');
  });
  const files = Object.keys(zip.files);
  if (files.some(name => /vbaProject|^xl\/externalLinks\//i.test(name)))
    throw new Error('Không dùng mẫu chứa macro hoặc liên kết ngoài.');
  const shared = zip.file('xl/sharedStrings.xml');
  const ss = shared ? readSharedStrings(await shared.async('string')) : [];
  const matches = [];
  for (const path of files.filter(p => /^xl\/worksheets\/sheet\d+\.xml$/.test(p))) {
    const xml = await zip.file(path)!.async('string');
    const cells = new Map([...eachCell(xml)].map(c => [c.ref, c.xml]));
    const value = (ref: string) => cellValue(cells.get(ref) ?? '', ss).trim();
    const columns = parseLoColumns(xml, ss);
    if (comments ? !/^Nhận xét môn học(?:\s|$)/i.test(value('E4')) : !columns.length) continue;
    matches.push({ path, xml, cells, value, columns });
  }
  if (matches.length !== 1)
    throw new Error(comments ? 'Cần đúng một bảng mẫu nhận xét môn học SSM.' : 'Cần đúng một bảng mẫu điểm LO từ SSM.');
  const { path, xml, cells, value, columns } = matches[0];
  const roster = parseStudents(xml, ss, comments ? 5 : 7);
  const maHSList = roster.map(s => s.maHS);
  const loCodes = columns.map(c => c.loCode);
  unique(maHSList);
  if (!comments) unique(loCodes);
  if (options) {
    const year = options.academicYear ?? schoolYearStart(vnDay(new Date().toISOString()));
    const yearCode = String(year).slice(-2) + String(year + 1).slice(-2);
    const label = comments ? 'lớp học' : 'lớp';
    if (value('A2').toUpperCase() !== 'TÊN MÔN HỌC: VN TOÁN' || value('B2') !== 'Mã môn học: TO'
      || !value('B3').startsWith(`Mã ${label}: ${yearCode}_`) || !value('A3').startsWith(`Tên ${label}: `)
      || (options.className && value('A3') !== `Tên ${label}: ${options.className.trim()}`)
      || value('A4').toLowerCase() !== 'mã học sinh')
      throw new Error('Mẫu SSM không khớp lớp, năm học, môn VN Toán hoặc tiêu đề mã học sinh.');
    requireSameCodes(options.students.map(s => s.code.trim()), maHSList, 'mã học sinh');
  }
  const save = (edited: string) => {
    zip.file(path, edited);
    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  };
  return { xml, ss, roster, cells, value, maHSList, loCodes, columns, save };
};

const openScores = async (input: Bytes, options?: ScoreTemplateOptions) => {
  const sheet = await openTemplate(input, false, options);
  if (options) {
    if (sheet.value('A1') !== `Tên bài đánh giá: ${options.period}`)
      throw new Error(`Mẫu điểm khác đợt ${options.period}. Chọn đúng đợt rồi tải lại mẫu.`);
    requireSameCodes(options.loCodes, sheet.loCodes, 'tiêu chí LO');
  }
  return sheet;
};

export const readLoWorkbook = async (input: Bytes, options?: ScoreTemplateOptions) => {
  const { loCodes, columns, maHSList, value } = await openScores(input, options);
  return { loCodes, loHeaders: columns.map(c => value(c.col + '6')), maHSList };
};

export const fillLoWorkbook = async (
  input: Bytes,
  marks: ReadonlyMap<string, ReadonlyMap<string, LoMark>>,
  options?: ScoreTemplateOptions,
): Promise<FillWorkbookResult> => {
  const { xml, ss, save, loCodes } = await openScores(input, options);
  for (const row of marks.values()) for (const mark of row.values()) {
    if (mark !== 'N' && !(SSM_SCALE_4 as readonly number[]).includes(mark))
      throw new Error('Điểm ngoài thang của mẫu Excel SSM.');
  }
  const filled = fillSheet(xml, ss, marks);
  if (filled.unmatchedStudents.length || filled.unmatchedLos.length)
    throw new Error('Bảng điểm có mã học sinh hoặc mã LO không khớp mẫu.');
  return { ...filled, bytes: await save(filled.sheetXml), loCodes };
};

/** Ba mẫu Comment_Subject thật đều quy định chỉ ghi cột E, mã HS nằm ở A. */
type CommentScope = Omit<CommentTemplateOptions, 'comments'>;

const openComments = async (input: Bytes, options: CommentScope) => {
  const { quarter } = options;
  const sheet = await openTemplate(input, true, options);
  const { value } = sheet;
  if (![1, 2, 3, 4].includes(quarter) || value('A1') !== `Tên quarter: Quarter ${quarter}`
    || value('B1') !== `Mã quarter: quarter${quarter}`)
    throw new Error(`Mẫu nhận xét không thuộc Q${quarter}. Hãy tải mẫu đúng quý từ SSM.`);
  if (!/^Nhận xét môn học(?:\s*\(Vui lòng chỉ nhập dữ liệu tại cột E, không nhập liệu tại các cột A,B,C,D,F\))?$/i.test(value('E4'))
    || value('D4') !== 'Điểm trung bình môn' || value('F4') !== 'Kết quả tải dữ liệu')
    throw new Error('Không xác định được cột nhận xét môn học trong mẫu SSM.');
  return sheet;
};

/** Điểm chính thức chỉ đọc từ ô số D của mẫu đã khớp. Không suy từ công thức, chuỗi hoặc ô trống. */
export const readCommentWorkbook = async (input: Bytes, options: CommentScope) => {
  const { roster, cells, value } = await openComments(input, options);
  return roster.map(({ maHS: code, row }) => {
    const ref = 'D' + row;
    const cell = cells.get(ref) ?? '';
    const raw = value(ref);
    const valid = !/<f\b|\st="(?!n")/.test(cell) && /^[0-4](?:\.\d+)?$/.test(raw) && Number(raw) <= 4;
    return { code, average: valid ? Number(raw) : null };
  });
};

export const fillCommentWorkbook = async (input: Bytes, options: CommentTemplateOptions) => {
  const { xml, cells, roster, save } = await openComments(input, options);
  const approved = options.comments.filter(c => c.approved === true);
  if (!approved.length) throw new Error('Chưa có nhận xét đã duyệt.');
  unique(approved.map(c => c.code.trim()));
  const rows = new Map(roster.map(s => [s.maHS, s.row]));
  let edited = xml;
  let written = 0;
  for (const c of approved) {
    const row = rows.get(c.code.trim());
    if (!row) throw new Error('Có nhận xét đã duyệt không khớp mã học sinh trong mẫu.');
    const ref = 'E' + row;
    const original = cells.get(ref);
    if (!original) throw new Error(`Mẫu SSM thiếu ô ${ref}. Hãy tải mẫu gốc.`);
    if (!isBlankCell(original)) continue;
    const text = c.text.trim();
    if (!text || text.length > 32767 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text))
      throw new Error(`Nội dung cho ô ${ref} trống hoặc không hợp lệ trong Excel.`);
    edited = setCellString(edited, ref, text);
    written++;
  }
  return { written, preserved: approved.length - written, bytes: await save(edited) };
};
