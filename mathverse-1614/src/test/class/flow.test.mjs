import test from 'node:test';
import assert from 'node:assert/strict';
import { newLog, add, merge, levelOf, summary } from '../../class/evidence.mjs';
import { newFlow, onAnswer, queue, gate } from '../../class/flow.mjs';
import { newHelp, request, accept, decline, finish, tick } from '../../class/help.mjs';

test('evidence is append-only and deduplicates replayed events', () => {
  const a = newLog('s1', 'p1');
  add(a, { id: 'e1', code: 'FWD', kind: 'answer', level: 'miss', t: 1 });
  add(a, { id: 'e1', code: 'FWD', kind: 'answer', level: 'ind', t: 2 });
  add(a, { id: 'e2', code: 'FWD', kind: 'answer', level: 'retry', t: 3 });
  assert.equal(a.events.length, 2);
  assert.equal(levelOf(a, 'FWD'), 'retry');
  assert.deepEqual(summary(a), { done: ['FWD'], verified: ['FWD'], need: [] });
  assert.equal(merge(a, { events: [{ id: 'e2', code: 'FWD' }, { id: 'e3', code: 'POS', level: 'miss', t: 4 }] }).events.length, 3);
});

test('flow invites on first miss and alerts teacher on second', () => {
  let flow = newFlow({ sid: 's1' });
  let r = onAnswer(flow, { code: 'POS', correct: false });
  assert.deepEqual(r.actions, [{ type: 'invite', code: 'POS' }]); flow = r.flow;
  r = onAnswer(flow, { code: 'POS', correct: false });
  assert.deepEqual(r.actions, [{ type: 'alertTeacher', code: 'POS' }]);
  assert.equal(queue([r.flow])[0].code, 'POS');
});

test('arena gate needs three independently checked skills', () => {
  const log = newLog('s1', 'p1');
  for (const [i, code] of ['FWD', 'POS', 'COND'].entries()) add(log, { id: `e${i}`, code, kind: 'answer', level: 'ind', t: i });
  assert.equal(gate(log).passed, true);
});

test('help state machine covers decline, expiry and successful check', () => {
  let h = newHelp({ now: 0, expiresAt: 10 }); h = request(h, 's1', 1); assert.equal(h.state, 'invited'); h = decline(h, 2); assert.equal(h.state, 'failed');
  h = accept(request(newHelp({ now: 0, expiresAt: 10 }), 's1', 1), 's2', 2); assert.equal(h.state, 'talking'); h = finish(h, undefined, 3); assert.equal(h.state, 'check'); assert.equal(finish(h, true, 4).state, 'done');
  assert.equal(tick(request(newHelp({ now: 0, expiresAt: 10 }), 's1', 1), 11).state, 'expired');
});
