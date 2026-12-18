/**
 * CANH KHOÁ AI + GIÁ VILAO (chủ máy yêu cầu 26/11/2026 sau sự cố chấm bài lỗi hàng loạt).
 *
 * Mỗi giờ (GitHub Actions gọi `?transport=ai-watch`):
 * 1. Thử từng kênh AI chấm bài bằng một câu rất ngắn. Kênh hỏng vì việc CHỦ MÁY phải làm (Vilao đổi giá chờ xác nhận,
 *    Gemini hết tiền trả trước, ví Vilao hết tiền, khoá bị thu hồi) → nhắn Zalo cho chủ máy NGAY, kèm cách sửa.
 *    Lỗi tạm (quá tải, mạng) chỉ báo khi lặp 2 lần liên tiếp. Kênh hồi phục → báo đã chạy lại.
 * 2. Mỗi sáng (từ 07:00 giờ Việt Nam, một lần mỗi ngày): gửi TÓM TẮT gồm số dư ví Vilao (ước tính) và gợi ý giá.
 *    Gợi ý chỉ khi có người bán cùng model rẻ hơn ≥15%, thành công ≥95%, đọc được ảnh. KHÔNG tự đổi người bán.
 *
 * Số dư ví: Vilao chỉ cho xem khi đăng nhập trang web (khoá API không đọc được), nên chủ máy nhập số dư gần nhất qua
 * `?transport=ai-watch&balance=<đồng>`; tin sáng cộng thêm số lượt Vilao ghi nhận sau đó (ước tính, không phải số dư thật).
 * Chi phí: ~1 lượt thử rất nhỏ mỗi kênh mỗi giờ + 1 lần đọc bảng giá mỗi sáng. Không ghi khoá ra log hay tin nhắn.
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
/** Chi phí/giá đọc từ bảng công khai: đ trên 1 triệu token. Gợi ý khi rẻ hơn ngưỡng này. */
export const CHEAPER_BY = 0.15;
export const MIN_SUCCESS = 95;
/** Điểm kiểm định thật/giả của Vilao (last_test_score): 100 thật, 45 đáng ngờ, 10 giả, trống = chưa kiểm. Chỉ gợi ý người bán ≥60. */
export const MIN_AUTHENTICITY = 60;
export const ADVICE_MEMBERS_DEFAULT = ['jpt/gpt-6-luna'];
/** Kênh chỉ là dự phòng: hỏng thì nhắc một dòng trong tin sáng, chỉ nhắn ngay khi kênh chính cũng hỏng (chủ máy duyệt 04/12). */
const BACKUP_CHANNELS = new Set(['vilao-deepseek', 'gemini']);
const BALANCE_FRESH_MS = 72 * HOUR;
/** Trùng LESSON_DEFAULT_MODEL trong _assistant-zalo-lesson.ts (không import để khỏi kéo cả bộ soạn giáo án). */
const LESSON_MODEL_DEFAULT = 'occ/claude-sonnet-5-5';
/**
 * Model bot đang thực dùng, lấy từ cấu hình chạy thật (18/12: danh sách viết cứng jpt/gpt-6-luna làm tin sáng so giá
 * model cũ sau khi chấm bài đã đổi sang gpt-6.2-astra). ADVICE_MEMBERS (cách nhau ';') ghi đè nếu cần.
 */
export const adviceMembers = (env: NodeJS.ProcessEnv = process.env): Array<{ model: string; role: string }> => {
  const raw = env.ADVICE_MEMBERS?.trim();
  if (raw) return [...new Set(raw.split(/[;,]/).map(m => m.trim()).filter(Boolean))].map(model => ({ model, role: 'theo dõi' }));
  const split = (value?: string) => String(value || '').split(/[;,]/).map(m => m.trim()).filter(m => m.includes('/'));
  const list = [
    ...split(env.GRADING_VILAO_MODEL || ADVICE_MEMBERS_DEFAULT[0]).map(model => ({ model, role: 'chấm bài (chính)' })),
    ...split(env.GRADING_VILAO_BACKUP_MODELS).map(model => ({ model, role: 'chấm bài (dự phòng)' })),
    ...split(env.LESSON_VILAO_MODEL || LESSON_MODEL_DEFAULT).map(model => ({ model, role: 'soạn đề, giáo án' })),
  ];
  return list.filter((item, index) => list.findIndex(other => other.model === item.model) === index);
};

