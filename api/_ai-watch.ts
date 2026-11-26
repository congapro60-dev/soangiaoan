/**
 * CANH KHOÁ AI + GIÁ VILAO (chủ máy yêu cầu 26/11/2026 sau sự cố chấm bài lỗi hàng loạt).
 *
 * Mỗi giờ (GitHub Actions gọi `?transport=ai-watch`):
 * 1. Thử từng kênh AI chấm bài bằng một câu rất ngắn. Kênh hỏng vì việc CHỦ MÁY phải làm (Vilao đổi giá chờ xác nhận,
 *    Gemini hết tiền trả trước, ví Vilao hết tiền, khoá bị thu hồi) → nhắn Zalo cho chủ máy NGAY, kèm cách sửa.
 *    Lỗi tạm (quá tải, mạng) chỉ báo khi lặp 2 lần liên tiếp. Kênh hồi phục → báo đã ổn.
 * 2. Mỗi ngày một lần: đọc bảng giá công khai của Vilao (marketplace) cho đúng model đang dùng, so người bán hiện tại với
 *    người bán khác cùng model (đọc được ảnh, tỷ lệ thành công ≥95%, đủ lượt dùng). Rẻ hơn ≥15% → gợi ý đổi.
 *    KHÔNG tự đổi người bán: thêm model vào khoá là cài đặt tài khoản Vilao của chủ máy.
 *
 * Chi phí: thử Vilao tối đa 3 giờ/lần/kênh (kênh đang hỏng thì mỗi giờ để biết khi hồi phục) — khoảng 25đ/lượt thành công.
 * Gemini lỗi 402 không tính tiền. Không ghi khoá ra log hay tin nhắn.
 */
import crypto from 'node:crypto';

type Db = FirebaseFirestore.Firestore;
type Fetch = typeof fetch;

export type ProbeStatus = 'ok' | 'action' | 'transient';
export interface ProbeResult { id: string; label: string; status: ProbeStatus; detail: string; fix?: string }

interface Channel {
  id: string;
  label: string;
  kind: 'openai' | 'gemini';
  baseUrl: string;
  key: string;
  model: string;
  /** Khoảng thử tối thiểu khi đang ổn (ms). */
  everyMs: number;
}

const HOUR = 3_600_000;
const VILAO = 'https://api.vilao.ai/v1';
const ZALO_ORIGIN = 'https://bot-api.zaloplatforms.com';
const STATE_DOC = ['opsWatch', 'aiKeys'] as const;
const REALERT_MS = 6 * HOUR;

