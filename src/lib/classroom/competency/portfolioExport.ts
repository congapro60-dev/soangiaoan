import { saveAs } from 'file-saver';
import { DriveAuthError, clearDriveAccessToken, getDriveAccessToken } from '../../googleDrive';
import { COMPETENCY_LEVELS, competenciesByGrade, type CompetencyGrade, type CompetencyLevel } from './framework';
import { LO_PERIODS } from '../../ssm/loClassScores';
import { lessonProgress, lessonText } from '../../ssm/lessonProgress';
import type { LoHistoryRow } from '../../ssm/loHistory';
import { portfolioLoRows, unlinkedTopics, type PortfolioEntry, type PortfolioScope } from './studentPortfolio';
import { moTaLoiDichVu } from '../../httpErrorText';

/**
 * Xuất hồ sơ năng lực ra ĐÚNG file mẫu của trường (GĐ4).
 *
 * Cách trường ghi mức KHÔNG phải bằng chữ mà bằng **bôi vàng** ô mức đạt (Xuất sắc/Tốt/Đạt/Chưa đạt)
 * trên từng dòng năng lực — dòng 3 của tab ghi rõ "Học sinh tự bôi vàng…". Nên xuất = tô nền vàng
 * đúng ô, không phải điền giá trị.
 *
 * Luồng (chạy bằng quyền Google của chính giáo viên, dùng lại token của "Đẩy giáo án lên Drive"):
 *  1. Nhập bản sao XLSX của trường → Google Sheet mới "Sxxxxx - Tên" (giữ nguyên 4 cột mô tả — "y hệt").
 *  2. Đọc lưới tab "Năng lực toán học" để khớp từng năng lực về đúng DÒNG.
 *  3. batchUpdate: thêm tab SSM riêng, giữ thứ tự dòng của trường và điền Mã HS + Họ tên,
 *     bôi màu mức (vàng = HS tự đánh giá, xanh = GV chốt), điền kế hoạch + ý kiến GV (cột G..L).
 *
 * KHÔNG đụng file học sinh cũ: mỗi lần xuất tạo một bản sao mới, trả link.
 */

/** File mẫu "Mẫu hồ sơ học sinh Toán THPT Discover 26-27" — tab năng lực. */
export const PORTFOLIO_TEMPLATE_ID = '1BX_mPdtXQkfqffwA5YAIo8S-uIsM5j5H';
export const COMPETENCY_TAB_TITLE = 'Năng lực toán học';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE_FILES = 'https://www.googleapis.com/drive/v3/files';
const GSHEET_MIME = 'application/vnd.google-apps.spreadsheet';
/** Vàng "bôi" giống thao tác tay trong file trường — mức HS tự đánh giá. */
const HIGHLIGHT = { red: 1, green: 1, blue: 0 };
/** Xanh — mức GV chốt. Trùng ô với HS thì giữ nền vàng, thêm viền xanh đậm. */
const TEACHER_FILL = { red: 0.714, green: 0.843, blue: 0.659 };
const TEACHER_BORDER = { style: 'SOLID_THICK', color: { red: 0.22, green: 0.46, blue: 0.11 } };
/** Cột A "Nội dung", B "Năng lực cần đạt", rồi C..F là 4 mức — khớp COMPETENCY_LEVELS. */
const FIRST_LEVEL_COLUMN = 2;
/** G..L: Mục tiêu, Phương án tự đề xuất, Thời gian thực hiện, Khó khăn, Tiến độ, Ý kiến GV hướng dẫn. */
const PLAN_COLUMNS = ['goal', 'plan', 'timeframe', 'difficulty', 'progress', 'teacherComment'] as const;
const PLAN_FIRST_COLUMN = 6;
const TIMEFRAME_COLUMN = 8;
export const COLOR_LEGEND = 'Nền vàng: HS tự đánh giá · Nền xanh: mức GV chốt · Vàng viền xanh: HS và GV cùng mức.';

export interface PortfolioMark {
  /** Chủ đề (cột A "Nội dung") — khoá khớp dòng trong file mẫu. */
  topic: string;
  selfLevel?: CompetencyLevel | null;
  teacherLevel?: CompetencyLevel | null;
  goal?: string;
  plan?: string;
  timeframe?: string;
  difficulty?: string;
  progress?: string;
  teacherComment?: string;
}

export const portfolioMarks = (grade: CompetencyGrade, entries: Record<string, PortfolioEntry>): PortfolioMark[] =>
  competenciesByGrade(grade).filter(c => entries[c.id]).map(c => ({ topic: c.topic, ...entries[c.id] }));