export const watchedChannels = (env: NodeJS.ProcessEnv = process.env): Channel[] => {
  const out: Channel[] = [];
  const grading = env.GRADING_VILAO_API_KEY?.trim();
  if (grading) {
    out.push({ id: 'vilao-main', label: `Vilao chấm bài (${env.GRADING_VILAO_MODEL?.trim() || 'bfly/gemini-3.8-flash'})`, kind: 'openai', baseUrl: VILAO, key: grading, model: env.GRADING_VILAO_MODEL?.trim() || 'bfly/gemini-3.8-flash', everyMs: 3 * HOUR });
    out.push({ id: 'vilao-deepseek', label: 'Vilao dự phòng (deepseek-v4.1-flash)', kind: 'openai', baseUrl: VILAO, key: grading, model: 'deepseek-v4.1-flash', everyMs: 6 * HOUR });
  }
  const gemini = env.GRADING_GEMINI_API_KEY?.trim() || env.GEMINI_API_KEY?.trim();
  if (gemini) out.push({ id: 'gemini', label: 'Gemini của dự án (gemini-3.8-flash)', kind: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', key: gemini, model: 'gemini-3.8-flash', everyMs: HOUR });
  const chat = env.PH_CHAT_VILAO_KEY?.trim();
  if (chat) out.push({ id: 'vilao-chat', label: 'Vilao hỏi đáp bot (deepseek-v4.1-flash)', kind: 'openai', baseUrl: VILAO, key: chat, model: 'deepseek-v4.1-flash', everyMs: 6 * HOUR });
  return out;
};

/** Phân loại lỗi của hãng thành việc chủ máy cần làm (action) hay lỗi tạm (transient). */
export const classifyFailure = (channel: Pick<Channel, 'kind' | 'model'>, httpStatus: number, body: string): Omit<ProbeResult, 'id' | 'label'> => {
  const b = body.slice(0, 600);
  const model = channel.model;
  if (/SUBSCRIPTION_PENDING_CONFIRMATION/i.test(b)) {
    return { status: 'action', detail: `Vilao đổi giá model ${model}, đang chờ xác nhận.`, fix: 'Vào vilao.ai → API Keys → mở khoá đang dùng → bấm "Confirm all prices" (xem giá mới trước khi bấm).' };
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
  last_test_score?: number;
  options?: { supports_vision?: boolean };
}

/** Giá quy đổi so sánh: bài chấm ra chữ nhiều, nên cộng giá 1 triệu token vào + 1 triệu token ra (đồng). */
export const priceIndex = (o: MarketOffer): number | null =>
  typeof o.price_per_input_token === 'number' && typeof o.price_per_output_token === 'number' ? o.price_per_input_token + o.price_per_output_token : null;

export const isReliable = (o: MarketOffer, needVision: boolean): boolean =>
  (o.success_rate ?? 0) >= MIN_SUCCESS && (o.total_requests ?? 0) >= 10_000 && o.last_test_status !== 'failed' && (!needVision || o.options?.supports_vision === true)
  && (o.last_test_score ?? 0) >= MIN_AUTHENTICITY;

export interface PriceAdvice {
  model: string;
  current: string;
  currentPrice: number | null;
  currentSuccess: number | null;
  /** Điểm kiểm thử của Vilao (0–100) — chất lượng; null nếu chưa có. */
  currentScore: number | null;
  /** Vai trò trong bot (chấm bài chính/dự phòng, soạn đề) để tin sáng nói đúng model nào dùng vào việc gì. */
  role?: string;
  better?: { seller: string; price: number; success: number; latencyS: number; savingPct: number; score: number | null };
}

/** So người bán hiện tại (`prefix/model`) với người bán khác cùng model. Chỉ gợi ý khi rẻ hơn ≥15% và đạt chuẩn. */
export const adviseSeller = (currentFull: string, offers: MarketOffer[], needVision = true): PriceAdvice => {
  const [prefix, ...rest] = currentFull.split('/');
  const model = rest.length ? rest.join('/') : prefix;
  const same = offers.filter(o => o.model_id === model);
  const current = rest.length ? same.find(o => o.provider_prefix === prefix) : undefined;
  const currentPrice = current ? priceIndex(current) : null;
  const advice: PriceAdvice = { model, current: currentFull, currentPrice, currentSuccess: current?.success_rate ?? null, currentScore: current?.last_test_score ?? null };
  if (currentPrice === null) return advice;
  const best = same
    .filter(o => o.provider_prefix !== prefix && isReliable(o, needVision))
    .map(o => ({ o, price: priceIndex(o) }))
    .filter((x): x is { o: MarketOffer; price: number } => x.price !== null && x.price <= currentPrice * (1 - CHEAPER_BY))
    .sort((a, b) => a.price - b.price)[0];
  if (best) {
    advice.better = {
      seller: `${best.o.provider_prefix}/${model}`,
      price: best.price,
      success: Math.round((best.o.success_rate ?? 0) * 10) / 10,
      latencyS: Math.round((best.o.avg_latency_ms ?? 0) / 1000),
      savingPct: Math.round((1 - best.price / currentPrice) * 100),
      score: best.o.last_test_score ?? null,
    };
  }
  return advice;
};

export const fetchMarket = async (model: string, fetchImpl: Fetch = fetch): Promise<MarketOffer[]> => {
  const res = await fetchImpl(`https://vilao.ai/api/v1/llm/marketplace/models?page=1&limit=50&type=text&search=${encodeURIComponent(model)}`, { headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`marketplace ${res.status}`);
  const body = await res.json() as { data?: MarketOffer[] };
  return Array.isArray(body.data) ? body.data : [];
};

/* ---------------- Tin nhắn ---------------- */

const vnDay = (now: number) => new Date(now + 7 * HOUR).toISOString().slice(0, 10);
const vnHour = (now: number) => new Date(now + 7 * HOUR).getUTCHours();
const vnTime = (ms: number) => new Date(ms + 7 * HOUR).toISOString().slice(11, 16);
const vnDate = (ms: number) => { const [y, m, d] = new Date(ms + 7 * HOUR).toISOString().slice(0, 10).split('-'); return `${d}/${m}/${y}`; };
const fmtVnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}₫`;

/** Tin cảnh báo khi có việc chủ máy phải làm, hoặc kênh vừa chạy lại. */
export const composeAlert = (problems: ProbeResult[], recovered: ProbeResult[]): string => {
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
  return lines.join('\n');
};

export interface DigestInput {
  now: number;
  balance: { vnd: number; at: string } | null;
  /** Số lượt Vilao ghi nhận sau thời điểm số dư được nhập; null nếu không đếm được. */
  callsSince: number | null;
  advice: PriceAdvice[];
  /** Kênh dự phòng đang hỏng, mỗi kênh một dòng. */
  backupIssues?: string[];
}

/**
 * Tin tóm tắt buổi sáng, chỉ gồm việc mới (chủ máy 17/12: "sao vẫn gửi tin kiểu cũ"): số dư ví khi thầy vừa nhập
 * (≤72 giờ), kênh dự phòng hỏng, người bán rẻ hơn đạt chuẩn. Không có gì thì trả '' và không gửi.
 */
export const composeDigest = (input: DigestInput): string => {
  const lines: string[] = [];
  if (input.balance && input.now - Date.parse(input.balance.at) <= BALANCE_FRESH_MS) {
    const at = input.balance.at;
    const when = `${vnTime(Date.parse(at))} ${vnDate(Date.parse(at))}`;
    lines.push(`💳 Ví Vilao: thầy xem lần cuối ${fmtVnd(input.balance.vnd)} lúc ${when}.${input.callsSince !== null ? ` Từ đó máy ghi nhận ${input.callsSince} lượt Vilao (ước tính, chưa trừ chi phí thật).` : ''}`);
  }
  for (const issue of input.backupIssues ?? []) lines.push(`⚠️ Kênh dự phòng: ${issue}`);
  for (const a of input.advice) {
    if (!a.better) continue;
    const b = a.better;
    const now = [a.currentPrice !== null ? fmtVnd(a.currentPrice) : null, a.currentSuccess !== null ? `thành công ${Math.round(a.currentSuccess)}%` : null].filter(Boolean).join(', ');
    lines.push(`💡 ${a.role ? a.role[0].toUpperCase() + a.role.slice(1) : 'Chấm bài'} đang dùng ${a.current}${now ? ` (${now}, vào+ra 1 triệu token)` : ''}. ${b.seller} rẻ hơn ${b.savingPct}% (${fmtVnd(b.price)}), thành công ${b.success}%${b.score !== null ? `, điểm kiểm thử ${Math.round(b.score)}` : ''}, khoảng ${b.latencyS}s/bài. Muốn đổi thì báo Claude.`);
  }
  return lines.length ? [`☀️ Tóm tắt sáng ${vnDate(input.now)}`, ...lines].join('\n') : '';
};

/** Nội dung tin sáng bỏ dòng ngày, để biết hôm nay có gì khác hôm trước không. */
export const digestNewsKey = (text: string): string => text ? crypto.createHash('sha256').update(text.split('\n').slice(1).join('\n')).digest('hex').slice(0, 16) : '';
const DIGEST_REPEAT_MS = 7 * 24 * HOUR;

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

/** Đếm lượt Vilao ghi nhận từ `since` (ISO). Lỗi/không đếm được → null (tin sáng vẫn gửi, chỉ bỏ dòng đếm). */
const vilaoCallsSince = async (db: Db, since: string): Promise<number | null> => {
  try {
    // Chỉ lọc theo một trường (chỉ mục tự động); lọc nhà cung cấp trong code để khỏi cần chỉ mục ghép.
    const snap = await db.collection('aiUsage').where('at', '>=', since).limit(20_000).get();
    return snap.docs.filter(d => (d.data() as { provider?: string }).provider === 'vilao').length;
  } catch { return null; }
};

interface ChannelState { status: ProbeStatus; detail: string; at: number; fails: number; alertedAt?: number }
interface WatchState { channels?: Record<string, ChannelState>; digestDay?: string; vilaoBalance?: { vnd: number; at: string }; lastAlertHash?: string; lastAlertAt?: number; lastDigestKey?: string; lastDigestAt?: number }

export async function runAiWatch(db: Db, options: { now?: number; env?: NodeJS.ProcessEnv; fetchImpl?: Fetch; force?: boolean; digest?: boolean; setBalance?: number; setBalanceAt?: number } = {}) {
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
    if (BACKUP_CHANNELS.has(r.id) && (!next['vilao-main'] || next['vilao-main'].status === 'ok')) return false;
    const worth = r.status === 'action' || (r.status === 'transient' && s.fails >= 2);
    return worth && (!s.alertedAt || now - s.alertedAt >= REALERT_MS || prev[r.id]?.status === 'ok');
  });
  const recovered = results.filter(r => r.status === 'ok' && prev[r.id] && prev[r.id].status !== 'ok' && prev[r.id].alertedAt);
  const alertText = composeAlert(problems, recovered);
  let sent = 0;
  const token = env.ZALO_BOT_TOKEN?.trim();
  const chats = token ? await ownerChatIds(db, env) : [];
  if (alertText) {
    for (const chat of chats) if (await sendZalo(token!, chat, alertText, fetchImpl)) sent += 1;
  }
  // Chỉ coi là "đã báo" khi tin tới được chủ máy — gửi hỏng thì giờ sau báo lại.
  if (sent > 0) {
    for (const r of problems) next[r.id].alertedAt = now;
    for (const r of recovered) delete next[r.id].alertedAt;
  }

  // Số dư do chủ máy nhập (Vilao không cho khoá API đọc số dư).
  let vilaoBalance = state.vilaoBalance;
  if (options.setBalance !== undefined && Number.isFinite(options.setBalance)) {
    vilaoBalance = { vnd: options.setBalance, at: new Date(options.setBalanceAt ?? now).toISOString() };
  }

  // Tin sáng: từ 07:00 giờ Việt Nam, một lần mỗi ngày (nếu gửi hỏng thì giờ sau thử lại).
  const today = vnDay(now);
  let digestSent = 0;
  let digestText = '';
  let digestSkipped = false;
  const digestDue = options.digest || (vnHour(now) >= 7 && state.digestDay !== today);
  if (digestDue) {
    const advice: PriceAdvice[] = [];
    try {
      // Combo tự đặt tên (vd smartplan-grade) không có trên bảng giá, nên so từng thành viên thật của combo.
      // Mỗi thành viên của combo có giá riêng: so từng thành viên với các người bán cùng model.
      for (const member of adviceMembers(env)) {
        const offers = await fetchMarket(member.model.split('/').pop() || member.model, fetchImpl);
        advice.push({ ...adviseSeller(member.model, offers, true), role: member.role });
      }
    } catch { /* bảng giá lỗi: tin sáng vẫn gửi, ghi rõ không đọc được */ }
    const callsSince = vilaoBalance ? await vilaoCallsSince(db, vilaoBalance.at) : null;
    const backupIssues = watchedChannels(env).filter(c => BACKUP_CHANNELS.has(c.id) && next[c.id] && next[c.id].status !== 'ok').map(c => `${c.label}: ${next[c.id].detail}`);
    digestText = composeDigest({ now, backupIssues, balance: vilaoBalance ?? null, callsSince, advice });
    // Giống hệt tin đã gửi thì im (tối đa nhắc lại sau 7 ngày); không có gì mới thì không gửi.
    const unchanged = digestNewsKey(digestText) === state.lastDigestKey && now - (state.lastDigestAt ?? 0) < DIGEST_REPEAT_MS;
    if (digestText && (options.digest || !unchanged)) {
      for (const chat of chats) if (token && await sendZalo(token, chat, digestText, fetchImpl)) digestSent += 1;
      sent += digestSent;
    } else digestSkipped = true;
  }

  const hash = alertText ? crypto.createHash('sha256').update(alertText).digest('hex').slice(0, 16) : state.lastAlertHash;
  await ref.set({
    channels: next,
    ...(digestSent > 0 ? { digestDay: today, lastDigestKey: digestNewsKey(digestText), lastDigestAt: now } : digestSkipped ? { digestDay: today } : {}),
    ...(vilaoBalance ? { vilaoBalance } : {}),
    ...(alertText ? { lastAlertHash: hash, lastAlertAt: now } : {}),
    updatedAt: now,
  }, { merge: true });
  return {
    probed: results.map(r => ({ id: r.id, status: r.status })),
    problems: problems.length,
    recovered: recovered.length,
    digest: digestDue ? { sent: digestSent, text: digestText } : null,
    sent,
  };
}
