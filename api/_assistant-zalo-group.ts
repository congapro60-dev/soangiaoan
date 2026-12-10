import type { Firestore } from 'firebase-admin/firestore';
import { answerGroupQuestion } from './_assistant-ph-hs-chat.js';
import { fetchPhotoBuffer, solveGroupImage } from './_assistant-ph-hs-image-solve.js';
import { drainGroupQueue, enqueueGroupMessage, groupQueueId, isPrivateGroupQuestion, privateGroupReply, type GroupConversationTurn, type GroupQueueMessage, type GroupQueueReceipt } from './_assistant-zalo-group-queue.js';
import { PH_CHAT_MODEL, vilaoCaller } from './_assistant-ph-hs-chat.js';
import { sendTyping } from './_assistant-zalo-send.js';
import { zaloDeadlineSender } from './_assistant-deadline-notify.js';

const groupBusyReply = 'Mình đang xử lý nhiều câu hỏi trong nhóm. Bạn gửi lại sau ít phút nhé!';
const aiBusyReply = 'Mình chưa xử lý được câu này vì dịch vụ AI đang bận. Bạn thử lại sau ít phút nhé!';

const senderPrefix = (name: string, reply: string) => name && !reply.startsWith(`@${name}`) ? `@${name} ${reply}` : reply;

async function groupReply(message: GroupQueueMessage, history: GroupConversationTurn[]): Promise<string> {
  if (message.kind === 'private' || isPrivateGroupQuestion(message.question)) return senderPrefix(message.senderName, privateGroupReply);
  if (Date.now() - message.queuedAt > 60 * 60_000) return senderPrefix(message.senderName, 'Câu hỏi trước đã chờ quá lâu. Bạn nhắn lại giúp mình nhé!');
  if (message.kind === 'image') {
    const image = message.photoUrl ? await fetchPhotoBuffer(message.photoUrl) : null;
    if (!image) return senderPrefix(message.senderName, 'Ảnh này mình chưa đọc được. Nhóm gửi lại ảnh rõ hơn nhé! 📸');
    const answer = await solveGroupImage(image, message.question, history);
    return senderPrefix(message.senderName, answer || aiBusyReply);
  }
  if (!message.question) return senderPrefix(message.senderName, 'Bạn muốn hỏi gì? Nhắn câu hỏi hoặc gửi ảnh đề kèm @ mình nhé!');
  const key = String(process.env.PH_CHAT_VILAO_KEY || '').trim();
  if (!key) return senderPrefix(message.senderName, aiBusyReply);
  const answer = await answerGroupQuestion(vilaoCaller(key, PH_CHAT_MODEL, 1600), message.question, history, AbortSignal.timeout(35_000));
  return senderPrefix(message.senderName, answer || aiBusyReply);
}

export async function enqueueAndDrainGroupMessage(db: Firestore, input: {
  token: string; botId: string; chatId: string; messageId: string; senderId: string; senderName: string;
  kind: 'text' | 'image'; question: string; photoUrl?: string; now?: number;
}): Promise<'duplicate' | 'accepted' | 'full'> {
  const privateQuestion = isPrivateGroupQuestion(input.question);
  const queued = await enqueueGroupMessage(db, {
    botId: input.botId, chatId: input.chatId, messageId: input.messageId, senderId: input.senderId, senderName: input.senderName, sourceMessageId: input.messageId,
    kind: privateQuestion ? 'private' : input.kind, question: privateQuestion ? '' : input.question,
    ...(privateQuestion ? {} : input.photoUrl ? { photoUrl: input.photoUrl } : {}), now: input.now,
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

const drainQueue = async (db: Firestore, queueId: string, token: string): Promise<void> => {
  await drainGroupQueue(db, queueId, groupReply, async (message, reply): Promise<GroupQueueReceipt> => {
    const result = await zaloDeadlineSender(token)(message.chatId, reply);
    return result.state;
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
