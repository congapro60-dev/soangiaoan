export type ExamSectionKind = 'mcq' | 'true_false' | 'short_answer' | 'essay' | 'unknown';

export interface ExamSectionContract {
  roman: string;
  label: string;
  kind: ExamSectionKind;
  questionCount: number;
  points?: number;
}

export interface ExamTemplateContract {
  durationMinutes?: number;
  code?: string;
  hasCandidateFields: boolean;
  sections: ExamSectionContract[];
  totalPoints?: number;
  visualHints: number;
  hasAnswerKey: boolean;
  hasMarkingGuide: boolean;
}

const sectionPattern = /(?:^|\n)[ \t]*(PHẦN|PHAN)\s+([IVX]+)\b\s*\.?([^\n]*)/giu;
/** Bỏ định dạng Markdown để so nội dung: AI hay in đậm hoặc đặt heading cho "PHẦN I", "ĐÁP ÁN". */
const plain = (value: string): string => String(value || '').replace(/\r/g, '').normalize('NFC')
  .replace(/\*\*|__/g, '').replace(/^[ \t]*(?:#{1,6}|>)[ \t]*/gm, '');
// Dòng "Đáp án: ……" cho học sinh điền ở câu trả lời ngắn không phải mục đáp án.
const answerHeading = /(?:^|\n)[ \t]*(?:phần\s+|bảng\s+)?(?:đáp\s*án|hướng\s*dẫn\s*chấm)(?![\p{L}\p{N}])(?!\s*:?\s*[._…]{2,})/iu;
const number = (value: string): number | undefined => {
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : undefined;
};
const uniqueQuestionCount = (text: string): number => new Set(
  [...text.matchAll(/\b(?:câu|bài)\s+(\d+)\s*(?:\([^)\n]*\))?\s*[.:]/giu)].map(match => match[1]),
).size;
const sectionKind = (label: string, roman: string): ExamSectionKind => {
  const value = label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  if (/dung[\s/]*sai/.test(value)) return 'true_false';
  if (/tu\s*luan/.test(value)) return 'essay';
  if (/tra\s*loi\s*ngan/.test(value)) return 'short_answer';
  if (/nhieu\s*phuong|chon\s*mot/.test(value)) return 'mcq';
  return roman === 'I' ? 'mcq' : 'unknown';
};

export const parseExamTemplateContract = (source: string): ExamTemplateContract => {
  const text = plain(source);
  const sections = [...text.matchAll(sectionPattern)].map((match, index, all) => {
    const roman = match[2].toUpperCase();
    const start = match.index || 0;
    const end = all[index + 1]?.index ?? text.length;
    const header = `${match[1]} ${roman}${match[3]}`;
    const body = text.slice(start, end).split(answerHeading)[0];
    const points = /(?:\/|\()\s*(\d+(?:[.,]\d+)?)\s*(?:điểm|đ)\b/iu.exec(header)?.[1];
    return {
      roman,
      label: header.trim(),
      kind: sectionKind(header, roman),
      questionCount: uniqueQuestionCount(body),
      points: points ? number(points) : undefined,
    };
  });
  const duration = /(?:thời\s*gian\s*làm\s*bài|thoi\s*gian\s*lam\s*bai)\s*[:：]?\s*(\d{2,3})\s*phút/iu.exec(text)?.[1];
  const code = /\bmã\s*đề\s*[:：-]?\s*([A-Z0-9]{2,8})\b/iu.exec(text)?.[1];
  const sectionPoints = sections.map(section => section.points || 0).filter(Boolean);
  const totalPoints = sectionPoints.length ? Number(sectionPoints.reduce((sum, points) => sum + points, 0).toFixed(2)) : undefined;
  return {
    durationMinutes: duration ? Number(duration) : undefined,
    code,
    hasCandidateFields: /họ\s*(?:và|&)\s*tên|số\s*báo\s*danh|\blớp\s*[:：]/iu.test(text),
    sections,
    totalPoints,
    visualHints: (text.match(/hình\s*(?:vẽ|dưới|bên)|(?:đồ\s*thị|biểu\s*đồ|sơ\s*đồ)\s*(?:sau|dưới|bên|như\s*hình)/giu) || []).length,
    hasAnswerKey: answerHeading.test(text),
    hasMarkingGuide: /hướng\s*dẫn\s*chấm|thang\s*điểm|rubric/iu.test(text),
  };
};

/**
 * Yêu cầu của thầy cô đứng trên mẫu: xin 15 phút theo mẫu 45 phút, hoặc nêu số câu riêng, thì không bắt
 * khớp thời gian, số câu và điểm của mẫu nữa; chỉ giữ các phần và cách trình bày.
 */
export const applyExamRequest = (contract: ExamTemplateContract, request: string): ExamTemplateContract => {
  const text = plain(request).replace(/https?:\/\/\S+/g, ' ');
  const minutes = Number(/(\d{1,3})\s*(?:phút|phut|p)(?![\p{L}\p{N}])/iu.exec(text)?.[1]) || undefined;
  const otherTime = !!minutes && minutes !== contract.durationMinutes;
  const ownCounts = /\d+\s*(?:câu|bài|cau|bai)(?![\p{L}\p{N}])/iu.test(text);
  const partOnly = /(?:chỉ|toàn|không|bỏ)\s+(?:có\s+|gồm\s+|phần\s+)*(?:trắc\s*nghiệm|tự\s*luận|đúng\s*sai)/iu.test(text);
  if (!otherTime && !ownCounts && !partOnly) return contract;
  return {
    ...contract,
    durationMinutes: minutes ?? contract.durationMinutes,
    totalPoints: undefined,
    sections: partOnly ? [] : contract.sections.map(section => ({ ...section, questionCount: 0, points: undefined })),
  };
};

export const formatExamTemplateContract = (contract: ExamTemplateContract): string => {
  const sections = contract.sections.map(section => `- PHẦN ${section.roman}: ${section.kind}${section.questionCount ? `, ${section.questionCount} câu/bài` : ', số câu theo yêu cầu và thời gian'}${section.points === undefined ? '' : `, ${section.points} điểm`}`).join('\n');
  return [
    '===== HỢP ĐỒNG CẤU TRÚC MẪU (MÁY ĐÃ ĐỌC, BẮT BUỘC KHỚP) =====',
    contract.durationMinutes ? `- Thời gian: ${contract.durationMinutes} phút.` : '',
    contract.code ? `- Mã đề mẫu: ${contract.code}; giữ trường mã đề trong đầu đề.` : '',
    contract.hasCandidateFields ? '- Giữ dòng Họ và tên, Số báo danh/Lớp.' : '',
    sections,
    contract.totalPoints ? `- Tổng điểm các phần: ${contract.totalPoints}.` : '',
    contract.visualHints ? `- Mẫu có ${contract.visualHints} vị trí hình/đồ thị. Không được bỏ hình; phải tái tạo bằng TikZ hoặc chèn placeholder rõ ràng gắn đúng câu.` : '',
    '- Giữ đúng thứ tự phần, kiểu câu, số lượng và điểm. Không tự đổi sang bố cục khác.',
    '- Yêu cầu của giáo viên khác mẫu (thời gian, số câu, loại bài kiểm tra) thì theo yêu cầu; tên đề ở đầu trang ghi theo yêu cầu, không chép tên của mẫu.',
    '===== HẾT HỢP ĐỒNG CẤU TRÚC =====',
  ].filter(Boolean).join('\n');
};

/** issues: lỗi thật, không gửi đề. warnings: vẫn gửi, kèm lời nhắc thầy cô soát. */
export interface ExamValidationResult { ok: boolean; issues: string[]; warnings: string[] }

export interface ExamSourceText { title: string; text: string; truncated?: boolean }

const markingGuideSignal = /hướng\s*dẫn\s*chấm|thang\s*điểm|rubric|lời\s*giải\s*chi\s*tiết/iu;
const answerTitleSignal = /đáp\s*án|hướng\s*dẫn|chấm|rubric/iu;

const isMarkingGuide = (source: ExamSourceText): boolean =>
  markingGuideSignal.test(source.text.slice(0, 3000)) || answerTitleSignal.test(source.title);

/** Ghép đề mẫu + hướng dẫn chấm gửi thành hai tin liên tiếp trong cửa sổ nhớ. */
export const mergeExamSourceText = (existing: ExamSourceText | null, incoming: ExamSourceText): ExamSourceText => {
  // Đã đủ cặp đề + hướng dẫn chấm: file gửi thêm là bộ mới, không trộn với bộ cũ.
  if (!existing || existing.text.includes('===== HƯỚNG DẪN CHẤM KÈM =====')) return incoming;
  const existingIsGuide = isMarkingGuide(existing);
  const incomingIsGuide = isMarkingGuide(incoming);
  if (existingIsGuide === incomingIsGuide) return incoming;
  const template = existingIsGuide ? incoming : existing;
  const guide = existingIsGuide ? existing : incoming;
  return {
    title: `${template.title} + ${guide.title}`.slice(0, 200),
    text: `${template.text}\n\n===== HƯỚNG DẪN CHẤM KÈM =====\n${guide.text}`.slice(0, 60_000),
    truncated: Boolean(template.truncated || guide.truncated),
  };
};

/** Lời nháp lọt vào phần đáp án ("xem bảng chỉnh bên dưới", "Câu 1 (chốt)", "nên d phải là Đúng"). */
const draftSignal = /xem\s+bảng\s+(?:chỉnh|đúng|dưới|bên\s*dưới|sau)|\(\s*(?:chốt|đã\s*sửa|chính\s*thức)\s*\)|nên\s+(?:ý\s+)?[a-d]\)?\s+phải\s+là|(?:tính|kiểm\s*tra|xét)\s+lại\s*[:,.]|(?:bị|tính)\s+nhầm/iu;

/** Bảng Đúng/Sai: mỗi ý chỉ được có một kết luận dù bảng xuất hiện mấy lần. */
const trueFalseConflicts = (answers: string): string[] => {
  const seen = new Map<string, string>();
  const conflicts = new Set<string>();
  let columns: string[] = [];
  for (const line of answers.split('\n')) {
    if (!line.trim().startsWith('|')) { columns = []; continue; }
    const cells = line.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim());
    if (/^câu$/iu.test(cells[0]) && cells.slice(1).every(cell => /^[a-d]\)?$/i.test(cell))) { columns = cells; continue; }
    const question = /^(?:câu\s*)?(\d+)$/iu.exec(cells[0])?.[1];
    if (!columns.length || !question) continue;
    cells.slice(1).forEach((cell, index) => {
      const verdict = /^(?:đúng|đ)$/iu.test(cell) ? 'Đ' : /^(?:sai|s)$/iu.test(cell) ? 'S' : '';
      const key = `${question}${(columns[index + 1] || '').replace(')', '').toLowerCase()}`;
      if (verdict && seen.has(key) && seen.get(key) !== verdict) conflicts.add(key);
      if (verdict) seen.set(key, verdict);
    });
  }
  return [...conflicts];
};

