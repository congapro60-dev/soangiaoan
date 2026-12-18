import { describe, expect, it } from 'vitest';
import { adviceMembers, adviseSeller, classifyFailure, composeAlert, composeDigest, runAiWatch, type MarketOffer } from '../_ai-watch';

const vilao = { kind: 'openai' as const, model: 'bfly/gemini-3.8-flash' };
const gemini = { kind: 'gemini' as const, model: 'gemini-3.8-flash' };

describe('phân loại lỗi kênh AI', () => {
  it('Vilao đổi giá chờ xác nhận → việc chủ máy làm, có cách sửa', () => {
    const r = classifyFailure(vilao, 423, '{"error":{"code":"SUBSCRIPTION_PENDING_CONFIRMATION"}}');
    expect(r.status).toBe('action');
    expect(r.fix).toContain('Confirm all prices');
  });
  it('Gemini 402 hết tiền trả trước', () => {
    const r = classifyFailure(gemini, 402, 'Your prepayment credits are depleted.');
    expect(r).toMatchObject({ status: 'action' });
    expect(r.fix).toContain('ai.studio');
  });
  it('quá tải 503 / mạng chỉ là lỗi tạm', () => {
    expect(classifyFailure(vilao, 503, 'overloaded').status).toBe('transient');
    expect(classifyFailure(vilao, 0, '').status).toBe('transient');
  });
});

const offer = (prefix: string, input: number, output: number, extra: Partial<MarketOffer> = {}): MarketOffer => ({
  provider_prefix: prefix, model_id: 'gemini-3.8-flash', price_per_input_token: input, price_per_output_token: output,
  success_rate: 98, total_requests: 50_000, last_test_status: 'done', last_test_score: 80, options: { supports_vision: true }, avg_latency_ms: 30_000, ...extra,
});

describe('gợi ý người bán Vilao (quy tắc: rẻ hơn ≥15%, thành công ≥95%, đọc được ảnh)', () => {
  it('có người bán tin cậy rẻ hơn ≥15% → gợi ý, kèm % tiết kiệm', () => {
    // hiện tại 1950 (bfly 550+1400 → dùng số thật), ứng viên 1600 = rẻ hơn ~18%
    const a = adviseSeller('bfly/gemini-3.8-flash', [offer('bfly', 550, 1400, { success_rate: 47 }), offer('acc', 500, 1100), offer('spd', 1200, 1500)]);
    expect(a.better?.seller).toBe('acc/gemini-3.8-flash');
    expect(a.better?.savingPct).toBe(Math.round((1 - 1600 / 1950) * 100));
  });
  it('rẻ hơn chưa tới 15% → KHÔNG gợi ý', () => {
    const a = adviseSeller('spd/gemini-3.8-flash-high', [offer('spd', 1200, 1500), offer('a', 1100, 1400)]);
    expect(a.better).toBeUndefined();
  });
  it('rẻ hơn nhiều nhưng thành công dưới 95%, không đọc được ảnh, hoặc ít lượt → KHÔNG gợi ý', () => {
    const a = adviseSeller('spd/gemini-3.8-flash-high', [
      offer('spd', 1200, 1500),
      offer('low', 100, 100, { success_rate: 94 }),
      offer('novision', 100, 100, { options: { supports_vision: false } }),
      offer('fewreq', 100, 100, { total_requests: 50 }),
    ]);
    expect(a.better).toBeUndefined();
  });
  it('người bán hiện tại có thành công thấp vẫn KHÔNG tự gợi ý nếu không rẻ hơn 15% (đúng quy tắc thầy đưa)', () => {
    const a = adviseSeller('spd/gemini-3.8-flash-high', [offer('spd', 1200, 1500, { success_rate: 70 }), offer('jet', 1300, 1600)]);
    expect(a.better).toBeUndefined();
  });
});

