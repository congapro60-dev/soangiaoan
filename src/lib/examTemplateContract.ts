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

const sectionPattern = /(?:^|\n)\s*(PHẦN|PHAN)\s+([IVX]+)\s*\.?([^\n]*)/giu;
const number = (value: string): number | undefined => {
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : undefined;
};
const uniqueQuestionCount = (text: string): number => new Set(
  [...text.matchAll(/\b(?:câu|bài)\s+(\d+)\s*[.:]/giu)].map(match => match[1]),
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
  const text = String(source || '').replace(/\r/g, '');
  const sections = [...text.matchAll(sectionPattern)].map((match, index, all) => {
    const roman = match[2].toUpperCase();
    const start = match.index || 0;
    const end = all[index + 1]?.index ?? text.length;
    const header = `${match[1]} ${roman}${match[3]}`;
    const body = text.slice(start, end).split(/(?:^|\n)\s*(?:##?\s*)?(?:đáp\s*án|hướng\s*dẫn\s*chấm)\b/iu)[0];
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
    visualHints: (text.match(/hình\s*(?:vẽ|dưới|bên)|đồ\s*thị|biểu\s*đồ|sơ\s*đồ/giu) || []).length,
    hasAnswerKey: /(?:^|\n)\s*(?:##?\s*)?đáp\s*án\b/iu.test(text),
    hasMarkingGuide: /hướng\s*dẫn\s*chấm|thang\s*điểm|rubric/iu.test(text),
  };
};

export const formatExamTemplateContract = (contract: ExamTemplateContract): string => {
  const sections = contract.sections.map(section => `- PHẦN ${section.roman}: ${section.kind}, ${section.questionCount} câu/bài${section.points === undefined ? '' : `, ${section.points} điểm`}`).join('\n');
  return [
    '===== HỢP ĐỒNG CẤU TRÚC MẪU (MÁY ĐÃ ĐỌC, BẮT BUỘC KHỚP) =====',
    contract.durationMinutes ? `- Thời gian: ${contract.durationMinutes} phút.` : '',
    contract.code ? `- Mã đề mẫu: ${contract.code}; giữ trường mã đề trong đầu đề.` : '',
    contract.hasCandidateFields ? '- Giữ dòng Họ và tên, Số báo danh/Lớp.' : '',
    sections,
    contract.totalPoints ? `- Tổng điểm các phần: ${contract.totalPoints}.` : '',
    contract.visualHints ? `- Mẫu có ${contract.visualHints} vị trí hình/đồ thị. Không được bỏ hình; phải tái tạo bằng TikZ hoặc chèn placeholder rõ ràng gắn đúng câu.` : '',
    '- Giữ đúng thứ tự phần, kiểu câu, số lượng và điểm. Không tự đổi sang bố cục khác.',
    '===== HẾT HỢP ĐỒNG CẤU TRÚC =====',
  ].filter(Boolean).join('\n');
};

export interface ExamValidationResult { ok: boolean; issues: string[] }

export interface ExamSourceText { title: string; text: string; truncated?: boolean }

const markingGuideSignal = /hướng\s*dẫn\s*chấm|thang\s*điểm|rubric|lời\s*giải\s*chi\s*tiết/iu;
const answerTitleSignal = /đáp\s*án|hướng\s*dẫn|chấm|rubric/iu;

const isMarkingGuide = (source: ExamSourceText): boolean =>
  markingGuideSignal.test(source.text.slice(0, 3000)) || answerTitleSignal.test(source.title);

/** Ghép đề mẫu + hướng dẫn chấm gửi thành hai tin liên tiếp trong cửa sổ nhớ. */
export const mergeExamSourceText = (existing: ExamSourceText | null, incoming: ExamSourceText): ExamSourceText => {
  if (!existing) return incoming;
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

export const validateExamOutput = (output: string, contract: ExamTemplateContract): ExamValidationResult => {
  const text = String(output || '').replace(/\r/g, '');
  const body = text.split(/(?:^|\n)\s*#{0,2}\s*đáp\s*án\b/iu)[0];
  const issues: string[] = [];
  if (!text.trim()) issues.push('đầu ra rỗng');
  if (!/(?:^|\n)\s*#{0,2}\s*đáp\s*án\b/iu.test(text)) issues.push('thiếu mục ĐÁP ÁN');
  if (/sửa\s*lại\s*bảng|cần\s*sửa|chưa\s*chắc|\bTODO\b|\?\?\?/iu.test(text)) issues.push('còn ghi chú sửa hoặc placeholder lỗi');
  if (contract.durationMinutes && !new RegExp(`${contract.durationMinutes}\\s*phút`, 'i').test(body)) issues.push(`thiếu thời gian ${contract.durationMinutes} phút`);
  if (contract.hasCandidateFields && !/họ\s*(?:và|&)\s*tên|số\s*báo\s*danh/iu.test(body)) issues.push('thiếu dòng thông tin thí sinh');
  if (contract.visualHints && !/```(?:tikz|latex|text)|\[hình\s+cần\s+vẽ|!\[[^\]]*\]\(/iu.test(body)) issues.push('thiếu hình hoặc placeholder hình');
  for (const section of contract.sections) {
    const start = new RegExp(`(?:^|\\n)\\s*PHẦN\\s+${section.roman}\\b`, 'iu').exec(body)?.index;
    if (start === undefined) { issues.push(`thiếu PHẦN ${section.roman}`); continue; }
    const next = contract.sections.find(nextSection => nextSection.roman !== section.roman && body.slice(start + 1).search(new RegExp(`(?:^|\\n)\\s*PHẦN\\s+${nextSection.roman}\\b`, 'iu')) >= 0);
    const tail = body.slice(start + 1);
    const end = next ? tail.search(new RegExp(`(?:^|\\n)\\s*PHẦN\\s+${next.roman}\\b`, 'iu')) : tail.length;
    const part = tail.slice(0, end < 0 ? tail.length : end);
    const count = uniqueQuestionCount(part);
    if (count < section.questionCount) issues.push(`PHẦN ${section.roman} có ${count}/${section.questionCount} câu/bài`);
    if (section.kind === 'true_false' && (part.match(/\b[a-d]\s*[).]/giu) || []).length < section.questionCount * 4) issues.push(`PHẦN ${section.roman} thiếu ý Đúng/Sai`);
    if (section.points !== undefined && !new RegExp(`${String(section.points).replace('.', '[.,]')}\\s*điểm`, 'i').test(part.slice(0, 300))) issues.push(`PHẦN ${section.roman} thiếu ${section.points} điểm`);
  }
  const answerBody = text.split(/(?:^|\n)\s*#{0,2}\s*đáp\s*án\b/iu)[1] || '';
  const answerMap = new Map<string, Set<string>>();
  for (const match of answerBody.matchAll(/\b(?:câu|bài)\s+(\d+)\s*[:.)-]\s*([A-D])/giu)) {
    const key = match[1];
    const values = answerMap.get(key) || new Set<string>();
    values.add(match[2].toUpperCase());
    answerMap.set(key, values);
  }
  if ([...answerMap.values()].some(values => values.size > 1)) issues.push('đáp án có cùng câu nhưng nhiều lựa chọn khác nhau');
  return { ok: issues.length === 0, issues };
};
