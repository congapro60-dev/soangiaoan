import test from 'node:test';
import assert from 'node:assert/strict';
import { newLog, add, summary } from '../../class/evidence.mjs';

test('26 simulated students retain separate evidence and CSV-safe events', () => {
  const logs = Array.from({ length: 26 }, (_, index) => newLog(`s${index + 1}`, `p${index + 1}`));
  logs.forEach((log, index) => add(log, { id: `e${index + 1}`, sid: log.sid, pid: log.pid, t: index, kind: 'answer', code: 'POS', item: index, level: index % 3 === 0 ? 'ind' : 'miss', place: 'path', ans: '2,3' }));
  assert.equal(new Set(logs.map((log) => log.sid)).size, 26);
  assert.equal(logs.filter((log) => summary(log).done.includes('POS')).length, 9);
  const csv = logs.flatMap((log) => log.events).map((event) => [event.sid, event.ans].map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n');
  assert.match(csv, /s1/);
  assert.match(csv, /"2,3"/);
});