describe('model cần so giá lấy từ cấu hình đang chạy', () => {
  it('chấm chính, dự phòng, soạn đề; không lặp', () => {
    expect(adviceMembers({ GRADING_VILAO_MODEL: 'jpt/gpt-6.2-astra', GRADING_VILAO_BACKUP_MODELS: 'occ/claude-haiku-5-5;jpt/gpt-6-luna' } as any)).toEqual([
      { model: 'jpt/gpt-6.2-astra', role: 'chấm bài (chính)' },
      { model: 'occ/claude-haiku-5-5', role: 'chấm bài (dự phòng)' },
      { model: 'jpt/gpt-6-luna', role: 'chấm bài (dự phòng)' },
      { model: 'occ/claude-sonnet-5-5', role: 'soạn đề, giáo án' },
    ]);
  });
  it('không gợi ý người bán chưa kiểm định hoặc bị đánh giá giả', () => {
    const offer = (prefix: string, price: number, score: number | null) => ({ provider_prefix: prefix, model_id: 'gpt-6-luna', price_per_input_token: price, price_per_output_token: price, success_rate: 99.9, total_requests: 90_000, last_test_status: score === null ? undefined : 'done', last_test_score: score, options: { supports_vision: true }, avg_latency_ms: 5000 });
    expect(adviseSeller('jpt/gpt-6-luna', [offer('jpt', 600, 80), offer('ai', 160, null), offer('trn', 300, 10)] as any).better).toBeUndefined();
    expect(adviseSeller('jpt/gpt-6-luna', [offer('jpt', 600, 80), offer('sc', 300, 80)] as any).better?.seller).toBe('sc/gpt-6-luna');
  });
});

describe('tin nhắn', () => {
  it('cảnh báo: ghép lỗi + cách sửa; không có gì thì rỗng', () => {
    expect(composeAlert([], [])).toBe('');
    const msg = composeAlert([{ id: 'v', label: 'Vilao chấm bài', status: 'action', detail: 'Vilao đổi giá.', fix: 'Bấm xác nhận.' }], []);
    expect(msg).toContain('Vilao chấm bài: Vilao đổi giá.');
    expect(msg).toContain('→ Bấm xác nhận.');
  });
  it('tin sáng: có số dư (ước tính), số lượt và gợi ý giá', () => {
    const msg = composeDigest({
      now: Date.parse('2026-11-27T00:17:00Z'),
      balance: { vnd: 12479, at: '2026-11-26T08:45:00Z' },
      callsSince: 31,
      advice: [{ model: 'gemini-3.8-flash', current: 'bfly/gemini-3.8-flash', currentPrice: 1950, currentSuccess: 47.9, currentScore: 80,
        better: { seller: 'acc/gemini-3.8-flash', price: 1600, success: 96, latencyS: 30, savingPct: 18, score: 75 } }],
    });
    expect(msg).toContain('☀️ Tóm tắt sáng 27/11/2026');
    expect(msg).toContain('12.479₫');
    expect(msg).toContain('31 lượt Vilao');
    expect(msg).toContain('acc/gemini-3.8-flash rẻ hơn 18%');
    expect(msg).toContain('điểm kiểm thử 75');
  });
  it('tin sáng chỉ có việc mới: không số dư mới, không gợi ý, không kênh hỏng thì rỗng', () => {
    expect(composeDigest({ now: Date.parse('2026-11-27T00:17:00Z'), balance: null, callsSince: null, advice: [] })).toBe('');
    const stale = { vnd: 1, at: '2026-11-20T00:00:00Z' };
    const noBetter = [{ model: 'm', current: 'jpt/m', currentPrice: 1200, currentSuccess: 99, currentScore: 80, better: null }];
    expect(composeDigest({ now: Date.parse('2026-11-27T00:17:00Z'), balance: stale, callsSince: 3, advice: noBetter as any })).toBe('');
  });
});

/** Firestore giả tối thiểu: một doc trạng thái + truy vấn channelLinks. */
const fakeDb = (links: Array<Record<string, unknown>> = []) => {
  let stateDoc: Record<string, unknown> | undefined;
  const query = { where: () => query, get: async () => ({ docs: links.map(data => ({ data: () => data })) }) };
  return {
    state: () => stateDoc,
    db: {
      collection: (name: string) => name === 'channelLinks' ? query : {
        doc: () => ({ get: async () => ({ data: () => stateDoc }), set: async (v: Record<string, unknown>) => { stateDoc = { ...(stateDoc ?? {}), ...v }; } }),
      },
    } as unknown as FirebaseFirestore.Firestore,
  };
};

const env = { GRADING_VILAO_API_KEY: 'k', GRADING_VILAO_MODEL: 'bfly/gemini-3.8-flash', ZALO_BOT_TOKEN: 't', OPS_ALERT_FIREBASE_UID: 'owner' } as NodeJS.ProcessEnv;
const marketFetch = (offers: MarketOffer[]) => (async (url: string, init?: { body?: string }) => {
  if (url.includes('marketplace')) return new Response(JSON.stringify({ data: offers }));
  if (url.includes('sendMessage')) return new Response('{}');
  return new Response('{"choices":[]}');
}) as unknown as typeof fetch;

