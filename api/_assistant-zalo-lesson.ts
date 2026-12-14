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
import { vilaoCaller } from './_assistant-ph-hs-chat.js';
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

/** Bộ gọi AI cho việc dài: khoá Vilao máy chủ, model mạnh (LESSON_VILAO_MODEL, mặc định model chấm bài). */
export const lessonInvoke = (): LessonInvoke | null => {
  const key = String(process.env.GRADING_VILAO_API_KEY || '').trim();
  const model = String(process.env.LESSON_VILAO_MODEL || process.env.GRADING_VILAO_MODEL || '').trim();
  if (!key || !model) return null;
  const call = vilaoCaller(key, model, 16_000);
  return prompt => call('Bạn là chuyên gia soạn giáo án môn Toán THPT Việt Nam, làm đúng định dạng được yêu cầu.', prompt, AbortSignal.timeout(300_000));
};
