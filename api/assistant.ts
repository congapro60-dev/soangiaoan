import { runAiWatch } from './_ai-watch.js';
import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  cancelLinkCode, claimAssistantRequestNonce, consumeLinkCode, createLinkCode,
  isAllowedZaloOaId, listActiveChannelLinks, listAssistantShares, createAssistantShare, revokeAssistantShare, resolveChannelActor, revokeLink,
  validateChannelIdentity, verifyAssistantServiceSignature, verifyFirebaseIdToken,
} from './_assistant-auth.js';
import { beginGoogleConnection, finishGoogleConnection, googleOAuthConfig, revokeGoogleConnection } from './_assistant-google-oauth.js';
import {
  auditAssistantEvent,
  auditAssistantRead,
  cancelAssistantConfirmation,
  createAssistantConfirmation,
  inspectAssistantConfirmation,
  isAssistantToolExecutable,
  executeAssistantConfirmation,
} from './_assistant-confirmations.js';
import { executeAssistantTool } from './_assistant-executors.js';
import { buildAssistantRequestHash } from './_assistant-core.js';
import { getAssistantJobStatus } from './_assistant-jobs.js';
import { runAssistantReadTool } from './_assistant-tools.js';
import type { AssistantToolName, Channel } from './_assistant-types.js';
import { handleZaloBotWebhook } from './_assistant-zalo-bot.js';
import { drainPendingGroupQueues, reportInterruptedGroupJobs } from './_assistant-zalo-group.js';
import { runDeadlineBatch } from './_assistant-deadline-runtime.js';
import { getAdminDb } from './_exam-core.js';
import { secretEqual } from './_assistant-zalo-send.js';

export const config = { api: { bodyParser: false } };
const bearer = (value: string | undefined) => value?.startsWith('Bearer ') ? value.slice(7).trim() : '';
const header = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] || '' : value || '';
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const requestId = (value: unknown) => {
  const id = text(value);
  return id && /^[A-Za-z0-9._:-]{1,128}$/.test(id) ? id : '';
};

export interface GatewayEnvelope {
  action: string;
  requestId: string;
  channel?: Channel;
  channelAccountId?: string;
  channelUserId?: string;
  channelChatId?: string;
  payload: Record<string, unknown>;
}

export const normalizeGatewayEnvelope = (body: Record<string, unknown>): GatewayEnvelope => {
  const action = text(body.action);
  const suppliedRequestId = requestId(body.requestId);
  if (!action || (body.requestId !== undefined && !suppliedRequestId)) throw new Error('Invalid request');
  const rawChannel = text(body.channel);
  if (rawChannel && rawChannel !== 'telegram' && rawChannel !== 'zalo_oa' && rawChannel !== 'zalo_bot') throw new Error('Unsupported channel');
  const channel = rawChannel as Channel | undefined;
  const account = text(body.channelAccountId);
  const user = text(body.channelUserId);
  const chat = text(body.channelChatId);
  if (channel && (!account || !user)) throw new Error('Invalid request');
  if (channel === 'telegram' && !/^\d+$/.test(user)) throw new Error('Invalid Telegram user ID');
  if (channel === 'telegram' && chat !== user) throw new Error('Telegram linking requires a private chat');
  return {
    action,
    requestId: suppliedRequestId || crypto.randomUUID(),
    ...(channel ? { channel, channelAccountId: account, channelUserId: user, ...(chat ? { channelChatId: chat } : {}) } : {}),
    payload: body,
  };
};

const rawRequestBody = (req: VercelRequest): string => {
  const raw = (req as VercelRequest & { rawBody?: string | Buffer }).rawBody;
  if (Buffer.isBuffer(raw)) return raw.toString('utf8');
  if (typeof raw === 'string') return raw;
  return typeof req.body === 'string' ? req.body : '';
};
const readRequestBody = async (req: VercelRequest): Promise<string> => {
  const existing = rawRequestBody(req);
  if (existing) return existing;
  const stream = req as unknown as AsyncIterable<Buffer | string>;
  if (typeof stream[Symbol.asyncIterator] !== 'function') return '';
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
};
const parseBody = (raw: string): Record<string, unknown> => {
  if (!raw) throw new Error('Invalid request');
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid request');
  return parsed as Record<string, unknown>;
};
const safeError = (res: VercelResponse, status: number, requestIdValue: string, code: string) =>
  res.status(status).json({ kind: 'error', code, requestId: requestIdValue });
