import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryStorage, createSqliteStorage } from '../../../server/storage.mjs';
import { createWorker } from '../../../server/worker.mjs';
import { startLocalServer } from '../../../server/local.mjs';

const call = (worker, path, { method = 'GET', body, token, ip = '127.0.0.1' } = {}) => worker.fetch(new Request(`http://local${path}`, {
  method,
  headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), 'cf-connecting-ip': ip },
  body: body ? JSON.stringify(body) : undefined,
}));
const body = async (response) => response.json();
const joinStudent = async (worker, alias, code = 'student-secret', room = 'R1', sid = 'lesson-1') => body(await call(worker, `/rooms/${room}/join`, { method: 'POST', body: { role: 'student', code, sid, alias } }));

test('worker enforces roles, event scope, dedupe, limits, retention and deletion', async () => {
  const worker = createWorker({ storage: createMemoryStorage(), now: () => 1_000_000 });
  let response = await call(worker, '/rooms', { method: 'POST', body: { id: 'R1', sid: 'lesson-1', teacherCode: 'teacher-secret', studentCode: 'student-secret' } });
  assert.equal(response.status, 201);
  response = await call(worker, '/rooms/R1/join', { method: 'POST', body: { role: 'teacher', code: 'teacher-secret', sid: 'lesson-1' } });
  const teacher = (await body(response)).token;
  const studentJoin = await joinStudent(worker, 'An');
  const student = studentJoin.token;
  response = await call(worker, '/rooms/R1/join', { method: 'POST', body: { role: 'student', code: 'wrong', sid: 'lesson-1', alias: 'Binh' }, ip: '10.0.0.2' });
  assert.equal(response.status, 403);

  const own = { id: 'e1', sid: 'wrong-sid', pid: 'other-pid', t: 1, kind: 'answer', code: 'POS', item: '1', level: 'ind', place: 'path', alias: '<img src=x onerror=alert(1)>' };
  response = await call(worker, '/rooms/R1/events', { method: 'POST', token: student, body: { events: [own] } });
  assert.equal(response.status, 200);
  response = await call(worker, '/rooms/R1/events', { method: 'POST', token: student, body: { events: [own] } });
  assert.equal((await body(response)).added, 0);
  response = await call(worker, '/rooms/R1/events', { method: 'POST', token: student, body: { events: [{ ...own, id: 'e2', sid: 'another-sid', pid: 'another-pid' }] } });
  assert.equal(response.status, 200);
  response = await call(worker, '/rooms/R1/control', { method: 'POST', token: student, body: { patch: { paused: true } } });
  assert.equal(response.status, 403);
  response = await call(worker, '/rooms/R1/state', { token: student });
  const ownState = await body(response);
  assert.equal(response.status, 200);
  assert.equal(ownState.events.length, 2);
  assert.ok(ownState.events.every((event) => event.pid === studentJoin.pid && event.sid === 'lesson-1'));
  response = await call(worker, '/rooms/R1/state', { token: teacher });
  assert.equal((await body(response)).events.length, 2);
  response = await call(worker, '/rooms/R1/sessions/lesson-1', { method: 'DELETE', token: student });
  assert.equal(response.status, 403);
  response = await call(worker, '/rooms/R1/sessions/lesson-1', { method: 'DELETE', token: teacher });
  assert.equal((await body(response)).deleted, 2);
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
  await storage.appendEvents('R4', [{ id: 'old', sid: 's4', seq: 1 }]);
  assert.equal(await storage.purgeExpired(101), 1);
  assert.equal(await storage.getRoom('R4'), null);
  assert.deepEqual(await storage.listEvents('R4'), []);
});

test('SQLite assigns room sequence and persists sessions and join attempts across Worker instances', async () => {
  const storage = createSqliteStorage();
  const first = createWorker({ storage, now: () => 1000 });
  await call(first, '/rooms', { method: 'POST', body: { id: 'R5', sid: 'lesson-5', teacherCode: 't', studentCode: 's' } });
  const joined = await body(await call(first, '/rooms/R5/join', { method: 'POST', body: { role: 'teacher', code: 't', sid: 'lesson-5' } }));
  await call(first, '/rooms/R5/join', { method: 'POST', body: { role: 'student', code: 's', sid: 'lesson-5', alias: 'A' } });
  await call(first, '/rooms/R5/events', { method: 'POST', token: joined.token, body: { events: [{ id: 'one' }, { id: 'two', seq: 1 }] } });
  const second = createWorker({ storage, now: () => 1000 });
  const state = await body(await call(second, '/rooms/R5/state?cursor=0', { token: joined.token }));
  assert.deepEqual(state.events.map((event) => event.seq), [1, 2]);
  for (let index = 0; index < 8; index += 1) await call(second, '/rooms/R5/join', { method: 'POST', body: { role: 'teacher', code: 'wrong' }, ip: '10.0.0.5' });
  assert.equal((await call(first, '/rooms/R5/join', { method: 'POST', body: { role: 'teacher', code: 'wrong' }, ip: '10.0.0.5' })).status, 429);
  await storage.close();
});

