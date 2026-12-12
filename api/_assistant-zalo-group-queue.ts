import crypto from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import type { AttachmentRef } from './_assistant-zalo-attachment.js';

const COLLECTION = 'assistantZaloGroupQueues';
const OVERFLOW_COLLECTION = 'assistantZaloGroupQueueItems';
const MAX_PENDING = 40;
const MAX_SEEN = 1000;
const MAX_HISTORY = 6;
const HISTORY_TTL_MS = 24 * 60 * 60_000;
const LEASE_MS = 5 * 60_000;
const SEND_LEASE_MS = 120_000;
const DRAIN_BUDGET_MS = 12 * 60_000;
const MAX_DRAIN_STEPS = 1000;

export type GroupQueueKind = 'text' | 'image' | 'private';
export type GroupQueueReceipt = 'sent' | 'rejected' | 'unknown';
export interface GroupConversationTurn { question: string; answer: string; at: number }
export interface GroupQueueMessage {
  id: string;
  botId: string;
  chatId: string;
  senderId: string;
  senderName: string;
  sourceMessageId: string;
  kind: GroupQueueKind;
  question: string;
  photoUrl?: string;
  /** File hoặc link gửi kèm (đọc khi xử lý; URL file Zalo sống ngắn). */
  attachment?: AttachmentRef;
  queuedAt: number;
}
interface QueueDoc {
  botId: string; chatId: string; queue: GroupQueueMessage[];
  seen: Array<{ id: string; at: number }>;
  history: GroupConversationTurn[];
  unknown?: Array<{ message: GroupQueueMessage; reply: string; at: number }>;
  running?: { id: string; owner: string; phase: 'processing' | 'sending' | 'unknown'; leaseUntil: number };
  nextSequence?: number;
  overflowHead?: number;
  overflowTail?: number;
  pending: boolean;
  updatedAt: number;
  expiresAt: Date;
}

const hash = (value: string) => crypto.createHash('sha256').update(value, 'utf8').digest('hex');
export const groupQueueId = (botId: string, chatId: string) => hash(`${botId}:${chatId}`);
const queueRef = (db: Firestore, id: string) => db.collection(COLLECTION).doc(id);
const overflowRef = (db: Firestore, queueId: string, sequence: number) => db.collection(OVERFLOW_COLLECTION).doc(`${queueId}_${sequence}`);

type QueueState = Partial<QueueDoc> & { queue: GroupQueueMessage[] };

const pullOverflow = async (db: Firestore, tx: FirebaseFirestore.Transaction, queueId: string, value: QueueState, limit: number) => {
  const queue = Array.isArray(value.queue) ? [...value.queue] : [];
  let overflowHead = Number.isInteger(value.overflowHead) ? value.overflowHead : undefined;
  const overflowTail = Number.isInteger(value.overflowTail) ? value.overflowTail : undefined;
  const pulled: FirebaseFirestore.DocumentReference[] = [];
  while (queue.length < limit && overflowHead !== undefined && overflowTail !== undefined && overflowHead <= overflowTail) {
    const itemRef = overflowRef(db, queueId, overflowHead);
    const item = await tx.get(itemRef);
    if (!item.exists) break;
    const data = item.data() as { message?: GroupQueueMessage } | undefined;
    if (!data?.message) break;
    queue.push(data.message);
    pulled.push(itemRef);
    overflowHead += 1;
  }
  return { queue, overflowHead: overflowHead !== undefined && overflowTail !== undefined && overflowHead <= overflowTail ? overflowHead : undefined, overflowTail, pulled };
};

