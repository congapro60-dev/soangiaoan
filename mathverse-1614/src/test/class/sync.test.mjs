import test from 'node:test';
import assert from 'node:assert/strict';
import { connect } from '../../class/sync.mjs';
import { createWorker } from '../../../server/worker.mjs';
import { createSqliteStorage } from '../../../server/storage.mjs';

function virtualClock() {
  const tasks = new Map();
  let time = 0;
  let next = 0;
  return {
    now: () => time,
    setTimeout(run, delay) {
      tasks.set(++next, { at: time + delay, run });
      return next;
    },
    clearTimeout(id) { tasks.delete(id); },
    async advance(to) {
      while (true) {
        let due;
        for (const entry of tasks) {
          if (entry[1].at <= to && (!due || entry[1].at < due[1].at)) due = entry;
        }
        if (!due) break;
        tasks.delete(due[0]);
        time = due[1].at;
        await due[1].run();
      }
      time = to;
    },
    get pending() { return tasks.size; },
  };
}

test('idle polls every 8 seconds; activity switches to 4 seconds and then expires', async (t) => {
  const clock = virtualClock();
  const times = [];
  const client = connect({
    base: 'http://class.test', room: 'R', token: 'local', role: 'student',
    now: clock.now, timers: clock,
    fetchImpl: async (url) => {
      if (url.includes('/state?')) times.push(clock.now());
      return Response.json({ cursor: 0 });
    },
  });
  t.after(() => client.close());
  await clock.advance(16000);
  assert.deepEqual(times, [0, 8000, 16000]);
  client.send([{ id: 'first' }]);
  await clock.advance(32000);
  assert.deepEqual(times.slice(3), [20000, 24000, 28000, 32000]);
  await clock.advance(64000);
  assert.equal(times.at(-1) - times.at(-2), 8000);
  client.close();
  assert.equal(clock.pending, 0);
});

test('27 clients complete 40 minutes with a 60-second outage and recover event and help receipts', async (t) => {
  const clock = virtualClock();
  const storage = createSqliteStorage();
  const worker = createWorker({ storage, now: clock.now });
  const clients = [];
  t.after(async () => { for (const client of clients) client.close(); await storage.close(); });
  const base = 'http://class.test';
  const room = 'R';
  const sid = 'lesson1';
  const start = 1_200_000;
  const end = start + 60_000;
  const counts = { attempts: {}, reached: {}, offline: {}, lostResponses: {} };
  const bump = (group, route) => { group[route] = (group[route] || 0) + 1; };
  const cursors = new Set();
  let loseHelpAck = true;
  let loseEventAck = true;
  const fetchImpl = async (url, init = {}) => {
    const route = new URL(url).pathname.split('/').at(-1);
    bump(counts.attempts, route);
    if (clock.now() >= start && clock.now() < end) {
      bump(counts.offline, route);
      throw new TypeError('offline');
    }
    bump(counts.reached, route);
    const response = await worker.fetch(new Request(url, init));
    const loseAck = clock.now() >= end && response.ok &&
      ((route === 'help' && loseHelpAck) || (route === 'events' && loseEventAck));
    if (loseAck) {
      if (route === 'help') loseHelpAck = false;
      else loseEventAck = false;
      bump(counts.lostResponses, route);
      throw new TypeError('acknowledgement lost after server commit');
    }
    return response;
  };
  const post = async (path, data) => {
    const response = await fetchImpl(base + path, { method: 'POST', body: JSON.stringify(data) });
    assert.ok(response.ok, path + ' ' + response.status);
    return response.json();
  };
  await post('/rooms', { id: room, sid, teacherCode: 'teacher', studentCode: 'student' });
  const accounts = [];
  for (let i = 0; i < 27; i++) {
    const role = i === 26 ? 'teacher' : 'student';
    const user = await post('/rooms/R/join', { role, code: role, alias: 'May ' + (i + 1), sid });
    accounts.push(user);
    clients.push(connect({ base, room, token: user.token, role, fetchImpl, now: clock.now, timers: clock }));
  }
  const teacher = clients[26];
  teacher.onState((state) => { for (const event of state.events || []) {
    assert.ok(!cursors.has(event.seq), 'each polled sequence arrives once');
    cursors.add(event.seq);
  } });
  const expected = new Set();
  function answer(index, id) {
    const event = { id, sid, code: 'POS', item: id, kind: 'answer', level: 'ind', place: 'path', t: clock.now(), ans: 'private-example' };
    expected.add(id);
    clients[index].send([event, event]);
  }
  await clock.advance(0);
  for (let i = 0; i < 26; i++) answer(i, 'warm-' + i);
  await clock.advance(8_000);
  const before = await teacher.board();
  assert.ok(before.helpers.some((helper) => helper.pid === accounts[1].pid));
  await clock.advance(start);
  for (let i = 0; i < 26; i++) answer(i, 'outage-' + i);
  const request = clients[0].help({ action: 'request', code: 'POS' });
  await assert.rejects(teacher.board());
  await clock.advance(end - 1);
  assert.equal((await storage.listEvents(room, 0)).length, 26);
  await clock.advance(end + 12_000);
  const { help } = await request;
  assert.ok(help.id);
  const recovered = await Promise.all(clients.map((client) => client.board()));
  for (const [index, view] of recovered.entries()) {
    assert.deepEqual(view.requests.map((item) => item.id), [help.id]);
    if (index !== 0 && index !== 1) assert.ok(view.helpers.some((helper) => helper.pid === accounts[1].pid));
    assert.ok(!JSON.stringify(view).includes('private-example'));
  }
  await clients[1].help({ action: 'accept', id: help.id });
  const failedEvent = { id: 'help-fail', sid, code: 'POS', item: 'help-fail', kind: 'answer', level: 'miss', place: 'path', t: clock.now(), ans: 'private-example' };
  expected.add(failedEvent.id);
  clients[0].send([failedEvent]);
  await clients[0].flush();
  assert.equal((await teacher.board()).requests.length, 0);

  // In the final 18 minutes, thirteen students answer every twenty seconds.
  for (let ms = 1_320_000; ms < 2_400_000; ms += 20_000) {
    await clock.advance(ms);
    for (let i = 0; i < 13; i++) answer(i, 'active-' + ms + '-' + i);
  }
  await clock.advance(2_399_999);
  const rows = await storage.listEvents(room, 0);
  assert.deepEqual(new Set(rows.map((event) => event.id)), expected);
  assert.equal(rows.length, expected.size);
  assert.equal(cursors.size, expected.size);
  assert.deepEqual(counts.lostResponses, { events: 1, help: 1 });
  assert.ok(counts.offline.state && counts.offline.help && counts.offline.events);
  t.diagnostic(JSON.stringify({ clients: clients.length, seconds: 2400, offlineSeconds: 60, counts, eventRows: rows.length }));
});