interface PortfolioLoExport {
  extraTopics?: string[];
  grade: CompetencyGrade;
  scope: PortfolioScope;
  history: readonly LoHistoryRow[];
  entries: Record<string, PortfolioEntry>;
}

/** Mỗi tiêu chí xuất một lần. Tự đánh giá và GV chốt chỉ thuộc đợt được chọn. */
export const buildPortfolioLoRequests = (sheetId: number, { grade, scope, history, entries, extraTopics = [] }: PortfolioLoExport) => {
  const year = `${scope.academicYear}–${scope.academicYear + 1}`;
  const period = scope.period ?? 'Hồ sơ chung';
  const lessons = lessonProgress(history, [], grade, true);
  const rows = [
    ['Chủ đề', 'Bài SGK Kết nối tri thức · Mức hiểu bài từ đầu năm', 'FP', 'PS', 'LO', 'Tiêu chí', 'Năm học', 'Đợt', 'HS tự đánh giá', 'GV chốt',
      ...LO_PERIODS.map(k => `${k} ước tính /4`), 'Cao nhất năm /4 (ước tính)', 'Số bài đã duyệt có minh chứng', 'Mục tiêu', 'Phương án', 'Thời gian', 'Khó khăn', 'Tiến độ', 'Ý kiến GV'],
    ...portfolioLoRows(grade, history).map(({ lo, topic, evidence }) => {
      const entry = scope.period && lo.periods.includes(scope.period) ? entries[lo.loCode] : undefined;
      return [topic, lessonText(lo, lessons), lo.fpCode, lo.psCode, lo.loCode, lo.description, year, period,
        entry?.selfLevel ?? '', entry?.teacherLevel ?? '',
        ...LO_PERIODS.map(k => lo.periods.includes(k) ? evidence?.periods[k] ?? 'N' : '—'),
        evidence?.best ?? 'N', evidence?.count ?? 0, ...PLAN_COLUMNS.map(k => entry?.[k] ?? '')];
    }),
    ...unlinkedTopics(grade).map(c => [c.topic, 'Ôn tập', '', '', '', 'Chưa có tiêu chí SSM tương ứng cùng khối', year, period]),
    ...extraTopics.map(topic => {
      const c = competenciesByGrade(grade).find(item => item.topic === topic);
      const entry = c && entries[c.id];
      return [topic, 'Chủ đề bổ sung', '', '', '', c?.competency ?? '', year, period, entry?.selfLevel ?? '', entry?.teacherLevel ?? '',
        ...Array(10).fill(''), ...PLAN_COLUMNS.map(k => entry?.[k] ?? '')];
    }),
    ['Ghi chú', 'N = chưa đủ minh chứng. Dấu — = ngoài đợt. Điểm ước tính độc lập với tự đánh giá và mức GV chốt. Điểm chính thức xem trên SSM.'],
  ];
  const title = 'Đánh giá năng lực SSM';
  const width = (startIndex: number, endIndex: number, pixelSize: number) => ({
    updateDimensionProperties: { range: { sheetId, dimension: 'COLUMNS', startIndex, endIndex }, properties: { pixelSize }, fields: 'pixelSize' },
  });
  return [
    { addSheet: { properties: { sheetId, title, gridProperties: { columnCount: 26, frozenRowCount: 1, frozenColumnCount: 1 } } } },
    { updateCells: {
      start: { sheetId, rowIndex: 0, columnIndex: 0 }, fields: 'userEnteredValue,userEnteredFormat',
      rows: rows.map((row, index) => ({ values: row.map(value => ({
        userEnteredValue: typeof value === 'number' ? { numberValue: value } : { stringValue: value },
        userEnteredFormat: { wrapStrategy: 'WRAP', verticalAlignment: 'MIDDLE', ...(index ? {} : {
          backgroundColor: { red: 0.85, green: 0.9, blue: 1 }, textFormat: { bold: true },
        }) },
      })) })),
    } },
    width(0, 2, 190), width(2, 5, 155), width(5, 6, 295), width(6, 10, 128),
  ];
};

const levelColumn = (level: CompetencyLevel): number => FIRST_LEVEL_COLUMN + COMPETENCY_LEVELS.indexOf(level);

/**
 * Dựng lệnh batchUpdate từ ảnh cột A của tab. THUẦN để test được:
 * chỉ khớp năng lực trong ĐÚNG khối (đi theo mốc "Lớp 10/11/12"), tránh trùng chủ đề giữa các khối.
 * `months`: danh sách chọn cột "Thời gian thực hiện" theo năm học hiện tại (file mẫu còn ghi năm cũ).
 */
