import crypto from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import { sanitizeGroupDisplayName } from './_assistant-zalo-group-queue.js';

const TTL_MS = 15 * 60_000;
type Identity = { botId: string; chatId: string; senderId: string };
type Held = { messageId: string; senderName: string; question: string; claimedBy?: string; expiresAt: Date; seen: string[] };

const refFor = (db: Firestore, identity: Identity) => db.collection('assistantZaloGroupFollowups').doc(
  crypto.createHash('sha256').update(JSON.stringify([identity.botId, identity.chatId, identity.senderId])).digest('hex'),
);
const claimRefFor = (db: Firestore, identity: Identity, eventId: string) => db.collection('assistantZaloGroupFollowupClaims').doc(
  crypto.createHash('sha256').update(JSON.stringify([identity.botId, identity.chatId, identity.senderId, eventId])).digest('hex'),
);
// Keep this aligned with group queue redaction until its sanitizer is exported.
const redact = (value: string): string => value
  .replace(/^\u0001artifact\n/, '')
  .replace(/\[\[\s*[a-z_]+\s*\]\]/gi, '')
  .replace(/https?:\/\/\S+/gi, '[liên kết]')
  .replace(/\b(?:pin|mat\s*khau|ma\s*lien\s*ket)\s*[:#-]?\s*[A-Za-z0-9 -]{3,40}/gi, '[thông tin riêng]')
  .replace(/\b(?:0|84)\d{9,11}\b/g, '[số điện thoại]')
  .slice(0, 1000);
const expires = (value: Date): number | undefined => value instanceof Date ? value.getTime() : (value as unknown as { toMillis?: () => number })?.toMillis?.();

export function wantsLaterAttachment(question: string): boolean {
  const text = question.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  return /\b(cho|doi|sap|se)\b/.test(text) && /\b(anh|hinh|file|tep|tai lieu)\b/.test(text)
    && (/\b(gui|dinh kem|upload)\b/.test(text) || /\b(cho|doi)\s+(anh|hinh|file|tep|tai lieu)\b/.test(text));
}

export async function holdGroupQuestion(db: Firestore, input: Identity & { messageId: string; senderName: string; question: string; now?: number }): Promise<void> {
  const now = input.now ?? Date.now();
  const ref = refFor(db, input);
  await db.runTransaction(async tx => {
    const data = (await tx.get(ref)).data() as Held | undefined;
    if (data?.seen?.includes(input.messageId)) return;
    tx.set(ref, {
      messageId: input.messageId, senderName: sanitizeGroupDisplayName(input.senderName), question: redact(input.question),
      seen: [...(data?.seen ?? []), input.messageId].slice(-100), expiresAt: new Date(now + TTL_MS),
    });
  });
}

export async function takeGroupQuestion(db: Firestore, input: Identity & { eventId: string; now?: number }): Promise<{ senderName: string; question: string } | null> {
  const now = input.now ?? Date.now();
  const ref = refFor(db, input);
  const claimRef = claimRefFor(db, input, input.eventId);
  return db.runTransaction(async tx => {
    const claim = (await tx.get(claimRef)).data() as Held | undefined;
    const data = (await tx.get(ref)).data() as Held | undefined;
    if (claim) return (expires(claim.expiresAt) ?? 0) > now ? { senderName: claim.senderName, question: claim.question } : null;
    if (!data || (expires(data.expiresAt) ?? 0) <= now || data.claimedBy) return null;
    tx.update(ref, { claimedBy: input.eventId });
    tx.set(claimRef, { senderName: data.senderName, question: data.question, expiresAt: data.expiresAt });
    return { senderName: data.senderName, question: data.question };
  });
}
