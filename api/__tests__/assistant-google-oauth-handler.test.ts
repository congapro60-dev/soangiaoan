import { beforeEach, describe, expect, it, vi } from 'vitest';

const { finish } = vi.hoisted(() => ({ finish: vi.fn() }));
vi.mock('../_assistant-google-oauth.js', () => ({ beginGoogleConnection: vi.fn(), finishGoogleConnection: finish }));
vi.mock('../_exam-core.js', () => ({ getAdminDb: () => ({}) }));
import handler from '../assistant.js';

const run = async (state: string, cookie: string) => {
  let status = 200;
  const res = { setHeader: vi.fn(), status: vi.fn((value: number) => { status = value; return res; }), send: vi.fn() };
  await handler({ method: 'GET', query: { transport: 'google_oauth_callback', state, code: 'code' }, cookies: { assistant_google_state: cookie } } as any, res as any);
  return { status, res };
};

describe('Google OAuth browser binding', () => {
  beforeEach(() => finish.mockReset());
  it('rejects a state opened in a different browser', async () => {
    expect((await run('state-one', 'state-two')).status).toBe(400);
    expect(finish).not.toHaveBeenCalled();
  });
  it('accepts the matching browser and clears its cookie', async () => {
    const result = await run('same-state', 'same-state');
    expect(result.status).toBe(200);
    expect(finish).toHaveBeenCalledOnce();
    expect(result.res.setHeader).toHaveBeenCalledWith('Set-Cookie', expect.stringContaining('Max-Age=0'));
  });
});
