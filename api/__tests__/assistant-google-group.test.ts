import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GoogleTokens } from '../_assistant-zalo-attachment.js';
import { FakeDb } from './_fake-db.js';
const { resolveActor, plan, prepare, confirm, readAttachment, googleAccessToken } = vi.hoisted(() => ({
  resolveActor: vi.fn(), plan: vi.fn(), prepare: vi.fn(), confirm: vi.fn(), readAttachment: vi.fn(), googleAccessToken: vi.fn(),
}));
vi.mock('../_assistant-auth.js', async importOriginal => ({ ...(await importOriginal<object>()), resolveChannelActor: resolveActor }));
vi.mock('../_assistant-google-edit.js', async importOriginal => ({ ...(await importOriginal<object>()), planGoogleEdit: plan, prepareGoogleEdit: prepare, confirmGoogleEdit: confirm }));
vi.mock('../_assistant-google-oauth.js', async importOriginal => ({ ...(await importOriginal<object>()), googleAccessToken }));
vi.mock('../_assistant-zalo-attachment.js', async importOriginal => ({ ...(await importOriginal<object>()), readAttachment }));
import { groupReplyFor } from '../_assistant-zalo-group.js';

const message = { id: 'id', botId: 'bot', chatId: 'group', senderId: 'user', senderName: 'A', sourceMessageId: 'msg', kind: 'text' as const, question: 'Thêm văn bản [liên kết]', queuedAt: Date.now(), attachment: { kind: 'link' as const, url: `https://docs.google.com/document/d/${'a'.repeat(24)}/edit` } };

const allTokens = async (tokens?: GoogleTokens): Promise<string[]> => { const all: string[] = []; for await (const token of tokens?.() ?? []) all.push(token); return all; };

