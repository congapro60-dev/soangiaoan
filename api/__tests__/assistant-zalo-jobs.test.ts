import { describe, expect, it, vi } from 'vitest';
import { sendWordAndPdf } from '../_assistant-zalo-jobs.js';

describe('long Zalo document jobs', () => {
  it('attempts the PDF companion even when Word delivery is rejected', async () => {
    const sent: string[] = [];
    const send = vi.fn(async (_token: string, _chatId: string, artifact: { format: string }) => {
      sent.push(artifact.format);
      return artifact.format === 'docx' ? 'rejected' as const : 'sent' as const;
    });
    const result = await sendWordAndPdf(
      { token: 'token', message: { chatId: 'group' } as never } as never,
      Buffer.from('docx'),
      Buffer.from('pdf'),
      'Giao_an.docx',
      send,
    );
    expect(sent).toEqual(['docx', 'pdf']);
    expect(result).toEqual({ docx: 'rejected', pdf: 'sent' });
  });
});
