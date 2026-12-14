/**
 * Hiểu ý người hỏi trong nhóm Zalo (chủ máy 12/12: "bot phải hiểu ý người hơn ... nếu chưa rõ phải hỏi lại và gợi ý").
 * Một lượt AI nhỏ trả JSON ý định trước khi định tuyến; regex cũ vẫn là đường nhanh và dự phòng.
 * Lỗi/hết giờ/JSON hỏng → coi như câu hỏi thường (không bao giờ làm hỏng luồng trả lời).
 */
export type GroupIntent =
  | { kind: 'answer' }
  | { kind: 'ai_image'; prompt: string }
  | { kind: 'file'; format: 'docx' | 'pdf' | 'xlsx' }
  | { kind: 'lesson_plan'; topic: string; grade: string; format: 'docx' | 'pdf' }
  | { kind: 'slides'; topic: string; grade: string }
  | { kind: 'exam_from_template'; request: string }
  | { kind: 'find'; query: string }
  | { kind: 'remember'; text: string }
  | { kind: 'calendar' }
  | { kind: 'gmail'; query: string }
  | { kind: 'clarify'; question: string; suggestions: string[] };

type Caller = (system: string, user: string, signal?: AbortSignal) => Promise<string>;

export const INTENT_SYSTEM_PROMPT = [
  'Bạn phân loại Ý ĐỊNH của tin nhắn gửi cho trợ lý trong nhóm Zalo của giáo viên Toán. Chỉ trả đúng MỘT JSON, không markdown.',
  'Các loại:',
  '- {"kind":"answer"}: hỏi đáp, giải bài, trò chuyện, chào hỏi, cảm ơn (mặc định khi không chắc giữa answer và loại khác).',
  '- {"kind":"ai_image","prompt":"mô tả ảnh tiếng Việt"}: muốn một bức ảnh/tranh/hình minh hoạ (kể cả nói tắt như "cho tôi 1 cô giáo đang giận dữ" khi đang nói chuyện về ảnh). Không dùng cho hình học/đồ thị (đó là answer).',
  '- {"kind":"file","format":"docx|pdf|xlsx"}: muốn nhận nội dung dưới dạng file Word/PDF/Excel (phiếu bài tập, bảng, tài liệu) nhưng KHÔNG phải giáo án/slide/đề theo mẫu.',
  '- {"kind":"lesson_plan","topic":"tên bài","grade":"lớp hoặc rỗng","format":"docx|pdf"}: muốn soạn GIÁO ÁN / kế hoạch bài dạy.',
  '- {"kind":"slides","topic":"tên bài","grade":"lớp hoặc rỗng"}: muốn slide / bài trình chiếu / PowerPoint.',
  '- {"kind":"exam_from_template","request":"yêu cầu tóm tắt"}: muốn soạn đề kiểm tra THEO MẪU/FORM đã gửi hoặc sẽ gửi.',
  '- {"kind":"find","query":"từ khoá ngắn"}: muốn TÌM LẠI một link/file/tài liệu/đề/folder đã gửi hoặc có trong Drive (vd "tìm lại link đề HK1 Toán").',
  '- {"kind":"remember","text":"nội dung cần nhớ"}: yêu cầu bot GHI NHỚ một thông tin/link để sau này tra lại (vd "ghi nhớ: hạn nộp điểm là 20/12").',
  '- {"kind":"calendar"}: hỏi lịch, lịch họp, lịch dạy, sự kiện sắp tới của thầy cô.',
  '- {"kind":"gmail","query":"cú pháp tìm Gmail, vd from:abc newer_than:7d hoặc từ khoá"}: hỏi về email, thư, file đính kèm trong hộp thư.',
  '- {"kind":"clarify","question":"một câu hỏi lại ngắn","suggestions":["câu mẫu 1","câu mẫu 2"]}: người hỏi muốn bot LÀM một việc nhưng thiếu thông tin then chốt (vd "soạn giáo án đi" mà không nói bài nào, "tạo file" mà không nói nội dung). Gợi ý là câu đầy đủ họ có thể gửi lại, bắt đầu bằng "@bot", tối đa 3.',
  'Dựa cả vào các lượt trao đổi gần đây để hiểu câu nói tắt. Không bịa tên bài; thiếu tên bài cho giáo án/slide thì dùng clarify.',
].join('\n');

