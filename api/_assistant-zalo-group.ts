import crypto from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { answerGroupQuestion, answerGroupWithDocument, splitGroupMood, PH_CHAT_MODEL, vilaoCaller, type GroupMood } from './_assistant-ph-hs-chat.js';
import { fetchPhotoBuffer, solveGroupImage } from './_assistant-ph-hs-image-solve.js';
import { attachmentFailureReply, readAttachment, type AttachmentRef } from './_assistant-zalo-attachment.js';
import { drainGroupQueue, enqueueGroupMessage, groupQueueId, isPrivateGroupQuestion, privateGroupReply, type GroupConversationTurn, type GroupQueueMessage, type GroupQueueReceipt } from './_assistant-zalo-group-queue.js';
import { sendSticker, sendTyping, splitZaloMessage } from './_assistant-zalo-send.js';

const groupBusyReply = 'Mình đang xử lý nhiều câu hỏi trong nhóm. Bạn gửi lại sau ít phút nhé!';
const aiBusyReply = 'Mình chưa xử lý được câu này vì dịch vụ AI đang bận. Bạn thử lại sau ít phút nhé!';
const ORIGIN = 'https://bot-api.zaloplatforms.com';

/* ---------------- Dòng trích câu hỏi ---------------- */

/**
 * Zalo Bot chưa có trả lời trích dẫn/tag thật (đã thử 7 kiểu tham số ngày 10/12, đều bị bỏ qua).
 * Thay bằng dòng đầu "↩️ Tên: câu hỏi" (tên đậm xanh, câu hỏi nghiêng) để nhóm biết bot trả lời ai, câu nào.
 */
export const buildQuoteHeader = (senderName: string, question: string, fallback: string): { text: string; styles: Array<{ start: number; len: number; st: string[] }> } => {
  const name = senderName.trim() || 'Bạn';
  const oneLine = question.replace(/\s+/g, ' ').trim() || fallback;
  const q = oneLine.length > 90 ? `${oneLine.slice(0, 89)}…` : oneLine;
  const lead = '↩️ ';
  const head = `${lead}${name}: `;
  return {
    text: `${head}${q}`,
    styles: [
      { start: lead.length, len: name.length, st: ['b', 'c_15a85f'] },
      { start: head.length, len: q.length, st: ['i', 'f_13'] },
    ],
  };
};

type Post = (body: Record<string, unknown>) => Promise<GroupQueueReceipt>;
const zaloPost = (token: string): Post => async body => {
  try {
    const response = await fetch(`${ORIGIN}/bot${encodeURIComponent(token)}/sendMessage`, {
      method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(15_000),
    });
    const result = await response.json().catch(() => null);
    if (response.ok && result?.ok === true) return 'sent';
    if (response.status >= 400 && response.status < 500 || response.ok && result?.ok === false) return 'rejected';
    return 'unknown';
  } catch { return 'unknown'; }
};

/** Gửi câu trả lời có dòng trích. Kết quả theo tin ĐẦU (tin chứa câu trả lời chính); phần dư gửi tiếp, lỗi phần dư không làm lặp tin đầu. */
export const sendQuotedReply = async (post: Post, chatId: string, message: GroupQueueMessage, body: string): Promise<GroupQueueReceipt> => {
  const fallback = message.kind === 'image' ? '[gửi ảnh]' : message.attachment ? `[gửi ${message.attachment.kind === 'link' ? 'link' : 'file'}: ${message.attachment.name || 'không tên'}]` : '[nhắc bot]';
  const header = buildQuoteHeader(message.senderName, message.question, fallback);
  const parts = splitZaloMessage(body, 1950 - header.text.length);
  const [first = '', ...rest] = parts;
  const receipt = await post({ chat_id: chatId, text: `${header.text}\n\n${first}`, text_styles: header.styles });
  if (receipt !== 'sent') return receipt;
  for (const part of rest) await post({ chat_id: chatId, text: part });
  return 'sent';
};

/* ---------------- Sticker ---------------- */

/** Bộ "Zapy Vui Vẻ" (stickers.zaloapp.com, miễn phí). Mỗi sticker tính 1 tin vào hạn mức tháng của bot. */
export const GROUP_STICKERS: Partial<Record<GroupMood, string>> = {
  chao: '6075a81795527c0c2543', // Xin chào
  khen: 'a96a6d08504db913e05c', // Được đó
  xong: '2b4aec28d16d3833617c', // Done
  cam_on: '2005fc67c122287c7133', // Cảm ơn nha
  de_tui: '6fb9b2db8f9e66c03f8f', // Để tui
  xin_anh: 'a09661f45cb1b5efeca0', // Xin ảnh đi
};
/** Tối đa 1 sticker / nhóm / 10 phút để không loãng nhóm và giữ hạn mức tin. */
export const STICKER_GAP_MS = 10 * 60_000;