const notImplemented = (res: VercelResponse, id: string) => safeError(res, 501, id, 'NOT_IMPLEMENTED');
const objectPayload = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const stringListPayload = (value: unknown): string[] | undefined => {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || !value.every(item => typeof item === 'string')) throw new Error('Invalid confirmation list');
  return value as string[];
};
const idsFromArgs = (args: Record<string, unknown>): string[] => ['classId', 'studentId', 'assignmentId', 'lessonPlanId', 'examId', 'jobId'].flatMap(key => typeof args[key] === 'string' && args[key].trim() ? [args[key] as string] : []);
const auditedReadTools = new Set(['getClassSummary', 'listStudents', 'getStudentTeacherSummary', 'listAssignments', 'getAssignmentSubmissionSummary', 'getStudentSubmissionHistory', 'getApprovedGradeSummary', 'getAdaptiveProgressSummary']);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Zalo verify webhook bằng GET/HEAD ngay sau setWebhook — phải trả 2xx thì verify mới đạt.
  // CHỈ query `?transport=zalo_bot` mới chọn nhánh này: header `x-bot-api-secret-token`
  // KHÔNG được dùng để chọn transport, vì như vậy là mở đường bỏ qua HMAC của gateway thường
  // (test "standard HTTP route cannot bypass HMAC with webhook headers" khoá điều này).
  const transport = String((req.query as Record<string, unknown> | undefined)?.transport || '');
  if (transport === 'google_oauth_callback') {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Set-Cookie', 'assistant_google_state=; Path=/api/assistant; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
    if (req.method !== 'GET') return res.status(405).send('Phương thức không hợp lệ.');
    try {
      const state = text(req.query?.state);
      if (!state || !secretEqual(state, text(req.cookies?.assistant_google_state))) throw new Error('OAuth browser mismatch');
      await finishGoogleConnection(getAdminDb(), state, text(req.query?.code));
      return res.status(200).send('Đã kết nối tài khoản Google. Bạn có thể đóng trang này.');
    } catch {
      return res.status(400).send('Không thể kết nối Google. Hãy thử lại từ Cài đặt.');
    }
  }
  if (transport === 'deadline') {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET') return res.status(405).json({ code: 'METHOD_NOT_ALLOWED' });
    // Two server-only secrets, each ≥32 chars: ZALO_DEADLINE_CRON_SECRET for the GitHub poller, CRON_SECRET for Vercel Cron.
    const token = bearer(header(req.headers.authorization));
    const accepted = [process.env.ZALO_DEADLINE_CRON_SECRET, process.env.CRON_SECRET].filter((s): s is string => typeof s === 'string' && s.length >= 32);
    if (!accepted.some(secret => secretEqual(token, secret))) return res.status(401).json({ code: 'UNAUTHORIZED' });
    const after = text(req.query?.after);
    if (after && !/^[A-Za-z0-9_-]{1,200}$/.test(after)) return res.status(400).json({ code: 'INVALID_REQUEST' });
    try {
      const result = await runDeadlineBatch(getAdminDb(), after);
      if (!after && process.env.ZALO_BOT_ID && process.env.ZALO_BOT_TOKEN) {
        const groups = await drainPendingGroupQueues(getAdminDb(), process.env.ZALO_BOT_ID, process.env.ZALO_BOT_TOKEN).catch(() => 0);
        const interruptedJobs = await reportInterruptedGroupJobs(getAdminDb(), process.env.ZALO_BOT_ID, process.env.ZALO_BOT_TOKEN).catch(() => 0);
        if (groups || interruptedJobs) return res.status(200).json({ ...result, groupQueues: groups, interruptedJobs });
      }
      return res.status(200).json(result);
    }
    catch { return res.status(503).json({ error: 'Chưa đọc được danh sách lớp; bộ lập lịch cần thử lại sau.' }); }
  }
  if (transport === 'ai-watch') {
    // Canh khoá AI chấm bài + giá Vilao (26/11). Cùng khoá bí mật với bộ nhắc việc (GitHub gọi mỗi giờ).
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET') return res.status(405).json({ code: 'METHOD_NOT_ALLOWED' });
    const token = bearer(header(req.headers.authorization));
    const accepted = [process.env.ZALO_DEADLINE_CRON_SECRET, process.env.CRON_SECRET].filter((s): s is string => typeof s === 'string' && s.length >= 32);
    if (!accepted.some(secret => secretEqual(token, secret))) return res.status(401).json({ code: 'UNAUTHORIZED' });
    const balanceRaw = text(req.query?.balance);
    const setBalance = balanceRaw ? Number(balanceRaw.replace(/[.,\s₫]/g, '')) : undefined;
    if (setBalance !== undefined && (!Number.isFinite(setBalance) || setBalance < 0 || setBalance > 1e9)) return res.status(400).json({ code: 'INVALID_REQUEST' });
    const balanceAtRaw = text(req.query?.balanceAt);
    const balanceAtMs = balanceAtRaw ? Date.parse(balanceAtRaw) : NaN;
    try { return res.status(200).json(await runAiWatch(getAdminDb(), { force: text(req.query?.force) === '1', digest: text(req.query?.digest) === '1', setBalance, setBalanceAt: Number.isFinite(balanceAtMs) ? balanceAtMs : undefined })); }
    catch (error) { console.error(`[ai-watch] ${(error instanceof Error ? error.message : 'unknown').slice(0, 200)}`); return res.status(503).json({ error: 'Chưa chạy được lượt canh khoá AI.' }); }
  }
  if (transport === 'zalo_bot' && req.method !== 'POST') { res.status(200).json({ ok: true }); return; }
  if (req.method !== 'POST') return res.status(405).json({ kind: 'error', code: 'METHOD_NOT_ALLOWED' });
  if (transport === 'zalo_bot') {
    await handleZaloBotWebhook(req, res);
    return;
  }
  let envelope: GatewayEnvelope | undefined;
  try {
    const rawBody = await readRequestBody(req);
    const body = parseBody(rawBody);
    envelope = normalizeGatewayEnvelope(body);
    const { action, requestId: id } = envelope;
    if (action === 'connectGoogle') {
      const token = bearer(header(req.headers.authorization));
      if (!token) return safeError(res, 401, id, 'UNAUTHORIZED');
      const uid = await verifyFirebaseIdToken(token);
      const oauthConfig = googleOAuthConfig();
      const callback = new URL(oauthConfig.redirectUri);
      if (header(req.headers.origin) !== callback.origin || callback.pathname !== '/api/assistant' || callback.searchParams.get('transport') !== 'google_oauth_callback') return safeError(res, 400, id, 'OAUTH_ORIGIN_MISMATCH');
      const url = await beginGoogleConnection(getAdminDb(), uid, text(envelope.payload.email), oauthConfig);
      const state = new URL(url).searchParams.get('state');
      res.setHeader('Set-Cookie', `assistant_google_state=${state}; Path=/api/assistant; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ kind: 'answer', requestId: id, result: { url } });
    }
    if (action === 'googleConnectionStatus' || action === 'disconnectGoogle') {
      const token = bearer(header(req.headers.authorization));
      if (!token) return safeError(res, 401, id, 'UNAUTHORIZED');
      const uid = await verifyFirebaseIdToken(token);
      const db = getAdminDb();
      res.setHeader('Cache-Control', 'no-store');
      if (action === 'disconnectGoogle') {
        await revokeGoogleConnection(db, uid);
        return res.status(200).json({ kind: 'answer', requestId: id, result: { connected: false } });
      }
      const credential = (await db.collection('assistantGoogleCredentials').doc(uid).get()).data();
      return res.status(200).json({ kind: 'answer', requestId: id, result: { connected: credential?.status === 'active', email: credential?.status === 'active' ? credential.email : null } });
    }
    const adapterAction = action === 'consumeLinkCode' || Boolean(envelope.channel);
    if (adapterAction) {
      const timestamp = header(req.headers['x-assistant-timestamp']);
      const nonce = header(req.headers['x-assistant-nonce']);
      const signature = header(req.headers['x-assistant-signature']);
      if (!verifyAssistantServiceSignature(rawBody, timestamp, nonce, signature, process.env.SMARTPLAN_ASSISTANT_SECRET)) return safeError(res, 401, id, 'UNAUTHORIZED');
      await claimAssistantRequestNonce(nonce);
      if (envelope.channel === 'zalo_oa' && !isAllowedZaloOaId(envelope.channelAccountId || '')) return safeError(res, 401, id, 'UNAUTHORIZED');
      if (envelope.channel) validateChannelIdentity({
        channel: envelope.channel,
        channelAccountId: envelope.channelAccountId!,
        channelUserId: envelope.channelUserId!,
        channelChatId: envelope.channelChatId,
        verifiedChannelAccountId: envelope.channel === 'zalo_oa' ? envelope.channelAccountId : undefined,
      });
    }
    if (action === 'createLinkCode') {
      const token = bearer(req.headers.authorization);
      if (!token) return safeError(res, 401, id, 'UNAUTHORIZED');
      return res.status(200).json({ kind: 'answer', requestId: id, result: await createLinkCode(token) });
    }
    if (action === 'consumeLinkCode') {
      if (!envelope.channel) throw new Error('Invalid request');
      await consumeLinkCode(text(envelope.payload.code), {
        channel: envelope.channel, channelAccountId: envelope.channelAccountId!, channelUserId: envelope.channelUserId!,
        channelChatId: envelope.channelChatId,
        verifiedChannelAccountId: envelope.channel === 'zalo_oa' ? envelope.channelAccountId : undefined,
      });
      return res.status(200).json({ kind: 'answer', requestId: id, result: { linked: true } });
    }
    if (action === 'revokeLink' || action === 'revokeChannelLink' || action === 'cancelLinkCode') {
      const token = bearer(req.headers.authorization);
      if (!token) return safeError(res, 401, id, 'UNAUTHORIZED');
      const linkId = text(envelope.payload.linkId);
      if (!linkId) throw new Error('Invalid request');
      if (action === 'cancelLinkCode') await cancelLinkCode(token, linkId);
      else await revokeLink(token, linkId);
      return res.status(200).json({ kind: 'answer', requestId: id, result: { ok: true } });
    }
    if (action === 'listChannelLinks') {
      const token = bearer(req.headers.authorization);
      if (!token) return safeError(res, 401, id, 'UNAUTHORIZED');
      return res.status(200).json({ kind: 'answer', requestId: id, result: { links: await listActiveChannelLinks(token) } });
    }
    if (action === 'createShare') {
      const token = bearer(req.headers.authorization);
      if (!token) return safeError(res, 401, id, 'UNAUTHORIZED');
      const resourceType = text(envelope.payload.resourceType);
      const role = text(envelope.payload.role);
      const result = await createAssistantShare(token, { resourceType: resourceType as 'class' | 'lessonPlan', resourceId: text(envelope.payload.resourceId), granteeUid: text(envelope.payload.granteeUid), role: role as 'read' | 'write', expiresAt: envelope.payload.expiresAt as number | undefined });
      return res.status(200).json({ kind: 'answer', requestId: id, result });
    }
    if (action === 'listShares') {
      const token = bearer(req.headers.authorization);
      if (!token) return safeError(res, 401, id, 'UNAUTHORIZED');
      return res.status(200).json({ kind: 'answer', requestId: id, result: { shares: await listAssistantShares(token) } });
    }
    if (action === 'revokeShare') {
      const token = bearer(req.headers.authorization);
      if (!token) return safeError(res, 401, id, 'UNAUTHORIZED');
      await revokeAssistantShare(token, text(envelope.payload.shareId));
      return res.status(200).json({ kind: 'answer', requestId: id, result: { ok: true } });
    }
    if (action === 'prepareConfirmation') {
      if (!envelope.channel) throw new Error('Invalid request');
      if (!envelope.payload.requestId || typeof envelope.payload.requestId !== 'string' || !text(envelope.payload.requestId)) throw new Error('Confirmation request ID required');
      const actor = await resolveChannelActor(envelope.channel, envelope.channelAccountId!, envelope.channelUserId!, envelope.channelChatId);
      const args = objectPayload(envelope.payload.args);
      const result = await createAssistantConfirmation({
        actor,
        requestId: id,
        toolName: text(envelope.payload.toolName),
        payload: args,
        preview: text(envelope.payload.preview),
        resourceIds: stringListPayload(envelope.payload.resourceIds),
        recipients: stringListPayload(envelope.payload.recipients),
        resourceScopes: envelope.payload.resourceScopes,
      });
      return res.status(200).json({ kind: 'confirmation', requestId: id, result });
    }
    if (action === 'cancel') {
      if (!envelope.channel) throw new Error('Invalid request');
      const actor = await resolveChannelActor(envelope.channel, envelope.channelAccountId!, envelope.channelUserId!, envelope.channelChatId);
      const confirmationId = text(envelope.payload.confirmationId);
      const requestHash = text(envelope.payload.requestHash);
      if (!confirmationId || !requestHash) throw new Error('Invalid confirmation');
      const result = await cancelAssistantConfirmation({ actor, confirmationId, requestHash });
      return res.status(200).json({ kind: 'confirmation', requestId: id, result });
    }
    if (action === 'confirm') {
      if (!envelope.channel) throw new Error('Invalid request');
      const actor = await resolveChannelActor(envelope.channel, envelope.channelAccountId!, envelope.channelUserId!, envelope.channelChatId);
      const confirmationId = text(envelope.payload.confirmationId);
      const requestHash = text(envelope.payload.requestHash);
      if (!confirmationId || !requestHash) throw new Error('Invalid confirmation');
      const confirmation = await inspectAssistantConfirmation({ actor, confirmationId });
      if (confirmation.requestHash !== requestHash) {
        await auditAssistantEvent(actor, confirmation.toolName as AssistantToolName, 'denied', requestHash, confirmationId, [], 'HASH_MISMATCH');
        throw new Error('Confirmation identity or payload changed');
      }
      if (!isAssistantToolExecutable(confirmation.toolName as AssistantToolName)) {
        await auditAssistantEvent(actor, confirmation.toolName as AssistantToolName, 'denied', requestHash, confirmationId, [], 'NOT_IMPLEMENTED');
        return notImplemented(res, id);
      }
      const result = await executeAssistantConfirmation({
        actor,
        confirmationId,
        requestHash,
        execute: ({ confirmationId: confirmedId, toolName, payload, actor: confirmedActor }) => executeAssistantTool({
          actor: confirmedActor,
          confirmationId: confirmedId,
          toolName,
          payload,
        }),
      });
      return res.status(200).json({ kind: 'confirmation', requestId: id, result });
    }
    if (action === 'jobStatus') {
      if (!envelope.channel) throw new Error('Invalid request');
      const actor = await resolveChannelActor(envelope.channel, envelope.channelAccountId!, envelope.channelUserId!, envelope.channelChatId);
      const result = await getAssistantJobStatus({ actor, jobId: text(envelope.payload.jobId) });
      return res.status(200).json({ kind: 'job', requestId: id, result });
    }
    if (action === 'readTool') {
      if (!envelope.channel) throw new Error('Invalid request');
      const actor = await resolveChannelActor(envelope.channel, envelope.channelAccountId!, envelope.channelUserId!, envelope.channelChatId);
      const toolName = text(envelope.payload.toolName);
      const args = envelope.payload.args && typeof envelope.payload.args === 'object' && !Array.isArray(envelope.payload.args) ? envelope.payload.args as Record<string, unknown> : {};
      const result = await runAssistantReadTool(toolName, args, actor);
      if (auditedReadTools.has(toolName)) {
        const requestHash = buildAssistantRequestHash({ actor, toolName, resourceIds: idsFromArgs(args), recipients: [], payload: args });
        await auditAssistantRead(actor, toolName as AssistantToolName, idsFromArgs(args), requestHash);
      }
      return res.status(200).json({ kind: 'answer', requestId: id, result });
    }
    if (action === 'chat') return notImplemented(res, id);
    return safeError(res, 400, id, 'UNKNOWN_ACTION');
  } catch (error) {
    const id = envelope?.requestId || '';
    const message = error instanceof Error ? error.message : '';
    const auth = /authentication|required|token|unauthorized|replay|private chat|unknown oa|already linked/i.test(message);
    return safeError(res, auth ? 401 : 400, id, auth ? 'UNAUTHORIZED' : 'INVALID_REQUEST');
  }
}
