import { describe, expect, it } from 'vitest';
import { adviseSeller, classifyFailure, composeAlert, runAiWatch, type MarketOffer } from '../_ai-watch';

const vilao = { kind: 'openai' as const, model: 'spd/gemini-3.8-flash-high' };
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
  provider_prefix: prefix, model_id: 'gemini-3.8-flash-high', price_per_input_token: input, price_per_output_token: output,
  success_rate: 98, total_requests: 50_000, last_test_status: 'done', options: { supports_vision: true }, avg_latency_ms: 30_000, ...extra,
});

describe('gợi ý người bán Vilao', () => {
  it('có người bán tin cậy rẻ hơn ≥15% → gợi ý', () => {
    const a = adviseSeller('spd/gemini-3.8-flash-high', [offer('spd', 1200, 1500), offer('jet', 700, 1400), offer('cheap', 100, 100, { success_rate: 60 })]);
    expect(a.better?.seller).toBe('jet/gemini-3.8-flash-high');
  });
  it('rẻ hơn ít, không đọc được ảnh, hoặc chưa đủ lượt dùng → không gợi ý', () => {
    const a = adviseSeller('spd/gemini-3.8-flash-high', [offer('spd', 1200, 1500), offer('a', 1150, 1450), offer('b', 100, 100, { options: { supports_vision: false } }), offer('c', 100, 100, { total_requests: 50 })]);
    expect(a.better).toBeUndefined();
  });
  it('người bán hiện tại tụt dưới 90% thành công → gợi ý người bán tin cậy dù không rẻ hơn', () => {
    const a = adviseSeller('spd/gemini-3.8-flash-high', [offer('spd', 1200, 1500, { success_rate: 70 }), offer('jet', 1300, 1600)]);
    expect(a.better?.seller).toBe('jet/gemini-3.8-flash-high');
  });
});

describe('tin nhắn cảnh báo', () => {
  it('ghép lỗi + cách sửa + gợi ý giá; không có gì thì rỗng', () => {
    expect(composeAlert([], [], [])).toBe('');
    const msg = composeAlert([{ id: 'v', label: 'Vilao chấm bài', status: 'action', detail: 'Vilao đổi giá.', fix: 'Bấm xác nhận.' }], [], []);
    expect(msg).toContain('Vilao chấm bài: Vilao đổi giá.');
    expect(msg).toContain('→ Bấm xác nhận.');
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

describe('runAiWatch', () => {
  const env = { GRADING_VILAO_API_KEY: 'k', GRADING_VILAO_MODEL: 'spd/gemini-3.8-flash-high', ZALO_BOT_TOKEN: 't', OPS_ALERT_FIREBASE_UID: 'owner' } as NodeJS.ProcessEnv;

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
    await runAiWatch(db, { now: t0, env, fetchImpl });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain('Confirm all prices');
    await runAiWatch(db, { now: t0 + 3_600_000, env, fetchImpl });
    expect(sent).toHaveLength(1);
    broken = false;
    await runAiWatch(db, { now: t0 + 2 * 3_600_000, env, fetchImpl });
    expect(sent).toHaveLength(2);
    expect(sent[1]).toContain('Đã chạy lại');
  });

  it('không tìm được Zalo của chủ máy → không coi là đã báo (giờ sau báo lại)', async () => {
    const { db, state } = fakeDb([]);
    const fetchImpl = (async (url: string) => url.includes('marketplace') ? new Response('{"data":[]}') : new Response('{"error":{"code":"SUBSCRIPTION_PENDING_CONFIRMATION"}}', { status: 423 })) as unknown as typeof fetch;
    const out = await runAiWatch(db, { now: Date.parse('2026-11-26T05:00:00Z'), env, fetchImpl });
    expect(out.sent).toBe(0);
    const channels = (state() as { channels: Record<string, { alertedAt?: number }> }).channels;
    expect(channels['vilao-main'].alertedAt).toBeUndefined();
  });
});