export const buildPortfolioExportRequests = (input: {
  sheetId: number;
  /** Giá trị cột A theo từng dòng (0-based), đã trim. */
  columnA: readonly string[];
  grade: CompetencyGrade;
  studentCode: string;
  studentName: string;
  marks: readonly PortfolioMark[];
  months?: readonly string[];
}): { requests: Array<Record<string, unknown>>; matched: string[]; unmatched: string[] } => {
  const { sheetId, columnA, grade, studentCode, studentName, marks, months = [] } = input;

  // Dòng của từng chủ đề, chỉ trong phần khối đang xuất.
  const rowByTopic = new Map<string, number>();
  let current: number | null = null;
  columnA.forEach((cell, row) => {
    const gradeMatch = /^Lớp\s*(10|11|12)\b/.exec(cell);
    if (gradeMatch) { current = Number(gradeMatch[1]); return; }
    if (current === grade && cell) rowByTopic.set(cell, row);
  });

  const range = (row: number, column: number, width = 1) =>
    ({ sheetId, startRowIndex: row, endRowIndex: row + 1, startColumnIndex: column, endColumnIndex: column + width });
  const setValue = (row: number, value: string): Record<string, unknown> => ({
    updateCells: { range: range(row, 1), rows: [{ values: [{ userEnteredValue: { stringValue: value } }] }], fields: 'userEnteredValue' },
  });
  const format = (row: number, column: number, userEnteredFormat: Record<string, unknown>, fields: string): Record<string, unknown> => ({
    repeatCell: { range: range(row, column), cell: { userEnteredFormat }, fields },
  });

  const requests: Array<Record<string, unknown>> = [
    setValue(0, studentCode),
    setValue(1, studentName),
    // Chú thích màu vào ô hướng dẫn dòng 3.
    { updateCells: { range: range(2, 0), rows: [{ values: [{ note: COLOR_LEGEND }] }], fields: 'note' } },
  ];
  const matched: string[] = [];
  const unmatched: string[] = [];
  for (const mark of marks) {
    const row = rowByTopic.get(mark.topic);
    if (row === undefined) { unmatched.push(mark.topic); continue; }
    if (mark.selfLevel) requests.push(format(row, levelColumn(mark.selfLevel), { backgroundColor: HIGHLIGHT }, 'userEnteredFormat.backgroundColor'));
    if (mark.teacherLevel) {
      requests.push(mark.teacherLevel === mark.selfLevel
        ? format(row, levelColumn(mark.teacherLevel), { borders: { top: TEACHER_BORDER, bottom: TEACHER_BORDER, left: TEACHER_BORDER, right: TEACHER_BORDER } }, 'userEnteredFormat.borders')
        : format(row, levelColumn(mark.teacherLevel), { backgroundColor: TEACHER_FILL }, 'userEnteredFormat.backgroundColor'));
    }
    const plan = PLAN_COLUMNS.map(field => mark[field]);
    if (plan.some(value => value)) {
      requests.push({
        updateCells: {
          range: range(row, PLAN_FIRST_COLUMN, PLAN_COLUMNS.length),
          rows: [{ values: plan.map(value => (value ? { userEnteredValue: { stringValue: value } } : {})) }],
          fields: 'userEnteredValue',
        },
      });
    }
    if (months.length) {
      requests.push({
        setDataValidation: {
          range: range(row, TIMEFRAME_COLUMN),
          rule: { condition: { type: 'ONE_OF_LIST', values: months.map(userEnteredValue => ({ userEnteredValue })) }, showCustomUi: true, strict: false },
        },
      });
    }
    matched.push(mark.topic);
  }
  return { requests, matched, unmatched };
};

// ── Phần gọi mạng (không unit-test; đã tách phần quyết định ra buildPortfolioExportRequests) ──────

const authedFetch = async (url: string, init: RequestInit = {}): Promise<Record<string, unknown>> => {
  const token = await getDriveAccessToken();
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}), Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) {
    clearDriveAccessToken();
    throw new DriveAuthError('Phiên cấp quyền Google đã hết. Bấm lại để cấp quyền rồi thử tiếp.');
  }
  const body = await res.json().catch(() => null) as { error?: { message?: string } } | null;
  if (!res.ok) throw new Error(body?.error?.message || moTaLoiDichVu(res.status, 'Google'));
  return (body ?? {}) as Record<string, unknown>;
};

export interface PortfolioExportResult {
  url: string;
  spreadsheetId: string;
  fileName: string;
  matched: number;
  unmatched: string[];
  /** Chủ đề chỉ xuất trong phụ lục SSM, giữ nguyên bố cục mẫu trường. */
  added: string[];
}