const maybeSticker = async (db: Firestore, queueId: string, token: string, chatId: string, mood: GroupMood, now = Date.now()): Promise<void> => {
  const sticker = GROUP_STICKERS[mood];
  if (!sticker) return;
  // Tài liệu riêng: tài liệu hàng đợi bị ghi đè toàn bộ mỗi lần xếp câu mới, mốc sticker đặt ở đó sẽ mất.
  const ref = db.collection('assistantZaloGroupMeta').doc(queueId);
  const allowed = await db.runTransaction(async tx => {
    const last = Number((await tx.get(ref)).data()?.lastStickerAt || 0);
    if (now - last < STICKER_GAP_MS) return false;
    tx.set(ref, { lastStickerAt: now }, { merge: true });
    return true;
  }).catch(() => false);
  if (allowed) await sendSticker(token, chatId, sticker);
};

/* ---------------- Nhớ file/ảnh vừa gửi ---------------- */

const MEMORY_COLLECTION = 'assistantZaloGroupAttachments';
export const MEMORY_TTL_MS = 15 * 60_000;
type Memory = { kind: 'text'; title: string; text: string; truncated: boolean; at: number } | { kind: 'image'; title: string; photoUrl: string; at: number };

const memoryRef = (db: Firestore, queueId: string, senderId: string) =>
  db.collection(MEMORY_COLLECTION).doc(`${queueId}_${crypto.createHash('sha256').update(senderId).digest('hex').slice(0, 24)}`);

export const rememberAttachment = async (db: Firestore, queueId: string, senderId: string, memory: Memory): Promise<void> => {
  if (!senderId) return;
  await memoryRef(db, queueId, senderId).set({ ...memory, expiresAt: new Date(memory.at + MEMORY_TTL_MS) }).catch(() => undefined);
};

const recallAttachment = async (db: Firestore, queueId: string, senderId: string, now = Date.now()): Promise<Memory | null> => {
  if (!senderId) return null;
  const data = (await memoryRef(db, queueId, senderId).get().catch(() => null))?.data() as Memory | undefined;
  return data && now - Number(data.at) <= MEMORY_TTL_MS ? data : null;
};

/* ---------------- Trả lời ---------------- */

const chatCaller = (maxTokens: number) => {
  const key = String(process.env.PH_CHAT_VILAO_KEY || '').trim();
  return key ? vilaoCaller(key, PH_CHAT_MODEL, maxTokens) : null;
};

const answerImage = async (photoUrl: string, question: string, history: GroupConversationTurn[]) => {
  const image = await fetchPhotoBuffer(photoUrl);
  if (!image) return null;
  return solveGroupImage(image, question, history);
};

export const groupReplyFor = (db: Firestore, queueId: string) => async (message: GroupQueueMessage, history: GroupConversationTurn[]): Promise<string> => {
  if (message.kind === 'private' || isPrivateGroupQuestion(message.question)) return privateGroupReply;
  if (Date.now() - message.queuedAt > 60 * 60_000) return 'Câu hỏi trước đã chờ quá lâu. Bạn nhắn lại giúp mình nhé!';
  if (message.kind === 'image' && message.photoUrl) {
    await rememberAttachment(db, queueId, message.senderId, { kind: 'image', title: 'ảnh', photoUrl: message.photoUrl, at: Date.now() });
    const answer = await answerImage(message.photoUrl, message.question, history);
    return answer ?? 'Ảnh này mình chưa đọc được. Bạn gửi lại ảnh rõ hơn kèm @ mình nhé! 📸';
  }
  if (message.attachment) return answerAttachment(db, queueId, message, message.attachment, history);
  const recalled = await recallAttachment(db, queueId, message.senderId);
  if (recalled?.kind === 'image' && message.question) {
    const answer = await answerImage(recalled.photoUrl, message.question, history);
    if (answer) return answer;
  }
  if (!message.question) return 'Bạn muốn hỏi gì? Nhắn câu hỏi, gửi ảnh đề hoặc file kèm @ mình nhé!';
  const call = chatCaller(recalled?.kind === 'text' ? 3500 : 1600);
  if (!call) return aiBusyReply;
  const answer = recalled?.kind === 'text'
    ? await answerGroupWithDocument(call, message.question, recalled, history, AbortSignal.timeout(60_000))
    : await answerGroupQuestion(call, message.question, history, AbortSignal.timeout(35_000));
  return answer || aiBusyReply;
};