const fold = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd');
export const requestedFileFormat = (question: string): 'docx' | 'xlsx' | 'pdf' | undefined => {
  const q = fold(question);
  if (/\b(?:dung|khong|cach|huong dan|lam sao|the nao)\b.{0,40}\b(?:tao|lam|xuat|soan|gui|chuyen)\b/.test(q)) return undefined;
  const formats = [/\b(?:word|docx)\b/, /\b(?:excel|xlsx)\b/, /\bpdf\b/];
  if (formats.filter(pattern => pattern.test(q)).length !== 1) return undefined;
  if (!/(?:tao|lam|xuat|soan|gui|chuyen).{0,60}(?:file|tep|word|excel|pdf|docx|xlsx)/.test(q)) return undefined;
  if (/\b(?:word|docx)\b/.test(q)) return 'docx';
  if (/\b(?:excel|xlsx)\b/.test(q)) return 'xlsx';
  if (/\bpdf\b/.test(q)) return 'pdf';
  return undefined;
};
/** Recognizable requests for private data are redirected to a private chat. */
export const isPrivateGroupQuestion = (question: string): boolean => {
  const q = fold(question).replace(/\s+/g, ' ').trim();
  if (/\b(pin|mat khau|ma lien ket|ma hoc sinh|ma lop|tra diem|xem diem|bao diem|diem so|diem thi)\b/u.test(q)) return true;
  const personal = /\b(diem(?: so| thi)?|ket qua|bai(?: da)? nop|nop bai|ho so|nhan xet)\b/u;
  const personRef = /(?:\bcua\s+(?:em|con|toi|minh|ban|hoc sinh)\b|\b(?:em|con|toi|minh|ban|hoc sinh)\b)/u;
  return personal.test(q) && personRef.test(q) && (
    /\b(diem(?: so| thi)?|ket qua|bai(?: da)? nop|nop bai|ho so|nhan xet)\b.{0,35}(?:\bcua\s+(?:em|con|toi|minh|ban|hoc sinh)\b|\b(?:em|con|toi|minh|ban|hoc sinh)\b)/u.test(q)
    || /(?:\bcua\s+(?:em|con|toi|minh|ban|hoc sinh)\b|\b(?:em|con|toi|minh|ban|hoc sinh)\b).{0,35}\b(diem(?: so| thi)?|ket qua|bai(?: da)? nop|nop bai|ho so|nhan xet)\b/u.test(q)
  );
};

export const privateGroupReply = 'Thông tin điểm, bài nộp và hồ sơ cần trao đổi riêng để bảo mật. Bạn mở chat riêng với Bot Cuong Vu, nhắn "0" rồi làm theo hướng dẫn liên kết nhé.';

