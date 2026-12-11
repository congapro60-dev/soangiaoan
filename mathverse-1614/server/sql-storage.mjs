
const clone = (value) => structuredClone(value);
const activeHelp = (state) => ['invited', 'talking', 'check'].includes(state);

// db: node:sqlite DatabaseSync, or the Durable Object shim in cloudflare.mjs.
export function createSqlStorage(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, data TEXT NOT NULL, next_seq INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, room_id TEXT NOT NULL, sid TEXT, pid TEXT, seq INTEGER NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS identities (room_id TEXT NOT NULL, alias TEXT NOT NULL, pid TEXT NOT NULL, device_hash TEXT NOT NULL, help_count INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL, PRIMARY KEY(room_id, alias), UNIQUE(room_id, pid), UNIQUE(room_id, device_hash));
    CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, room_id TEXT NOT NULL, role TEXT NOT NULL, sid TEXT, pid TEXT, alias TEXT, expires_at INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS attempts (room_id TEXT NOT NULL, ip TEXT NOT NULL, window_start INTEGER NOT NULL, count INTEGER NOT NULL, PRIMARY KEY(room_id, ip));
    CREATE TABLE IF NOT EXISTS helps (id TEXT PRIMARY KEY, room_id TEXT NOT NULL, data TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS events_room_seq ON events(room_id, seq);
    CREATE INDEX IF NOT EXISTS helps_room ON helps(room_id);
    CREATE TABLE IF NOT EXISTS skills (room_id TEXT NOT NULL, pid TEXT NOT NULL, code TEXT NOT NULL, level TEXT NOT NULL, seq INTEGER NOT NULL, item TEXT NOT NULL DEFAULT '', sid TEXT NOT NULL DEFAULT '', PRIMARY KEY(room_id, pid, code));
  `);
  const getIdentity = (row) => row ? { ...JSON.parse(row.data), helpCount: Number(row.help_count) } : null;
  const getHelp = (row) => row ? JSON.parse(row.data) : null;
  const getSkill = (row) => row ? { pid: row.pid, code: row.code, level: row.level, seq: Number(row.seq), item: row.item, sid: row.sid } : null;

  return {
    async createRoom(room) {
      const record = { ...clone(room), nextSeq: Number(room.nextSeq || 0) };
      db.prepare('INSERT INTO rooms(id,data,next_seq) VALUES(?,?,?)').run(record.id, JSON.stringify(record), record.nextSeq);
      return clone(record);
    },
    async getRoom(id) { const row = db.prepare('SELECT data,next_seq FROM rooms WHERE id=?').get(id); if (!row) return null; const room = JSON.parse(row.data); room.nextSeq = Number(row.next_seq); return room; },
    async updateRoom(id, patch) { const room = await this.getRoom(id); if (!room) return null; Object.assign(room, clone(patch)); db.prepare('UPDATE rooms SET data=?,next_seq=? WHERE id=?').run(JSON.stringify(room), room.nextSeq || 0, id); return room; },
    async appendEvents(roomId, incoming) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const roomRow = db.prepare('SELECT data,next_seq FROM rooms WHERE id=?').get(roomId);
        if (!roomRow) throw new Error('room not found');
        let seq = Number(roomRow.next_seq || 0);
        const insert = db.prepare('INSERT INTO events(id,room_id,sid,pid,seq,data) VALUES(?,?,?,?,?,?)');
        const updateSkill = db.prepare(`INSERT INTO skills(room_id,pid,code,level,seq,item,sid) VALUES(?,?,?,?,?,?,?)
          ON CONFLICT(room_id,pid,code) DO UPDATE SET level=excluded.level,seq=excluded.seq,item=excluded.item,sid=excluded.sid
          WHERE excluded.seq > skills.seq`);
        const stored = [];
        for (const event of incoming) {
          if (!event?.id || db.prepare('SELECT 1 AS present FROM events WHERE id=?').get(event.id)) continue;
          seq += 1;
          const record = { ...clone(event), seq };
          delete record.clientSeq;
          insert.run(record.id, roomId, record.sid || null, record.pid || null, seq, JSON.stringify(record));
          if (record.pid && record.code && record.level) updateSkill.run(roomId, record.pid, record.code, record.level, seq, record.item || '', record.sid || '');
          stored.push(record);
        }
        const updateHelp = db.prepare('UPDATE helps SET data=? WHERE room_id=? AND id=?');
        const incrementCredit = db.prepare('UPDATE identities SET help_count=help_count+1 WHERE room_id=? AND pid=? AND help_count<3');
        for (const event of stored) {
          if (!event.pid || !event.code || !['ind', 'retry', 'miss'].includes(event.level)) continue;
          const helpRows = db.prepare('SELECT id,data FROM helps WHERE room_id=?').all(roomId);
          for (const row of helpRows) {
            const help = JSON.parse(row.data);
            if (help.state !== 'talking' || help.pid !== event.pid || help.code !== event.code || Number(event.seq) <= Number(help.acceptedSeq || 0)) continue;
            help.updatedAt = event.t || help.updatedAt;
            help.completedAt = event.t || help.updatedAt;
            if (event.level === 'miss') help.state = 'failed';
            else {
              if (!event.item || db.prepare("SELECT 1 AS present FROM events WHERE room_id=? AND pid=? AND json_extract(data, '$.code')=? AND json_extract(data, '$.item')=? AND seq<? LIMIT 1").get(roomId, event.pid, event.code, event.item, event.seq)) continue;
              help.state = 'done'; incrementCredit.run(roomId, help.helperPid);
            }
            updateHelp.run(JSON.stringify(help), roomId, row.id);
          }
        }
        const room = JSON.parse(roomRow.data); room.nextSeq = seq;
        db.prepare('UPDATE rooms SET data=?,next_seq=? WHERE id=?').run(JSON.stringify(room), seq, roomId);
        db.exec('COMMIT');
        return { added: stored.length, total: Number(db.prepare('SELECT count(*) AS n FROM events WHERE room_id=?').get(roomId).n), events: stored };
      } catch (error) { db.exec('ROLLBACK'); throw error; }
    },
    async putEvents(roomId, incoming) { return this.appendEvents(roomId, incoming); },
    async listEvents(roomId, after = 0) { return db.prepare('SELECT data FROM events WHERE room_id=? AND seq>? ORDER BY seq').all(roomId, Number(after)).map((row) => JSON.parse(row.data)); },
    async deleteEventsBySid(roomId, sid) {
      const deleted = Number(db.prepare('DELETE FROM events WHERE room_id=? AND sid=?').run(roomId, sid).changes || 0);
      db.prepare('DELETE FROM skills WHERE room_id=?').run(roomId);
      const rebuild = db.prepare(`INSERT INTO skills(room_id,pid,code,level,seq,item,sid) VALUES(?,?,?,?,?,?,?)
        ON CONFLICT(room_id,pid,code) DO UPDATE SET level=excluded.level,seq=excluded.seq,item=excluded.item,sid=excluded.sid
        WHERE excluded.seq > skills.seq`);
      for (const row of db.prepare('SELECT data FROM events WHERE room_id=? ORDER BY seq').all(roomId)) { const event = JSON.parse(row.data); if (event.pid && event.code && event.level) rebuild.run(roomId, event.pid, event.code, event.level, event.seq, event.item || '', event.sid || ''); }
      return deleted;
    },
    async deleteSession(roomId, sid) { return this.deleteEventsBySid(roomId, sid); },

    async getIdentityByAlias(roomId, alias) { return getIdentity(db.prepare('SELECT data,help_count FROM identities WHERE room_id=? AND alias=?').get(roomId, alias)); },
    async getIdentityByPid(roomId, pid) { return getIdentity(db.prepare('SELECT data,help_count FROM identities WHERE room_id=? AND pid=?').get(roomId, pid)); },
    async getIdentityByDeviceHash(roomId, deviceHash) { return getIdentity(db.prepare('SELECT data,help_count FROM identities WHERE room_id=? AND device_hash=?').get(roomId, deviceHash)); },
    async createIdentity(roomId, identity) {
      try { db.prepare('INSERT INTO identities(room_id,alias,pid,device_hash,help_count,data) VALUES(?,?,?,?,?,?)').run(roomId, identity.alias, identity.pid, identity.deviceHash, 0, JSON.stringify(identity)); return { ...clone(identity), helpCount: 0 }; }
      catch (error) { if (String(error.message).includes('UNIQUE')) return null; throw error; }
    },
    async listIdentities(roomId) { return db.prepare('SELECT data,help_count FROM identities WHERE room_id=? ORDER BY alias').all(roomId).map(getIdentity).map(({ deviceHash, ...value }) => value); },
    async listSkills(roomId) { return db.prepare('SELECT pid,code,level,seq,item,sid FROM skills WHERE room_id=?').all(roomId).map(getSkill); },
    async getSkill(roomId, pid, code) { return getSkill(db.prepare('SELECT pid,code,level,seq,item,sid FROM skills WHERE room_id=? AND pid=? AND code=?').get(roomId, pid, code)); },
    async incrementHelpCount(roomId, pid) { const result = db.prepare('UPDATE identities SET help_count=help_count+1 WHERE room_id=? AND pid=? AND help_count<3').run(roomId, pid); return Number(result.changes || 0) > 0; },

    async createSession(tokenHash, session) { db.prepare('INSERT INTO sessions(token_hash,room_id,role,sid,pid,alias,expires_at,revoked,data) VALUES(?,?,?,?,?,?,?,?,?)').run(tokenHash, session.roomId, session.role, session.sid || null, session.pid || null, session.alias || null, session.expiresAt, 0, JSON.stringify(session)); return true; },
    async getSession(tokenHash) { const row = db.prepare('SELECT data,revoked,expires_at FROM sessions WHERE token_hash=?').get(tokenHash); if (!row) return null; const session = JSON.parse(row.data); session.revoked = Boolean(row.revoked); session.expiresAt = Number(row.expires_at); return session; },
    async revokeSessions(filter) { let sql = 'UPDATE sessions SET revoked=1 WHERE room_id=?'; const args = [filter.roomId]; if (filter.sid) { sql += ' AND sid=?'; args.push(filter.sid); } if (filter.pid) { sql += ' AND pid=?'; args.push(filter.pid); } return Number(db.prepare(sql).run(...args).changes || 0); },
    async recordAttempt(roomId, ip, now, limit = 8, windowMs = 900000) {
      const row = db.prepare('SELECT window_start,count FROM attempts WHERE room_id=? AND ip=?').get(roomId, ip);
      const reset = !row || now - Number(row.window_start) >= windowMs;
      const count = reset ? 1 : Number(row.count) + 1;
      db.prepare('INSERT INTO attempts(room_id,ip,window_start,count) VALUES(?,?,?,?) ON CONFLICT(room_id,ip) DO UPDATE SET window_start=excluded.window_start,count=excluded.count').run(roomId, ip, reset ? now : Number(row.window_start), count);
      return { allowed: count <= limit, count };
    },

    async createHelp(roomId, help) {
      if (help.requestId) {
        const existing = db.prepare('SELECT data FROM helps WHERE room_id=?').all(roomId).map(getHelp).find((value) => value.requestId === help.requestId && value.pid === help.pid && value.sid === help.sid);
        if (existing) return existing;
      }
      const open = db.prepare('SELECT data FROM helps WHERE room_id=?').all(roomId).map(getHelp).filter((value) => activeHelp(value.state)).length;
      if (open >= 4) return null;
      try { db.prepare('INSERT INTO helps(id,room_id,data) VALUES(?,?,?)').run(help.id, roomId, JSON.stringify(help)); return clone(help); } catch (error) { if (String(error.message).includes('UNIQUE')) return null; throw error; }
    },
    async getHelp(roomId, id) { return getHelp(db.prepare('SELECT data FROM helps WHERE room_id=? AND id=?').get(roomId, id)); },
    async updateHelp(roomId, id, patch) { const value = await this.getHelp(roomId, id); if (!value) return null; Object.assign(value, clone(patch)); db.prepare('UPDATE helps SET data=? WHERE room_id=? AND id=?').run(JSON.stringify(value), roomId, id); return value; },
    async acceptHelp(roomId, id, helperPid, helperAlias, now) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const help = getHelp(db.prepare('SELECT data FROM helps WHERE room_id=? AND id=?').get(roomId, id));
        const identity = getIdentity(db.prepare('SELECT data,help_count FROM identities WHERE room_id=? AND pid=?').get(roomId, helperPid));
        const room = db.prepare('SELECT next_seq FROM rooms WHERE id=?').get(roomId);
        const skill = getSkill(db.prepare('SELECT pid,code,level,seq,item,sid FROM skills WHERE room_id=? AND pid=? AND code=?').get(roomId, helperPid, help?.code));
        const openPairs = db.prepare('SELECT data FROM helps WHERE room_id=?').all(roomId).map(getHelp).filter((value) => activeHelp(value.state) && value.helperPid).length;
        const activeForHelper = db.prepare('SELECT data FROM helps WHERE room_id=?').all(roomId).map(getHelp).filter((value) => activeHelp(value.state) && value.helperPid === helperPid).length;
        if (!help || help.state !== 'invited' || !identity || help.pid === helperPid || openPairs >= 4 || identity.helpCount + activeForHelper >= 3 || !skill || !['ind', 'retry'].includes(skill.level)) { db.exec('ROLLBACK'); return null; }
        help.state = 'talking'; help.helperPid = helperPid; help.helperAlias = helperAlias; help.updatedAt = now; help.acceptedAt = now; help.acceptedSeq = Number(room?.next_seq || 0);
        db.prepare('UPDATE helps SET data=? WHERE room_id=? AND id=?').run(JSON.stringify(help), roomId, id);
        db.exec('COMMIT');
        return help;
      } catch (error) { db.exec('ROLLBACK'); throw error; }
    },
    async listHelps(roomId) { return db.prepare('SELECT data FROM helps WHERE room_id=? ORDER BY rowid').all(roomId).map(getHelp); },
    async purgeExpired(now = Date.now()) {
      const rooms = db.prepare('SELECT id,data FROM rooms').all(); let removed = 0;
      for (const row of rooms) if (JSON.parse(row.data).expiresAt <= now) { db.prepare('DELETE FROM events WHERE room_id=?').run(row.id); db.prepare('DELETE FROM skills WHERE room_id=?').run(row.id); db.prepare('DELETE FROM identities WHERE room_id=?').run(row.id); db.prepare('DELETE FROM helps WHERE room_id=?').run(row.id); db.prepare('DELETE FROM rooms WHERE id=?').run(row.id); removed += 1; }
      return removed;
    },
    async close() { db.close(); },
  };
}
