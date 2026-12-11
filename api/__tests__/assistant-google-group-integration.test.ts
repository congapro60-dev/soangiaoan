import { afterEach, expect, it, vi } from 'vitest';
import { FakeDb } from './_fake-db.js';
vi.mock('../_assistant-auth.js', async importOriginal => ({ ...(await importOriginal<object>()), resolveChannelActor: vi.fn(async () => ({ firebaseUid: 'uid', role: 'teacher' })) }));
vi.mock('../_assistant-google-oauth.js', async importOriginal => ({ ...(await importOriginal<object>()), googleAccessToken: vi.fn(async () => 'test-token') }));
import { groupReplyFor } from '../_assistant-zalo-group.js';

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it('previews then applies the confirmed Docs edit once', async () => {
  vi.stubEnv('PH_CHAT_VILAO_KEY', 'test');
  vi.stubEnv('GOOGLE_OAUTH_CLIENT_ID', 'test');
  vi.stubEnv('GOOGLE_OAUTH_CLIENT_SECRET', 'test');
  vi.stubEnv('GOOGLE_OAUTH_REDIRECT_URI', 'https://example.com/api/assistant?transport=google_oauth_callback');
  vi.stubEnv('GOOGLE_OAUTH_ENCRYPTION_KEY', Buffer.alloc(32, 7).toString('base64'));
  const calls: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    calls.push(`${init.method || 'GET'} ${url}`);
    if (url.includes('vilao.ai')) return Response.json({ choices: [{ message: { content: JSON.stringify({ kind: 'documentAppend', text: 'Đoạn mới' }) } }] });
    if (init.method !== 'POST') return Response.json({ revisionId: 'rev-1', title: 'Tài liệu' });
    expect(JSON.parse(String(init.body))).toMatchObject({ writeControl: { requiredRevisionId: 'rev-1' }, requests: [{ insertText: { text: 'Đoạn mới' } }] });
    return Response.json({});
  }));
  const reply = groupReplyFor(new FakeDb().db, 'queue');
  const message = { id: 'id', botId: 'bot', chatId: 'group', senderId: 'user', senderName: 'A', sourceMessageId: 'msg', kind: 'text' as const, question: 'Thêm đoạn mới [liên kết]', queuedAt: Date.now(), attachment: { kind: 'link' as const, url: `https://docs.google.com/document/d/${'a'.repeat(24)}/edit` } };
  const preview = await reply(message, []);
  expect(preview).toContain('Đoạn mới');
  expect(calls.filter(call => call.startsWith('POST https://docs.googleapis.com'))).toHaveLength(0);
  const code = /xác nhận ([a-f0-9]{10})/.exec(preview)?.[1];
  expect(code).toBeDefined();
  const confirmed = { ...message, attachment: undefined, question: `xác nhận ${code}` };
  expect(await reply(confirmed, [])).toContain('đã cập nhật');
  expect(calls.filter(call => call.startsWith('POST https://docs.googleapis.com'))).toHaveLength(1);
  expect(await reply(confirmed, [])).toContain('chưa thể');
  expect(calls.filter(call => call.startsWith('POST https://docs.googleapis.com'))).toHaveLength(1);
});
