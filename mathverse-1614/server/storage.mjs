import { DatabaseSync } from 'node:sqlite';
export { createMemoryStorage } from './memory.mjs';

export function createSqliteStorage(filename = ':memory:') {
  const db = new DatabaseSync(filename);
  db.exec(`CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, room_id TEXT NOT NULL, sid TEXT, seq INTEGER NOT NULL, data TEXT NOT NULL);`);
  return {
    async createRoom(room) { db.prepare('INSERT INTO rooms VALUES (?, ?)').run(room.id, JSON.stringify(room)); return room; },
    async getRoom(id) { const row = db.prepare('SELECT data FROM rooms WHERE id=?').get(id); return row ? JSON.parse(row.data) : null; },
    async updateRoom(id, patch) { const room = await this.getRoom(id); if (!room) return null; Object.assign(room, patch); db.prepare('UPDATE rooms SET data=? WHERE id=?').run(JSON.stringify(room), id); return room; },
    async putEvents(roomId, incoming) { let added = 0; const insert = db.prepare('INSERT OR IGNORE INTO events(id,room_id,sid,seq,data) VALUES(?,?,?,?,?)'); for (const event of incoming) { const result = insert.run(event.id, roomId, event.sid || null, Number(event.seq || 0), JSON.stringify(event)); added += Number(result.changes || 0); } const row = db.prepare('SELECT count(*) AS n FROM events WHERE room_id=?').get(roomId); return { added, total: Number(row.n) }; },
    async listEvents(roomId, after = 0) { return db.prepare('SELECT data FROM events WHERE room_id=? AND seq>? ORDER BY seq,id').all(roomId, after).map((r) => JSON.parse(r.data)); },
    async deleteSession(roomId, sid) { const result = db.prepare('DELETE FROM events WHERE room_id=? AND sid=?').run(roomId, sid); return Number(result.changes || 0); },
    async purgeExpired(now = Date.now()) { const rows = db.prepare('SELECT id,data FROM rooms').all(); let n = 0; for (const row of rows) { if (JSON.parse(row.data).expiresAt <= now) { db.prepare('DELETE FROM events WHERE room_id=?').run(row.id); db.prepare('DELETE FROM rooms WHERE id=?').run(row.id); n++; } } return n; },
    async close() { db.close(); },
  };
}