const FORMATS = new Set(['docx', 'pdf', 'xlsx']);
const clean = (value: unknown, max: number): string => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export const parseGroupIntent = (raw: string): GroupIntent => {
  let data: Record<string, unknown>;
  try {
    const text = String(raw || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    data = JSON.parse(start >= 0 && end > start ? text.slice(start, end + 1) : text);
  } catch { return { kind: 'answer' }; }
  switch (data?.kind) {
    case 'ai_image': {
      const prompt = clean(data.prompt, 500);
      return prompt ? { kind: 'ai_image', prompt } : { kind: 'answer' };
    }
    case 'file': return FORMATS.has(String(data.format)) ? { kind: 'file', format: data.format as 'docx' | 'pdf' | 'xlsx' } : { kind: 'answer' };
    case 'lesson_plan': {
      const topic = clean(data.topic, 160);
      return topic ? { kind: 'lesson_plan', topic, grade: clean(data.grade, 10), format: data.format === 'pdf' ? 'pdf' : 'docx' } : { kind: 'answer' };
    }
    case 'slides': {
      const topic = clean(data.topic, 160);
      return topic ? { kind: 'slides', topic, grade: clean(data.grade, 10) } : { kind: 'answer' };
    }
    case 'find': {
      const query = clean(data.query, 120);
      return query ? { kind: 'find', query } : { kind: 'answer' };
    }
    case 'remember': {
      const text = clean(data.text, 800);
      return text ? { kind: 'remember', text } : { kind: 'answer' };
    }
    case 'calendar': return { kind: 'calendar' };
    case 'gmail': return { kind: 'gmail', query: clean(data.query, 200) || 'newer_than:3d' };
    case 'exam_from_template': return { kind: 'exam_from_template', request: clean(data.request, 500) };
    case 'clarify': {
      const question = clean(data.question, 300);
      const suggestions = Array.isArray(data.suggestions) ? data.suggestions.map(s => clean(s, 200)).filter(Boolean).slice(0, 3) : [];
      return question ? { kind: 'clarify', question, suggestions } : { kind: 'answer' };
    }
    default: return { kind: 'answer' };
  }
};

/** Có nên tốn một lượt phân loại không: bỏ qua câu quá ngắn (chào, ok, cảm ơn) để đỡ độ trễ. */
export const worthClassifying = (question: string): boolean => question.replace(/\s+/g, ' ').trim().length >= 8;

export async function classifyGroupIntent(
  call: Caller,
  question: string,
  history: ReadonlyArray<{ question: string; answer: string }> = [],
  context: { attachmentName?: string } = {},
): Promise<GroupIntent> {
  const recent = history.slice(-4).flatMap(turn => [`Hỏi: ${turn.question.slice(0, 200)}`, `Đáp: ${turn.answer.slice(0, 200)}`]);
  const user = [
    ...(recent.length ? ['CÁC LƯỢT GẦN ĐÂY:', ...recent, ''] : []),
    ...(context.attachmentName ? [`Người hỏi vừa gửi kèm tệp: ${context.attachmentName.slice(0, 120)}`, ''] : []),
    `TIN NHẮN CẦN PHÂN LOẠI: ${question.slice(0, 800)}`,
  ].join('\n');
  try {
    return parseGroupIntent(await call(INTENT_SYSTEM_PROMPT, user, AbortSignal.timeout(15_000)));
  } catch {
    return { kind: 'answer' };
  }
}

/** Câu hỏi lại kèm gợi ý chép được. */
export const clarifyReply = (intent: Extract<GroupIntent, { kind: 'clarify' }>): string =>
  [intent.question, ...(intent.suggestions.length ? ['', 'Bạn có thể nhắn, ví dụ:', ...intent.suggestions.map(s => `• ${s}`)] : [])].join('\n');
