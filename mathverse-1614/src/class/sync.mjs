// HTTP sync client. It deliberately uses one small API so the same client can
// talk to a Cloudflare Worker or the local test server.

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const asArray = (v) => Array.isArray(v) ? v : [];

export function connect({ base, room, token, role, fetchImpl = globalThis.fetch, now = () => Date.now(), batchMs = 5000, pollMs = 5000 } = {}) {
  if (!base || !room || !token || !role) throw new TypeError('base, room, token and role are required');
  if (typeof fetchImpl !== 'function') throw new TypeError('fetch is required');
  const root = String(base).replace(/\/$/, '');
  let closed = false;
  let online = true;
  let queue = [];
  let timer;
  let pollTimer;
  let stateCallback = () => {};
  let cursor = 0;
  const seen = new Set();
  const headers = () => ({ authorization: `Bearer ${token}`, 'content-type': 'application/json' });
  const request = async (path, init = {}) => {
    const response = await fetchImpl(`${root}${path}`, { ...init, headers: { ...headers(), ...(init.headers || {}) } });
    if (!response.ok) throw new Error(`sync HTTP ${response.status}`);
    return response.status === 204 ? null : response.json();
  };
  const emit = (state) => { online = true; stateCallback(state); };
  const sendBatch = async () => {
    if (closed || !queue.length) return;
    const batch = queue;
    queue = [];
    try {
      const result = await request(`/rooms/${encodeURIComponent(room)}/events`, { method: 'POST', body: JSON.stringify({ events: batch }) });
      for (const ev of batch) seen.add(ev.id);
      emit(result);
    } catch (error) {
      online = false;
      queue = [...batch, ...queue.filter((ev) => !batch.some((x) => x.id === ev.id))];
    }
  };
  const poll = async () => {
    if (closed) return;
    try {
      const result = await request(`/rooms/${encodeURIComponent(room)}/state?cursor=${cursor}`);
      cursor = Number(result?.cursor || cursor);
      emit(result);
    } catch { online = false; }
  };
  timer = setInterval(sendBatch, batchMs);
  pollTimer = setInterval(poll, pollMs);
  void poll();
  return {
    send(events) {
      for (const event of asArray(events)) {
        if (!event || !event.id || seen.has(event.id) || queue.some((x) => x.id === event.id)) continue;
        queue.push(event);
      }
    },
    onState(callback) { stateCallback = typeof callback === 'function' ? callback : () => {}; return () => { stateCallback = () => {}; }; },
    setCtrl(patch) { const path = role === 'screen' ? 'control-request' : 'control'; return request(`/rooms/${encodeURIComponent(room)}/${path}`, { method: 'POST', body: JSON.stringify({ patch }) }).then(emit).catch(() => { online = false; }); },
    close() { closed = true; clearInterval(timer); clearInterval(pollTimer); },
    flush: sendBatch,
    get pending() { return queue.length; },
    get connected() { return online; },
    _setOnline(value) { online = value; },
    _wait: wait,
    _now: now,
  };
}
