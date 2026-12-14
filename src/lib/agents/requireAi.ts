import type { AgentContext } from './types';

/** Bộ gọi AI của web (callAI/callAIStream) phải được truyền vào context khi không dùng `invoke`. */
export const requireAi = (context: AgentContext): NonNullable<AgentContext['ai']> => {
  if (!context.ai) throw new Error('Thiếu bộ gọi AI cho chuỗi soạn giáo án.');
  return context.ai;
};