/** Đáp án A-D của từng câu ở phần trắc nghiệm; chỉ nhận chữ cái đứng riêng ("Cho…" không phải là C). */
const choiceKey = (answers: string): Map<string, Set<string>> => {
  const key = new Map<string, Set<string>>();
  const add = (question: string, choice: string): void => { key.set(question, (key.get(question) || new Set<string>()).add(choice)); };
  // Đáp án trắc nghiệm nằm trước phần Đúng/Sai, tự luận; các phần sau đánh số câu lại từ 1.
  const own = answers.split(/(?:^|\n)[^\n]*(?:PHẦN\s+(?:II|III|IV|V)(?![\p{L}\p{N}])|TỰ\s*LUẬN|ĐÚNG\s*[/-]?\s*SAI)/iu)[0];
  const choice = '([A-D])(?=\\s*(?:$|[.,;|)]|[–-]\\s|(?:câu|bài)\\s))';
  for (const line of own.split('\n')) {
    for (const match of line.matchAll(new RegExp(`(?:Câu|CÂU)\\s+(\\d+)\\s*[:.)–|-]+\\s*${choice}`, 'gu'))) add(match[1], match[2]);
  }
  const rows = own.split('\n').map(line => line.trim()).filter(line => line.startsWith('|') && !/^[|\s:-]+$/.test(line))
    .map(line => line.replace(/^\||\|$/g, '').split('|').map(cell => cell.trim()));
  rows.forEach((row, index) => {
    const next = rows[index + 1];
    if (next && /^câu$/iu.test(row[0]) && /^(?:đáp\s*án|đ\/a)$/iu.test(next[0])) {
      row.forEach((cell, column) => { if (/^\d+$/.test(cell) && /^[A-D]$/.test(next[column] || '')) add(cell, next[column]); });
    }
  });
  // Lời giải chốt "Câu 9 … Chọn A" phải trùng bảng đáp án.
  for (const block of own.split(/(?=(?:^|\n)\s*Câu\s+\d+)/u)) {
    const question = /^\s*Câu\s+(\d+)/u.exec(block)?.[1];
    const chosen = /(?:chọn|đáp\s*án(?:\s*đúng)?(?:\s*là)?)\s*:?\s*(?:phương\s*án\s*)?([A-D])(?![\p{L}\p{N}])/iu.exec(block)?.[1];
    if (question && chosen && /[A-D]/.test(chosen)) add(question, chosen);
  }
  return key;
};

