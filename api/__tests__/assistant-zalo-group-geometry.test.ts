import { describe, expect, it, vi } from 'vitest';
import { answerGroupQuestion, answerGroupWithDocument, splitGroupGeometry } from '../_assistant-ph-hs-chat.js';

describe('group geometry', () => {
  it('requests and carries a validated geometry spec ahead of visible text', async () => {
    const call = vi.fn(async () => 'Hình chóp như sau.\n```geometry\n{"shape":"pyramid","base":"square"}\n```\n[[xong]]');
    const reply = await answerGroupQuestion(call, 'Vẽ hình chóp', [], undefined, false, true);
    expect(call.mock.calls[0][0]).toContain('VẼ HÌNH');
    expect(reply).toMatch(/^\[\[geometry:/);
    expect(splitGroupGeometry(reply || '')).toEqual({
      geometry: { shape: 'pyramid', base: 'square' },
      text: 'Hình chóp như sau.\n[[xong]]',
    });
  });

  it('drops invalid geometry and does not render raw model markup', async () => {
    const reply = await answerGroupQuestion(async () => 'Không vẽ được.\n```geometry\n{"shape":"unknown"}\n```', 'Vẽ', [], undefined, false, true);
    expect(splitGroupGeometry(reply || '')).toEqual({ text: 'Không vẽ được.', geometry: null });
    expect(splitGroupGeometry('[[geometry:not-json]]\nNội dung')).toEqual({ text: 'Nội dung', geometry: null });
  });

  it('never carries geometry without explicit image request', async () => {
    const call = vi.fn(async () => 'Đáp.\n```geometry\n{"shape":"sphere"}\n```');
    const reply = await answerGroupQuestion(call, 'Hỏi thường');
    expect(call.mock.calls[0][0]).not.toContain('VẼ HÌNH');
    expect(reply).toBe('Đáp.');
  });

  it('supports explicit geometry on document-based questions', async () => {
    const call = vi.fn(async () => 'Sơ đồ.\n```geometry\n{"shape":"sphere"}\n```');
    const reply = await answerGroupWithDocument(call, 'Vẽ hình', { title: 'Đề', text: 'Hình cầu', truncated: false }, [], undefined, false, true);
    expect(call.mock.calls[0][0]).toContain('VẼ HÌNH');
    expect(splitGroupGeometry(reply || '').geometry).toEqual({ shape: 'sphere' });
  });
});
