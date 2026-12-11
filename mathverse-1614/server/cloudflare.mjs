import { DurableObject } from 'cloudflare:workers';
import { createWorker } from './worker.mjs';
import { createSqlStorage } from './sql-storage.mjs';

// Make Durable Object SQL look like node:sqlite DatabaseSync for sql-storage.mjs.
// BEGIN/COMMIT are not allowed in a Durable Object; each request already runs
// its synchronous SQL without interleaving, so they become no-ops.
const doDatabase = (sql) => ({
  exec(query) { if (!/^\s*(BEGIN|COMMIT|ROLLBACK)\b/i.test(query)) sql.exec(query); },
  prepare(query) {
    return {
      run: (...args) => { const cursor = sql.exec(query, ...args); cursor.toArray(); return { changes: cursor.rowsWritten }; },
      get: (...args) => sql.exec(query, ...args).toArray()[0],
      all: (...args) => sql.exec(query, ...args).toArray(),
    };
  },
  close() {},
});

const DAY = 86400000;

export class ClassRooms extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.storage = createSqlStorage(doDatabase(ctx.storage.sql));
    this.worker = createWorker({ storage: this.storage, allowedOrigins: env.ALLOWED_ORIGINS || '' });
  }
  async fetch(request) {
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + DAY);
    return this.worker.fetch(request);
  }
  async alarm() {
    await this.storage.purgeExpired(Date.now());
    await this.ctx.storage.setAlarm(Date.now() + DAY);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/rooms' && request.headers.get('x-create-key') !== env.CREATE_KEY) {
      return new Response(JSON.stringify({ error: 'forbidden' }), { status: 403, headers: { 'content-type': 'application/json' } });
    }
    if (!url.pathname.startsWith('/rooms')) return new Response('not found', { status: 404 });
    return env.ROOMS.get(env.ROOMS.idFromName('lop')).fetch(request);
  },
};