export const validateExamOutput = (output: string, contract: ExamTemplateContract): ExamValidationResult => {
  const raw = String(output || '');
  const text = plain(raw);
  const split = answerHeading.exec(text);
  const body = split ? text.slice(0, split.index) : text;
  const answers = split ? text.slice(split.index + split[0].length) : '';
  const issues: string[] = [];
  const warnings: string[] = [];
  if (!text.trim()) issues.push('đầu ra rỗng');
  if (!split) issues.push('thiếu mục ĐÁP ÁN');
  if (/sửa\s*lại\s*bảng|(?<![\p{L}\p{N}])TODO(?![\p{L}\p{N}])|\?\?\?/u.test(text)) issues.push('còn ghi chú sửa dở');
  if (contract.durationMinutes && !new RegExp(`(?<!\\d)${contract.durationMinutes}\\s*phút`, 'iu').test(body)) warnings.push(`đầu đề chưa ghi ${contract.durationMinutes} phút`);
  if (contract.hasCandidateFields && !/họ\s*(?:và|&)?\s*tên|số\s*báo\s*danh/iu.test(body)) warnings.push('thiếu dòng họ tên, số báo danh');
  if (contract.visualHints && !/```(?:tikz|latex)|\[hình|!\[[^\]]*\]\(|\\begin\{tikzpicture\}/iu.test(raw)) warnings.push('mẫu có hình nhưng đề mới chưa có hình');
  const parts = [...body.matchAll(sectionPattern)];
  for (const section of contract.sections) {
    const index = parts.findIndex(part => part[2].toUpperCase() === section.roman);
    if (index < 0) { issues.push(`thiếu PHẦN ${section.roman}`); continue; }
    const part = body.slice(parts[index].index, parts[index + 1]?.index ?? body.length);
    const count = uniqueQuestionCount(part);
    if (count < section.questionCount) issues.push(`PHẦN ${section.roman} có ${count}/${section.questionCount} câu`);
    if (section.kind === 'true_false' && section.questionCount && (part.match(/(?<![\p{L}\p{N}])[a-d]\s*[).]/gu) || []).length < section.questionCount * 4) issues.push(`PHẦN ${section.roman} thiếu ý Đúng/Sai`);
    if (section.points !== undefined) {
      const found = [...part.slice(0, 400).matchAll(/(\d+(?:[.,]\d+)?)\s*(?:điểm|đ)(?![\p{L}\p{N}])/giu)].map(match => number(match[1]));
      if (!found.includes(section.points)) warnings.push(`PHẦN ${section.roman} chưa ghi ${String(section.points).replace('.', ',')} điểm`);
    }
  }
  for (const [question, choices] of choiceKey(answers)) {
    if (choices.size > 1) issues.push(`Câu ${question} có nhiều đáp án khác nhau (${[...choices].sort().join(', ')})`);
  }
  if (draftSignal.test(answers)) issues.push('phần đáp án còn lời nháp, tự sửa');
  const conflicts = trueFalseConflicts(answers);
  if (conflicts.length) issues.push(`đáp án Đúng/Sai mâu thuẫn ở ý ${conflicts.slice(0, 6).join(', ')}`);
  return { ok: issues.length === 0, issues, warnings };
};