export const watchedChannels = (env: NodeJS.ProcessEnv = process.env): Channel[] => {
  const out: Channel[] = [];
  const grading = env.GRADING_VILAO_API_KEY?.trim();
  if (grading) {
    out.push({ id: 'vilao-main', label: `Vilao chấm bài (${env.GRADING_VILAO_MODEL?.trim() || 'spd/gemini-3.8-flash-high'})`, kind: 'openai', baseUrl: VILAO, key: grading, model: env.GRADING_VILAO_MODEL?.trim() || 'spd/gemini-3.8-flash-high', everyMs: 3 * HOUR });
    out.push({ id: 'vilao-deepseek', label: 'Vilao dự phòng (deepseek-v4.1-flash)', kind: 'openai', baseUrl: VILAO, key: grading, model: 'deepseek-v4.1-flash', everyMs: 6 * HOUR });
  }
  const gemini = env.GRADING_GEMINI_API_KEY?.trim() || env.GEMINI_API_KEY?.trim();
  if (gemini) out.push({ id: 'gemini', label: 'Gemini của dự án (gemini-3.8-flash)', kind: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', key: gemini, model: 'gemini-3.8-flash', everyMs: HOUR });
  const chat = env.PH_CHAT_VILAO_KEY?.trim();
  if (chat) out.push({ id: 'vilao-chat', label: 'Vilao hỏi đáp bot (cnt/glm-5.3-flash)', kind: 'openai', baseUrl: VILAO, key: chat, model: 'cnt/glm-5.3-flash', everyMs: 6 * HOUR });
  return out;
};

/** Phân loại lỗi của hãng thành việc chủ máy cần làm (action) hay lỗi tạm (transient). */
export const classifyFailure = (channel: Pick<Channel, 'kind' | 'model'>, httpStatus: number, body: string): Omit<ProbeResult, 'id' | 'label'> => {
  const b = body.slice(0, 600);
  const model = channel.model;
  if (/SUBSCRIPTION_PENDING_CONFIRMATION/i.test(b)) {
    return { status: 'action', detail: `Vilao đổi giá model ${model.replace(/^[a-z0-9]+\//i, '')}, đang chờ xác nhận.`, fix: 'Vào vilao.ai → API Keys → mở khoá đang dùng → bấm "Confirm all prices" (xem giá mới trước khi bấm).' };
  }
  if (channel.kind === 'gemini' && (httpStatus === 402 || /prepayment credits are depleted/i.test(b))) {
    return { status: 'action', detail: 'Gemini của dự án hết tiền trả trước.', fix: 'Nạp thêm ở https://ai.studio/projects (dự án của web).' };
  }
  if (httpStatus === 402 || /insufficient|balance|không đủ số dư|het tien/i.test(b)) {
    return { status: 'action', detail: 'Ví Vilao không đủ tiền.', fix: 'Nạp thêm tiền vào ví Vilao.' };
  }
  if (httpStatus === 401 || (httpStatus === 403 && !/subscribe/i.test(b))) {
    return { status: 'action', detail: `Khoá bị từ chối (${httpStatus}): có thể bị thu hồi hoặc hết hạn.`, fix: 'Kiểm tra khoá trên trang của hãng; tạo khoá mới thì báo Claude nạp lại vào máy chủ.' };
  }
  if (/MODEL_INACTIVE|does not exist|not_found/i.test(b) || httpStatus === 404) {
    return { status: 'action', detail: `Model ${model} ngừng hoặc không còn trong khoá.`, fix: 'Chọn người bán khác cho model này (xem gợi ý giá) hoặc báo Claude đổi model.' };
  }
  return { status: 'transient', detail: `Lỗi tạm thời (${httpStatus || 'mạng/quá giờ'}).` };
};

export const probeChannel = async (channel: Channel, fetchImpl: Fetch = fetch): Promise<ProbeResult> => {
  const base = { id: channel.id, label: channel.label };
  try {
    const res = channel.kind === 'gemini'
      ? await fetchImpl(`${channel.baseUrl}/models/${channel.model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': channel.key },
        body: JSON.stringify({ contents: [{ parts: [{ text: 'Trả lời đúng một số: 2+3=?' }] }], generationConfig: { maxOutputTokens: 300 } }),
        signal: AbortSignal.timeout(45_000),
      })
      : await fetchImpl(`${channel.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', Authorization: `Bearer ${channel.key}` },
        body: JSON.stringify({ model: channel.model, messages: [{ role: 'user', content: 'Trả lời đúng một số: 2+3=?' }], max_tokens: 300 }),
        signal: AbortSignal.timeout(45_000),
      });
    const body = await res.text().catch(() => '');
    if (res.ok) return { ...base, status: 'ok', detail: 'Chạy tốt.' };
    return { ...base, ...classifyFailure(channel, res.status, body) };
  } catch {
    return { ...base, status: 'transient', detail: 'Lỗi tạm thời (mạng/quá giờ).' };
  }
};

/* ---------------- Giá Vilao ---------------- */

export interface MarketOffer {
  provider_prefix: string;
  model_id: string;
  price_per_input_token?: number;
  price_per_output_token?: number;
  success_rate?: number;
  total_requests?: number;
  avg_latency_ms?: number;
  last_test_status?: string;
  options?: { supports_vision?: boolean };
}

/** Giá quy đổi so sánh: bài chấm ra chữ nhiều, nên tính 1 phần vào + 1 phần ra (đồng / 1 triệu token). */
const priceIndex = (o: MarketOffer): number | null =>
  typeof o.price_per_input_token === 'number' && typeof o.price_per_output_token === 'number' ? o.price_per_input_token + o.price_per_output_token : null;

export const isReliable = (o: MarketOffer, needVision: boolean): boolean =>
  (o.success_rate ?? 0) >= 95 && (o.total_requests ?? 0) >= 10_000 && o.last_test_status !== 'failed' && (!needVision || o.options?.supports_vision === true);

export interface PriceAdvice { model: string; current: string; currentPrice: number | null; currentSuccess: number | null; better?: { seller: string; price: number; success: number; latencyS: number } }

/** So người bán hiện tại (`prefix/model`) với người bán khác cùng model trên marketplace. */
export const adviseSeller = (currentFull: string, offers: MarketOffer[], needVision = true): PriceAdvice => {
  const [prefix, ...rest] = currentFull.split('/');
  const model = rest.length ? rest.join('/') : prefix;
  const same = offers.filter(o => o.model_id === model);
  const current = rest.length ? same.find(o => o.provider_prefix === prefix) : undefined;
  const currentPrice = current ? priceIndex(current) : null;
  const advice: PriceAdvice = { model, current: currentFull, currentPrice, currentSuccess: current?.success_rate ?? null };
  const candidates = same
    .filter(o => o.provider_prefix !== prefix && isReliable(o, needVision))
    .map(o => ({ o, price: priceIndex(o) }))
    .filter((x): x is { o: MarketOffer; price: number } => x.price !== null)
    .sort((a, b) => a.price - b.price);
  const best = candidates[0];
  if (!best) return advice;
  const currentBad = (current?.success_rate ?? 100) < 90;
  if (currentBad || (currentPrice !== null && best.price <= currentPrice * 0.85)) {
    advice.better = { seller: `${best.o.provider_prefix}/${model}`, price: best.price, success: Math.round((best.o.success_rate ?? 0) * 10) / 10, latencyS: Math.round((best.o.avg_latency_ms ?? 0) / 1000) };
  }
  return advice;
};

export const fetchMarket = async (model: string, fetchImpl: Fetch = fetch): Promise<MarketOffer[]> => {
  const res = await fetchImpl(`https://vilao.ai/api/v1/llm/marketplace/models?page=1&limit=50&type=text&search=${encodeURIComponent(model)}`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`marketplace ${res.status}`);
  const body = await res.json() as { data?: MarketOffer[] };
  return Array.isArray(body.data) ? body.data : [];
};

/* ---------------- Tin nhắn ---------------- */

export const composeAlert = (problems: ProbeResult[], recovered: ProbeResult[], advice: PriceAdvice[]): string => {
  const lines: string[] = [];
  if (problems.length) {
    lines.push('⚠️ KÊNH AI CHẤM BÀI CẦN THẦY XỬ LÝ');
    for (const p of problems) lines.push(`• ${p.label}: ${p.detail}${p.fix ? `\n  → ${p.fix}` : ''}`);
    lines.push('Trong lúc chờ, máy tự chuyển sang kênh còn chạy (nếu có).');
  }
  if (recovered.length) {
    if (lines.length) lines.push('');
    lines.push(`✅ Đã chạy lại: ${recovered.map(r => r.label).join('; ')}.`);
  }
  const better = advice.filter(a => a.better);
  if (better.length) {
    if (lines.length) lines.push('');
    lines.push('💡 GIÁ VILAO — có người bán rẻ hơn cùng model');
    for (const a of better) {
      const b = a.better!;
      lines.push(`• ${a.model}: đang dùng ${a.current} (${a.currentPrice ?? '?'}đ/1M vào+ra, ${a.currentSuccess ?? '?'}% thành công) → ${b.seller} (${b.price}đ, ${b.success}% thành công, ~${b.latencyS}s). Muốn đổi thì báo Claude.`);
    }
  }
  return lines.join('\n');
};

const sendZalo = async (token: string, chatId: string, message: string, fetchImpl: Fetch): Promise<boolean> => {
  try {
    const res = await fetchImpl(`${ZALO_ORIGIN}/bot${encodeURIComponent(token)}/sendMessage`, { method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chatId, text: message.slice(0, 1900) }) });
    return res.ok;
  } catch { return false; }
};