test('help board exposes skill-only requests and enforces pair and helper limits', async () => {
  const worker = createWorker({ storage: createMemoryStorage(), now: () => 1000 });
  await call(worker, '/rooms', { method: 'POST', body: { id: 'R6', sid: 'lesson-6', teacherCode: 't', studentCode: 's' } });
  const teacher = await body(await call(worker, '/rooms/R6/join', { method: 'POST', body: { role: 'teacher', code: 't', sid: 'lesson-6' } }));
  const users = [];
  for (const alias of ['An', 'Binh', 'Chi', 'Dung', 'Em', 'Giang']) users.push(await body(await call(worker, '/rooms/R6/join', { method: 'POST', body: { role: 'student', code: 's', sid: 'lesson-6', alias } })));
  await call(worker, '/rooms/R6/events', { method: 'POST', token: users[1].token, body: { events: [{ id: 'skill-proof', code: 'POS', item: 'new', level: 'ind', ans: 'hidden answer' }] } });
  await call(worker, '/rooms/R6/events', { method: 'POST', token: users[1].token, body: { events: [{ id: 'skill-proof-neg', code: 'NEG', item: 'new', level: 'ind' }] } });
  const board = await body(await call(worker, '/rooms/R6/board', { token: teacher.token }));
  assert.ok(board.helpers.some((helper) => helper.pid === users[1].pid && helper.codes.includes('POS')));
  assert.equal(JSON.stringify(board).includes('hidden answer'), false);
  await call(worker, '/rooms/R6/events', { method: 'POST', token: users[3].token, body: { events: [{ id: 'skill-proof-3', code: 'POS', item: 'new', level: 'ind' }] } });
  const request = await body(await call(worker, '/rooms/R6/help', { method: 'POST', token: users[0].token, body: { action: 'request', requestId: 'req-1', code: 'POS' } }));
  assert.equal(request.help.state, 'invited');
  const hidden = await body(await call(worker, '/rooms/R6/board', { token: users[3].token }));
  assert.equal(hidden.requests[0].alias, '');
  assert.deepEqual(hidden.helpers.find((helper) => helper.pid === users[1].pid).codes, ['POS']);
  const requesterBoard = await body(await call(worker, '/rooms/R6/board', { token: users[0].token }));
  assert.deepEqual(requesterBoard.helpers.find((helper) => helper.pid === users[1].pid).codes, ['POS']);
  assert.equal((await body(await call(worker, '/rooms/R6/board', { token: teacher.token }))).requests[0].alias, 'An');
  const repeated = await body(await call(worker, '/rooms/R6/help', { method: 'POST', token: users[0].token, body: { action: 'request', requestId: 'req-1', code: 'POS' } }));
  assert.equal(repeated.help.id, request.help.id);
  assert.equal((await call(worker, '/rooms/R6/help', { method: 'POST', token: users[2].token, body: { action: 'accept', id: request.help.id } })).status, 409);
  await call(worker, '/rooms/R6/events', { method: 'POST', token: users[0].token, body: { events: [{ id: 'help-old', code: 'POS', item: 'old', level: 'ind' }] } });
  const accepted = await body(await call(worker, '/rooms/R6/help', { method: 'POST', token: users[1].token, body: { action: 'accept', id: request.help.id } }));
  assert.equal(accepted.help.state, 'talking');
  assert.equal((await call(worker, '/rooms/R6/help', { method: 'POST', token: users[1].token, body: { action: 'done', id: request.help.id } })).status, 403);
  assert.equal((await worker.storage.getIdentityByPid('R6', users[1].pid)).helpCount, 0);
  await call(worker, '/rooms/R6/events', { method: 'POST', token: users[0].token, body: { events: [{ id: 'help-repeat', code: 'POS', item: 'old', level: 'ind' }] } });
  assert.equal((await body(await call(worker, '/rooms/R6/board', { token: teacher.token }))).requests.length, 1);
  await call(worker, '/rooms/R6/events', { method: 'POST', token: users[0].token, body: { events: [{ id: 'help-complete', code: 'POS', item: 'new', level: 'ind' }] } });
  worker.storage.listEvents = async () => { throw new Error('board must use skill table'); };
  assert.equal((await body(await call(worker, '/rooms/R6/board', { token: users[2].token }))).requests.length, 0);
  assert.equal((await worker.storage.getIdentityByPid('R6', users[1].pid)).helpCount, 1);

  for (let index = 2; index < 6; index += 1) {
    const result = await call(worker, '/rooms/R6/help', { method: 'POST', token: users[index].token, body: { action: 'request', requestId: `req-${index}`, code: 'NEG' } });
    assert.equal(result.status, 201);
  }
  const full = await call(worker, '/rooms/R6/help', { method: 'POST', token: users[0].token, body: { action: 'request', requestId: 'req-full', code: 'FRAC' } });
  assert.equal(full.status, 409);
});

