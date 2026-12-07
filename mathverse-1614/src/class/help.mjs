const STATES = Object.freeze(['waiting', 'invited', 'talking', 'check', 'done', 'failed', 'expired']);

export function newHelp(cfg = {}) {
  return { id: String(cfg.id || `${Date.now()}-${Math.random().toString(36).slice(2)}`), sid: String(cfg.sid || ''), helper: '', code: String(cfg.code || ''), state: 'waiting', createdAt: Number(cfg.now || Date.now()), expiresAt: Number(cfg.expiresAt || (cfg.now || Date.now()) + 180000), maxPairs: Number(cfg.maxPairs || 4), check: null };
}

const move = (help, state, now = Date.now()) => ({ ...help, state, updatedAt: now });

export function request(help, sid, now = Date.now()) {
  if (!help || help.state !== 'waiting') return help;
  return { ...move(help, 'invited', now), sid: String(sid || help.sid) };
}

export function accept(help, helper, now = Date.now()) {
  if (!help || help.state !== 'invited' || !helper) return help;
  return { ...move(help, 'talking', now), helper: String(helper) };
}

export function decline(help, now = Date.now()) {
  return help?.state === 'invited' ? move(help, 'failed', now) : help;
}

export function tick(help, now = Date.now()) {
  if (!help || ['done', 'failed', 'expired'].includes(help.state)) return help;
  if (now >= help.expiresAt) return move(help, 'expired', now);
  if (help.state === 'talking' && now - (help.updatedAt || help.createdAt) >= 180000) return move(help, 'expired', now);
  return help;
}

export function finish(help, ok, now = Date.now()) {
  if (!help || !['talking', 'check'].includes(help.state)) return help;
  if (ok === undefined && help.state === 'talking') return move(help, 'check', now);
  return { ...move(help, ok ? 'done' : 'failed', now), check: Boolean(ok) };
}

export const HELP_STATES = STATES;
