// HTTP sync client for the local Worker or a deployed compatible endpoint.

const asArray = (value) => Array.isArray(value) ? value : [];
const requestId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

export function connect({
  base,
  room,
  token,
  role,
  fetchImpl = globalThis.fetch,
  now = () => Date.now(),
  timers = globalThis,
  batchMs = 5000,
  pollMs,
  idlePollMs = 8000,
  activePollMs = 4000,
  activeWindowMs = 30000,
} = {}) {
  if (!base || !room || !token || !role) throw new TypeError('base, room, token and role are required');
  if (typeof fetchImpl !== 'function') throw new TypeError('fetch is required');
  if (typeof timers.setTimeout !== 'function' || typeof timers.clearTimeout !== 'function') throw new TypeError('timers.setTimeout and timers.clearTimeout are required');
  const root = String(base).replace(/\/$/, '');
  let closed = false;
  let online = true;
  let queue = [];
  let stateCallback = () => {};
  let cursor = 0;
  let pollTimer;
  let batchTimer;
  let retryTimers = new Set();
  let activeUntil = 0;
  const seen = new Set();
  const headers = () => ({ authorization: `Bearer ${token}`, 'content-type': 'application/json' });
  const request = async (path, init = {}) => {
    const response = await fetchImpl(`${root}${path}`, { ...init, headers: { ...headers(), ...(init.headers || {}) } });
    if (!response.ok) { const error = new Error(`sync HTTP ${response.status}`); error.status = response.status; throw error; }
    return response.status === 204 ? null : response.json();
  };
  const emit = (state) => { online = true; stateCallback(state); };
  const pollDelay = () => pollMs ?? (now() < activeUntil ? activePollMs : idlePollMs);
  const poll = async () => {
    if (closed) return;
    try {
      const result = await request(`/rooms/${encodeURIComponent(room)}/state?cursor=${cursor}`);
      cursor = Number(result?.cursor || cursor);
      emit(result);
    } catch { online = false; }
  };
  const schedulePoll = (delay = 0) => {
    if (closed) return;
    pollTimer = timers.setTimeout(async () => { await poll(); schedulePoll(pollDelay()); }, delay);
  };
  const wakeActive = () => {
    activeUntil = now() + activeWindowMs;
    if (pollTimer) timers.clearTimeout(pollTimer);
    schedulePoll(activePollMs);
  };
  const retryRequest = (path, init) => new Promise((resolve, reject) => {
    const attempt = () => request(path, init).then(resolve).catch((error) => {
      if (error.status && error.status < 500) return reject(error);
      if (closed) return reject(new Error('sync closed'));
      const id = timers.setTimeout(() => { retryTimers.delete(id); attempt(); }, batchMs);
      retryTimers.add(id);
    });
    attempt();
  });
  const sendBatch = async () => {
    if (closed || !queue.length) return;
    const batch = queue;
    queue = [];
    try {
      const result = await request(`/rooms/${encodeURIComponent(room)}/events`, { method: 'POST', body: JSON.stringify({ events: batch }) });
      for (const event of batch) seen.add(event.id);
      emit(result);
    } catch {
      online = false;
      queue = [...batch, ...queue.filter((event) => !batch.some((item) => item.id === event.id))];
    }
  };
  const scheduleBatch = () => {
    if (closed) return;
    batchTimer = timers.setTimeout(async () => { await sendBatch(); scheduleBatch(); }, batchMs);
  };
  schedulePoll(0);
  scheduleBatch();
  return {
    send(events) {
      wakeActive();
      for (const event of asArray(events)) {
        if (!event || !event.id || seen.has(event.id) || queue.some((item) => item.id === event.id)) continue;
        queue.push(event);
      }
    },
    onState(callback) { stateCallback = typeof callback === 'function' ? callback : () => {}; return () => { stateCallback = () => {}; }; },
    board() { wakeActive(); return request(`/rooms/${encodeURIComponent(room)}/board`); },
    help(action) {
      wakeActive();
      const payload = typeof action === 'string' ? { action, requestId: requestId() } : { ...(action || {}), requestId: action?.requestId || requestId() };
      return retryRequest(`/rooms/${encodeURIComponent(room)}/help`, { method: 'POST', body: JSON.stringify(payload) });
    },
    setCtrl(patch) {
      wakeActive();
      const path = role === 'screen' ? 'control-request' : 'control';
      return request(`/rooms/${encodeURIComponent(room)}/${path}`, { method: 'POST', body: JSON.stringify({ patch }) }).then(emit).catch(() => { online = false; });
    },
    setActive(value) { activeUntil = value ? now() + activeWindowMs : 0; if (pollTimer) timers.clearTimeout(pollTimer); schedulePoll(pollDelay()); },
    close() { closed = true; if (pollTimer) timers.clearTimeout(pollTimer); if (batchTimer) timers.clearTimeout(batchTimer); for (const id of retryTimers) timers.clearTimeout(id); retryTimers.clear(); },
    flush: sendBatch,
    get pending() { return queue.length; },
    get connected() { return online; },
    get cursor() { return cursor; },
  };
}
