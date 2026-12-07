const LEVELS = new Set(['ind', 'retry', 'hint', 'peer', 'teacher', 'miss']);

const copyEvent = (event) => ({ ...event });

export function newLog(sid = '', pid = '') {
  return { sid: String(sid), pid: String(pid), events: [] };
}

export function add(log, event) {
  if (!log || !event || !event.id) return log;
  if (!Array.isArray(log.events)) log.events = [];
  if (log.events.some((item) => item.id === event.id)) return log;
  log.events.push(copyEvent(event));
  return log;
}

export function merge(a, b) {
  const out = newLog(a?.sid || b?.sid || '', a?.pid || b?.pid || '');
  for (const event of [...(a?.events || a || []), ...(b?.events || b || [])]) add(out, event);
  out.events.sort((x, y) => Number(x.t || 0) - Number(y.t || 0) || String(x.id).localeCompare(String(y.id)));
  return out;
}

export function levelOf(log, code) {
  const events = (log?.events || log || []).filter((event) => event.code === code && event.level);
  const byItem = new Map();
  for (const event of events) byItem.set(String(event.item ?? event.id), event);
  return byItem.size ? byItem.values().toArray?.().at(-1)?.level || [...byItem.values()].at(-1)?.level || null : null;
}

export function summary(log) {
  const events = log?.events || log || [];
  const byCode = new Map();
  for (const event of events) {
    if (!event.code) continue;
    const previous = byCode.get(event.code);
    if (!previous || Number(event.t || 0) >= Number(previous.t || 0)) byCode.set(event.code, event);
  }
  const done = [...byCode].filter(([, event]) => ['ind', 'retry', 'hint', 'peer', 'teacher'].includes(event.level)).map(([code]) => code);
  const verified = [...new Set(events.filter((event) => event.code && (event.kind === 'self' || ['ind', 'retry'].includes(event.level))).map((event) => event.code))];
  const need = [...byCode].filter(([, event]) => event.level === 'miss' || event.kind === 'ask').map(([code]) => code);
  return { done, verified, need };
}

export const LEVELS_LIST = Object.freeze([...LEVELS]);
