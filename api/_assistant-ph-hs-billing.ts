/**
 * BOT CHUNG — TÍNH TIỀN AI CHO GIÁO VIÊN CHỦ LỚP (chủ máy duyệt "Làm bot chung" 26/11/2026).
 *
 * Mọi lượt AI của bot cho một học sinh/phụ huynh được tính như giáo viên chủ lớp tự gọi trên web:
 * - giáo viên có khoá Vilao riêng → chạy bằng khoá đó (không tốn tiền chủ dự án);
 * - nhóm của chủ dự án / đã đồng ý trả tiền → khoá chung, trừ ví (giá hãng + phí dịch vụ);
 * - còn lại → bị chặn (`AiKeyRequiredError` / `SkipTierError`), bot trả câu "trợ lý AI tạm dừng".
 * Luật chọn khoá nằm ở `ensureGeminiKey` + `callOpenAiCompatibleVision` (`meter`), dùng chung với chấm bài.
 */
import { createAiUsageContext, runWithAiUsage } from './_ai-usage.js';
import { callOpenAiCompatibleVision } from './_grading-core.js';
import type { AiCaller } from './_assistant-ph-hs-chat.js';

const VILAO_BASE_URL = 'https://api.vilao.ai/v1';

/** Chạy `fn` với giáo viên chủ lớp là người chịu khoá/tiền. Không biết chủ lớp → không có người chịu → bị chặn khi bật kiểm soát. */
export const runForClassTeacher = <T>(teacherId: string, feature: string, refs: Record<string, string>, fn: () => Promise<T>): Promise<T> => {
  const owner = teacherId.trim() || null;
  const context = createAiUsageContext(null, feature, refs, async () => ({ uid: owner, email: null, anonymous: false }));
  context.keyOwnerUid = owner;
  context.studentData = true;
  return runWithAiUsage(context, fn);
};

/** Hỏi đáp chữ qua Vilao, có đồng hồ tính tiền. Phải gọi bên trong `runForClassTeacher`. */
export const billedVilaoCaller = (sharedKey: string, model: string, maxTokens: number): AiCaller => async (systemPrompt, userText) => {
  const reply = await callOpenAiCompatibleVision(
    `${systemPrompt}\n\n---\n\n${userText}`,
    [],
    sharedKey,
    { baseUrl: VILAO_BASE_URL, model, maxOutputTokens: maxTokens, temperature: 0.3, timeoutMs: 60_000 },
    undefined,
    { provider: 'vilao', model: `vilao/${model}` },
  );
  if (!reply.trim()) throw new Error('AI empty');
  return reply;
};
