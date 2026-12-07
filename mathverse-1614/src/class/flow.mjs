const answerIsCorrect = (event) => event?.correct === true || event?.ok === true || event?.result === 'correct';

export function newFlow(cfg = {}) {
  return {
    sid: String(cfg.sid || ''),
    pid: String(cfg.pid || ''),
    maxPeer: Number(cfg.maxPeer || 4),
    maxAttempts: Number(cfg.maxAttempts || 2),
    arenaAt: Number(cfg.arenaAt || 3),
    stopped: false,
    attempts: Object.create(null),
    pending: [],
  };
}

export function onAnswer(flow, event) {
  const next = { ...flow, attempts: { ...(flow?.attempts || {}) }, pending: [...(flow?.pending || [])] };
  const actions = [];
  if (next.stopped || !event?.code) return { flow: next, actions };
  const code = String(event.code);
  const count = (next.attempts[code] || 0) + 1;
  next.attempts[code] = count;
  if (answerIsCorrect(event)) {
    if (count >= next.arenaAt) actions.push({ type: 'openArena', code });
    return { flow: next, actions };
  }
  if (count === 1) actions.push({ type: 'invite', code });
  if (count === 2) actions.push({ type: 'alertTeacher', code });
  return { flow: next, actions };
}

export function queue(flows = []) {
  const groups = new Map();
  for (const flow of flows) for (const code of Object.keys(flow?.attempts || {})) {
    const n = flow.attempts[code];
    if (n > 0) groups.set(code, [...(groups.get(code) || []), { sid: flow.sid, pid: flow.pid, attempts: n }]);
  }
  return [...groups].map(([code, students]) => ({ code, students, count: students.length })).sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
}

export function gate(log) {
  const events = log?.events || log || [];
  const latest = new Map();
  for (const event of events) if (event.code) latest.set(event.code, event);
  const required = ['FWD', 'POS', 'COND'];
  const passed = required.every((code) => {
    const event = latest.get(code);
    return event && (event.correct === true || event.ok === true || ['ind', 'retry', 'hint', 'peer', 'teacher'].includes(event.level));
  });
  return { passed, missing: required.filter((code) => !latest.has(code) || !(latest.get(code).correct || latest.get(code).ok || latest.get(code).level)), required };
}
