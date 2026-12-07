import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorker } from '../../../server/worker.mjs';
import { createMemoryStorage } from '../../../server/memory.mjs';

// In-process requests with two independently enrolled devices in one lesson.
async function classroom() {
  const storage = createMemoryStorage();
  const now = () => 1000;
  let worker = createWorker({ storage, now });
  async function call(method, path, data, token) {
    const request = new Request('http://fixture' + path, {
      method,
      headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) },
      body: data && JSON.stringify(data),
    });
    const response = await worker.fetch(request);
    assert.ok(response.ok, `${method} ${path}: ${response.status}`);
    return response.json();
  }
  const sid = 'lesson-1';
  await call('POST', '/rooms', { id: 'R', teacherCode: 'staff', studentCode: 'pupils', sid });
  const join = (alias) => call('POST', '/rooms/R/join', { role: 'student', code: 'pupils', alias, sid });
  const teacher = await call('POST', '/rooms/R/join', { role: 'teacher', code: 'staff', sid });
  const first = await join('S01');
  const second = await join('S02');
  return {
    teacher, first, second,
    post: (user, id, extra = {}) => call('POST', '/rooms/R/events', {
      events: [{ id, sid, kind: 'answer', code: 'POS', ...extra }],
    }, user.token),
    poll: (user, after = 0) => call('GET', '/rooms/R/state?cursor=' + after, undefined, user.token),
    rejoin: (user) => call('POST', '/rooms/R/join', {
      role: 'student', code: 'pupils', alias: 'S01', sid, pid: user.pid, deviceKey: user.deviceKey,
    }),
    restart() { worker = createWorker({ storage, now }); },
  };
}

test('B2.1 teacher receives later batch when both batches share a millisecond', async () => {
  const c = await classroom();
  await c.post(c.first, 'a');
  const snapshot = await c.poll(c.teacher);
  assert.deepEqual(snapshot.events.map(e => e.id), ['a']);
  await c.post(c.second, 'b');
  const next = await c.poll(c.teacher, snapshot.cursor);
  assert.deepEqual(next.events.map(e => e.id), ['b']);
  assert.ok(next.cursor > snapshot.cursor);
});

test('B2.2 storage replaces an offline device sequence with the next room sequence', async () => {
  const c = await classroom();
  await c.post(c.first, 'a');
  const before = await c.poll(c.teacher);
  await c.post(c.second, 'b', { seq: 1 });
  const all = await c.poll(c.teacher);
  assert.equal(all.events.find(e => e.id === 'b').seq, before.cursor + 1);
  assert.deepEqual((await c.poll(c.teacher, before.cursor)).events.map(e => e.id), ['b']);
});

test('B2.3 independent enrollments receive distinct identities and a device key restores its owner', async () => {
  const c = await classroom();
  assert.ok(c.first.pid && c.second.pid && c.first.pid !== c.second.pid);
  assert.ok(c.first.deviceKey && c.second.deviceKey && c.first.deviceKey !== c.second.deviceKey);
  await c.post(c.first, 'a');
  await c.post(c.second, 'b');
  const restored = await c.rejoin(c.first);
  assert.equal(restored.pid, c.first.pid);
  assert.deepEqual((await c.poll(restored)).events.map(e => e.id), ['a']);
  assert.deepEqual((await c.poll(c.second)).events.map(e => e.id), ['b']);
});

test('B2.4 a fresh Worker accepts the stored teacher session', async () => {
  const c = await classroom();
  c.restart();
  assert.deepEqual((await c.poll(c.teacher)).events, []);
});
