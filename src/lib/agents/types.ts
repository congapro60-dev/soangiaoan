import { AppData } from '../../types';

export interface AgentContext {
  title: string;
  subject: string;
  grade: string;
  week: string;
  requirement: string;
  templateFormat: string;
  templateContext: string;
  additionalRequirements: string;
  mathRestrictions: string;
  referenceContext: string;
  settings: AppData['settings'];
  onStreamChunk?: (chunk: string) => void;
  onStatusChange?: (status: string) => void;
  /**
   * Bộ gọi AI. Web truyền callAI/callAIStream của mình (theo cài đặt GV); bot Zalo trên máy chủ
   * truyền `invoke` dùng khoá máy chủ. Tác tử không tự import aiProviders để chạy được cả hai nơi.
   */
  ai?: {
    call: (prompt: string, settings: AppData['settings']) => Promise<string>;
    stream: (prompt: string, settings: AppData['settings'], onChunk: (chunk: string) => void, model?: string) => Promise<unknown>;
  };
  invoke?: (prompt: string) => Promise<string>;
}

export interface PlanningResult {
  outline: string;
  objectives: string;
}

export interface ContentResult {
  rawContent: string;
}

export interface FormatResult {
  finalMarkdown: string;
}

export interface Agent {
  name: string;
  execute: (context: AgentContext, previousResult?: any) => Promise<any>;
}