const redact = (value: string): string => value
  .replace(/^\u0001artifact\n/, '')
  .replace(/^\[\[geometry:[A-Za-z0-9_-]+\]\]\n/, '')
  .replace(/\[\[\s*[a-z_]+\s*\]\]/gi, '')
  .replace(/https?:\/\/\S+/gi, '[liên kết]')
  .replace(/\b(?:pin|mat\s*khau|ma\s*lien\s*ket)\s*[:#-]?\s*[A-Za-z0-9 -]{3,40}/gi, '[thông tin riêng]')
  .replace(/\b(?:0|84)\d{9,11}\b/g, '[số điện thoại]')
  .slice(0, 1000);

export const sanitizeGroupDisplayName = (value: string): string => redact(value).replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 50);
const cleanHistory = (history: unknown, now: number): GroupConversationTurn[] => Array.isArray(history)
  ? history.filter((item): item is GroupConversationTurn => Boolean(item && typeof item === 'object'
    && typeof (item as GroupConversationTurn).question === 'string'
    && typeof (item as GroupConversationTurn).answer === 'string'
    && Number.isFinite((item as GroupConversationTurn).at)
    && now - (item as GroupConversationTurn).at <= HISTORY_TTL_MS))
    .slice(-MAX_HISTORY)
    .map(item => ({ question: redact(item.question), answer: redact(item.answer), at: item.at }))
  : [];

export async function enqueueGroupMessage(db: Firestore, input: Omit<GroupQueueMessage, 'id' | 'queuedAt'> & { messageId: string; now?: number }) {
  const now = input.now ?? Date.now();
  const id = hash(`${input.botId}:${input.chatId}:${input.messageId}`);
  const ref = queueRef(db, groupQueueId(input.botId, input.chatId));
  return db.runTransaction(async tx => {
    const current = (await tx.get(ref)).data() as Partial<QueueDoc> | undefined;
    const seen = Array.isArray(current?.seen) ? current.seen.filter(item => Number(item?.at) > now - HISTORY_TTL_MS) : [];
    if (seen.some(item => item.id === id)) return { queueId: ref.id, eventId: id, duplicate: true, accepted: true };
    const baseQueue = Array.isArray(current?.queue) ? current.queue : [];
    const refill = await pullOverflow(db, tx, ref.id, { ...current, queue: baseQueue }, MAX_PENDING);
    const queue = refill.queue;
    const sequence = (Number.isInteger(current?.nextSequence) ? Number(current?.nextSequence) : 0) + 1;
    const message: GroupQueueMessage = {
      id, botId: input.botId, chatId: input.chatId, senderId: String(input.senderId || '').slice(0, 200),
      senderName: sanitizeGroupDisplayName(input.senderName), sourceMessageId: String(input.sourceMessageId || input.messageId).slice(0, 200),
      kind: input.kind, question: redact(input.question), ...(input.photoUrl ? { photoUrl: input.photoUrl.slice(0, 2048) } : {}),
      ...(input.attachment ? { attachment: { kind: input.attachment.kind, url: input.attachment.url.slice(0, 2048), ...(input.attachment.name ? { name: input.attachment.name.slice(0, 200) } : {}) } } : {}), queuedAt: now,
    };
    const nextQueue = queue.length < MAX_PENDING ? [...queue, message] : queue;
    const overflowHead = refill.overflowHead;
    const overflowTail = refill.overflowTail;
    const common = {
      botId: input.botId, chatId: input.chatId, queue: nextQueue, pending: true,
      seen: [...seen, { id, at: now }].slice(-MAX_SEEN), history: cleanHistory(current?.history, now),
      ...(current?.running?.phase !== 'unknown' && current?.running ? { running: current.running } : {}),
      ...(Array.isArray(current?.unknown) ? { unknown: current.unknown.slice(-100) } : {}),
      updatedAt: now, expiresAt: new Date(now + HISTORY_TTL_MS), nextSequence: sequence,
      ...(overflowHead !== undefined ? { overflowHead } : {}), ...(overflowTail !== undefined ? { overflowTail } : {}),
    } satisfies QueueDoc;
    for (const itemRef of refill.pulled) tx.delete(itemRef);
    if (queue.length >= MAX_PENDING) {
      const tail = overflowTail === undefined ? sequence : Math.max(overflowTail, sequence);
      tx.set(overflowRef(db, ref.id, sequence), { queueId: ref.id, sequence, message, status: 'queued', createdAt: now });
      tx.set(ref, { ...common, overflowHead: overflowHead ?? sequence, overflowTail: tail });
      return { queueId: ref.id, eventId: id, duplicate: false, accepted: true };
    }
    tx.set(ref, {
      ...common,
    });
    return { queueId: ref.id, eventId: id, duplicate: false, accepted: true };
  });
}

export async function drainGroupQueue(
  db: Firestore,
  queueId: string,
  process: (message: GroupQueueMessage, history: GroupConversationTurn[]) => Promise<string>,
  send: (message: GroupQueueMessage, reply: string) => Promise<GroupQueueReceipt>,
): Promise<void> {
  // Drain until empty: a burst larger than the in-document page must not wait for the next webhook.
  // Stop before Cloud Run's 900 s request limit; the 15-minute scheduler resumes anything left.
  const stopAt = Date.now() + DRAIN_BUDGET_MS;
  for (let count = 0; count < MAX_DRAIN_STEPS && Date.now() < stopAt; count++) {
    const now = Date.now();
    const owner = crypto.randomUUID();
    const ref = queueRef(db, queueId);
    const claim = await db.runTransaction(async tx => {
      const snap = await tx.get(ref), raw = snap.data() as QueueDoc | undefined;
      if (!raw) return null;
      const refill = await pullOverflow(db, tx, ref.id, { ...raw, queue: Array.isArray(raw.queue) ? raw.queue : [] }, MAX_PENDING);
      const value = {
        ...raw,
        queue: refill.queue,
        ...(refill.overflowHead !== undefined ? { overflowHead: refill.overflowHead } : {}),
        ...(refill.overflowTail !== undefined ? { overflowTail: refill.overflowTail } : {}),
      } as QueueDoc;
      refill.pulled.forEach(itemRef => tx.delete(itemRef));
      if (!value.queue.length) return null;
      const running = value.running;
      if (running && running.leaseUntil > now) return null;
      const head = value.queue[0];
      // Do not repeat an AI call or a send whose outcome may be unknown.
      if (running && running.id === head.id) {
        if (running.phase === 'processing') {
          tx.set(ref, { ...value, running: { id: head.id, owner, phase: 'sending', leaseUntil: now + SEND_LEASE_MS }, updatedAt: now });
          return { message: head, history: [], recovered: true } as const;
        }
        const { running: _running, ...remaining } = value;
        tx.set(ref, {
          ...remaining,
          queue: value.queue.slice(1),
          pending: value.queue.length > 1 || value.overflowHead !== undefined,
          unknown: [...(value.unknown ?? []), { message: head, reply: '', at: now }].slice(-100),
          updatedAt: now,
        });
        return { unknown: true } as const;
      }
      tx.set(ref, { ...value, running: { id: head.id, owner, phase: 'processing', leaseUntil: now + LEASE_MS }, updatedAt: now });
      return { message: head, history: cleanHistory(value.history, now) } as const;
    });
    if (!claim) return;
    if ('unknown' in claim) continue;
    let reply: string;
    try { reply = 'recovered' in claim ? 'Mình chưa xử lý xong câu hỏi trước. Nhóm thử lại sau ít phút nhé.' : await process(claim.message, claim.history); }
    catch { reply = 'Mình đang gặp trục trặc khi xử lý câu hỏi này. Nhóm thử lại sau ít phút nhé.'; }
    const ready = await db.runTransaction(async tx => {
      const snap = await tx.get(ref), value = snap.data() as QueueDoc | undefined;
      if (!value?.running || value.running.id !== claim.message.id || value.running.owner !== owner
        || value.running.phase !== ('recovered' in claim ? 'sending' : 'processing')
        || value.queue[0]?.id !== claim.message.id || value.running.leaseUntil <= Date.now()) return false;
      tx.set(ref, { ...value, running: { ...value.running, phase: 'sending', leaseUntil: Date.now() + SEND_LEASE_MS }, updatedAt: Date.now() });
      return true;
    });
    if (!ready) continue;
    let receipt: GroupQueueReceipt;
    const geometryMarker = /^(?:\u0001artifact\n)?\[\[geometry:[A-Za-z0-9_-]{1,1400}\]\]\n/.exec(reply);
    const replyLimit = (requestedFileFormat(claim.message.question) || reply.startsWith('\u0001artifact:') ? 12000 : 3500) + (geometryMarker?.[0].length || 0);
    try { receipt = await send(claim.message, reply.slice(0, replyLimit)); } catch { receipt = 'unknown'; }
    await db.runTransaction(async tx => {
      const snap = await tx.get(ref), value = snap.data() as QueueDoc | undefined;
      if (!value?.running || value.running.id !== claim.message.id || value.running.owner !== owner
        || value.running.phase !== 'sending' || value.queue[0]?.id !== claim.message.id) return;
      const history = receipt === 'sent' && claim.message.kind !== 'private'
        ? [...cleanHistory(value.history, Date.now()), { question: claim.message.question, answer: redact(reply), at: Date.now() }].slice(-MAX_HISTORY)
        : cleanHistory(value.history, Date.now());
      if (receipt === 'unknown') {
        const { running: _running, ...remaining } = value;
        tx.set(ref, {
          ...remaining,
          queue: value.queue.slice(1),
          pending: value.queue.length > 1 || value.overflowHead !== undefined,
          unknown: [...(value.unknown ?? []), { message: claim.message, reply: redact(reply), at: Date.now() }].slice(-100),
          updatedAt: Date.now(),
        });
        return;
      }
      const { running: _running, ...remaining } = value;
      tx.set(ref, { ...remaining, queue: value.queue.slice(1), pending: value.queue.length > 1 || value.overflowHead !== undefined, history, updatedAt: Date.now() });
    });
  }
}
