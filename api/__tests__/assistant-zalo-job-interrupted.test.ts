import { describe, expect, it, vi } from 'vitest';
import { claimGroupJob, finishGroupJob, JOB_DEAD_MS, sweepInterruptedJobs, type GroupJob } from '../_assistant-zalo-jobs.js';
import type { GroupQueueMessage } from '../_assistant-zalo-group-queue.js';
import { FakeDb } from './_fake-db.js';

const job: GroupJob = { kind: 'exam', topic: 'Đề cuối kì I', grade: '10', request: 'soạn đề', templateName: 'mau.pdf' };
const message = (id: string): GroupQueueMessage => ({ id, botId: 'bot', chatId: 'group', senderId: 'u', senderName: 'Cô Hạnh', sourceMessageId: id, kind: 'text', question: 'soạn đề theo mẫu', queuedAt: 0 });
const T = Date.parse('2026-12-23T08:00:00Z');

describe('việc dài bị đứt giữa chừng', () => {
  it('báo đúng một lần cho người nhờ sau khi chắc chắn việc đã chết', async () => {
    const db = new FakeDb().db as any, notify = vi.fn(async () => 'sent' as const);
    await claimGroupJob(db, 'q', message('m1'), job, T);
    expect(await sweepInterruptedJobs(db, 'bot', notify, T + 10 * 60_000)).toBe(0);
    expect(await sweepInterruptedJobs(db, 'bot', notify, T + JOB_DEAD_MS + 1)).toBe(1);
    expect(await sweepInterruptedJobs(db, 'bot', notify, T + JOB_DEAD_MS + 900_000)).toBe(0);
    expect(notify).toHaveBeenCalledTimes(1);
    const [target, text] = notify.mock.calls[0] as unknown as [GroupQueueMessage, string];
    expect(target).toMatchObject({ chatId: 'group', senderName: 'Cô Hạnh', question: 'soạn đề theo mẫu' });
    expect(text).toContain('Đề cuối kì I'); expect(text).toContain('gửi lại file đề mẫu');
  });
  it('việc đã xong thì không báo', async () => {
    const db = new FakeDb().db as any, notify = vi.fn(async () => 'sent' as const);
    await claimGroupJob(db, 'q', message('m1'), job, T);
    await finishGroupJob(db, 'q', 'm1');
    expect(await sweepInterruptedJobs(db, 'bot', notify, T + JOB_DEAD_MS + 1)).toBe(0);
    expect(notify).not.toHaveBeenCalled();
  });
  it('bản ghi cũ không rõ người nhờ, quá một ngày hoặc của bot khác thì không nhắn', async () => {
    const fake = new FakeDb(), db = fake.db as any, notify = vi.fn(async () => 'sent' as const);
    await db.collection('assistantZaloGroupJobs').doc('cu').create({ kind: 'exam', topic: 'x', status: 'running', startedAt: T });
    await claimGroupJob(db, 'q', message('m1'), job, T - 2 * 86_400_000);
    await claimGroupJob(db, 'q', { ...message('m2'), botId: 'khac' }, job, T);
    expect(await sweepInterruptedJobs(db, 'bot', notify, T + JOB_DEAD_MS + 1)).toBe(0);
    expect(notify).not.toHaveBeenCalled();
    expect((await db.collection('assistantZaloGroupJobs').doc('cu').get()).data().status).toBe('expired');
  });
});
