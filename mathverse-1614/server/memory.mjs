const clone = (value) => structuredClone(value);
const activeHelp = (state) => ['invited', 'talking', 'check'].includes(state);

export function createMemoryStorage() {
  const rooms = new Map();
  const events = new Map();
  const identities = new Map();
  const sessions = new Map();
  const attempts = new Map();
  const helps = new Map();
  const skills = new Map();

  const roomEvents = (roomId) => events.get(roomId) || new Map();
  const roomIdentities = (roomId) => identities.get(roomId) || new Map();
  const roomHelps = (roomId) => helps.get(roomId) || new Map();
  const roomSkills = (roomId) => skills.get(roomId) || new Map();
  const skillRecord = (roomId, pid, code) => roomSkills(roomId).get(`${pid}:${code}`) || null;
  const settleHelp = (roomId, event) => {
    if (!event.pid || !event.code || !['ind', 'retry', 'miss'].includes(event.level)) return;
    for (const help of roomHelps(roomId).values()) {
      if (help.state !== 'talking' || help.pid !== event.pid || help.code !== event.code || Number(event.seq) <= Number(help.acceptedSeq || 0)) continue;
      help.updatedAt = event.t || help.updatedAt;
      if (event.level === 'miss') {
        help.state = 'failed';
        help.completedAt = event.t || help.updatedAt;
        continue;
      }
      if (!event.item || [...roomEvents(roomId).values()].some((previous) => previous.seq < event.seq && previous.pid === event.pid && previous.code === event.code && previous.item === event.item)) continue;
      help.state = 'done';
      help.completedAt = event.t || help.updatedAt;
      const identity = [...roomIdentities(roomId).values()].find((value) => value.pid === help.helperPid);
      if (identity) identity.helpCount += 1;
    }
  };

  return {
    async createRoom(room) {
      if (rooms.has(room.id)) throw new Error('room exists');
      const record = { ...clone(room), nextSeq: Number(room.nextSeq || 0) };
      rooms.set(room.id, record);
      events.set(room.id, new Map());
      identities.set(room.id, new Map());
      helps.set(room.id, new Map());
      skills.set(room.id, new Map());
      return clone(record);
    },
    async getRoom(id) { const room = rooms.get(id); return room ? clone(room) : null; },
    async updateRoom(id, patch) { const room = rooms.get(id); if (!room) return null; Object.assign(room, clone(patch)); return clone(room); },
    async appendEvents(roomId, incoming) {
      const room = rooms.get(roomId);
      const table = roomEvents(roomId);
      if (!room) throw new Error('room not found');
      const stored = [];
      for (const event of incoming) {
        if (!event?.id || table.has(event.id)) continue;
        room.nextSeq += 1;
        const record = { ...clone(event), seq: room.nextSeq };
        delete record.clientSeq;
        table.set(record.id, record);
        if (record.pid && record.code && record.level) roomSkills(roomId).set(`${record.pid}:${record.code}`, { pid: record.pid, code: record.code, level: record.level, seq: record.seq, item: record.item || '', sid: record.sid || '' });
        settleHelp(roomId, record);
        stored.push(clone(record));
      }
      return { added: stored.length, total: table.size, events: stored };
    },
    async putEvents(roomId, incoming) { return this.appendEvents(roomId, incoming); },
    async listEvents(roomId, after = 0) {
      return [...roomEvents(roomId).values()].filter((event) => Number(event.seq) > Number(after)).sort((a, b) => a.seq - b.seq).map(clone);
    },
    async deleteEventsBySid(roomId, sid) {
      let deleted = 0;
      const affected = new Set();
      for (const [id, event] of roomEvents(roomId)) if (event.sid === sid) { roomEvents(roomId).delete(id); if (event.pid) affected.add(event.pid); deleted += 1; }
      for (const pid of affected) {
        for (const key of roomSkills(roomId).keys()) if (key.startsWith(`${pid}:`)) roomSkills(roomId).delete(key);
        for (const event of roomEvents(roomId).values()) if (event.pid === pid && event.code && event.level) roomSkills(roomId).set(`${pid}:${event.code}`, { pid, code: event.code, level: event.level, seq: event.seq, item: event.item || '', sid: event.sid || '' });
      }
      return deleted;
    },
    async deleteSession(roomId, sid) { return this.deleteEventsBySid(roomId, sid); },

    async getIdentityByAlias(roomId, alias) { const value = roomIdentities(roomId).get(alias); return value ? clone(value) : null; },
    async getIdentityByPid(roomId, pid) {
      const value = [...roomIdentities(roomId).values()].find((item) => item.pid === pid);
      return value ? clone(value) : null;
    },
    async getIdentityByDeviceHash(roomId, deviceHash) {
      const value = [...roomIdentities(roomId).values()].find((item) => item.deviceHash === deviceHash);
      return value ? clone(value) : null;
    },
    async createIdentity(roomId, identity) {
      const table = roomIdentities(roomId);
      if (table.has(identity.alias) || [...table.values()].some((value) => value.pid === identity.pid || value.deviceHash === identity.deviceHash)) return null;
      const record = { ...clone(identity), helpCount: 0 };
      table.set(record.alias, record);
      return clone(record);
    },
    async listIdentities(roomId) { return [...roomIdentities(roomId).values()].map(({ deviceHash, ...value }) => clone(value)); },
    async listSkills(roomId) { return [...roomSkills(roomId).values()].map(clone); },
    async getSkill(roomId, pid, code) { const value = skillRecord(roomId, pid, code); return value ? clone(value) : null; },
    async incrementHelpCount(roomId, pid) {
      const identity = [...roomIdentities(roomId).values()].find((value) => value.pid === pid);
      if (!identity || identity.helpCount >= 3) return false;
      identity.helpCount += 1;
      return true;
    },

    async createSession(tokenHash, session) { sessions.set(tokenHash, clone({ ...session, tokenHash })); return true; },
    async getSession(tokenHash) { const value = sessions.get(tokenHash); return value ? clone(value) : null; },
    async revokeSessions(filter) {
      let count = 0;
      for (const session of sessions.values()) {
        if (session.roomId === filter.roomId && (!filter.sid || session.sid === filter.sid) && (!filter.pid || session.pid === filter.pid)) { session.revoked = true; count += 1; }
      }
      return count;
    },
    async recordAttempt(roomId, ip, now, limit = 8, windowMs = 900000) {
      const key = `${roomId}:${ip}`;
      const previous = attempts.get(key);
      const current = !previous || now - previous.windowStart >= windowMs ? { count: 0, windowStart: now } : previous;
      current.count += 1;
      attempts.set(key, current);
      return { allowed: current.count <= limit, count: current.count };
    },

    async createHelp(roomId, help) {
      const table = roomHelps(roomId);
      const existing = [...table.values()].find((value) => value.requestId && value.requestId === help.requestId && value.pid === help.pid && value.sid === help.sid);
      if (existing) return clone(existing);
      if (table.has(help.id) || [...table.values()].filter((value) => activeHelp(value.state)).length >= 4) return null;
      table.set(help.id, clone(help));
      return clone(help);
    },
    async getHelp(roomId, id) { const value = roomHelps(roomId).get(id); return value ? clone(value) : null; },
    async updateHelp(roomId, id, patch) { const value = roomHelps(roomId).get(id); if (!value) return null; Object.assign(value, clone(patch)); return clone(value); },
    async acceptHelp(roomId, id, helperPid, helperAlias, now) {
      const help = roomHelps(roomId).get(id);
      const identity = [...roomIdentities(roomId).values()].find((value) => value.pid === helperPid);
      const openPairs = [...roomHelps(roomId).values()].filter((value) => activeHelp(value.state) && value.helperPid).length;
      const skill = skillRecord(roomId, helperPid, help?.code);
      const activeForHelper = [...roomHelps(roomId).values()].filter((value) => activeHelp(value.state) && value.helperPid === helperPid).length;
      if (!help || help.state !== 'invited' || !identity || help.pid === helperPid || openPairs >= 4 || identity.helpCount + activeForHelper >= 3 || !skill || !['ind', 'retry'].includes(skill.level)) return null;
      help.state = 'talking';
      help.helperPid = helperPid;
      help.helperAlias = helperAlias;
      help.updatedAt = now;
      help.acceptedAt = now;
      help.acceptedSeq = rooms.get(roomId)?.nextSeq || 0;
      return clone(help);
    },
    async listHelps(roomId) { return [...roomHelps(roomId).values()].map(clone); },
    async purgeExpired(now = Date.now()) {
      let removed = 0;
      for (const [roomId, room] of rooms) if (room.expiresAt && room.expiresAt <= now) { rooms.delete(roomId); events.delete(roomId); identities.delete(roomId); helps.delete(roomId); skills.delete(roomId); removed += 1; }
      for (const table of helps.values()) for (const help of table.values()) if (activeHelp(help.state) && help.expiresAt <= now) help.state = 'expired';
      return removed;
    },
    async close() {},
  };
}
