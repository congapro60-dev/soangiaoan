import { describe, expect, it, vi } from 'vitest';
import { FakeDb } from './_fake-db.js';
import { beginGoogleConnection, finishGoogleConnection, googleAccessToken, revokeGoogleConnection } from '../_assistant-google-oauth.js';

const config = { clientId: 'client', clientSecret: 'secret', redirectUri: 'https://example.com/api/assistant?transport=google_oauth_callback', encryptionKey: Buffer.alloc(32, 7) };
const response = (value: object) => new Response(JSON.stringify(value), { status: 200, headers: { 'Content-Type': 'application/json' } });
const grantedScopes = 'https://www.googleapis.com/auth/documents https://www.googleapis.com/auth/spreadsheets';

describe('Google OAuth connection', () => {
  it('binds a one-use offline grant to the verified Google account and encrypts the refresh token', async () => {
    const fake = new FakeDb();
    const url = new URL(await beginGoogleConnection(fake.db, 'uid-1', 'cuong@example.edu', config));
    const storedState = [...fake.rows.values()][0];
    expect(storedState.ttlAt).toBeInstanceOf(Date);
    expect(storedState.ttlAt.getTime()).toBe(storedState.expiresAt);
    expect(url.searchParams.get('access_type')).toBe('offline');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    const fetcher = vi.fn().mockResolvedValueOnce(response({ access_token: 'access-secret', refresh_token: 'refresh-secret', scope: grantedScopes }))
      .mockResolvedValueOnce(response({ sub: 'google-id', email: 'cuong@example.edu', email_verified: true }));
    const state = url.searchParams.get('state')!;
    await finishGoogleConnection(fake.db, state, 'auth-code', config, fetcher);
    expect(JSON.stringify([...fake.rows.values()])).not.toContain('refresh-secret');
    expect(fake.rows.get('assistantGoogleCredentials/uid-1')).toMatchObject({ email: 'cuong@example.edu', googleSub: 'google-id' });
    const refresh = vi.fn().mockResolvedValue(response({ access_token: 'new-access' }));
    await expect(googleAccessToken(fake.db, 'uid-1', config, refresh)).resolves.toBe('new-access');
    expect(String(refresh.mock.calls[0][1].body)).toContain('refresh_token=refresh-secret');
    await expect(finishGoogleConnection(fake.db, state, 'auth-code', config, fetcher)).rejects.toThrow();
    await expect(revokeGoogleConnection(fake.db, 'uid-1', config, vi.fn().mockRejectedValue(new Error('offline')))).rejects.toThrow();
    expect(fake.rows.get('assistantGoogleCredentials/uid-1')?.status).toBe('active');
    const revoke = vi.fn().mockResolvedValue(new Response('', { status: 200 }));
    await revokeGoogleConnection(fake.db, 'uid-1', config, revoke);
    expect(fake.rows.has('assistantGoogleCredentials/uid-1')).toBe(false);
  });

  it('rejects a different Google account without storing a credential', async () => {
    const fake = new FakeDb();
    const url = new URL(await beginGoogleConnection(fake.db, 'uid-1', 'cuong@example.edu', config));
    const fetcher = vi.fn().mockResolvedValueOnce(response({ access_token: 'access-secret', refresh_token: 'refresh-secret', scope: grantedScopes }))
      .mockResolvedValueOnce(response({ sub: 'other', email: 'other@example.edu', email_verified: true }));
    await expect(finishGoogleConnection(fake.db, url.searchParams.get('state')!, 'auth-code', config, fetcher)).rejects.toThrow();
    expect(fake.rows.has('assistantGoogleCredentials/uid-1')).toBe(false);
  });

  it('rejects a partial grant before storing credentials', async () => {
    const fake = new FakeDb();
    const url = new URL(await beginGoogleConnection(fake.db, 'uid-1', 'cuong@example.edu', config));
    const fetcher = vi.fn().mockResolvedValueOnce(response({ access_token: 'access-secret', refresh_token: 'refresh-secret', scope: 'https://www.googleapis.com/auth/documents' }))
      .mockResolvedValueOnce(response({ sub: 'google-id', email: 'cuong@example.edu', email_verified: true }));
    await expect(finishGoogleConnection(fake.db, url.searchParams.get('state')!, 'auth-code', config, fetcher)).rejects.toThrow();
    expect(fake.rows.has('assistantGoogleCredentials/uid-1')).toBe(false);
  });

  it('invalidates outstanding OAuth state when a user disconnects', async () => {
    const fake = new FakeDb();
    const url = new URL(await beginGoogleConnection(fake.db, 'uid-1', 'cuong@example.edu', config));
    await revokeGoogleConnection(fake.db, 'uid-1', config, vi.fn());
    const fetcher = vi.fn().mockResolvedValueOnce(response({ access_token: 'access', refresh_token: 'refresh', scope: grantedScopes }))
      .mockResolvedValueOnce(response({ sub: 'id', email: 'cuong@example.edu', email_verified: true }));
    await expect(finishGoogleConnection(fake.db, url.searchParams.get('state')!, 'code', config, fetcher)).rejects.toThrow();
    expect(fake.rows.has('assistantGoogleCredentials/uid-1')).toBe(false);
  });
});
