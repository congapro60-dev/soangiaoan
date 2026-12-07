import { describe, it, expect, vi, afterEach } from 'vitest';
import { callGradingVision, callUtilityVision, getGradingChain, withServedTap, GRADING_MODEL, UTILITY_MODEL } from '../_grading-core.js';

/** Dựng response OpenAI-compatible mà callOpenAiCompatibleVision hiểu. */
const okResponse = (text: string) => ({
  ok: true,
  status: 200,
  json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: text } }] }),
});

const failResponse = (status = 500) => ({
  ok: false,
  status,
  text: async () => 'provider down',
});

const stubEnv = (env: Record<string, string | undefined>) => {
  // `PH_CHAT_VILAO_KEY` là khoá dự phòng dùng chung (chấm bài dùng tạm khoá chat khi chưa có
  // khoá chấm riêng). Mặc định xoá để các ca cũ giữ nguyên ý nghĩa "chỉ có key nêu trong ca".
  for (const [k, v] of Object.entries({ PH_CHAT_VILAO_KEY: '', ...env })) {
    if (v === undefined) vi.stubEnv(k, '');
    else vi.stubEnv(k, v);
  }
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('getGradingChain — thứ tự lớp dự phòng', () => {
  it('chấm qua Astra, Haiku, Luna rồi DeepSeek với tham số của web', async () => {
    stubEnv({
      GRADING_VILAO_API_KEY: 'k-vilao',
      GRADING_VILAO_MODEL: 'jpt/gpt-6.2-astra',
      GRADING_VILAO_BACKUP_MODELS: 'occ/claude-haiku-5-5;jpt/gpt-6-luna',
      GRADING_XKIRO_API_KEY: '', GRADING_GEMINI_API_KEY: 'k-gem', GEMINI_API_KEY: '',
      GRADING_GEMINI_FALLBACK: 'on',
    });
    const models = ['jpt/gpt-6.2-astra', 'occ/claude-haiku-5-5', 'jpt/gpt-6-luna', 'deepseek-v4.1-flash'];
    const chain = getGradingChain();
    expect(chain.map(adapter => adapter.name)).toEqual([...models.map(model => `vilao/${model}`), `gemini/${GRADING_MODEL}`]);
    expect(chain.map(adapter => adapter.maxMs)).toEqual([300_000, 300_000, 300_000, 240_000, undefined]);
    expect(chain[3].lowerQuality).toBe(true);

    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => okResponse('ok'));
    vi.stubGlobal('fetch', fetchMock);
    for (const adapter of chain.slice(0, 4)) {
      await adapter.call('prompt', [], { maxOutputTokens: 'model-max', jsonMode: true, temperature: 0 });
    }
    const bodies = fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init.body)));
    expect(bodies.map(body => body.model)).toEqual(models);
    for (const body of bodies) {
      expect(body.temperature).toBe(0);
      expect(body).not.toHaveProperty('reasoning_effort');
      expect(body).not.toHaveProperty('max_tokens');
    }
  });

  it('ghi nhận DeepSeek là tầng chất lượng thấp khi tầng này phục vụ', async () => {
    stubEnv({
      GRADING_VILAO_API_KEY: 'k-vilao',
      GRADING_VILAO_MODEL: 'jpt/gpt-6.2-astra',
      GRADING_VILAO_BACKUP_MODELS: 'occ/claude-haiku-5-5;jpt/gpt-6-luna',
      GRADING_XKIRO_API_KEY: '', GRADING_GEMINI_API_KEY: '', GEMINI_API_KEY: '',
    });
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      return body.model === 'deepseek-v4.1-flash' ? okResponse('ok') : failResponse();
    });
    vi.stubGlobal('fetch', fetchMock);
    const result = await withServedTap(() => callGradingVision('prompt', [], {}));
    expect(result.value).toBe('ok');
    expect(result.served).toEqual([{ name: 'vilao/deepseek-v4.1-flash', lowerQuality: true }]);
  });

  it('tăng trần theo số ảnh và giữ ngân sách cho tầng tiếp theo', async () => {
    stubEnv({
      GRADING_VILAO_API_KEY: 'k-vilao',
      GRADING_VILAO_MODEL: 'jpt/gpt-6.2-astra',
      GRADING_VILAO_BACKUP_MODELS: 'occ/claude-haiku-5-5;jpt/gpt-6-luna',
      GRADING_XKIRO_API_KEY: '', GRADING_GEMINI_API_KEY: 'k-gem', GEMINI_API_KEY: '',
      GRADING_GEMINI_FALLBACK: 'on',
    });
    const clock = vi.spyOn(Date, 'now').mockReturnValue(0);
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => new AbortController().signal);
    vi.stubGlobal('fetch', vi.fn(async () => okResponse('ok')));
    try {
      const images = Array.from({ length: 6 }, () => ({ mimeType: 'image/jpeg', data: 'AAA' }));
      await expect(callGradingVision('prompt', images, { timeoutMs: 430_000 })).resolves.toBe('ok');
      expect(timeout).toHaveBeenCalledWith(410_000);
    } finally {
      clock.mockRestore();
      timeout.mockRestore();
    }
  });

  it('người bán Gemini dự phòng trên Vilao chạy ngay sau người bán chính; mỗi lớp trần 300s', () => {
    stubEnv({
      GRADING_VILAO_API_KEY: 'k-vilao', PH_CHAT_VILAO_KEY: '',
      GRADING_VILAO_MODEL: 'spd/gemini-3.8-flash-high',
      GRADING_VILAO_BACKUP_MODELS: 'jet/gemini-3.8-flash-high;spd/gemini-3.8-flash-high',
      GRADING_XKIRO_API_KEY: '', GRADING_GEMINI_API_KEY: 'k-gem', GEMINI_API_KEY: '',
    });
    const chain = getGradingChain();
    expect(chain.map(a => a.name)).toEqual([
      'vilao/spd/gemini-3.8-flash-high',
      'vilao/jet/gemini-3.8-flash-high',
      'vilao/deepseek-v4.1-flash',
      expect.stringMatching(/^gemini\//),
    ]);
    expect(chain[0].maxMs).toBe(300_000);
  });

  it('mọi model Vilao không gửi reasoning_effort (07/12)', async () => {
    stubEnv({
      GRADING_VILAO_API_KEY: 'k-vilao', PH_CHAT_VILAO_KEY: '',
      GRADING_VILAO_MODEL: 'jpt/gpt-6-luna', GRADING_VILAO_BACKUP_MODELS: 'spd/gemini-3.7-flash-high',
      GRADING_XKIRO_API_KEY: '', GRADING_GEMINI_API_KEY: '', GEMINI_API_KEY: '',
    });
    const fetchMock = vi.fn(async () => okResponse('ok'));
    vi.stubGlobal('fetch', fetchMock);
    for (const adapter of getGradingChain()) await adapter.call('prompt', [], {});
    const bodies = fetchMock.mock.calls.map(c => JSON.parse(String((c as unknown as [string, RequestInit])[1].body)));
    expect(bodies.map(body => body.model)).toEqual([
      'jpt/gpt-6-luna',
      'spd/gemini-3.7-flash-high',
      'deepseek-v4.1-flash',
    ]);
    for (const body of bodies) expect(body).not.toHaveProperty('reasoning_effort');
  });

  it('chỉ có Gemini thì chuỗi giữ nguyên một lớp như trước', () => {
    stubEnv({ GRADING_VILAO_API_KEY: '', GRADING_XKIRO_API_KEY: '', GRADING_GEMINI_API_KEY: 'k-gem', GEMINI_API_KEY: '' });

    const names = getGradingChain().map(a => a.name);

    expect(names).toHaveLength(1);
    expect(names[0]).toMatch(/^gemini\//);
  });

  it('Vilao đứng đầu, xKiro ở giữa, Gemini làm lớp chót', () => {
    stubEnv({
      GRADING_VILAO_API_KEY: 'k-vilao',
      GRADING_XKIRO_API_KEY: 'k-xkiro',
      GRADING_GEMINI_API_KEY: 'k-gem',
      GEMINI_API_KEY: '',
    });

    const names = getGradingChain().map(a => a.name);

    expect(names).toHaveLength(4);
    expect(names[0]).toMatch(/^vilao\//);
    expect(names[1]).toMatch(/^xkiro\//);
    expect(names[2]).toBe('vilao/deepseek-v4.1-flash');
    expect(names[3]).toMatch(/^gemini\//);
  });

  it('thiếu key xKiro thì chuỗi bỏ lớp đó, không vỡ', () => {
    stubEnv({ GRADING_VILAO_API_KEY: 'k-vilao', GRADING_XKIRO_API_KEY: '', GRADING_GEMINI_API_KEY: 'k-gem', GEMINI_API_KEY: '' });

    const names = getGradingChain().map(a => a.name);

    expect(names.some(n => n.startsWith('xkiro/'))).toBe(false);
    expect(names).toHaveLength(3);
  });

  it('lớp xKiro mặc định trỏ api.xkiro.com/v1 và model :free', async () => {
    stubEnv({ GRADING_VILAO_API_KEY: '', GRADING_XKIRO_API_KEY: 'k-xkiro', GRADING_GEMINI_API_KEY: '', GEMINI_API_KEY: '' });

    const xkiro = getGradingChain().find(a => a.name.startsWith('xkiro/'));
    expect(xkiro).toBeDefined();
    expect(xkiro!.name).toBe('xkiro/qwen/qwen3.8-max:free');

    const fetchMock = vi.fn(async () => okResponse('xin chào'));
    vi.stubGlobal('fetch', fetchMock);
    await xkiro!.call('prompt', [], {});

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.xkiro.com/v1/chat/completions');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer k-xkiro');
  });

  it('GRADING_XKIRO_BASE_URL / GRADING_XKIRO_MODEL ghi đè được mặc định', async () => {
    stubEnv({
      GRADING_VILAO_API_KEY: '',
      GRADING_XKIRO_API_KEY: 'k-xkiro',
      GRADING_XKIRO_BASE_URL: 'https://api.xkiro.com/v1/',
      GRADING_XKIRO_MODEL: 'qwen/qwen3.5-flash:free',
      GRADING_GEMINI_API_KEY: '',
      GEMINI_API_KEY: '',
    });

    const xkiro = getGradingChain().find(a => a.name.startsWith('xkiro/'));
    expect(xkiro!.name).toBe('xkiro/qwen/qwen3.5-flash:free');

    const fetchMock = vi.fn(async () => okResponse('ok'));
    vi.stubGlobal('fetch', fetchMock);
    await xkiro!.call('prompt', [], {});

    const [url] = fetchMock.mock.calls[0] as unknown as [string];
    expect(url).toBe('https://api.xkiro.com/v1/chat/completions');
  });

  // 30/10: production KHÔNG có GRADING_VILAO_API_KEY nên chuỗi rỗng → mọi lượt chấm qua bot hỏng
  // ("Máy chủ chưa cấu hình khoá chấm bài") dù khoá chat PH_CHAT_VILAO_KEY có sẵn và chạy tốt.
  it('chưa có khoá chấm riêng thì dùng TẠM khoá chat, hạ model về model khoá chat đã đăng ký', () => {
    stubEnv({ GRADING_VILAO_API_KEY: '', PH_CHAT_VILAO_KEY: 'k-chat', GRADING_XKIRO_API_KEY: '', GRADING_GEMINI_API_KEY: '', GEMINI_API_KEY: '' });

    const names = getGradingChain().map(a => a.name);

    expect(names).toEqual(['vilao/cnt/glm-5.3-flash']);
  });

  it('có khoá chấm riêng thì quay lại model chấm chuẩn (không dùng model chat)', () => {
    stubEnv({ GRADING_VILAO_API_KEY: 'k-cham', PH_CHAT_VILAO_KEY: 'k-chat', GRADING_XKIRO_API_KEY: '', GRADING_GEMINI_API_KEY: '', GEMINI_API_KEY: '' });

    expect(getGradingChain().map(a => a.name)).toEqual(['vilao/gemini-3.8-flash', 'vilao/deepseek-v4.1-flash']);
  });

  it('GRADING_VILAO_MODEL ghi đè được cả hai trường hợp', () => {
    stubEnv({ GRADING_VILAO_API_KEY: '', PH_CHAT_VILAO_KEY: 'k-chat', GRADING_VILAO_MODEL: 'cong-tu/glm-5', GRADING_XKIRO_API_KEY: '', GRADING_GEMINI_API_KEY: '', GEMINI_API_KEY: '' });

    expect(getGradingChain().map(a => a.name)).toEqual(['vilao/cong-tu/glm-5']);
  });
});

describe('callGradingVision — rơi xuống lớp xKiro khi lớp trước hỏng', () => {
  it.each([600, 1000])('fallback chỉ dùng phần còn lại của deadline chung (%i ms đã dùng)', async elapsed => {
    stubEnv({ GRADING_VILAO_API_KEY: 'k-vilao', GRADING_XKIRO_API_KEY: 'k-xkiro', GRADING_GEMINI_API_KEY: '', GEMINI_API_KEY: '' });
    let now = 0;
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => now);
    const timeouts: number[] = [];
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(ms => { timeouts.push(ms); return new AbortController().signal; });
    const fetchMock = vi.fn(async () => {
      if (now === 0) { now += elapsed; return failResponse(); }
      return okResponse('fallback');
    });
    vi.stubGlobal('fetch', fetchMock);
    try {
      const result = callGradingVision('prompt', [], { timeoutMs: 1000 });
      if (elapsed === 1000) {
        await expect(result).rejects.toThrow();
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(timeouts).toEqual([1000]);
      } else {
        await expect(result).resolves.toBe('fallback');
        expect(timeouts).toEqual([1000, 400]);
      }
    } finally { clock.mockRestore(); timeout.mockRestore(); }
  });

  it('Vilao lỗi thì xKiro phục vụ, không gọi tới Gemini', async () => {
    stubEnv({
      GRADING_VILAO_API_KEY: 'k-vilao',
      GRADING_XKIRO_API_KEY: 'k-xkiro',
      GRADING_GEMINI_API_KEY: 'k-gem',
      GEMINI_API_KEY: '',
    });

    const fetchMock = vi.fn(async (url: string) => (
      String(url).includes('api.xkiro.com') ? okResponse('trả lời từ xKiro') : failResponse(500)
    ));
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const ketQua = await callGradingVision('prompt', [], {});

    expect(ketQua).toBe('trả lời từ xKiro');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const urls = fetchMock.mock.calls.map(c => String(c[0]));
    expect(urls[0]).toContain('api.vilao.ai');
    expect(urls[1]).toContain('api.xkiro.com');
  });

  it('không key nào thì báo lỗi nói rõ biến cần set', async () => {
    stubEnv({ GRADING_VILAO_API_KEY: '', GRADING_XKIRO_API_KEY: '', GRADING_GEMINI_API_KEY: '', GEMINI_API_KEY: '' });

    await expect(callGradingVision('prompt', [], {})).rejects.toThrow(/GRADING_XKIRO_API_KEY/);
  });
});

// ── G4: đọc mã đề (việc phụ) cũng đi qua chuỗi, Google chỉ là lớp đỡ cuối ──────

describe('G4 — callUtilityVision đi qua chuỗi dự phòng', () => {
  it('Google chết vẫn đọc được mã đề nhờ Vilao, KHÔNG cần tới Google', async () => {
    stubEnv({
      GRADING_VILAO_API_KEY: 'k-vilao',
      GRADING_XKIRO_API_KEY: 'k-xkiro',
      GRADING_GEMINI_API_KEY: 'k-gem',
      GEMINI_API_KEY: '',
    });

    const fetchMock = vi.fn(async (url: string) => (
      String(url).includes('api.vilao.ai') ? okResponse('{"code":"102"}') : failResponse(503)
    ));
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const text = await callUtilityVision('đọc mã đề', [{ mimeType: 'image/jpeg', data: 'AAA' }], 'k-gem');

    expect(text).toBe('{"code":"102"}');
    // Chỉ một lượt gọi: Vilao sống thì không đụng xKiro lẫn Google.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('api.vilao.ai');
  });

  it('Vilao chết thì xKiro đọc mã đề, không rơi xuống Google', async () => {
    stubEnv({
      GRADING_VILAO_API_KEY: 'k-vilao',
      GRADING_XKIRO_API_KEY: 'k-xkiro',
      GRADING_GEMINI_API_KEY: 'k-gem',
      GEMINI_API_KEY: '',
    });

    const fetchMock = vi.fn(async (url: string) => (
      String(url).includes('api.xkiro.com') ? okResponse('{"code":"103"}') : failResponse(500)
    ));
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const text = await callUtilityVision('đọc mã đề', [], 'k-gem');

    expect(text).toBe('{"code":"103"}');
    const urls = fetchMock.mock.calls.map(c => String(c[0]));
    expect(urls).toHaveLength(2);
    expect(urls[0]).toContain('api.vilao.ai');
    expect(urls[1]).toContain('api.xkiro.com');
    expect(urls.some(u => u.includes('generativelanguage'))).toBe(false);
  });

  it('cả hai kênh rẻ chết thì Google đỡ, và dùng model RẺ (UTILITY_MODEL) chứ không phải model chấm', async () => {
    stubEnv({
      GRADING_VILAO_API_KEY: 'k-vilao',
      GRADING_XKIRO_API_KEY: 'k-xkiro',
      GRADING_GEMINI_API_KEY: 'k-gem',
      GEMINI_API_KEY: '',
    });

    // Gemini trả format riêng (candidates/parts), KHÔNG phải choices của OpenAI-compatible.
    const geminiOk = () => ({
      ok: true,
      status: 200,
      clone: () => ({ text: async () => '' }),
      json: async () => ({
        candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{"code":"104"}' }] } }],
      }),
    });
    const fetchMock = vi.fn(async (url: string) => (
      String(url).includes('generativelanguage') ? geminiOk() : failResponse(500)
    ));
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const text = await callUtilityVision('đọc mã đề', [], 'k-gem');

    expect(text).toBe('{"code":"104"}');
    const urls = fetchMock.mock.calls.map(c => String(c[0]));
    expect(urls).toHaveLength(4);
    expect(urls[2]).toContain('api.vilao.ai');
    expect(urls[3]).toContain(UTILITY_MODEL);
    expect(urls[3]).not.toContain(GRADING_MODEL);
  });

  it('GRADING_GEMINI_FALLBACK=off thì chuỗi KHÔNG có tầng Google nào', () => {
    stubEnv({
      GRADING_VILAO_API_KEY: 'k-vilao',
      GRADING_XKIRO_API_KEY: 'k-xkiro',
      GRADING_GEMINI_API_KEY: 'k-gem',
      GEMINI_API_KEY: '',
      GRADING_GEMINI_FALLBACK: 'off',
    });

    expect(getGradingChain().map(a => a.name)).toEqual([
      'vilao/gemini-3.8-flash',
      'xkiro/qwen/qwen3.8-max:free',
      'vilao/deepseek-v4.1-flash',
    ]);
    expect(getGradingChain('utility').some(a => a.name.startsWith('gemini/'))).toBe(false);
  });

  it('GRADING_GEMINI_FALLBACK=off thì không có kênh rẻ nào là báo lỗi, không gọi mạng', async () => {
    stubEnv({
      GRADING_VILAO_API_KEY: '',
      GRADING_XKIRO_API_KEY: '',
      GRADING_GEMINI_API_KEY: 'k-gem',
      GEMINI_API_KEY: '',
      GRADING_GEMINI_FALLBACK: 'off',
    });

    const fetchMock = vi.fn(async () => okResponse('không được gọi'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(callUtilityVision('đọc mã đề', [], 'k-gem')).rejects.toThrow(/GRADING_VILAO_API_KEY/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('giá trị cờ lạ (không phải off/0/false/no) vẫn coi là BẬT — mặc định an toàn', () => {
    stubEnv({
      GRADING_VILAO_API_KEY: '',
      GRADING_XKIRO_API_KEY: '',
      GRADING_GEMINI_API_KEY: 'k-gem',
      GEMINI_API_KEY: '',
      GRADING_GEMINI_FALLBACK: 'yes',
    });

    expect(getGradingChain().map(a => a.name)).toEqual([`gemini/${GRADING_MODEL}`]);
  });
});

describe('câu lỗi nhà cung cấp lọt vào nội dung (lỗi thật 19/11)', () => {
  it('Vilao trả "Upstream timeout" với HTTP 200 thì chuyển lớp kế, không coi là JSON hỏng', async () => {
    stubEnv({ GRADING_VILAO_API_KEY: 'k-vilao', GRADING_XKIRO_API_KEY: 'k-xkiro', GRADING_GEMINI_API_KEY: '', GEMINI_API_KEY: '' });
    const fetchMock = vi.fn(async (url: string) => (
      String(url).includes('api.xkiro.com') ? okResponse('{"score":8}') : okResponse('Upstream timeout, please retry')
    ));
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await callGradingVision('prompt', [], {})).toBe('{"score":8}');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it('nhận diện đúng câu lỗi, không bắt nhầm kết quả thật', async () => {
    const { looksLikeUpstreamError } = await import('../_grading-core.js');
    expect(looksLikeUpstreamError('Upstream timeout')).toBe(true);
    expect(looksLikeUpstreamError('Bad Gateway')).toBe(true);
    expect(looksLikeUpstreamError('{"score": 8, "feedback": "Upstream ok"}')).toBe(false);
    expect(looksLikeUpstreamError('Bài làm tốt')).toBe(false);
  });
});
