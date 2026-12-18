/**
 * Soạn giáo án Toán qua Zalo bằng ĐÚNG chuỗi của web (chủ máy 12/12: "chất lượng như ở web"):
 * mẫu Ban Toán (TOAN_COMMON_FORMAT + kế hoạch + nước đi lớp học + hình minh hoạ + luật viết tiếng Việt),
 * chuỗi 3 tác tử runMultiAgentPipeline, cổng chất lượng validateToanLesson + 1 lượt sửa,
 * xuất Word bằng renderWordCore (styleProfile 'toan') và PDF bằng form trường (buildSchoolFormHtml).
 * Khác web duy nhất: gọi AI bằng khoá máy chủ (không có trình duyệt), ảnh AI (khối aiimg) đổi thành chú thích.
 */
import { runMultiAgentPipeline } from '../src/lib/agents/Coordinator.js';
import { TOAN_ADDITIONAL_REQUIREMENTS, TOAN_COMMON_FORMAT, TOAN_KE_HOACH_FORMATS } from '../src/prompts/toanFormats.js';
import { buildToanClassroomMovesPrompt } from '../src/prompts/toanClassroomMoves.js';
import { VIETNAMESE_WRITING_RULES } from '../src/prompts/vietnameseWriting.js';
import { VISUAL_AIDS_PROMPT, buildMathRestrictions } from '../src/prompts/lessonCreatorShared.js';
import { buildToanRepairBrief, validateToanLesson } from '../src/lib/toanLessonQuality.js';
import { cleanMarkdownOutput } from '../src/utils/markdownUtils.js';
import { renderWordNodeBuffer } from '../src/utils/renderWordCore.js';
import { parseToanLesson } from '../src/lib/toanSchoolForm/parseToanLesson.js';
import { SCHOOL_FORM_PRINT_CSS, buildSchoolFormHtml } from '../src/lib/toanSchoolForm/buildSchoolFormHtml.js';
import type { ToanKeHoach } from '../src/types.js';
import type { AgentContext } from '../src/lib/agents/types.js';
import { renderHtmlPdf } from './_assistant-zalo-artifact.js';

export type LessonInvoke = (prompt: string) => Promise<string>;

const fold = (value: string): string => value.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();

/** Loại kế hoạch theo tên bài: tiết luyện tập/ôn tập dùng mẫu luyện tập, còn lại hình thành kiến thức. */
export const keHoachFor = (topic: string): ToanKeHoach => /\b(?:luyen tap|on tap|bai tap cuoi chuong|on chuong)\b/.test(fold(topic)) ? 'luyen_tap' : 'kien_thuc';

export const buildToanLessonContext = (input: { topic: string; grade: string; requirement: string; invoke: LessonInvoke }): AgentContext & { keHoach: ToanKeHoach } => {
  const keHoach = keHoachFor(input.topic);
  const templateContext = TOAN_COMMON_FORMAT + '\n' + TOAN_KE_HOACH_FORMATS[keHoach] + '\n' + buildToanClassroomMovesPrompt(keHoach) + '\n' + VISUAL_AIDS_PROMPT + '\n' + VIETNAMESE_WRITING_RULES;
  return {
    keHoach,
    title: input.topic,
    subject: 'Toán học',
    grade: input.grade,
    week: '',
    requirement: input.requirement,
    templateFormat: 'Toan',
    templateContext: templateContext + '\n',
    additionalRequirements: TOAN_ADDITIONAL_REQUIREMENTS,
    mathRestrictions: buildMathRestrictions(true),
    referenceContext: '',
    settings: {} as AgentContext['settings'],
    invoke: input.invoke,
  };
};

/** Giống extractLessonContent của web cho bản sửa chất lượng. */
const extractLessonContent = (raw: string): string => {
  const match = raw.match(/<(?:lesson|exam|test)_content>([\s\S]*?)<\/(?:lesson|exam|test)_content>/i);
  return (match ? match[1] : raw.replace(/<thinking>[\s\S]*?<\/thinking>/gi, '')).trim();
};

