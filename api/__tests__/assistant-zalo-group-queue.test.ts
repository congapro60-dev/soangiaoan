import { afterEach, describe, expect, it, vi } from 'vitest';
import { FakeDb } from './_fake-db.js';
import { drainGroupQueue, enqueueGroupMessage, isPrivateGroupQuestion, type GroupQueueReceipt } from '../_assistant-zalo-group-queue.js';

const input = (messageId: string, question: string, chatId = 'group-1') => ({
  botId: 'bot-1', chatId, messageId, senderId: 'user-an', senderName: 'Bạn An', kind: 'text' as const, question,
});

afterEach(() => vi.useRealTimers());

describe('Zalo group queue', () => {
  it('preserves the full answer after a geometry marker', async () => {
    const fake = new FakeDb();
    const job = await enqueueGroupMessage(fake.db, input('m-geometry', 'Vẽ hình chóp'));
    const reply = `[[geometry:${'a'.repeat(1000)}]]\n${'b'.repeat(1800)}`;
    const send = vi.fn(async (_message, _reply) => 'sent' as GroupQueueReceipt);
    await drainGroupQueue(fake.db, job.queueId, async () => reply, send);
    expect(send.mock.calls[0][1]).toBe(reply);
  });

  it('preserves sender metadata for reply tagging and future native reply', async () => {
    const fake = new FakeDb();
    const job = await enqueueGroupMessage(fake.db, input('m-meta', 'Câu hỏi'));
    const stored = fake.rows.get(`assistantZaloGroupQueues/${job.queueId}`);
    expect(stored.queue[0]).toMatchObject({ senderId: 'user-an', senderName: 'Bạn An', sourceMessageId: 'm-meta' });
  });

  it('keeps concurrent distinct events in order and ignores duplicate message IDs', async () => {
    const fake = new FakeDb();
    const first = await enqueueGroupMessage(fake.db, input('m1', 'Câu một'));
    let release!: () => void, started!: () => void;
    const waiting = new Promise<void>(resolve => { release = resolve; });
    const processing = new Promise<void>(resolve => { started = resolve; });
    const seen: string[] = [], histories: string[][] = [];
    const process = vi.fn(async (message, history) => {
      histories.push(history.map((turn: { question: string }) => turn.question));
      if (message.question === 'Câu một') { started(); await waiting; }
      return `Trả lời ${message.question}`;
    });
    const send = vi.fn(async (_message, reply) => { seen.push(reply); return 'sent' as GroupQueueReceipt; });
    const worker = drainGroupQueue(fake.db, first.queueId, process, send);
    await processing;
    const second = await enqueueGroupMessage(fake.db, input('m2', 'Câu hai'));
    expect((await enqueueGroupMessage(fake.db, input('m2', 'Câu hai'))).duplicate).toBe(true);
    await drainGroupQueue(fake.db, second.queueId, process, send);
    expect(seen).toEqual([]);
    release(); await worker;
    expect(seen).toEqual(['Trả lời Câu một', 'Trả lời Câu hai']);
    expect(histories).toEqual([[], ['Câu một']]);
    expect((fake.rows.get(`assistantZaloGroupQueues/${first.queueId}`) || {}).pending).toBe(false);
  });

  it('keeps accepting a burst beyond the in-document page and drains it FIFO', async () => {
    const fake = new FakeDb(), accepted: string[] = [], answered: string[] = [];
    for (let i = 1; i <= 42; i++) {
      const job = await enqueueGroupMessage(fake.db, input(`burst-${i}`, `Câu ${i}`));
      if (job.accepted) accepted.push(`Câu ${i}`);
    }
    const queueId = (await enqueueGroupMessage(fake.db, input('burst-43', 'Câu thêm'))).queueId;
    await drainGroupQueue(fake.db, queueId, async message => { answered.push(message.question); return `Đáp ${message.question}`; }, async () => 'sent');
    expect(accepted).toHaveLength(42);
    expect(answered).toEqual([...accepted, 'Câu thêm']);
  });

  it('separates memory by group and expires old conversation context', async () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-09T00:00:00Z'));
    const fake = new FakeDb(), a = await enqueueGroupMessage(fake.db, input('a1', 'Câu nhóm A'));
    await drainGroupQueue(fake.db, a.queueId, async () => 'Đáp án A', async () => 'sent');
    const b = await enqueueGroupMessage(fake.db, input('b1', 'Câu nhóm B', 'group-2'));
    const bHistory = vi.fn(async (_message, history) => { expect(history).toEqual([]); return 'Đáp án B'; });
    await drainGroupQueue(fake.db, b.queueId, bHistory, async () => 'sent');
    vi.advanceTimersByTime(24 * 60 * 60_000 + 1);
    const next = await enqueueGroupMessage(fake.db, input('a2', 'Câu mới'));
    const aHistory = vi.fn(async (_message, history) => { expect(history).toEqual([]); return 'Đáp án mới'; });
    await drainGroupQueue(fake.db, next.queueId, aHistory, async () => 'sent');
    expect(aHistory).toHaveBeenCalledOnce();
  });

  it('fences an expired worker before recovery sends a fallback', async () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-09T00:00:00Z'));
    const fake = new FakeDb(), job = await enqueueGroupMessage(fake.db, input('m1', 'Câu chậm'));
    let release!: () => void, started!: () => void;
    const waiting = new Promise<void>(resolve => { release = resolve; });
    const processing = new Promise<void>(resolve => { started = resolve; });
    const send = vi.fn(async () => 'sent' as GroupQueueReceipt);
    const oldWorker = drainGroupQueue(fake.db, job.queueId, async () => { started(); await waiting; return 'Kết quả muộn'; }, send);
    await processing;
    vi.advanceTimersByTime(5 * 60_000 + 1);
    await drainGroupQueue(fake.db, job.queueId, async () => 'Không được gọi lại AI', send);
    release(); await oldWorker;
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][1]).toContain('chưa xử lý xong');
  });

  it('locks an unknown send outcome without dropping the question or retrying automatically', async () => {
    const fake = new FakeDb(), job = await enqueueGroupMessage(fake.db, input('m1', 'Câu hỏi'));
    const send = vi.fn(async () => 'unknown' as GroupQueueReceipt);
    await drainGroupQueue(fake.db, job.queueId, async () => 'Đáp án', send);
    await drainGroupQueue(fake.db, job.queueId, async () => 'Đáp án', send);
    expect(send).toHaveBeenCalledOnce();
    const stored = fake.rows.get(`assistantZaloGroupQueues/${job.queueId}`);
    expect(stored.queue).toHaveLength(0);
    expect(stored.unknown).toHaveLength(1);
    expect(stored.unknown[0].message.sourceMessageId).toBe('m1');
  });

  it.each(['Xem điểm của em', 'Cho tôi điểm thi', 'Mã PIN của con là 1234', 'Con tôi đã nộp bài chưa?'])('recognizes a private request: %s', question => {
    expect(isPrivateGroupQuestion(question)).toBe(true);
  });
  it('allows a general math question about a point', () => {
    expect(isPrivateGroupQuestion('Tìm điểm cực đại của hàm số')).toBe(false);
  });
});
