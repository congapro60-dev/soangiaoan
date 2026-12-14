import crypto from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';

export type GoogleOAuthConfig = { clientId: string; clientSecret: string; redirectUri: string; encryptionKey: Buffer };
type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export function googleOAuthConfig(): GoogleOAuthConfig {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID || '';
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET || '';
  const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI || '';
  const encryptionKey = Buffer.from(process.env.GOOGLE_OAUTH_ENCRYPTION_KEY || '', 'base64');
  if (!clientId || !clientSecret || encryptionKey.length !== 32 || !redirectUri.startsWith('https://')) throw new Error('Google OAuth chưa được cấu hình.');
  return { clientId, clientSecret, redirectUri, encryptionKey };
}

const digest = (text: string) => crypto.createHash('sha256').update(text).digest('hex');
const seal = (plain: string, key: Buffer, context: string): string => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(context));
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url');
};
const unseal = (value: string, key: Buffer, context: string): string => {
  const bytes = Buffer.from(value, 'base64url');
  if (bytes.length < 29) throw new Error('Invalid encrypted data');
  const cipher = crypto.createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
  cipher.setAAD(Buffer.from(context));
  cipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8');
};
export const encryptGoogleEditPayload = (value: string, context: string): string => seal(value, googleOAuthConfig().encryptionKey, context);
export const decryptGoogleEditPayload = (value: string, context: string): string => unseal(value, googleOAuthConfig().encryptionKey, context);

export async function beginGoogleConnection(db: Firestore, uid: string, email: string, config = googleOAuthConfig()): Promise<string> {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error('Invalid Google identity');
  const state = crypto.randomBytes(32).toString('base64url');
  const verifier = crypto.randomBytes(32).toString('base64url');
  const stateId = digest(state);
  const expiresAt = Date.now() + 10 * 60_000;
  const generationRef = db.collection('assistantGoogleOAuthGenerations').doc(uid);
  await db.runTransaction(async tx => {
    const generation = Number((await tx.get(generationRef)).data()?.generation || 0);
    tx.set(db.collection('assistantGoogleOAuthStates').doc(stateId), { uid, email: email.toLowerCase(), verifier: seal(verifier, config.encryptionKey, stateId), generation, expiresAt, ttlAt: new Date(expiresAt) });
  });
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({ client_id: config.clientId, redirect_uri: config.redirectUri, response_type: 'code', scope: 'openid email https://www.googleapis.com/auth/documents https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/gmail.readonly', access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', login_hint: email, state, code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256' }).toString();
  return url.toString();
}

export async function finishGoogleConnection(db: Firestore, state: string, code: string, config = googleOAuthConfig(), fetcher: Fetch = fetch): Promise<void> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(state) || !code || code.length > 4096) throw new Error('Invalid OAuth callback');
  const stateId = digest(state);
  const ref = db.collection('assistantGoogleOAuthStates').doc(stateId);
  const saved = await db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    const value = snap.data();
    if (!snap.exists || !value || value.expiresAt <= Date.now()) throw new Error('OAuth state expired');
    tx.delete(ref);
    return value;
  });
  const tokenResponse = await fetcher('https://oauth2.googleapis.com/token', { method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, code, code_verifier: unseal(saved.verifier, config.encryptionKey, stateId), grant_type: 'authorization_code', redirect_uri: config.redirectUri }), signal: AbortSignal.timeout(15_000) });
  const tokens = await tokenResponse.json();
  if (!tokenResponse.ok || typeof tokens.access_token !== 'string' || typeof tokens.refresh_token !== 'string') throw new Error('Google không cấp quyền offline');
  const scopes = typeof tokens.scope === 'string' ? tokens.scope.split(/\s+/) : [];
  if (!scopes.includes('https://www.googleapis.com/auth/documents') || !scopes.includes('https://www.googleapis.com/auth/spreadsheets')) throw new Error('Google chưa cấp đủ quyền tài liệu');
  const identityResponse = await fetcher('https://openidconnect.googleapis.com/v1/userinfo', { redirect: 'error', headers: { Authorization: `Bearer ${tokens.access_token}` }, signal: AbortSignal.timeout(15_000) });
  const identity = await identityResponse.json();
  if (!identityResponse.ok || identity.email_verified !== true || typeof identity.sub !== 'string' || typeof identity.email !== 'string' || identity.email.toLowerCase() !== saved.email) throw new Error('Tài khoản Google không khớp');
  const credentialRef = db.collection('assistantGoogleCredentials').doc(saved.uid);
  await db.runTransaction(async tx => {
    const generation = Number((await tx.get(db.collection('assistantGoogleOAuthGenerations').doc(saved.uid))).data()?.generation || 0);
    const credential = (await tx.get(credentialRef)).data();
    if (generation !== saved.generation || credential?.status === 'revoking') throw new Error('Quyền Google đã được thu hồi');
    // Người dùng có thể bỏ tick Drive/Lịch/Gmail ở màn đồng ý: lưu đúng các quyền thực có.
    tx.set(credentialRef, { email: saved.email, googleSub: identity.sub, refreshToken: seal(tokens.refresh_token, config.encryptionKey, saved.uid), scopes: scopes.slice(0, 20), status: 'active', updatedAt: Date.now() });
  });
}

