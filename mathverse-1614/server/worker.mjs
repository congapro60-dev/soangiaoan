import { createMemoryStorage } from './memory.mjs';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });
const text = (body, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });
const hash = async (value) => {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
};
const randomToken = (bytes = 16) => {
  const value = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(value);
  return [...value].map((byte) => byte.toString(16).padStart(2, '0')).join('');
};
const parseToken = (request) => String(request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
const cleanAlias = (value) => String(value || '').trim().replace(/[<>]/g, '').slice(0, 40);
const activeHelp = (state) => ['invited', 'talking', 'check'].includes(state);
const parseOrigins = (value) => String(value || '').split(',').map((item) => item.trim()).filter(Boolean);
const defaultOrigins = () => parseOrigins(globalThis.process?.env?.ALLOWED_ORIGINS || '');
const originAllowed = (origin, allowedOrigins) => {
  if (!origin || !allowedOrigins.length) return false;
  return allowedOrigins.some((allowed) => {
    if (allowed === '*') return false;
    if (allowed === 'http://localhost' || allowed === 'http://127.0.0.1') {
      try { const url = new URL(origin); return url.protocol === 'http:' && url.hostname === allowed.slice(7) && (!url.port || /^\d+$/.test(url.port)); } catch { return false; }
    }
    return origin === allowed;
  });
};
const cors = (response, request, allowedOrigins) => {
  const origin = request.headers.get('origin');
  if (!origin || !originAllowed(origin, allowedOrigins)) return response;
  const headers = new Headers(response.headers);
  headers.set('access-control-allow-origin', origin);
  headers.set('access-control-allow-credentials', 'true');
  headers.append('vary', 'Origin');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
};
const roleAllowed = (role, action) => ({
  student: ['read-self', 'write-self'],
  teacher: ['read-all', 'write-all', 'control', 'delete'],
  screen: ['read-all', 'control-request'],
  observer: ['read-all'],
}[role] || []).includes(action);

export function createWorker({ storage = createMemoryStorage(), maxBody = 256 * 1024, now = () => Date.now(), allowedOrigins = defaultOrigins() } = {}) {
  const origins = Array.isArray(allowedOrigins) ? allowedOrigins : parseOrigins(allowedOrigins);
  const readJson = async (request) => {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > maxBody) { const error = new Error('body too large'); error.status = 413; throw error; }
    try { return JSON.parse(raw || '{}'); } catch { const error = new Error('invalid JSON'); error.status = 400; throw error; }
  };
  const issue = async (roomId, session) => {
    const token = `${session.role}.${randomToken()}`;
    await storage.createSession(await hash(token), { ...session, roomId, expiresAt: now() + 30 * 86400000, revoked: false });
    return token;
  };
  const auth = async (request, roomId, action) => {
    const raw = parseToken(request);
    if (!raw) return null;
    const session = await storage.getSession(await hash(raw));
    if (!session || session.roomId !== roomId || session.revoked || session.expiresAt <= now() || !roleAllowed(session.role, action)) return null;
    return session;
  };
  const publicHelp = (help, { requester = true, helper = false } = {}) => ({ id: help.id, pid: help.pid, alias: requester ? help.alias : '', code: help.code, state: help.state, helperPid: help.helperPid || '', helperAlias: helper ? help.helperAlias || '' : '' });
  const board = async (roomId, session) => {
    let helps = await storage.listHelps(roomId);
    for (const help of helps) if (activeHelp(help.state) && help.expiresAt <= now()) await storage.updateHelp(roomId, help.id, { state: 'expired', updatedAt: now() });
    helps = await storage.listHelps(roomId);
    const [identities, skills] = await Promise.all([storage.listIdentities(roomId), storage.listSkills(roomId)]);
    const codeMap = new Map();
    for (const skill of skills) codeMap.set(`${skill.pid}:${skill.code}`, skill);
    const activeHelpCount = (pid) => helps.filter((help) => activeHelp(help.state) && help.helperPid === pid).length;
    const helperRows = identities.filter((identity) => identity.helpCount + activeHelpCount(identity.pid) < 3).map((identity) => ({ pid: identity.pid, alias: identity.alias, codes: skills.filter((skill) => skill.pid === identity.pid && ['ind', 'retry'].includes(skill.level)).map((skill) => skill.code) }));
    const active = helps.filter((help) => activeHelp(help.state));
    if (session.role !== 'student') return {
      requests: active.map((help) => publicHelp(help, { requester: true, helper: true })),
      helpers: helperRows,
    };
    const own = active.filter((help) => help.pid === session.pid).map((help) => publicHelp(help, { requester: true, helper: true }));
    const accepted = active.filter((help) => help.helperPid === session.pid && help.pid !== session.pid).map((help) => publicHelp(help, { requester: true, helper: true }));
    const eligibleOpen = active.filter((help) => help.pid !== session.pid && !help.helperPid && codeMap.get(`${session.pid}:${help.code}`)?.level && ['ind', 'retry'].includes(codeMap.get(`${session.pid}:${help.code}`).level)).map((help) => publicHelp(help, { requester: false }));
    const visibleCodes = new Set([...own.map((help) => help.code), ...eligibleOpen.map((help) => help.code)]);
    return {
      requests: [...own, ...accepted, ...eligibleOpen],
      helpers: helperRows.filter((helper) => helper.pid !== session.pid).map((helper) => ({ ...helper, codes: helper.codes.filter((code) => visibleCodes.has(code)) })).filter((helper) => helper.codes.length),
    };
  };
  const route = async (request) => {
    const url = new URL(request.url);
    const parts = url.pathname.split('/').filter(Boolean);
    if (request.method === 'POST' && parts.length === 1 && parts[0] === 'rooms') {
      const body = await readJson(request);
      if (!body?.id || !body?.teacherCode || !body?.studentCode) return json({ error: 'invalid room' }, 400);
      const [teacherHash, studentHash, screenHash, observerHash] = await Promise.all([body.teacherCode, body.studentCode, body.screenCode || body.studentCode, body.observerCode || body.studentCode].map(hash));
      const room = { id: String(body.id), teacherHash, studentHash, screenHash, observerHash, lessonSid: String(body.sid || ''), createdAt: now(), expiresAt: now() + (Number(body.retentionDays || 30) * 86400000), ctrl: { slide: null, paused: false }, controlRequests: [], nextSeq: 0 };
      await storage.createRoom(room);
      return json({ room: room.id, joinCode: randomToken(4).toUpperCase() }, 201);
    }
    if (parts[0] !== 'rooms' || !parts[1]) return text('not found', 404);
    const roomId = decodeURIComponent(parts[1]);
    const room = await storage.getRoom(roomId);
    if (!room) return json({ error: 'room not found' }, 404);

    if (request.method === 'POST' && parts[2] === 'join') {
      const body = await readJson(request);
      const role = String(body.role || 'student');
      const inputHash = await hash(String(body.code || ''));
      const valid = role === 'teacher' ? inputHash === room.teacherHash : role === 'student' ? inputHash === room.studentHash : role === 'screen' ? inputHash === room.screenHash : role === 'observer' ? inputHash === room.observerHash : false;
      if (!valid) {
        const attempt = await storage.recordAttempt(roomId, request.headers.get('cf-connecting-ip') || 'local', now());
        return json({ error: attempt.allowed ? 'invalid code' : 'too many attempts' }, attempt.allowed ? 403 : 429);
      }
      if (role === 'student') {
        const alias = cleanAlias(body.alias);
        if (!alias) return json({ error: 'alias required' }, 400);
        const suppliedDeviceHash = body.deviceKey ? await hash(String(body.deviceKey)) : '';
        const existing = await storage.getIdentityByAlias(roomId, alias);
        let identity;
        let deviceKey = '';
        if (existing) {
          if (!body.pid || body.pid !== existing.pid || !suppliedDeviceHash || suppliedDeviceHash !== existing.deviceHash) return json({ error: 'identity proof required' }, 403);
          identity = existing;
        } else {
          if (body.pid || body.deviceKey || await storage.getIdentityByDeviceHash(roomId, suppliedDeviceHash)) return json({ error: 'identity conflict' }, 403);
          deviceKey = randomToken(24);
          identity = await storage.createIdentity(roomId, { alias, pid: `p-${randomToken(8)}`, deviceHash: await hash(deviceKey), createdAt: now() });
          if (!identity) return json({ error: 'identity conflict' }, 409);
        }
        const sid = String(body.sid || room.lessonSid || `lesson-${now()}`);
        if (room.lessonSid && body.sid && sid !== room.lessonSid) return json({ error: 'lesson session mismatch' }, 409);
        const token = await issue(roomId, { role, sid, pid: identity.pid, alias: identity.alias });
        return json({ token, role, room: roomId, sid, pid: identity.pid, ...(deviceKey ? { deviceKey } : {}) });
      }
      const sid = role === 'teacher' ? String(body.sid || room.lessonSid || `lesson-${now()}`) : '';
      if (role === 'teacher' && sid !== room.lessonSid) await storage.updateRoom(roomId, { lessonSid: sid });
      const token = await issue(roomId, { role, sid, pid: '', alias: '' });
      return json({ token, role, room: roomId, ...(sid ? { sid } : {}) });
    }

    if (request.method === 'GET' && parts[2] === 'state') {
      const raw = parseToken(request); const known = raw ? await storage.getSession(await hash(raw)) : null;
      const session = await auth(request, roomId, known?.role === 'student' ? 'read-self' : 'read-all');
      if (!session) return json({ error: 'forbidden' }, 403);
      const cursor = Number(url.searchParams.get('cursor') || 0);
      const all = await storage.listEvents(roomId, cursor);
      const events = session.role === 'student' ? all.filter((event) => event.pid === session.pid) : all;
      return json({ room: roomId, cursor: all.reduce((max, event) => Math.max(max, Number(event.seq || 0)), cursor), events, ctrl: room.ctrl });
    }
    if (request.method === 'POST' && parts[2] === 'events') {
      if (Number(request.headers.get('content-length') || 0) > maxBody) return json({ error: 'body too large' }, 413);
      const raw = parseToken(request); const known = raw ? await storage.getSession(await hash(raw)) : null;
      const session = await auth(request, roomId, known?.role === 'student' ? 'write-self' : 'write-all');
      if (!session) return json({ error: 'forbidden' }, 403);
      const body = await readJson(request);
      const events = Array.isArray(body?.events) ? body.events : [];
      if (events.length > 500) return json({ error: 'too many events' }, 413);
      for (const event of events) if (!event?.id || String(event.text || '').length > 500) return json({ error: 'invalid event' }, 413);
      const normalized = events.map((event) => ({ ...event, sid: session.sid || String(event.sid || ''), pid: session.pid || null, alias: session.alias || undefined, clientSeq: undefined }));
      const result = await storage.appendEvents(roomId, normalized);
      return json({ ...result, ctrl: room.ctrl });
    }
    if (request.method === 'GET' && parts[2] === 'board') {
      const raw = parseToken(request); const known = raw ? await storage.getSession(await hash(raw)) : null;
      const session = await auth(request, roomId, known?.role === 'student' ? 'read-self' : 'read-all');
      if (!session) return json({ error: 'forbidden' }, 403);
      return json(await board(roomId, session));
    }
    if (request.method === 'POST' && parts[2] === 'help') {
      const body = await readJson(request);
      const action = String(body.action || '');
      const raw = parseToken(request); const known = raw ? await storage.getSession(await hash(raw)) : null;
      const session = await auth(request, roomId, known?.role === 'student' ? 'write-self' : 'read-all');
      if (!session) return json({ error: 'forbidden' }, 403);
      if (action === 'request') {
        if (session.role !== 'student' || !String(body.code || '').trim()) return json({ error: 'invalid help request' }, 400);
        const help = await storage.createHelp(roomId, { id: `h-${randomToken(8)}`, requestId: String(body.requestId || ''), sid: session.sid, pid: session.pid, alias: session.alias, code: String(body.code).slice(0, 40), state: 'invited', helperPid: '', helperAlias: '', createdAt: now(), updatedAt: now(), expiresAt: now() + 180000 });
        return help ? json({ help: publicHelp(help) }, 201) : json({ error: 'help capacity reached' }, 409);
      }
      const help = await storage.getHelp(roomId, String(body.id || ''));
      if (!help) return json({ error: 'help not found' }, 404);
      const participant = session.pid === help.pid || session.pid === help.helperPid;
      if (action === 'accept') {
        if (session.role !== 'student') return json({ error: 'forbidden' }, 403);
        const accepted = await storage.acceptHelp(roomId, help.id, session.pid, session.alias, now());
        return accepted ? json({ help: publicHelp(accepted) }) : json({ error: 'help unavailable' }, 409);
      }
      if (!participant && session.role !== 'teacher') return json({ error: 'forbidden' }, 403);
      if (action === 'done' || action === 'failed') return json({ error: 'help state is server-managed' }, 403);
      const nextState = action === 'decline' ? 'failed' : '';
      if (!nextState) return json({ error: 'unknown help action' }, 400);
      const updated = await storage.updateHelp(roomId, help.id, { state: nextState, updatedAt: now() });
      return json({ help: publicHelp(updated) });
    }
    if (request.method === 'POST' && parts[2] === 'control') {
      const session = await auth(request, roomId, 'control');
      if (!session) return json({ error: 'forbidden' }, 403);
      const body = await readJson(request); room.ctrl = { ...room.ctrl, ...(body.patch || {}) }; await storage.updateRoom(roomId, { ctrl: room.ctrl });
      return json({ ctrl: room.ctrl });
    }
    if (request.method === 'POST' && parts[2] === 'control-request') {
      const session = await auth(request, roomId, 'control-request');
      if (!session) return json({ error: 'forbidden' }, 403);
      const body = await readJson(request); room.controlRequests = [...room.controlRequests.slice(-49), { role: session.role, patch: body.patch || {}, at: now() }]; await storage.updateRoom(roomId, { controlRequests: room.controlRequests });
      return json({ accepted: true });
    }
    if (request.method === 'DELETE' && parts[2] === 'sessions' && parts[3]) {
      const session = await auth(request, roomId, 'delete');
      if (!session) return json({ error: 'forbidden' }, 403);
      const sid = decodeURIComponent(parts[3]); await storage.revokeSessions({ roomId, sid });
      return json({ deleted: await storage.deleteEventsBySid(roomId, sid) });
    }
    return text('not found', 404);
  };
  return { fetch: async (request) => {
    if (request.method === 'OPTIONS') {
      const origin = request.headers.get('origin');
      if (!origin || !originAllowed(origin, origins)) return new Response(null, { status: 204 });
      return new Response(null, { status: 204, headers: {
        'access-control-allow-origin': origin,
        'access-control-allow-credentials': 'true',
        'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
        'access-control-allow-headers': 'authorization, content-type',
        'access-control-max-age': '600',
        vary: 'Origin',
      } });
    }
    try { return cors(await route(request), request, origins); } catch (error) { return cors(json({ error: error.message }, error.status || 500), request, origins); }
  }, storage };
}