/** Khối ```aiimg``` của web cần dịch vụ sinh ảnh + lưu trữ; bản Zalo giữ thành chú thích để GV tự chèn ảnh. */
export const aiImageBlocksToCaptions = (markdown: string): string =>
  markdown.replace(/```aiimg\s*\n([\s\S]*?)```/g, (_m, desc: string) => `*Ảnh minh hoạ gợi ý: ${desc.replace(/\s+/g, ' ').trim()}*`);

export async function generateToanLessonMarkdown(input: { topic: string; grade: string; requirement: string; invoke: LessonInvoke }): Promise<string> {
  const context = buildToanLessonContext(input);
  let content = await runMultiAgentPipeline(context);
  try {
    const { passed, failures } = validateToanLesson(content, context.keHoach);
    if (!passed) {
      const repaired = cleanMarkdownOutput(extractLessonContent(await input.invoke(buildToanRepairBrief(content, failures))));
      if (repaired && repaired.length >= content.length * 0.6) content = repaired;
    }
  } catch (error) {
    console.warn('[zalo-lesson] bỏ qua cổng chất lượng:', error instanceof Error ? error.message.slice(0, 120) : 'unknown');
  }
  return aiImageBlocksToCaptions(content);
}

export const lessonDocx = (title: string, markdown: string) => renderWordNodeBuffer({ title, content: markdown, orientation: 'portrait', styleProfile: 'toan' });

export const lessonPdf = (markdown: string) => renderHtmlPdf(buildSchoolFormHtml(parseToanLesson(markdown)), SCHOOL_FORM_PRINT_CSS, { allowHosts: ['kroki.io'], timeoutMs: 120_000 });

/**
 * Bộ gọi AI cho việc dài (giáo án, slide). Gọi dạng streaming để cổng Vilao không cắt kết nối khi
 * viết bài dài. Model mặc định claude-sonnet-5-5: đo 14/12 ~128 token/giây; gpt-6.2-astra >10 phút
 * một phần nội dung nên vượt trần 15 phút của Cloud Run (lỗi "AI empty" lần thử đầu).
 */
// Ghim người bán Vilao Official (đã xác minh thật): tên trần để Vilao tự chọn người bán thì có lúc rơi vào người bán trả rỗng.
export const LESSON_DEFAULT_MODEL = 'occ/claude-sonnet-5-5';
export const LESSON_RETRY_MS = 4_000;
/**
 * Dự phòng khi Sonnet của Vilao Official quá tải (17/12: 429/503 liên tục 10 phút): Opus cùng người bán,
 * đã xác minh thật, khoảng 1,7 lần giá Sonnet. Đã thử và bỏ: acc (Vilao gắn nhãn giả), so (trả 1 token).
 */
export const LESSON_FALLBACK_MODELS = ['occ/claude-opus-5-5'];

/** Chữ trong một mảnh delta: chuỗi, hoặc mảng phần {type,text} (một số cổng Claude trả kiểu này). */
const deltaText = (value: unknown): string => typeof value === 'string' ? value
  : Array.isArray(value) ? value.map(part => typeof part === 'string' ? part : String((part as { text?: unknown })?.text ?? '')).join('') : '';

export const readSseText = async (body: ReadableStream<Uint8Array>): Promise<{ text: string; finish: string; reasoning: string; error: string; shape: string }> => {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = ''; let text = ''; let finish = ''; let reasoning = ''; let error = '';
  const keys = new Set<string>();
  let events = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let index: number;
    while ((index = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (!data || data === '[DONE]') continue;
      try {
        const json = JSON.parse(data);
        events++;
        // Lỗi giữa dòng (người bán sập sau khi đã trả 200).
        if (json?.error) error = String(json.error?.message || json.error?.code || json.error).slice(0, 200);
        const delta = json?.choices?.[0]?.delta ?? json?.choices?.[0]?.message ?? {};
        Object.keys(delta).forEach(key => keys.add(key));
        text += deltaText(delta.content);
        // Một số cổng Claude đẩy phần nháp/suy luận sang trường riêng.
        reasoning += deltaText(delta.reasoning_content ?? delta.reasoning ?? delta.thinking);
        finish = json?.choices?.[0]?.finish_reason || finish;
      } catch { /* dòng hỏng: bỏ qua */ }
    }
  }
  return { text, finish, reasoning, error, shape: `events=${events} keys=${[...keys].join('|')} finish=${finish}` };
};