test('class server answers CORS preflight and only reflects configured origins', async () => {
  const worker = createWorker({ storage: createMemoryStorage(), allowedOrigins: ['http://allowed.test'] });
  const preflight = await call(worker, '/rooms', { method: 'OPTIONS', ip: '127.0.0.1' });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), null);
  const request = new Request('http://local/rooms', { method: 'OPTIONS', headers: { origin: 'http://allowed.test', 'access-control-request-method': 'POST', 'access-control-request-headers': 'authorization, content-type' } });
  const allowed = await worker.fetch(request);
  assert.equal(allowed.status, 204);
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://allowed.test');
  assert.equal(allowed.headers.get('access-control-allow-methods'), 'GET, POST, DELETE, OPTIONS');
  assert.equal(allowed.headers.get('access-control-max-age'), '600');
  const created = await worker.fetch(new Request('http://local/rooms', { method: 'POST', headers: { origin: 'http://allowed.test', 'content-type': 'application/json' }, body: JSON.stringify({ id: 'CORS', teacherCode: 't', studentCode: 's' }) }));
  assert.equal(created.status, 201);
  assert.equal(created.headers.get('access-control-allow-origin'), 'http://allowed.test');
  const denied = await worker.fetch(new Request('http://local/rooms', { method: 'OPTIONS', headers: { origin: 'http://denied.test', 'access-control-request-method': 'POST' } }));
  assert.equal(denied.status, 204);
  assert.equal(denied.headers.get('access-control-allow-origin'), null);
});

test('local server defaults allow localhost origins on arbitrary ports', async () => {
  const local = await startLocalServer({ port: 0 });
  try {
    const port = local.server.address().port;
    const response = await fetch(`http://127.0.0.1:${port}/rooms`, { method: 'OPTIONS', headers: { origin: 'http://localhost:9391', 'access-control-request-method': 'POST' } });
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:9391');
  } finally {
    await local.stop();
  }
});

test('SQLite help credit settles from a new independent answer event', async () => {
  const storage = createSqliteStorage();
  try {
    const worker = createWorker({ storage, now: () => 1000 });
    await call(worker, '/rooms', { method: 'POST', body: { id: 'R7', sid: 'lesson-7', teacherCode: 't', studentCode: 's' } });
    const helper = await joinStudent(worker, 'Helper', 's', 'R7', 'lesson-7');
    const requester = await joinStudent(worker, 'Requester', 's', 'R7', 'lesson-7');
    await call(worker, '/rooms/R7/events', { method: 'POST', token: helper.token, body: { events: [{ id: 'sqlite-skill', code: 'POS', item: 'helper-item', level: 'ind' }] } });
    const request = await body(await call(worker, '/rooms/R7/help', { method: 'POST', token: requester.token, body: { action: 'request', requestId: 'sqlite-help', code: 'POS' } }));
    assert.equal((await call(worker, '/rooms/R7/help', { method: 'POST', token: helper.token, body: { action: 'accept', id: request.help.id } })).status, 200);
    await call(worker, '/rooms/R7/events', { method: 'POST', token: requester.token, body: { events: [{ id: 'sqlite-complete', code: 'POS', item: 'requester-item', level: 'retry' }] } });
    assert.equal((await storage.getHelp('R7', request.help.id)).state, 'done');
    assert.equal((await storage.getIdentityByPid('R7', helper.pid)).helpCount, 1);
  } finally {
    await storage.close();
  }
});
