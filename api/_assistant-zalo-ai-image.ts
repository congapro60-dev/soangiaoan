/**
 * Ảnh minh hoạ AI cho nhóm Zalo (chủ máy yêu cầu 11/12): "@bot tạo ảnh ...".
 * Dùng cùng cổng Vilao /images/generations với tính năng ảnh của web (model AI_IMAGE_MODEL, mặc định gpt-image-2).
 * Mỗi ảnh tốn tiền ví Vilao của chủ dự án nên có trần lượt mỗi nhóm mỗi ngày.
 * Hình Toán chính xác (hình học, đồ thị) KHÔNG đi đường này: bot tự dựng bằng bộ vẽ hình + KaTeX.
 */
import type { Firestore } from 'firebase-admin/firestore';

export const GROUP_AI_IMAGES_PER_DAY = 5;
const IMAGE_TIMEOUT_MS = 120_000;

const fold = (value: string): string => value.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();

/** "tạo/vẽ/làm ảnh, tranh, poster, minh hoạ..." — trừ hình Toán (đồ thị, hình học), các câu đó để bộ vẽ hình lo. */
export const requestedAiImage = (question: string): boolean => {
  const q = fold(question);
  if (/\b(?:do thi|bieu do|tam giac|tu giac|duong tron|hinh hoc|hinh chop|lang tru|hinh vuong|hinh chu nhat|parabol|truc toa do)\b/.test(q)) return false;
  if (/\b(?:cach|huong dan|lam sao|the nao)\b.{0,30}\b(?:tao|ve|lam)\b/.test(q)) return false;
  if (/\b(?:tao|ve|lam|thiet ke|sinh)\b.{0,30}\b(?:anh|hinh anh|buc anh|tranh|buc tranh|poster|minh hoa|logo|banner|hinh nen)\b/.test(q)) return true;
  // "cho tôi 1 bức ảnh/tấm tranh ...", "ảnh minh hoạ ..." (cách nói tự nhiên không có động từ "tạo").
  return /\bcho (?:toi|minh|em|tui|anh|chi|co|thay)\b.{0,12}\b(?:buc anh|tam anh|buc tranh|tam tranh|hinh anh|anh minh hoa|tranh)\b/.test(q)
    || /\b(?:anh|tranh|hinh) minh hoa\b/.test(q);
};

const dayKey = (now: number): string => new Date(now + 7 * 3_600_000).toISOString().slice(0, 10);

/** Giữ một lượt trong trần ngày (giờ Việt Nam). Trả false khi đã hết lượt. */
export const reserveGroupImage = async (db: Firestore, queueId: string, now = Date.now()): Promise<boolean> => {
  const ref = db.collection('assistantZaloGroupMeta').doc(queueId);
  const day = dayKey(now);
  return db.runTransaction(async tx => {
    const data = (await tx.get(ref)).data() as { aiImageDay?: string; aiImageCount?: number } | undefined;
    const count = data?.aiImageDay === day ? Number(data.aiImageCount || 0) : 0;
    if (count >= GROUP_AI_IMAGES_PER_DAY) return false;
    tx.set(ref, { aiImageDay: day, aiImageCount: count + 1 }, { merge: true });
    return true;
  });
};

/** Trả lại lượt đã giữ khi tạo ảnh hỏng (không tính lượt cho ảnh không ra). */
const releaseGroupImage = async (db: Firestore, queueId: string, now = Date.now()): Promise<void> => {
  const ref = db.collection('assistantZaloGroupMeta').doc(queueId);
  const day = dayKey(now);
  await db.runTransaction(async tx => {
    const data = (await tx.get(ref)).data() as { aiImageDay?: string; aiImageCount?: number } | undefined;
    if (data?.aiImageDay !== day || !data.aiImageCount) return;
    tx.set(ref, { aiImageCount: Number(data.aiImageCount) - 1 }, { merge: true });
  });
};

export const buildAiImagePrompt = (question: string): string => [
  'Create one clear, friendly illustration suitable for students and parents of a Vietnamese school class group.',
  'No violence, no adult content, no real people likeness, no brand logos. Avoid rendering text unless the request explicitly asks for a short title; if text is needed, write correct Vietnamese with diacritics.',
  `Request (Vietnamese): ${question.replace(/@\S+/g, '').trim().slice(0, 800)}`,
].join('\n');

type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;
export type GroupImageResult = { ok: true; bytes: Buffer } | { ok: false; reply: string };

export const generateGroupImage = async (db: Firestore, queueId: string, question: string, fetchImpl: FetchLike = fetch): Promise<GroupImageResult> => {
  const key = String(process.env.GRADING_VILAO_API_KEY || '').trim();
  if (!key) return { ok: false, reply: 'Tính năng tạo ảnh chưa được bật trên máy chủ. Bạn báo thầy cô giúp mình nhé!' };
  const reserved = await reserveGroupImage(db, queueId).catch(() => false);
  if (!reserved) return { ok: false, reply: `Hôm nay nhóm đã dùng hết ${GROUP_AI_IMAGES_PER_DAY} lượt tạo ảnh. Mai bạn thử lại nhé!` };
  const baseUrl = (process.env.GRADING_VILAO_BASE_URL?.trim() || 'https://api.vilao.ai/v1').replace(/\/+$/, '');
  const model = process.env.AI_IMAGE_MODEL?.trim() || 'gpt-image-2';
  try {
    const res = await fetchImpl(`${baseUrl}/images/generations`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt: buildAiImagePrompt(question), size: '1024x1024', n: 1 }),
      signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
    });
    if (!res.ok) {
      console.error('[zalo-ai-image] Vilao status', res.status);
      await releaseGroupImage(db, queueId).catch(() => undefined);
      return { ok: false, reply: res.status === 401 || res.status === 403
        ? 'Tính năng tạo ảnh chưa được bật quyền trên máy chủ. Mình đã ghi lại để thầy cô bật nhé!'
        : 'Mình chưa tạo được ảnh lúc này. Bạn thử lại sau ít phút nhé!' };
    }
    const data = await res.json().catch(() => null) as { data?: Array<{ b64_json?: unknown; url?: unknown }> } | null;
    const first = data?.data?.[0];
    let bytes: Buffer | null = null;
    if (typeof first?.b64_json === 'string' && first.b64_json) bytes = Buffer.from(first.b64_json, 'base64');
    else if (typeof first?.url === 'string' && /^https:\/\//.test(first.url)) {
      const img = await fetchImpl(first.url, { signal: AbortSignal.timeout(30_000), redirect: 'error' });
      if (img.ok) bytes = Buffer.from(await img.arrayBuffer());
    }
    console.log('[zalo-ai-image] generated', model, bytes ? bytes.length : 0);
    if (bytes?.length) return { ok: true, bytes };
    await releaseGroupImage(db, queueId).catch(() => undefined);
    return { ok: false, reply: 'Mình chưa tạo được ảnh lúc này. Bạn thử lại sau ít phút nhé!' };
  } catch (error) {
    console.error('[zalo-ai-image] failed:', error instanceof Error ? error.name : 'unknown');
    await releaseGroupImage(db, queueId).catch(() => undefined);
    return { ok: false, reply: 'Mình chưa tạo được ảnh lúc này. Bạn thử lại sau ít phút nhé!' };
  }
};