export const lessonInvoke = (fetcher: typeof fetch = fetch): LessonInvoke | null => {
  const key = String(process.env.GRADING_VILAO_API_KEY || '').trim();
  const model = String(process.env.LESSON_VILAO_MODEL || LESSON_DEFAULT_MODEL).trim();
  if (!key) return null;
  const fallbacks = String(process.env.LESSON_VILAO_FALLBACKS ?? LESSON_FALLBACK_MODELS.join(',')).split(',').map(m => m.trim()).filter(m => m && m !== model);
  // Lỗi tạm 429/5xx: thử lại người bán mặc định tối đa 3 lần (đợi 4 rồi 8 giây), rồi lần lượt người bán dự phòng.
  type Step = { model: string; attempt: number };
  const call = async (prompt: string, plan: Step[]): Promise<Response> => {
    for (let index = 0; ; index++) {
      const { model: current, attempt } = plan[index];
      const res = await fetcher('https://api.vilao.ai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: current, stream: true, temperature: 0.3, max_tokens: 32_000, messages: [
        { role: 'system', content: 'Bạn là chuyên gia soạn giáo án môn Toán THPT Việt Nam, làm đúng định dạng được yêu cầu.' },
        { role: 'user', content: prompt },
      ] }),
      signal: AbortSignal.timeout(420_000),
      });
      // Người bán dự phòng chưa được đăng ký trong khoá (403) thì thử người bán kế tiếp.
      const unsubscribed = res.status === 403 && current !== model;
      if (index === plan.length - 1 || !(res.status === 429 || res.status >= 500 || unsubscribed)) {
        if (res.ok && current !== model) console.warn('[zalo-lesson] dùng người bán dự phòng', current);
        return res;
      }
      console.warn('[zalo-lesson] AI HTTP', res.status, current, '— thử', plan[index + 1].model);
      await res.body?.cancel().catch(() => undefined);
      if (plan[index + 1].model === model) await new Promise(resolve => setTimeout(resolve, LESSON_RETRY_MS * attempt));
    }
  };
  const backup = fallbacks.map(m => ({ model: m, attempt: 1 }));
  const once = async (prompt: string, plan: Step[]): Promise<string> => {
    const res = await call(prompt, plan);
    if (!res.ok || !res.body) {
      // Ghi lý do Vilao trả (hết lượt, quá tải, người bán lỗi…) để phân biệt với hết tiền ví; không ghi khoá.
      const reason = res.ok ? '' : (await res.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200);
      throw new Error(`AI HTTP ${res.status}${reason ? ` ${reason}` : ''}`);
    }
    const read = await readSseText(res.body);
    const { finish } = read;
    // Không có content nhưng có phần suy luận chứa bài: dùng phần đó (extractExamContent lấy <exam_content>).
    const text = read.text.trim() ? read.text : read.reasoning;
    if (!text.trim()) {
      console.warn('[zalo-lesson] AI trả rỗng:', read.shape, read.error ? `lỗi: ${read.error}` : '');
      // finish=length mà không có chữ: model suy luận ngầm hết trần token — đổi người bán cũng vậy, chỉ tốn thêm tiền.
      throw new Error(finish === 'length' ? 'AI hết trần token khi suy luận' : 'AI empty');
    }
    if (!read.text.trim()) console.warn('[zalo-lesson] dùng phần suy luận vì content rỗng:', read.shape);
    if (finish === 'length') console.warn('[zalo-lesson] cắt ở max_tokens, dài', text.length);
    return text;
  };
  return async prompt => {
    try {
      return await once(prompt, [...[1, 2, 3].map(attempt => ({ model, attempt })), ...backup]);
    } catch (error) {
      // Người bán trả thành công nhưng rỗng (17/12: so/ trả 1 token): thử người bán dự phòng một lần.
      if (!(error instanceof Error && error.message === 'AI empty') || !backup.length) throw error;
      console.warn('[zalo-lesson] AI trả rỗng — thử', backup[0].model);
      return once(prompt, backup);
    }
  };
};
