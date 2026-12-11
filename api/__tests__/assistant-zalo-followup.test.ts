import { describe, expect, it } from 'vitest';
import { FakeDb } from './_fake-db.js';
import { wantsLaterAttachment, holdGroupQuestion, takeGroupQuestion } from '../_assistant-zalo-followup.js';

const identity = { botId: 'bot', chatId: 'group', senderId: 'an' };

describe('group follow-up attachments', () => {
  it('recognizes explicit requests to wait for a later attachment', () => {
    expect(wantsLaterAttachment('Chờ tôi gửi ảnh rồi giải giúp nhé')).toBe(true);
    expect(wantsLaterAttachment('Mình sẽ gửi file sau, hãy tóm tắt')).toBe(true);
    expect(wantsLaterAttachment('Giải bài trong ảnh này')).toBe(false);
  });
  it('binds a held question to group and sender, consumes once, permits webhook retry', async () => {
    const fake = new FakeDb();
    await holdGroupQuestion(fake.db, { ...identity, messageId: 'question-1', senderName: 'An', question: 'Chờ tôi gửi ảnh rồi giải giúp nhé', now: 1000 });
    expect(await takeGroupQuestion(fake.db, { ...identity, senderId: 'binh', eventId: 'photo-1', now: 1100 })).toBeNull();
    expect(await takeGroupQuestion(fake.db, { ...identity, chatId: 'other', eventId: 'photo-1', now: 1100 })).toBeNull();
    const first = await takeGroupQuestion(fake.db, { ...identity, eventId: 'photo-1', now: 1100 });
    expect(first).toMatchObject({ senderName: 'An', question: 'Chờ tôi gửi ảnh rồi giải giúp nhé' });
    expect(await takeGroupQuestion(fake.db, { ...identity, eventId: 'photo-2', now: 1200 })).toBeNull();
    expect(await takeGroupQuestion(fake.db, { ...identity, eventId: 'photo-1', now: 1200 })).toEqual(first);
    await holdGroupQuestion(fake.db, { ...identity, messageId: 'question-1', senderName: 'An', question: 'Chờ tôi gửi ảnh rồi giải giúp nhé', now: 1300 });
    expect(await takeGroupQuestion(fake.db, { ...identity, eventId: 'photo-2', now: 1400 })).toBeNull();
    await holdGroupQuestion(fake.db, { ...identity, messageId: 'question-2', senderName: 'An', question: 'Chờ tôi gửi file thứ hai', now: 1500 });
    expect(await takeGroupQuestion(fake.db, { ...identity, eventId: 'photo-1', now: 1600 })).toEqual(first);
    expect(await takeGroupQuestion(fake.db, { ...identity, eventId: 'photo-2', now: 1600 })).toMatchObject({ question: 'Chờ tôi gửi file thứ hai' });
  });
  it('expires after 15 minutes', async () => {
    const fake = new FakeDb();
    await holdGroupQuestion(fake.db, { ...identity, messageId: 'q', senderName: 'An', question: 'Chờ tôi gửi file rồi xem nhé', now: 1000 });
    expect(await takeGroupQuestion(fake.db, { ...identity, eventId: 'f', now: 1000 + 15 * 60_000 })).toBeNull();
  });
  it('redacts stored question and display name', async () => {
    const fake = new FakeDb();
    await holdGroupQuestion(fake.db, { ...identity, messageId: 'q', senderName: 'An 0912345678', question: 'Chờ gửi file cho 0912345678', now: 1000 });
    expect(JSON.stringify([...fake.rows.values()])).not.toContain('0912345678');
    expect(await takeGroupQuestion(fake.db, { ...identity, eventId: 'f', now: 1100 })).toEqual({ senderName: 'An [số điện thoại]', question: 'Chờ gửi file cho [số điện thoại]' });
  });
  it('only claims one of two concurrent attachment events', async () => {
    const fake = new FakeDb();
    await holdGroupQuestion(fake.db, { ...identity, messageId: 'q', senderName: 'An', question: 'Chờ gửi file', now: 1000 });
    const results = await Promise.all(['f1', 'f2'].map(eventId => takeGroupQuestion(fake.db, { ...identity, eventId, now: 1100 })));
    expect(results.filter(Boolean)).toHaveLength(1);
  });
});
