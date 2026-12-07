import { createMemoryStorage } from './memory.mjs';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });
const text = (body, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });
const hash = async (value) => {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
};
const randomToken = (bytes = 16) => { const value = new Uint8Array(bytes); globalThis.crypto.getRandomValues(value); return [...value].map((byte) => byte.toString(16).padStart(2, '0')).join(''); };
const code = () => randomToken(4).toUpperCase();
const parseToken = (request) => String(request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
const roleAllowed = (role, action) => ({ student: ['read-self', 'write-self'], teacher: ['read-all', 'write-all', 'control', 'delete'], screen: ['read-all', 'control-request'], observer: ['read-all'] }[role] || []).includes(action);

export function createWorker({ storage = createMemoryStorage(), maxBody = 256 * 1024, now = () => Date.now() } = {}) {
  const sessions = new Map();
  const attempts = new Map();
  const auth = async (request, roomId, action) => {
    const token = parseToken(request);
    const session = sessions.get(token);
    if (!session || session.room !== roomId || session.revoked || session.expiresAt <= now() || !roleAllowed(session.role, action)) return null;
    return session;
  };
  const issue = (room, role, sid = '', expiresAt = now() + 30 * 86400000) => { const token = `${role}.${randomToken()}`; sessions.set(token, { room, role, sid, token, expiresAt, revoked: false }); return token; };
  const readJson = async (request) => {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > maxBody) { const error = new Error('body too large'); error.status = 413; throw error; }
    try { return JSON.parse(raw || '{}'); } catch { const error = new Error('invalid JSON'); error.status = 400; throw error; }
  };
  const route = async (request) => {
    const url = new URL(request.url);
    const parts = url.pathname.split('/').filter(Boolean);
    if (request.method === 'POST' && parts.length === 1 && parts[0] === 'rooms') {
      const body = await readJson(request);
      if (!body?.id || !body?.teacherCode || !body?.studentCode) return json({ error: 'invalid room' }, 400);
      const [teacherHash, studentHash, screenHash, observerHash] = await Promise.all([body.teacherCode, body.studentCode, body.screenCode || body.studentCode, body.observerCode || body.studentCode].map(hash));
      const room = { id: body.id, teacherHash, studentHash, screenHash, observerHash, createdAt: now(), expiresAt: now() + (Number(body.retentionDays || 30) * 86400000), ctrl: { slide: null, paused: false }, controlRequests: [] };
      await storage.createRoom(room);
      return json({ room: room.id, joinCode: code() }, 201);
    }
    if (parts[0] !== 'rooms' || !parts[1]) return text('not found', 404);
    const roomId = decodeURIComponent(parts[1]);
    const room = await storage.getRoom(roomId);
    if (!room) return json({ error: 'room not found' }, 404);
    if (request.method === 'POST' && parts[2] === 'join') {
      const body = await readJson(request);
      const role = String(body.role || 'student');
      const inputHash = await hash(String(body.code || ''));
      const key = `${roomId}:${request.headers.get('cf-connecting-ip') || 'local'}`;
      const count = attempts.get(key) || 0;
      if (count >= 8) return json({ error: 'too many attempts' }, 429);
      attempts.set(key, count + 1);
      const valid = role === 'teacher' ? inputHash === room.teacherHash : role === 'student' ? inputHash === room.studentHash : role === 'screen' ? inputHash === room.screenHash : role === 'observer' ? inputHash === room.observerHash : false;
      if (!valid) return json({ error: 'invalid code' }, 403);
      const sid = role === 'student' ? String(body.sid || '') : '';
      if (role === 'student' && !sid) return json({ error: 'sid required' }, 400);
      return json({ token: issue(roomId, role, sid), role, room: roomId });
    }
    if (request.method === 'GET' && parts[2] === 'state') {
      const token = parseToken(request);
      const known = sessions.get(token);
      const session = await auth(request, roomId, known?.role === 'student' ? 'read-self' : 'read-all');
      if (!session) return json({ error: 'forbidden' }, 403);
      const cursor = Number(url.searchParams.get('cursor') || 0);
      const all = await storage.listEvents(roomId, cursor);
      const events = session.role === 'student' ? all.filter((e) => e.sid === session.sid) : all;
      return json({ room: roomId, cursor: events.reduce((m, e) => Math.max(m, Number(e.seq || 0)), cursor), events, ctrl: room.ctrl });
    }
    if (request.method === 'POST' && parts[2] === 'events') {
      if (Number(request.headers.get('content-length') || 0) > maxBody) return json({ error: 'body too large' }, 413);
      const token = parseToken(request);
      const known = sessions.get(token);
      const session = await auth(request, roomId, known?.role === 'student' ? 'write-self' : 'write-all');
      if (!session) return json({ error: 'forbidden' }, 403);
      const body = await readJson(request);
      const events = Array.isArray(body?.events) ? body.events : [];
      if (events.length > 500) return json({ error: 'too many events' }, 413);
      for (const event of events) {
        if (!event?.id || !event.sid || (session.role === 'student' && event.sid !== session.sid)) return json({ error: 'event scope' }, 403);
        if (String(event.text || '').length > 500) return json({ error: 'event too large' }, 413);
      }
      const result = await storage.putEvents(roomId, events.map((e, i) => ({ ...e, seq: Number(e.seq || now() + i) })));
      return json({ ...result, ctrl: room.ctrl });
    }
    if (request.method === 'POST' && parts[2] === 'control') {
      const session = await auth(request, roomId, 'control');
      if (!session) return json({ error: 'forbidden' }, 403);
      const body = await readJson(request);
      room.ctrl = { ...room.ctrl, ...(body.patch || {}) };
      await storage.updateRoom(roomId, { ctrl: room.ctrl });
      return json({ ctrl: room.ctrl });
    }
    if (request.method === 'POST' && parts[2] === 'control-request') {
      const session = await auth(request, roomId, 'control-request');
      if (!session) return json({ error: 'forbidden' }, 403);
      const body = await readJson(request);
      room.controlRequests = [...room.controlRequests.slice(-49), { role: session.role, patch: body.patch || {}, at: now() }];
      await storage.updateRoom(roomId, { controlRequests: room.controlRequests });
      return json({ accepted: true });
    }
    if (request.method === 'DELETE' && parts[2] === 'sessions' && parts[3]) {
      const session = await auth(request, roomId, 'delete');
      if (!session) return json({ error: 'forbidden' }, 403);
      const sid = decodeURIComponent(parts[3]);
      for (const session of sessions.values()) if (session.room === roomId && session.sid === sid) session.revoked = true;
      return json({ deleted: await storage.deleteSession(roomId, sid) });
    }
    return text('not found', 404);
  };
  const fetch = async (request) => {
    try { return await route(request); }
    catch (error) { return json({ error: error.message }, error.status || 500); }
  };
  return { fetch, issue, sessions, storage };
}
