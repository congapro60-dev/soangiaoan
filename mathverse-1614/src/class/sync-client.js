(function installClassSyncClient(global) {
  const query = new URLSearchParams(global.location?.search || '');
  if (query.get('mode') !== 'class') return;
  const api = String(query.get('api') || '').replace(/\/$/, '');
  const initialRoom = query.get('room') || '';
  const storeKey = `mv1614-class-identities-v3:${api}:${initialRoom}`;
  const now = () => Date.now();
  const random = (prefix) => `${prefix}-${now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  const read = (key, fallback) => { try { return JSON.parse(global.localStorage?.getItem(key) || 'null') || fallback; } catch (_) { return fallback; } };
  const write = (key, value) => { try { global.localStorage?.setItem(key, JSON.stringify(value)); } catch (_) {} };
  const identities = read(storeKey, {});
  const activeIdentity = identities.active || {};
  const keyFor = (role, alias, room) => `${role}|${room}|${String(alias || '').trim().toLowerCase()}`;
  const savedEvents = read(`${storeKey}:events`, []);
  const session = global.classSession || {
    sid: activeIdentity.sid || '', pid: activeIdentity.pid || '', role: activeIdentity.role || '', alias: activeIdentity.alias || '', room: activeIdentity.room || initialRoom, token: activeIdentity.token || '', deviceKey: activeIdentity.deviceKey || '',
    log: { sid: '', pid: '', events: [] }, events: savedEvents, ctrl: {},
    board: { requests: [], helpers: [] }, online: false, client: null, localOnly: !api,
  };
  global.classSession = session;
  const unique = (events) => { const seen = new Set(); return (Array.isArray(events) ? events : []).filter((event) => event?.id && !seen.has(event.id) && seen.add(event.id)); };
  session.events = unique(session.events); session.log ||= { sid: session.sid, pid: session.pid, events: [] };
  const notify = (state) => {
    if (!state || typeof state !== 'object') return;
    if (state.ctrl) session.ctrl = { ...session.ctrl, ...state.ctrl };
    const incoming = unique(state.events).filter((event) => !session.events.some((own) => own.id === event.id));
    if (incoming.length) { session.events.push(...incoming); incoming.forEach((event) => global.ClassEvidence?.add?.(session.log, event)); }
    if (state.board) session.board = state.board;
    session.online = true;
    global.classSave?.();
    global.classStudentUpdate?.(session);
    global.classTeacherUpdate?.(session);
  };
  const request = async (path, init = {}) => {
    if (!api) throw new Error('class sync is local-only');
    const response = await global.fetch(`${api}${path}`, { ...init, headers: { authorization: session.token ? `Bearer ${session.token}` : '', 'content-type': 'application/json', ...(init.headers || {}) } });
    if (!response.ok) throw new Error(`class sync HTTP ${response.status}`);
    return response.status === 204 ? null : response.json();
  };
  const persistIdentity = () => { const value = { sid: session.sid, pid: session.pid, role: session.role, alias: session.alias, room: session.room, token: session.token, deviceKey: session.deviceKey }; identities[keyFor(session.role, session.alias, session.room)] = value; identities.active = value; write(storeKey, identities); write(`${storeKey}:events`, session.events.slice(-1000)); };
  const attach = () => {
    if (!api || !session.token || !session.room || typeof global.ClassSync?.connect !== 'function') return;
    session.client?.close?.();
    session.client = global.ClassSync.connect({ base: api, room: session.room, token: session.token, role: session.role, batchMs: 5000, pollMs: session.role === 'student' ? 4000 : 5000 });
    session.client.onState(notify); session.online = true;
  };
  global.classJoin = async function classJoin(role, alias = '', room = initialRoom, code = '') {
    const nextRole = String(role || 'student'), nextAlias = String(alias || session.alias || (nextRole === 'student' ? 'Em' : '')), nextRoom = String(room || initialRoom || '');
    const saved = identities[keyFor(nextRole, nextAlias, nextRoom)] || {};
    let identity = saved;
    if (api && (code || !saved.token)) {
      const body = { role: nextRole, code, alias: nextAlias };
      if (saved.pid) body.pid = saved.pid;
      if (saved.deviceKey) body.deviceKey = saved.deviceKey;
      const result = await request(`/rooms/${encodeURIComponent(nextRoom)}/join`, { method: 'POST', body: JSON.stringify(body) });
      identity = { ...saved, ...result };
    }
    const sid = identity.sid || (api ? '' : random('lesson'));
    const pid = identity.pid || (api ? '' : random('pid'));
    const sameIdentity = keyFor(session.role, session.alias, session.room) === keyFor(nextRole, nextAlias, nextRoom) && session.sid === sid && session.pid === pid;
    if (!sameIdentity) {
      session.events = [];
      session.ctrl = {};
      session.board = { requests: [], helpers: [] };
    }
    Object.assign(session, { role: nextRole, alias: nextAlias, room: nextRoom, sid, pid, token: identity.token || '', deviceKey: identity.deviceKey || '', online: false });
    session.log = { sid, pid, events: session.events };
    persistIdentity();
    if (api) attach();
    if (nextRole === 'student') global.classStudentEnter?.(session);
    return session;
  };
  global.classSave = function classSave() { session.log.sid = session.sid; session.log.pid = session.pid; session.log.events = session.events; persistIdentity(); };
  global.classRecord = function classRecord(kind, code, item = '', level = '', extra = {}) { const event = { id: random('event'), sid: session.sid, pid: session.pid, alias: session.alias, t: now(), kind, code, item, level, place: session.place || '', ...extra }; session.events.push(event); global.ClassEvidence?.add?.(session.log, event); session.client?.send?.([event]); global.classSave?.(); return event; };
  let control = Promise.resolve();
  global.classSetCtrl = function classSetCtrl(patch) {
    const client = session.client;
    control = control.then(async () => {
      if (client !== session.client) return session.ctrl;
      if (client) await client.setCtrl(patch);
      else if (session.localOnly) {
        session.ctrl = { ...session.ctrl, ...patch };
        global.classStudentUpdate?.(session);
        global.classTeacherUpdate?.(session);
      }
      return session.ctrl;
    });
    return control;
  };
  global.classBoard = async function classBoard() { if (!api || !session.token) return session.board; try { session.board = await (session.client?.board ? session.client.board() : request(`/rooms/${encodeURIComponent(session.room)}/board`)); global.classStudentUpdate?.(session); global.classTeacherUpdate?.(session); } catch (_) { session.online = false; } return session.board; };
  global.classHelp = async function classHelp(action) { if (!action || typeof action !== 'object') throw new TypeError('help action is required'); if (!api || !session.token) return session.board; try { const result = await (session.client?.help ? session.client.help(action) : request(`/rooms/${encodeURIComponent(session.room)}/help`, { method: 'POST', body: JSON.stringify(action) })); await global.classBoard(); return result; } catch (_) { session.online = false; return null; } };
  global.classClose = function classClose() { session.client?.close?.(); session.client = null; global.classSave?.(); };
  global.ClassSyncClient = Object.freeze({ session, join: global.classJoin, save: global.classSave, record: global.classRecord, setCtrl: global.classSetCtrl, board: global.classBoard, help: global.classHelp, close: global.classClose });
  global.addEventListener?.('beforeunload', global.classSave);
  if (global.document && api && initialRoom && query.get('code') && session.role && session.alias && session.room === initialRoom) global.setTimeout(() => {
    const roomInput = global.document.getElementById('input-room-code');
    if (roomInput) roomInput.value = initialRoom;
    const nameInput = global.document.getElementById('input-student-name');
    if (session.role === 'student' && nameInput) nameInput.value = session.alias;
    const button = global.document.getElementById(session.role === 'student' ? 'btn-enter-student' : session.role === 'teacher' ? 'btn-enter-teacher' : 'btn-enter-tv');
    if (button?.click) button.click();
  }, 0);
})(globalThis);