export async function googleAccessToken(db: Firestore, uid: string, config = googleOAuthConfig(), fetcher: Fetch = fetch): Promise<string> {
  const credential = (await db.collection('assistantGoogleCredentials').doc(uid).get()).data();
  if (!credential || credential.status !== 'active' || typeof credential.refreshToken !== 'string') throw new Error('Chưa kết nối Google');
  const response = await fetcher('https://oauth2.googleapis.com/token', { method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, grant_type: 'refresh_token', refresh_token: unseal(credential.refreshToken, config.encryptionKey, uid) }), signal: AbortSignal.timeout(15_000) });
  const tokens = await response.json();
  if (!response.ok || typeof tokens.access_token !== 'string') throw new Error('Không gia hạn được quyền Google');
  return tokens.access_token;
}

export async function revokeGoogleConnection(db: Firestore, uid: string, config = googleOAuthConfig(), fetcher: Fetch = fetch): Promise<void> {
  const ref = db.collection('assistantGoogleCredentials').doc(uid);
  const nonce = crypto.randomBytes(16).toString('hex');
  const credential = await db.runTransaction(async tx => {
    const generationRef = db.collection('assistantGoogleOAuthGenerations').doc(uid);
    const generation = Number((await tx.get(generationRef)).data()?.generation || 0);
    const current = (await tx.get(ref)).data();
    tx.set(generationRef, { generation: generation + 1 });
    if (!current) return null;
    const stale = current.status === 'revoking' && Date.now() - Number(current.revokeStartedAt || 0) > 60_000;
    if ((current.status !== 'active' && !stale) || typeof current.refreshToken !== 'string') throw new Error('Không thể thu hồi quyền Google');
    tx.set(ref, { ...current, status: 'revoking', revokeNonce: nonce, revokeStartedAt: Date.now() });
    return current;
  });
  if (!credential) return;
  let revoked = false;
  try {
    const response = await fetcher('https://oauth2.googleapis.com/revoke', { method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: unseal(credential.refreshToken, config.encryptionKey, uid) }), signal: AbortSignal.timeout(15_000) });
    const error = !response.ok && response.status === 400 ? await response.json().catch(() => null) : null;
    revoked = response.ok || error?.error === 'invalid_token';
  } finally {
    await db.runTransaction(async tx => {
      const current = (await tx.get(ref)).data();
      if (current?.status !== 'revoking' || current.revokeNonce !== nonce) return;
      if (revoked) tx.delete(ref);
      else tx.set(ref, { email: credential.email, googleSub: credential.googleSub, refreshToken: credential.refreshToken, status: 'active', updatedAt: credential.updatedAt });
    });
  }
  if (!revoked) throw new Error('Không thể thu hồi quyền Google');
}

/** Các quyền Google đã cấp (bản kết nối cũ không lưu → chỉ Docs/Sheets). */
export async function googleGrantedScopes(db: Firestore, uid: string): Promise<string[]> {
  const credential = (await db.collection('assistantGoogleCredentials').doc(uid).get()).data();
  if (!credential || credential.status !== 'active') return [];
  return Array.isArray(credential.scopes) ? credential.scopes.map(String) : ['https://www.googleapis.com/auth/documents', 'https://www.googleapis.com/auth/spreadsheets'];
}