const answerAttachment = async (db: Firestore, queueId: string, message: GroupQueueMessage, ref: AttachmentRef, history: GroupConversationTurn[]): Promise<string> => {
  const read = await readAttachment(ref);
  if (!read.ok) return attachmentFailureReply(read);
  if (read.kind === 'image') {
    const answer = await solveGroupImage({ buffer: read.buffer, mimeType: read.mimeType }, message.question, history);
    return answer ?? aiBusyReply;
  }
  await rememberAttachment(db, queueId, message.senderId, { kind: 'text', title: read.title, text: read.text, truncated: read.truncated, at: Date.now() });
  const call = chatCaller(3500);
  if (!call) return aiBusyReply;
  return (await answerGroupWithDocument(call, message.question, read, history, AbortSignal.timeout(60_000))) || aiBusyReply;
};

/* ---------------- Hàng đợi ---------------- */

export async function enqueueAndDrainGroupMessage(db: Firestore, input: {
  token: string; botId: string; chatId: string; messageId: string; senderId: string; senderName: string;
  kind: 'text' | 'image'; question: string; photoUrl?: string; attachment?: AttachmentRef; now?: number;
}): Promise<'duplicate' | 'accepted' | 'full'> {
  const privateQuestion = isPrivateGroupQuestion(input.question);
  const queued = await enqueueGroupMessage(db, {
    botId: input.botId, chatId: input.chatId, messageId: input.messageId, senderId: input.senderId, senderName: input.senderName, sourceMessageId: input.messageId,
    kind: privateQuestion ? 'private' : input.kind, question: privateQuestion ? '' : input.question,
    ...(privateQuestion ? {} : input.photoUrl ? { photoUrl: input.photoUrl } : {}),
    ...(privateQuestion || !input.attachment ? {} : { attachment: input.attachment }), now: input.now,
  });
  if (queued.duplicate) {
    // A duplicate webhook can be the first request after a crashed worker. Let it attempt recovery.
    await drainQueue(db, queued.queueId, input.token);
    return 'duplicate';
  }
  if (!queued.accepted) return 'full';
  sendTyping(input.token, input.chatId);
  await drainQueue(db, queued.queueId, input.token);
  return 'accepted';
}

/**
 * File/ảnh/link gửi vào nhóm KHÔNG kèm @bot (nếu Zalo có chuyển sự kiện đó): không trả lời để khỏi làm phiền nhóm,
 * chỉ ghi nhớ 15 phút cho đúng người gửi; lần @bot kế tiếp của người đó sẽ dùng nội dung này.
 */
export async function rememberUnmentionedAttachment(db: Firestore, input: { botId: string; chatId: string; senderId: string; photoUrl?: string; attachment?: AttachmentRef }): Promise<void> {
  const queueId = groupQueueId(input.botId, input.chatId);
  if (input.photoUrl) { await rememberAttachment(db, queueId, input.senderId, { kind: 'image', title: 'ảnh', photoUrl: input.photoUrl, at: Date.now() }); return; }
  if (!input.attachment) return;
  const read = await readAttachment(input.attachment);
  if (read.ok && read.kind === 'text') await rememberAttachment(db, queueId, input.senderId, { kind: 'text', title: read.title, text: read.text, truncated: read.truncated, at: Date.now() });
}

const drainQueue = async (db: Firestore, queueId: string, token: string): Promise<void> => {
  const post = zaloPost(token);
  await drainGroupQueue(db, queueId, groupReplyFor(db, queueId), async (message, reply): Promise<GroupQueueReceipt> => {
    const { text, mood } = splitGroupMood(reply);
    const receipt = await sendQuotedReply(post, message.chatId, message, text);
    if (receipt === 'sent') await maybeSticker(db, queueId, token, message.chatId, mood).catch(() => undefined);
    return receipt;
  });
};

/** Existing 15-minute scheduler also recovers a worker that died between webhook calls. */
export async function drainPendingGroupQueues(db: Firestore, botId: string, token: string, limit = 10): Promise<number> {
  if (!botId || !token) return 0;
  const snapshot = await db.collection('assistantZaloGroupQueues').where('pending', '==', true).limit(limit).get();
  let processed = 0;
  for (const doc of snapshot.docs) {
    const value = doc.data() as { botId?: string; chatId?: string };
    if (value.botId !== botId || !value.chatId || doc.id !== groupQueueId(botId, value.chatId)) continue;
    await drainQueue(db, doc.id, token);
    processed++;
  }
  return processed;
}

export { groupBusyReply };