/** Tạo bản sao file mẫu, bôi vàng mức đạt, trả link. */
export const exportPortfolioToDrive = async (input: PortfolioLoExport & {
  studentCode: string;
  studentName: string;
  marks: readonly PortfolioMark[];
  /** Danh sách tháng năm học hiện tại cho cột "Thời gian thực hiện". */
  months?: readonly string[];
}): Promise<PortfolioExportResult> => {
  const fileName = `${input.studentCode || 'HS'} - ${input.studentName}`.trim();

  // Mẫu nguồn là XLSX. Chuyển định dạng khi tạo bản riêng trong Drive của GV.
  const token = await getDriveAccessToken();
  const source = await fetch(`${DRIVE_FILES}/${PORTFOLIO_TEMPLATE_ID}?alt=media&supportsAllDrives=true`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!source.ok) throw new Error('Không đọc được mẫu của trường. Hãy kiểm tra quyền tải xuống.');
  const boundary = crypto.randomUUID();
  const template = await source.blob();
  if (template.size > 10 * 1024 * 1024 || await template.slice(0, 2).text() !== 'PK')
    throw new Error('Mẫu của trường không phải tệp Excel hợp lệ.');
  const copied = await authedFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
    method: 'POST',
    headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
    body: new Blob([
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
      JSON.stringify({ name: fileName, mimeType: GSHEET_MIME }),
      `\r\n--${boundary}\r\nContent-Type: ${XLSX_MIME}\r\n\r\n`, template, `\r\n--${boundary}--\r\n`,
    ]),
  }) as { id?: string };
  const spreadsheetId = copied.id;
  if (!spreadsheetId || spreadsheetId === PORTFOLIO_TEMPLATE_ID) throw new Error('Không tạo được bản sao file mẫu.');

  const params = new URLSearchParams({
    includeGridData: 'true',
    fields: 'sheets(properties(sheetId,title),data(rowData(values(formattedValue))))',
  });
  params.append('ranges', `'${COMPETENCY_TAB_TITLE}'!A1:A150`);
  const grid = await authedFetch(`${SHEETS_BASE}/${spreadsheetId}?${params.toString()}`) as {
    sheets?: Array<{ properties?: { sheetId?: number; title?: string }; data?: Array<{ rowData?: Array<{ values?: Array<{ formattedValue?: string }> }> }> }>;
  };
  const sheet = (grid.sheets ?? []).find(item => item.properties?.title === COMPETENCY_TAB_TITLE);
  if (!sheet || typeof sheet.properties?.sheetId !== 'number') {
    throw new Error(`Bản sao thiếu tab "${COMPETENCY_TAB_TITLE}".`);
  }
  const columnA = (sheet.data?.[0]?.rowData ?? []).map(row => String(row.values?.[0]?.formattedValue ?? '').trim());

  const sheetId = sheet.properties.sheetId;
  const { requests, matched, unmatched } = buildPortfolioExportRequests({
    sheetId,
    columnA,
    grade: input.grade,
    studentCode: input.studentCode,
    studentName: input.studentName,
    marks: input.marks,
    months: input.months,
  });

  if (!columnA.some(v => v === 'Lớp ' + input.grade)) throw new Error('Không xác định được khối trong file mẫu.');
  const added = unmatched.filter(topic => competenciesByGrade(input.grade).some(c => c.topic === topic));
  const loTab = buildPortfolioLoRequests(crypto.getRandomValues(new Uint32Array(1))[0] >>> 1, { ...input, extraTopics: added });
  await authedFetch(`${SHEETS_BASE}/${spreadsheetId}:batchUpdate`, {
    method: 'POST',
    body: JSON.stringify({ requests: [...requests, ...loTab] }),
  });

  return { url: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`, spreadsheetId, fileName, matched: matched.length, unmatched: unmatched.filter(t => !added.includes(t)), added };
};

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Tải bản hồ sơ đã xuất về máy dạng .xlsx (để GV thay file trên Drive trường nếu cần). */
export const downloadPortfolioXlsx = async (spreadsheetId: string, fileName: string): Promise<void> => {
  const token = await getDriveAccessToken();
  const res = await fetch(`${DRIVE_FILES}/${spreadsheetId}/export?mimeType=${encodeURIComponent(XLSX_MIME)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) {
    clearDriveAccessToken();
    throw new DriveAuthError('Phiên cấp quyền Google đã hết. Bấm lại để cấp quyền rồi thử tiếp.');
  }
  if (!res.ok) throw new Error(`Google không xuất được file. ${moTaLoiDichVu(res.status, 'Google')}`);
  saveAs(await res.blob(), `${fileName}.xlsx`);
};
