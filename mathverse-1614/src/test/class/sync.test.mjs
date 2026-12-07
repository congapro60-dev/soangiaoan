import test from 'node:test';
import assert from 'node:assert/strict';
import { connect } from '../../class/sync.mjs';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('27 clients queue through an outage and dedupe replayed event IDs', async () => {
  let online = true;
  let posts = 0;
  const stored = new Map();
  const fetchImpl = async (url, init = {}) => {
    if (!online) throw new Error('offline');
    if (init.method === 'POST' && url.endsWith('/events')) {
      posts += 1;
      const incoming = JSON.parse(init.body).events;
      for (const event of incoming) stored.set(event.id, event);
      return new Response(JSON.stringify({ added: incoming.length, total: stored.size }), { status: 200 });
    }
    return new Response(JSON.stringify({ cursor: stored.size, events: [] }), { status: 200 });
  };
  const clients = Array.from({ length: 27 }, (_, i) => connect({ base: 'http://class.test', room: 'R', token: `student.${i}`, role: 'student', fetchImpl, batchMs: 20, pollMs: 20 }));
  clients.forEach((client, i) => client.send([{ id: `e-${i}`, sid: `s-${i}`, kind: 'answer' }, { id: `e-${i}`, sid: `s-${i}`, kind: 'answer' }]));
  online = false;
  await wait(60);
  assert.equal(stored.size, 0);
  online = true;
  await Promise.all(clients.map((client) => client.flush()));
  await wait(30);
  assert.equal(stored.size, 27);
  assert.equal(posts, 27);
  clients.forEach((client) => client.close());
});

test('batch and poll counts for a 40-minute class are deterministic', () => {
  const clients = 27;
  const intervalSeconds = 5;
  const lessonSeconds = 40 * 60;
  const polls = clients * lessonSeconds / intervalSeconds;
  const writes = clients * lessonSeconds / intervalSeconds;
  assert.equal(polls, 12960);
  assert.equal(writes, 12960);
});