describe('runAiWatch', () => {
  it('kênh hỏng vì đổi giá → nhắn chủ máy một lần; giờ sau vẫn hỏng thì không nhắn lặp; hồi phục thì báo đã chạy', async () => {
    const { db } = fakeDb([{ channelChatId: 'owner-chat' }]);
    const sent: string[] = [];
    let broken = true;
    const fetchImpl = (async (url: string, init?: { body?: string }) => {
      if (url.includes('marketplace')) return new Response(JSON.stringify({ data: [] }));
      if (url.includes('sendMessage')) { sent.push(JSON.parse(String(init?.body)).text); return new Response('{}'); }
      return broken ? new Response('{"error":{"code":"SUBSCRIPTION_PENDING_CONFIRMATION"}}', { status: 423 }) : new Response('{"choices":[]}');
    }) as unknown as typeof fetch;
    const t0 = Date.parse('2026-11-26T05:00:00Z');
    // Tin sáng là tin riêng (từ 07:00 VN): chỉ đếm tin cảnh báo ở đây.
    const alerts = () => sent.filter(t => !t.includes('Tóm tắt sáng'));
    await runAiWatch(db, { now: t0, env, fetchImpl });
    expect(alerts()).toHaveLength(1);
    expect(alerts()[0]).toContain('Confirm all prices');
    await runAiWatch(db, { now: t0 + 3_600_000, env, fetchImpl });
    expect(alerts()).toHaveLength(1);
    broken = false;
    await runAiWatch(db, { now: t0 + 2 * 3_600_000, env, fetchImpl });
    expect(alerts()).toHaveLength(2);
    expect(alerts()[1]).toContain('Đã chạy lại');
  });

  it('không tìm được Zalo của chủ máy → không coi là đã báo (giờ sau báo lại)', async () => {
    const { db, state } = fakeDb([]);
    const fetchImpl = (async (url: string) => url.includes('marketplace') ? new Response('{"data":[]}') : new Response('{"error":{"code":"SUBSCRIPTION_PENDING_CONFIRMATION"}}', { status: 423 })) as unknown as typeof fetch;
    const out = await runAiWatch(db, { now: Date.parse('2026-11-26T05:00:00Z'), env, fetchImpl });
    expect(out.sent).toBe(0);
    const channels = (state() as { channels: Record<string, { alertedAt?: number }> }).channels;
    expect(channels['vilao-main'].alertedAt).toBeUndefined();
  });

  it('tin sáng: từ 07:00 giờ VN, một lần mỗi ngày; hôm sau giống hệt thì im, có việc mới thì gửi', async () => {
    const { db } = fakeDb([{ channelChatId: 'owner-chat' }]);
    const sent: string[] = [];
    let geminiBroken = true;
    const fetchImpl = (async (url: string, init?: { body?: string }) => {
      if (url.includes('sendMessage')) { sent.push(JSON.parse(String(init?.body)).text); return new Response('{}'); }
      if (url.includes('marketplace')) return new Response('{"data":[]}');
      if (url.includes('generativelanguage')) return geminiBroken ? new Response('Your prepayment credits are depleted.', { status: 402 }) : new Response('{"candidates":[]}');
      return new Response('{"choices":[]}');
    }) as unknown as typeof fetch;
    const e = { ...env, GEMINI_API_KEY: 'g' } as NodeJS.ProcessEnv;
    const digests = () => sent.filter(t => t.includes('Tóm tắt sáng'));
    // 06:30 VN = 23:30 UTC hôm trước: chưa tới giờ
    await runAiWatch(db, { now: Date.parse('2026-11-26T23:30:00Z'), env: e, fetchImpl });
    expect(digests()).toHaveLength(0);
    // 07:17 VN: gửi tin sáng; giờ sau cùng ngày không gửi lại
    await runAiWatch(db, { now: Date.parse('2026-11-27T00:17:00Z'), env: e, fetchImpl });
    await runAiWatch(db, { now: Date.parse('2026-11-27T01:17:00Z'), env: e, fetchImpl });
    expect(digests()).toHaveLength(1);
    // Hôm sau nội dung y hệt: không gửi lại
    await runAiWatch(db, { now: Date.parse('2026-11-28T00:17:00Z'), env: e, fetchImpl });
    expect(digests()).toHaveLength(1);
    // Kênh đã chạy lại, không còn gì mới: không gửi tin sáng
    geminiBroken = false;
    await runAiWatch(db, { now: Date.parse('2026-11-29T00:17:00Z'), env: e, fetchImpl });
    expect(digests()).toHaveLength(1);
    // Thầy vừa nhập số dư: có việc mới, gửi
    await runAiWatch(db, { now: Date.parse('2026-11-30T00:17:00Z'), env: e, fetchImpl, setBalance: 5000 });
    expect(digests()).toHaveLength(2);
    expect(digests()[1]).toContain('5.000₫');
  });

  it('Gemini dự phòng hết tiền: không nhắn riêng, chỉ một dòng trong tin sáng; kênh chính hỏng thì nhắn ngay cả hai; số dư cũ bị bỏ', async () => {
    const { db } = fakeDb([{ channelChatId: 'owner-chat' }]);
    const sent: string[] = [];
    let mainBroken = false;
    const fetchImpl = (async (url: string, init?: { body?: string }) => {
      if (url.includes('sendMessage')) { sent.push(JSON.parse(String(init?.body)).text); return new Response('{}'); }
      if (url.includes('marketplace')) return new Response('{"data":[]}');
      if (url.includes('generativelanguage')) return new Response('Your prepayment credits are depleted.', { status: 402 });
      return mainBroken ? new Response('{"error":{"code":"SUBSCRIPTION_PENDING_CONFIRMATION"}}', { status: 423 }) : new Response('{"choices":[]}');
    }) as unknown as typeof fetch;
    const e = { ...env, GEMINI_API_KEY: 'g' } as NodeJS.ProcessEnv;
    const t0 = Date.parse('2026-11-27T01:17:00Z');
    await runAiWatch(db, { now: t0, env: e, fetchImpl, setBalance: 12479, setBalanceAt: t0 - 4 * 86_400_000 });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain('Kênh dự phòng: Gemini');
    expect(sent[0]).not.toContain('12.479');
    mainBroken = true;
    await runAiWatch(db, { now: t0 + 3 * 3_600_000, env: e, fetchImpl });
    expect(sent).toHaveLength(2);
    expect(sent[1]).toContain('Confirm all prices');
    expect(sent[1]).toContain('ai.studio');
  });

  it('tin sáng có gợi ý giá khi người bán rẻ hơn ≥15% đạt chuẩn', async () => {
    const { db } = fakeDb([{ channelChatId: 'owner-chat' }]);
    const sent: string[] = [];
    const offers: MarketOffer[] = [
      { provider_prefix: 'jpt', model_id: 'gpt-6-luna', price_per_input_token: 1200, price_per_output_token: 1500, success_rate: 98, total_requests: 700_000, last_test_status: 'done', options: { supports_vision: true }, avg_latency_ms: 30_000 },
      { provider_prefix: 'jet', model_id: 'gpt-6-luna', price_per_input_token: 700, price_per_output_token: 1400, success_rate: 96, total_requests: 260_000, last_test_status: 'done', last_test_score: 80, options: { supports_vision: true }, avg_latency_ms: 20_000 },
    ];
    const fetchImpl = (async (url: string, init?: { body?: string }) => {
      if (url.includes('sendMessage')) { sent.push(JSON.parse(String(init?.body)).text); return new Response('{}'); }
      if (url.includes('marketplace')) return new Response(JSON.stringify({ data: offers }));
      return new Response('{"choices":[]}');
    }) as unknown as typeof fetch;
    const out = await runAiWatch(db, { now: Date.parse('2026-11-27T00:17:00Z'), env: { ...env, GRADING_VILAO_MODEL: 'jpt/gpt-6-luna' } as NodeJS.ProcessEnv, fetchImpl, digest: true, setBalance: 12479 });
    const digest = sent.find(t => t.includes('Tóm tắt sáng'));
    expect(digest).toBeDefined();
    expect(digest).toContain('12.479₫');
    expect(digest).toContain('jet/gpt-6-luna rẻ hơn');
    expect(digest).toContain('Chấm bài (chính) đang dùng jpt/gpt-6-luna');
    expect(out.digest?.sent).toBe(1);
  });
});
