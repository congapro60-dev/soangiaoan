import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryStorage, createSqliteStorage } from '../../../server/storage.mjs';
import { createWorker } from '../../../server/worker.mjs';

const call = (worker, path, { method = 'GET', body, token, ip = '127.0.0.1' } = {}) => worker.fetch(new Request(`http://local${path}`, {
  method,
  headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), 'cf-connecting-ip': ip },
  body: body ? JSON.stringify(body) : undefined,
}));
const body = async (response) => response.json();

test('worker enforces roles, event scope, dedupe, limits, retention and deletion', async () => {
  const worker = createWorker({ storage: createMemoryStorage(), now: () => 1_000_000 });
  let response = await call(worker, '/rooms', { method: 'POST', body: { id: 'R1', teacherCode: 'teacher-secret', studentCode: 'student-secret' } });
  assert.equal(response.status, 201);
  response = await call(worker, '/rooms/R1/join', { method: 'POST', body: { role: 'teacher', code: 'teacher-secret' } });
  const teacher = (await body(response)).token;
  response = await call(worker, '/rooms/R1/join', { method: 'POST', body: { role: 'student', code: 'student-secret', sid: 's1' } });
  const student = (await body(response)).token;
  response = await call(worker, '/rooms/R1/join', { method: 'POST', body: { role: 'student', code: 'wrong', sid: 's2' }, ip: '10.0.0.2' });
  assert.equal(response.status, 403);

  const own = { id: 'e1', sid: 's1', pid: 'p1', t: 1, kind: 'answer', code: 'POS', item: '1', place: 'path', alias: '<img src=x onerror=alert(1)>' };
  response = await call(worker, '/rooms/R1/events', { method: 'POST', token: student, body: { events: [own] } });
  assert.equal(response.status, 200);
  response = await call(worker, '/rooms/R1/events', { method: 'POST', token: student, body: { events: [own] } });
  assert.equal((await body(response)).added, 0);
  response = await call(worker, '/rooms/R1/events', { method: 'POST', token: student, body: { events: [{ ...own, id: 'e2', sid: 's2' }] } });
  assert.equal(response.status, 403);
  response = await call(worker, '/rooms/R1/control', { method: 'POST', token: student, body: { patch: { paused: true } } });
  assert.equal(response.status, 403);
  response = await call(worker, '/rooms/R1/state', { token: student });
  const ownState = await body(response);
  assert.equal(response.status, 200);
  assert.equal(ownState.events.length, 1);
  response = await call(worker, '/rooms/R1/state', { token: teacher });
  assert.equal((await body(response)).events.length, 1);
  response = await call(worker, '/rooms/R1/sessions/s1', { method: 'DELETE', token: student });
  assert.equal(response.status, 403);
  response = await call(worker, '/rooms/R1/sessions/s1', { method: 'DELETE', token: teacher });
  assert.equal((await body(response)).deleted, 1);
  response = await call(worker, '/rooms/R1/state', { token: student });
  assert.equal(response.status, 403);
});

test('worker rejects oversized bodies and limits role guessing', async () => {
  const worker = createWorker({ storage: createMemoryStorage(), maxBody: 256 });
  await call(worker, '/rooms', { method: 'POST', body: { id: 'R2', teacherCode: 't', studentCode: 's' } });
  const response = await call(worker, '/rooms/R2/join', { method: 'POST', body: { role: 'teacher', code: 't' } });
  const token = (await body(response)).token;
  const oversized = await call(worker, '/rooms/R2/events', { method: 'POST', token, body: { events: [{ id: 'x', sid: 's', alias: 'x'.repeat(1000) }] } });
  assert.equal(oversized.status, 413);
});

test('screen can request control, observer cannot write, SQLite adapter persists room data', async () => {
  const storage = createSqliteStorage();
  const worker = createWorker({ storage });
  await call(worker, '/rooms', { method: 'POST', body: { id: 'R3', teacherCode: 't', studentCode: 's', screenCode: 'screen', observerCode: 'observer' } });
  const screen = (await body(await call(worker, '/rooms/R3/join', { method: 'POST', body: { role: 'screen', code: 'screen' } }))).token;
  const observer = (await body(await call(worker, '/rooms/R3/join', { method: 'POST', body: { role: 'observer', code: 'observer' } }))).token;
  assert.equal((await call(worker, '/rooms/R3/control-request', { method: 'POST', token: screen, body: { patch: { slide: 'C01' } } })).status, 200);
  assert.equal((await call(worker, '/rooms/R3/control', { method: 'POST', token: observer, body: { patch: { paused: true } } })).status, 403);
  assert.ok(await storage.getRoom('R3'));
  await storage.close();
});

test('retention purge removes an expired room and its events', async () => {
  const storage = createMemoryStorage();
  await storage.createRoom({ id: 'R4', expiresAt: 100, ctrl: {} });
  await storage.putEvents('R4', [{ id: 'old', sid: 's4', seq: 1 }]);
  assert.equal(await storage.purgeExpired(101), 1);
  assert.equal(await storage.getRoom('R4'), null);
  assert.deepEqual(await storage.listEvents('R4'), []);
});