describe('Google edits via group bot', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Network is disabled'); }));
    readAttachment.mockResolvedValue({ ok: true, kind: 'text', title: 'Tài liệu', text: 'Nội dung', truncated: false });
    googleAccessToken.mockResolvedValue('teacher-token');
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.clearAllMocks(); });
  it('previews an edit before any write', async () => {
    resolveActor.mockResolvedValue({ firebaseUid: 'uid', role: 'teacher' });
    plan.mockResolvedValue({ kind: 'documentAppend', fileId: 'a'.repeat(24), text: 'Xin chào' });
    prepare.mockResolvedValue({ text: 'Xem trước và xác nhận', code: '1234567890' });
    vi.stubEnv('PH_CHAT_VILAO_KEY', 'test');
    const reply = await groupReplyFor(new FakeDb().db, 'queue')(message, []);
    expect(reply).toBe('Xem trước và xác nhận');
    expect(confirm).not.toHaveBeenCalled();
    expect(resolveActor).toHaveBeenCalledWith('zalo_bot', 'bot', 'user', 'user', expect.anything());
  });
  it('uses the linked sender for confirmation', async () => {
    resolveActor.mockResolvedValue({ firebaseUid: 'uid', role: 'teacher' });
    confirm.mockResolvedValue('sent');
    const reply = await groupReplyFor(new FakeDb().db, 'queue')({ ...message, attachment: undefined, question: 'xác nhận 1234567890' }, []);
    expect(reply).toContain('đã cập nhật');
    expect(confirm).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ uid: 'uid', senderId: 'user', chatId: 'group' }), '1234567890', expect.any(Function));
  });
  it('keeps document export requests on the existing file generation path', async () => {
    vi.stubEnv('PH_CHAT_VILAO_KEY', 'test');
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ choices: [{ message: { content: 'Nội dung tài liệu' } }] })));
    await groupReplyFor(new FakeDb().db, 'queue')({ ...message, question: 'Soạn file Word từ tài liệu này [liên kết]' }, []);
    expect(plan).not.toHaveBeenCalled();
    expect(prepare).not.toHaveBeenCalled();
  });

  it('đọc link Google riêng bằng OAuth của giáo viên gửi link', async () => {
    resolveActor.mockResolvedValue({ firebaseUid: 'teacher-uid', role: 'teacher' });
    readAttachment.mockImplementationOnce(async (_ref: unknown, _fetcher: unknown, getTokens: GoogleTokens | undefined) => {
      expect(await allTokens(getTokens)).toEqual(['teacher-token']);
      return { ok: false, reason: 'private', title: 'Mẫu đề' };
    });
    const reply = await groupReplyFor(new FakeDb().db, 'queue')({ ...message, question: 'đọc mẫu đề', attachment: { kind: 'link', url: 'https://drive.google.com/file/d/' + 'a'.repeat(24) + '/view' } }, []);
    expect(reply).toContain('tài khoản Google đã liên kết');
    expect(googleAccessToken).toHaveBeenCalledWith(expect.anything(), 'teacher-uid');
  });

  it('không dùng OAuth Drive cho thành viên không phải giáo viên', async () => {
    resolveActor.mockResolvedValue({ firebaseUid: 'student-uid', role: 'student' });
    readAttachment.mockImplementationOnce(async (_ref: unknown, _fetcher: unknown, getTokens: GoogleTokens | undefined) => {
      expect(await allTokens(getTokens)).toEqual([]);
      return { ok: false, reason: 'private', title: 'Mẫu đề' };
    });
    const reply = await groupReplyFor(new FakeDb().db, 'queue')({ ...message, question: 'đọc mẫu đề', attachment: { kind: 'link', url: 'https://drive.google.com/file/d/' + 'a'.repeat(24) + '/view' } }, []);
    expect(reply).toContain('tài khoản Google đã liên kết');
    expect(googleAccessToken).not.toHaveBeenCalled();
  });

  it('thử OAuth owner khi giáo viên gửi link nhưng chưa có kết nối Google riêng', async () => {
    vi.stubEnv('ZALO_BOT_OWNER_UID', 'owner-uid');
    resolveActor.mockResolvedValue({ firebaseUid: 'teacher-uid', role: 'teacher' });
    googleAccessToken.mockImplementation(async (_db: unknown, uid: string) => uid === 'owner-uid' ? 'owner-token' : null);
    readAttachment.mockImplementationOnce(async (_ref: unknown, _fetcher: unknown, getTokens: GoogleTokens | undefined) => {
      expect(await allTokens(getTokens)).toEqual(['owner-token']);
      return { ok: false, reason: 'private', title: 'Mẫu đề' };
    });
    await groupReplyFor(new FakeDb().db, 'queue')({ ...message, question: 'đọc mẫu đề', attachment: { kind: 'link', url: 'https://drive.google.com/file/d/' + 'a'.repeat(24) + '/view' } }, []);
    expect(googleAccessToken).toHaveBeenCalledWith(expect.anything(), 'owner-uid');
  });

  it('có cả hai kết nối thì thử tài khoản người gửi trước, rồi tới chủ bot', async () => {
    vi.stubEnv('ZALO_BOT_OWNER_UID', 'owner-uid');
    resolveActor.mockResolvedValue({ firebaseUid: 'teacher-uid', role: 'teacher' });
    googleAccessToken.mockImplementation(async (_db: unknown, uid: string) => `${uid}-token`);
    readAttachment.mockImplementationOnce(async (_ref: unknown, _fetcher: unknown, getTokens: GoogleTokens | undefined) => {
      expect(await allTokens(getTokens)).toEqual(['teacher-uid-token', 'owner-uid-token']);
      return { ok: false, reason: 'private', title: 'Mẫu đề' };
    });
    await groupReplyFor(new FakeDb().db, 'queue')({ ...message, question: 'đọc mẫu đề', attachment: { kind: 'link', url: 'https://drive.google.com/file/d/' + 'a'.repeat(24) + '/view' } }, []);
    expect.assertions(1);
  });
});
