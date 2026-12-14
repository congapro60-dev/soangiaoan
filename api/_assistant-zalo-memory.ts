/**
 * Trí nhớ dài hạn của nhóm Zalo (chủ máy 14/12: "bot nhớ được các ngữ cảnh"). Zalo chỉ chuyển cho bot tin có
 * @bot hoặc trả lời tin bot, nên bot nhớ: mọi link/file nó nhận + điều người dùng nhắn "@bot ghi nhớ …".
 * Lưu theo nhóm (assistantZaloGroupMemory), tìm lại bằng từ khoá không dấu. Thư mục Drive được phép chia sẻ
 * cho nhóm nằm ở assistantZaloGroupMeta.driveFolders.
 */
import crypto from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';

export type MemoryItem = { kind: 'link' | 'file' | 'note'; title: string; url?: string; text?: string; by: string; at: number };

const COLLECTION = 'assistantZaloGroupMemory';
const MAX_SCAN = 400;
const fold = (value: string): string => value.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();

export async function rememberGroupItem(db: Firestore, queueId: string, item: MemoryItem): Promise<void> {
  const key = item.url || `${item.kind}:${item.text || item.title}`;
  const id = crypto.createHash('sha256').update(`${queueId}:${key}`).digest('hex').slice(0, 40);
  await db.collection(COLLECTION).doc(id).set({
    queueId, kind: item.kind, title: item.title.slice(0, 200), url: item.url?.slice(0, 2048) ?? null,
    text: item.text?.slice(0, 1000) ?? null, by: item.by.slice(0, 80), at: item.at,
    search: fold(`${item.title} ${item.text ?? ''} ${item.url ?? ''}`).slice(0, 1500),
  }, { merge: true });
}

/** Điểm khớp đơn giản: số từ khoá (≥2 ký tự) có mặt; ưu tiên mục mới hơn khi bằng điểm. */
export const scoreMemory = (search: string, query: string): number => {
  const words = fold(query).split(/[^a-z0-9]+/).filter(w => w.length >= 2 && !STOP.has(w));
  if (!words.length) return 0;
  return words.filter(w => search.includes(w)).length / words.length;
};
const STOP = new Set(['tim', 'lai', 'link', 'cho', 'toi', 'minh', 'gui', 'cai', 'file', 'nao', 'cua', 'trong', 'nhom', 'bot', 'giup', 'voi', 'nhe', 'nha', 'la', 'va', 'o', 'de', 'tren']);

export async function searchGroupMemory(db: Firestore, queueId: string, query: string, limit = 5): Promise<Array<MemoryItem & { score: number }>> {
  const snap = await db.collection(COLLECTION).where('queueId', '==', queueId).limit(MAX_SCAN).get();
  return snap.docs.map(d => d.data() as any)
    .map(d => ({ kind: d.kind, title: d.title, url: d.url ?? undefined, text: d.text ?? undefined, by: d.by, at: Number(d.at) || 0, score: scoreMemory(String(d.search || ''), query) }))
    .filter(d => d.score >= 0.5)
    .sort((a, b) => b.score - a.score || b.at - a.at)
    .slice(0, limit);
}

export async function groupDriveFolders(db: Firestore, queueId: string): Promise<string[]> {
  const data = (await db.collection('assistantZaloGroupMeta').doc(queueId).get()).data();
  return Array.isArray(data?.driveFolders) ? data!.driveFolders.map(String).slice(0, 20) : [];
}

export async function allowGroupDriveFolder(db: Firestore, queueId: string, folderId: string): Promise<number> {
  const ref = db.collection('assistantZaloGroupMeta').doc(queueId);
  return db.runTransaction(async tx => {
    const current: string[] = Array.isArray((await tx.get(ref)).data()?.driveFolders) ? (await tx.get(ref)).data()!.driveFolders.map(String) : [];
    const next = [...new Set([...current, folderId])].slice(0, 20);
    tx.set(ref, { driveFolders: next }, { merge: true });
    return next.length;
  });
}

export const formatMemory = (items: Array<MemoryItem & { score: number }>): string => items.map((m, i) => {
  const when = new Date(m.at).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
  return `${i + 1}. ${m.title}${m.text && m.kind === 'note' ? `: ${m.text}` : ''}${m.url ? `\n${m.url}` : ''}\n   (${m.by} gửi ngày ${when})`;
}).join('\n');