/** Mã Zalo của chủ máy: liên kết bot đang hoạt động của tài khoản OPS_ALERT_FIREBASE_UID. */
const ownerChatIds = async (db: Db, env: NodeJS.ProcessEnv): Promise<string[]> => {
  const uid = env.OPS_ALERT_FIREBASE_UID?.trim();
  if (!uid) return [];
  const snap = await db.collection('channelLinks').where('firebaseUid', '==', uid).where('channel', '==', 'zalo_bot').where('active', '==', true).get();
  return [...new Set(snap.docs.map(d => String((d.data() as Record<string, unknown>).channelChatId || (d.data() as Record<string, unknown>).channelUserId || '')).filter(Boolean))];
};

interface ChannelState { status: ProbeStatus; detail: string; at: number; fails: number; alertedAt?: number }
interface WatchState { channels?: Record<string, ChannelState>; marketDay?: string; marketAdvice?: PriceAdvice[]; lastAlertHash?: string; lastAlertAt?: number }

const vnDay = (now: number) => new Date(now + 7 * HOUR).toISOString().slice(0, 10);

export async function runAiWatch(db: Db, options: { now?: number; env?: NodeJS.ProcessEnv; fetchImpl?: Fetch; force?: boolean } = {}) {
  const now = options.now ?? Date.now();
  const env = options.env ?? process.env;
  const fetchImpl = options.fetchImpl ?? fetch;
  const ref = db.collection(STATE_DOC[0]).doc(STATE_DOC[1]);
  const state = ((await ref.get()).data() as WatchState | undefined) ?? {};
  const prev = state.channels ?? {};
  const next: Record<string, ChannelState> = { ...prev };
  const results: ProbeResult[] = [];

  for (const channel of watchedChannels(env)) {
    const before = prev[channel.id];
    const due = options.force || !before || before.status !== 'ok' || now - before.at >= channel.everyMs;
    if (!due) continue;
    const r = await probeChannel(channel, fetchImpl);
    results.push(r);
    next[channel.id] = { status: r.status, detail: r.detail, at: now, fails: r.status === 'ok' ? 0 : (before?.fails ?? 0) + 1, ...(before?.alertedAt ? { alertedAt: before.alertedAt } : {}) };
  }

  // Cần báo: việc chủ máy phải làm (ngay), hoặc lỗi tạm lặp ≥2 lần. Báo lại mỗi 6 giờ nếu vẫn hỏng.
  const problems = results.filter(r => {
    const s = next[r.id];
    const worth = r.status === 'action' || (r.status === 'transient' && s.fails >= 2);
    return worth && (!s.alertedAt || now - s.alertedAt >= REALERT_MS || prev[r.id]?.status === 'ok');
  });
  const recovered = results.filter(r => r.status === 'ok' && prev[r.id] && prev[r.id].status !== 'ok' && prev[r.id].alertedAt);

  // Giá: mỗi ngày một lần (giờ Việt Nam).
  let advice: PriceAdvice[] = [];
  const today = vnDay(now);
  if (options.force || state.marketDay !== today) {
    const tracked = [env.GRADING_VILAO_MODEL?.trim() || 'spd/gemini-3.8-flash-high'];
    for (const full of tracked) {
      try { advice.push(adviseSeller(full, await fetchMarket(full.split('/').pop() || full, fetchImpl), true)); } catch { /* bảng giá lỗi: thử lại hôm sau */ }
    }
  }

  const message = composeAlert(problems, recovered, advice);
  let sent = 0;
  if (message) {
    const token = env.ZALO_BOT_TOKEN?.trim();
    const chats = token ? await ownerChatIds(db, env) : [];
    for (const chat of chats) if (await sendZalo(token!, chat, message, fetchImpl)) sent += 1;
  }
  // Chỉ coi là "đã báo" khi tin tới được chủ máy — gửi hỏng thì giờ sau báo lại.
  if (sent > 0) {
    for (const r of problems) next[r.id].alertedAt = now;
    for (const r of recovered) delete next[r.id].alertedAt;
  }
  const hash = message ? crypto.createHash('sha256').update(message).digest('hex').slice(0, 16) : state.lastAlertHash;
  await ref.set({
    channels: next,
    ...(advice.length && (sent > 0 || !advice.some(a => a.better)) ? { marketDay: today, marketAdvice: advice } : {}),
    ...(message ? { lastAlertHash: hash, lastAlertAt: now } : {}),
    updatedAt: now,
  }, { merge: true });
  return { probed: results.map(r => ({ id: r.id, status: r.status })), problems: problems.length, recovered: recovered.length, advice: advice.map(a => ({ model: a.model, better: a.better?.seller ?? null })), sent };
}
