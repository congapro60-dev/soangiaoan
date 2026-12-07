import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import { createMemoryStorage } from '../../../server/memory.mjs';
import { createWorker } from '../../../server/worker.mjs';
import { connect } from '../../class/sync.mjs';

const source = fs.readFileSync(new URL('../../class/sync-client.js', import.meta.url), 'utf8');
const call = (worker, path, options = {}) => worker.fetch(new Request('http://local' + path, {
  method: options.method || 'GET',
  headers: { ...(options.body ? { 'content-type': 'application/json' } : {}), ...(options.token ? { authorization: 'Bearer ' + options.token } : {}) },
  body: options.body ? JSON.stringify(options.body) : undefined,
}));
const browser = (worker, search, storage = {}) => {
  const localStorage = { getItem: (key) => storage[key] || null, setItem: (key, value) => { storage[key] = String(value); } };
  const fetch = (url, init) => worker.fetch(new Request(url, init));
  const context = { URLSearchParams, localStorage, fetch, location: { search }, TextEncoder, crypto, console, setTimeout, clearTimeout, Date, Math, JSON };
  context.ClassSync = { connect: (options) => connect({ ...options, fetchImpl: fetch, timers: context, pollMs: 60000, idlePollMs: 60000 }) };
  context.globalThis = context; context.window = context;
  vm.runInNewContext(source, context, { filename: 'sync-client.js' });
  return { context, storage };
};

test('client keeps server PID/device proof and does not leak identities across contexts', async () => {
  const worker = createWorker({ storage: createMemoryStorage() });
  assert.equal((await call(worker, '/rooms', { method: 'POST', body: { id: 'R1', teacherCode: 'T', studentCode: 'S', sid: 'LESSON-1' } })).status, 201);
  const a = browser(worker, '?mode=class&api=http://local&room=R1', {});
  const first = await a.context.classJoin('student', 'An', 'R1', 'S');
  assert.match(first.pid, /^p-/);
  assert.ok(first.deviceKey);
  a.context.classRecord('answer', 'POS', 'q1', 'ind', { correct: true });
  await first.client.flush();
  const reload = browser(worker, '?mode=class&api=http://local&room=R1', a.storage);
  const again = await reload.context.classJoin('student', 'An', 'R1', 'S');
  assert.equal(again.pid, first.pid);
  assert.equal(again.deviceKey, first.deviceKey);
  const other = browser(worker, '?mode=class&api=http://local&room=R1', {});
  await assert.rejects(() => other.context.classJoin('student', 'An', 'R1', 'S'), /class sync HTTP 403/);
  first.client.close(); again.client.close();
});

test('client board/help uses server public fields and helper eligibility', async (testContext) => {
  const worker = createWorker({ storage: createMemoryStorage() });
  await call(worker, '/rooms', { method: 'POST', body: { id: 'R2', teacherCode: 'T', studentCode: 'S', sid: 'LESSON-2' } });
  const h = browser(worker, '?mode=class&api=http://local&room=R2', {});
  const s = browser(worker, '?mode=class&api=http://local&room=R2', {});
  const teacher = browser(worker, '?mode=class&api=http://local&room=R2', {});
  testContext.after(() => { h.context.classSession.client?.close(); s.context.classSession.client?.close(); teacher.context.classSession.client?.close(); });
  await h.context.classJoin('student', 'Huy', 'R2', 'S');
  await s.context.classJoin('student', 'Son', 'R2', 'S');
  await teacher.context.classJoin('teacher', 'GV', 'R2', 'T');
  h.context.classRecord('answer', 'POS', 'h1', 'ind', { correct: true });
  await h.context.classSession.client.flush();
  const request = await s.context.classHelp({ action: 'request', code: 'POS' });
  assert.equal(request.help.state, 'invited');
  const board = await teacher.context.classBoard();
  assert.equal(board.requests.length, 1);
  assert.ok(board.helpers.some((helper) => helper.pid === h.context.classSession.pid && helper.codes.includes('POS')));
  const accepted = await h.context.classHelp({ action: 'accept', id: request.help.id });
  assert.equal(accepted.help.state, 'talking');
  assert.equal(await h.context.classHelp({ action: 'done', id: request.help.id }), null);
  s.context.classRecord('answer', 'POS', 's2', 'ind', { correct: true });
  await s.context.classSession.client.flush();
  assert.equal((await teacher.context.classBoard()).requests.length, 0);
  h.context.classSession.client.close(); s.context.classSession.client.close(); teacher.context.classSession.client.close();
});
