import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeDb } from './_fake-db.js';
import { prepareGoogleEdit, confirmGoogleEdit, planGoogleEdit, acknowledgeGoogleEdit } from '../_assistant-google-edit.js';

const actor = { uid: 'owner', botId: 'bot', chatId: 'group', senderId: 'sender' };
const token = async () => 'token';
const reply = (value: object) => Response.json(value);
const edit = { kind: 'documentAppend' as const, fileId: 'a'.repeat(24), text: 'Nội dung mới' };
const getDoc = () => reply({ revisionId: 'revision-1', title: 'Đề bài' });
beforeEach(() => {
  vi.stubEnv('GOOGLE_OAUTH_CLIENT_ID', 'test');
  vi.stubEnv('GOOGLE_OAUTH_CLIENT_SECRET', 'test');
  vi.stubEnv('GOOGLE_OAUTH_REDIRECT_URI', 'https://example.com/api/assistant?transport=google_oauth_callback');
  vi.stubEnv('GOOGLE_OAUTH_ENCRYPTION_KEY', Buffer.alloc(32, 7).toString('base64'));
});

describe('Google edit confirmation', () => {
  it('takes the file identity from the supplied Google URL, never from model output', async () => {
    const plan = await planGoogleEdit('Thêm đoạn văn', `https://docs.google.com/document/d/${'a'.repeat(24)}/edit`, async () => JSON.stringify({ kind: 'documentAppend', fileId: 'b'.repeat(24), text: 'Nội dung' }));
    expect(plan).toEqual({ kind: 'documentAppend', fileId: 'a'.repeat(24), text: 'Nội dung' });
    await expect(planGoogleEdit('Thêm', `https://evil.example/document/d/${'a'.repeat(24)}`, async () => '{}')).rejects.toThrow();
  });

  it('binds one-use confirmation to sender, exact edit and Docs revision', async () => {
    const fake = new FakeDb(), send = vi.fn().mockResolvedValueOnce(getDoc()).mockResolvedValueOnce(reply({}));
    const preview = await prepareGoogleEdit(fake.db, actor, edit, token, send);
    expect(preview.text).toContain('Nội dung mới');
    expect(JSON.stringify([...fake.rows.values()])).not.toContain('Nội dung mới');
    await expect(confirmGoogleEdit(fake.db, { ...actor, senderId: 'other' }, preview.code, token, send)).rejects.toThrow();
    expect(send).toHaveBeenCalledTimes(1);
    await expect(confirmGoogleEdit(fake.db, actor, preview.code, token, send)).resolves.toBe('sent');
    expect(JSON.parse(String(send.mock.calls[1][1].body)).writeControl.requiredRevisionId).toBe('revision-1');
    await expect(confirmGoogleEdit(fake.db, actor, preview.code, token, send)).rejects.toThrow();
  });

  it('requires the same sender to acknowledge an unknown result before another edit', async () => {
    const fake = new FakeDb(), send = vi.fn(async (_url: string, init?: RequestInit) => { if (init?.method === 'POST') throw new Error('timeout'); return getDoc(); });
    const preview = await prepareGoogleEdit(fake.db, actor, edit, token, send);
    await expect(confirmGoogleEdit(fake.db, actor, preview.code, token, send)).resolves.toBe('unknown');
    await expect(prepareGoogleEdit(fake.db, actor, edit, token, send)).rejects.toThrow();
    await expect(acknowledgeGoogleEdit(fake.db, { ...actor, senderId: 'other' }, preview.code)).rejects.toThrow();
    await acknowledgeGoogleEdit(fake.db, actor, preview.code);
    await expect(prepareGoogleEdit(fake.db, actor, edit, token, send)).resolves.toBeDefined();
  });

  it('reports no matching text and refuses revoked credentials before a write', async () => {
    const fake = new FakeDb(), send = vi.fn().mockResolvedValueOnce(getDoc()).mockResolvedValueOnce(reply({ replies: [{ replaceAllText: { occurrencesChanged: 0 } }] })).mockResolvedValue(getDoc());
    const preview = await prepareGoogleEdit(fake.db, actor, { kind: 'documentReplace', fileId: edit.fileId, find: 'cũ', text: 'mới' }, token, send);
    await expect(confirmGoogleEdit(fake.db, actor, preview.code, token, send)).resolves.toBe('unchanged');
    const again = await prepareGoogleEdit(fake.db, actor, edit, token, send);
    const write = vi.fn();
    await expect(confirmGoogleEdit(fake.db, actor, again.code, async () => { throw new Error('revoked'); }, write)).resolves.toBe('rejected');
    expect(write).not.toHaveBeenCalled();
  });

  it('serializes edits while one is executing and recovers a stale unknown only after acknowledgement', async () => {
    const fake = new FakeDb();
    let release!: (value: Response) => void;
    const send = vi.fn(async (_url: string, init?: RequestInit) => init?.method === 'POST' ? new Promise<Response>(resolve => { release = resolve; }) : getDoc());
    const first = await prepareGoogleEdit(fake.db, actor, edit, token, send);
    const inFlight = confirmGoogleEdit(fake.db, actor, first.code, token, send);
    while (!release) await new Promise(resolve => setTimeout(resolve, 0));
    await expect(prepareGoogleEdit(fake.db, actor, edit, token, send)).rejects.toThrow();
    const path = [...fake.rows.keys()].find(key => key.startsWith('assistantGoogleEdits/'))!;
    expect(fake.rows.get(path)).not.toHaveProperty('ttlAt');
    fake.put(path, { ...fake.rows.get(path), executionStartedAt: Date.now() - 121_000 });
    await expect(prepareGoogleEdit(fake.db, actor, edit, token, send)).rejects.toThrow();
    await acknowledgeGoogleEdit(fake.db, actor, first.code);
    const second = await prepareGoogleEdit(fake.db, actor, edit, token, send);
    release(reply({}));
    expect(await inFlight).toBe('sent');
    await expect(confirmGoogleEdit(fake.db, actor, second.code, token, vi.fn().mockResolvedValue(reply({})))).resolves.toBe('sent');
  });

  it('previews Sheets overwrites and rejects known changes since preview', async () => {
    let current = [['cũ']];
    const send = vi.fn(async (_url: string, init?: RequestInit) => init?.method === 'POST' ? reply({}) : reply({ range: 'Sheet1!A1', values: current }));
    const fake = new FakeDb();
    const preview = await prepareGoogleEdit(fake.db, actor, { kind: 'sheetUpdate', fileId: edit.fileId, range: 'Sheet1!A1', values: [['42']] }, token, send);
    expect(preview.text).toContain('ghi đè');
    expect(preview.text).toContain('đồng thời');
    current = [['khác']];
    await expect(confirmGoogleEdit(fake.db, actor, preview.code, token, send)).resolves.toBe('conflict');
    expect(send.mock.calls.every(([, init]) => init?.method !== 'POST')).toBe(true);
  });
});
